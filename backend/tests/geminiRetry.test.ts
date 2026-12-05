import { describe, expect, it, vi } from 'vitest';
import { GeminiProvider, isOverInlineLimit } from '../src/services/llm/gemini.provider';

function makeJsonResponse(status: number, body: unknown, headers?: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...(headers ?? {}),
    },
  });
}

function makeValidAttributesResponse() {
  return makeJsonResponse(200, {
    candidates: [
      {
        content: {
          parts: [
            {
              text: JSON.stringify({
                productName: 'Cotton Shirt',
                material: 'cotton',
                use: 'apparel',
                composition: null,
                form: 'woven',
                searchTerms: ['cotton', 'shirt', 'woven'],
              }),
            },
          ],
        },
      },
    ],
  });
}

describe('GeminiProvider resilience', () => {
  it('retries on 503 then succeeds', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(makeJsonResponse(503, { error: { message: 'Busy' } }))
      .mockResolvedValueOnce(makeValidAttributesResponse());

    const sleepMock = vi.fn().mockResolvedValue(undefined);
    const provider = new GeminiProvider({
      fetchImpl: fetchMock as unknown as typeof fetch,
      sleepImpl: sleepMock,
      randomImpl: () => 0,
      apiKey: 'secret-test-key',
      model: 'gemini-2.5-flash',
      fallbackModel: '',
    });

    const result = await provider.extractAttributes({ description: 'Cotton shirt' });
    expect(result.productName).toBe('Cotton Shirt');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(sleepMock).toHaveBeenCalledTimes(1);
    expect(sleepMock).toHaveBeenCalledWith(1500);
  });

  it('gives up after 4 attempts with LLM_UNAVAILABLE', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(makeJsonResponse(503, { error: { message: 'Overloaded' } }));

    const sleepMock = vi.fn().mockResolvedValue(undefined);
    const provider = new GeminiProvider({
      fetchImpl: fetchMock as unknown as typeof fetch,
      sleepImpl: sleepMock,
      randomImpl: () => 0,
      apiKey: 'secret-test-key',
      model: 'gemini-2.5-flash',
      fallbackModel: '',
    });

    await expect(
      provider.extractAttributes({ description: 'Cotton shirt' })
    ).rejects.toMatchObject({
      code: 'LLM_UNAVAILABLE',
      statusCode: 503,
    });
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(sleepMock).toHaveBeenCalledTimes(3);
  });

  it('does not retry 404 or 400', async () => {
    const fetch404 = vi
      .fn()
      .mockResolvedValue(makeJsonResponse(404, { error: { message: 'Model not found' } }));
    const sleepMock = vi.fn().mockResolvedValue(undefined);

    const provider404 = new GeminiProvider({
      fetchImpl: fetch404 as unknown as typeof fetch,
      sleepImpl: sleepMock,
      apiKey: 'secret-test-key',
      model: 'bad-model',
      fallbackModel: '',
    });

    await expect(
      provider404.extractAttributes({ description: 'Cotton shirt' })
    ).rejects.toMatchObject({
      code: 'LLM_MODEL_UNAVAILABLE',
      statusCode: 502,
    });
    expect(fetch404).toHaveBeenCalledTimes(1);
    expect(sleepMock).not.toHaveBeenCalled();

    const fetch400 = vi
      .fn()
      .mockResolvedValue(makeJsonResponse(400, { error: { message: 'Bad request' } }));
    const provider400 = new GeminiProvider({
      fetchImpl: fetch400 as unknown as typeof fetch,
      sleepImpl: sleepMock,
      apiKey: 'secret-test-key',
      model: 'gemini-2.5-flash',
      fallbackModel: '',
    });

    await expect(
      provider400.extractAttributes({ description: 'Cotton shirt' })
    ).rejects.toMatchObject({
      code: 'LLM_BAD_OUTPUT',
      statusCode: 502,
    });
    expect(fetch400).toHaveBeenCalledTimes(1);
  });

  it('honours Retry-After header', async () => {
    vi.useFakeTimers();
    try {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          makeJsonResponse(429, { error: { message: 'Rate limit' } }, { 'Retry-After': '4' })
        )
        .mockResolvedValueOnce(makeValidAttributesResponse());

      const sleepSpy = vi.fn(
        (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
      );

      const provider = new GeminiProvider({
        fetchImpl: fetchMock as unknown as typeof fetch,
        sleepImpl: sleepSpy,
        apiKey: 'secret-test-key',
        model: 'gemini-2.5-flash',
        fallbackModel: '',
      });

      const promise = provider.extractAttributes({ description: 'Cotton shirt' });
      await vi.advanceTimersByTimeAsync(4000);
      const result = await promise;

      expect(result.productName).toBe('Cotton Shirt');
      expect(sleepSpy).toHaveBeenCalledWith(4000);
    } finally {
      vi.useRealTimers();
    }
  });

  it('redacts API key from thrown error messages', async () => {
    const secretKey = 'AIzaSyTestSecretKey12345';
    const fetchMock = vi.fn().mockResolvedValue(
      makeJsonResponse(403, {
        error: { message: `API key ${secretKey} is invalid` },
      })
    );

    const provider = new GeminiProvider({
      fetchImpl: fetchMock as unknown as typeof fetch,
      sleepImpl: vi.fn().mockResolvedValue(undefined),
      apiKey: secretKey,
      model: 'gemini-2.5-flash',
      fallbackModel: '',
    });

    try {
      await provider.extractAttributes({ description: 'Cotton shirt' });
      expect.fail('Expected error to be thrown');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      expect(msg).not.toContain(secretKey);
      expect(msg).toContain('[REDACTED]');
    }
  });
});

describe('isOverInlineLimit', () => {
  it('returns false at or below the MB limit and true above it', () => {
    const limitBytes = 14 * 1024 * 1024;
    expect(isOverInlineLimit(limitBytes - 1, 14)).toBe(false);
    expect(isOverInlineLimit(limitBytes, 14)).toBe(false);
    expect(isOverInlineLimit(limitBytes + 1, 14)).toBe(true);
  });
});
