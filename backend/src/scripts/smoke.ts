import 'dotenv/config';

const API_BASE =
  process.env.SMOKE_API_URL ||
  `http://localhost:${process.env.PORT || '5000'}/api`;

// Minimal valid 1x1 transparent PNG
const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

interface LineItemDto {
  _id: string;
  description: string;
  classification: {
    status: string;
    candidates: Array<{ code: string }>;
  };
}

interface DocumentDto {
  _id: string;
  status: string;
  lineItems: LineItemDto[];
}

interface ClassifyAllDto {
  document: DocumentDto;
  classifiedCount: number;
  failed: Array<{ itemId: string; error: string }>;
}

function logResult(step: string, passed: boolean, detail?: string): void {
  const tag = passed ? 'PASS' : 'FAIL';
  console.log(`[${tag}] ${step}${detail ? ` - ${detail}` : ''}`);
}

// Classify-all returns { document, classifiedCount, failed }.
// Older builds returned the document itself, so accept both shapes.
function extractDocument(payload: ClassifyAllDto | DocumentDto): DocumentDto {
  if ('document' in payload && payload.document) {
    return payload.document;
  }
  return payload as DocumentDto;
}

async function runSmoke(): Promise<void> {
  let failed = false;
  const email = `smoke-${Date.now()}@example.com`;
  const password = 'SmokePassword123!';
  let token = '';
  let documentId = '';

  async function requestJson<T>(
    path: string,
    init: RequestInit = {}
  ): Promise<{ status: number; body: ApiEnvelope<T> }> {
    const res = await fetch(`${API_BASE}${path}`, init);
    const body = (await res.json()) as ApiEnvelope<T>;
    return { status: res.status, body };
  }

  try {
    // 1. Register unique user
    const reg = await requestJson<{ token: string; user: { id: string } }>(
      '/auth/register',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Smoke Test User',
          email,
          password,
        }),
      }
    );
    const regOk = reg.status === 201 && reg.body.success && Boolean(reg.body.data?.token);
    logResult('1. Register unique user', regOk, `status=${reg.status}`);
    if (!regOk) {
      failed = true;
      process.exit(1);
    }

    // 2. Login
    const login = await requestJson<{ token: string; user: { id: string } }>(
      '/auth/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      }
    );
    const loginOk =
      login.status === 200 && login.body.success && Boolean(login.body.data?.token);
    logResult('2. Login', loginOk, `status=${login.status}`);
    if (!loginOk || !login.body.data?.token) {
      failed = true;
      process.exit(1);
    }
    token = login.body.data.token;

    // 3. Upload valid PNG buffer
    const pngBuffer = Buffer.from(TINY_PNG_BASE64, 'base64');
    const formData = new FormData();
    formData.append(
      'file',
      new Blob([pngBuffer], { type: 'image/png' }),
      'smoke-invoice.png'
    );

    const upload = await requestJson<DocumentDto>('/documents', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const uploadOk =
      upload.status === 201 &&
      upload.body.success &&
      Boolean(upload.body.data?._id) &&
      (upload.body.data?.lineItems.length ?? 0) > 0;
    logResult(
      '3. Upload PNG invoice',
      uploadOk,
      `status=${upload.status}, items=${upload.body.data?.lineItems.length ?? 0}`
    );
    if (!uploadOk || !upload.body.data) {
      failed = true;
      process.exit(1);
    }
    documentId = upload.body.data._id;

    // 4. Classify-all
    const classifyAll = await requestJson<ClassifyAllDto | DocumentDto>(
      `/documents/${documentId}/classify-all`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    const classifyAllOk =
      classifyAll.status === 200 &&
      classifyAll.body.success &&
      Boolean(classifyAll.body.data);
    let classifyDetail = `status=${classifyAll.status}`;
    if (classifyAll.body.data && 'classifiedCount' in classifyAll.body.data) {
      classifyDetail += `, classified=${classifyAll.body.data.classifiedCount}, failed=${classifyAll.body.data.failed.length}`;
    }
    logResult('4. Classify all line items', classifyAllOk, classifyDetail);
    if (!classifyAllOk || !classifyAll.body.data) {
      failed = true;
      process.exit(1);
    }

    const classifiedDoc = extractDocument(classifyAll.body.data);
    const items = classifiedDoc.lineItems;
    if (!Array.isArray(items) || items.length === 0) {
      logResult('4b. Classified document has line items', false, 'No line items in response');
      process.exit(1);
    }

    // 5. Approve first item with suggested code
    const firstItem = items[0];
    const suggestedCode = firstItem.classification.candidates[0]?.code;
    if (!suggestedCode) {
      logResult('5. Approve first item', false, 'No suggested candidate returned');
      process.exit(1);
    }

    const approveFirst = await requestJson<DocumentDto>(
      `/documents/${documentId}/items/${firstItem._id}/approve`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ code: suggestedCode, source: 'suggested' }),
      }
    );
    const approveFirstOk =
      approveFirst.status === 200 && approveFirst.body.success;
    logResult(
      '5. Approve first item',
      approveFirstOk,
      `status=${approveFirst.status}, code=${suggestedCode}`
    );
    if (!approveFirstOk) failed = true;

    // 6. Export while items remain unapproved -> expect 409
    if (items.length > 1) {
      const prematureExport = await fetch(
        `${API_BASE}/documents/${documentId}/export?format=json`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const conflictOk = prematureExport.status === 409;
      logResult(
        '6. Export blocked with 409 when items unapproved',
        conflictOk,
        `status=${prematureExport.status}`
      );
      if (!conflictOk) failed = true;
    }

    // 7. Approve remaining items
    let remainingOk = true;
    for (let i = 1; i < items.length; i++) {
      const item = items[i];
      const code = item.classification.candidates[0]?.code;
      if (!code) {
        remainingOk = false;
        break;
      }
      const approveRes = await requestJson<DocumentDto>(
        `/documents/${documentId}/items/${item._id}/approve`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ code, source: 'suggested' }),
        }
      );
      if (approveRes.status !== 200 || !approveRes.body.success) {
        remainingOk = false;
      }
    }
    logResult('7. Approve remaining items', remainingOk);
    if (!remainingOk) failed = true;

    // 8. Export JSON -> expect 200
    const exportRes = await fetch(
      `${API_BASE}/documents/${documentId}/export?format=json`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    const exportOk = exportRes.status === 200;
    logResult('8. Export JSON draft', exportOk, `status=${exportRes.status}`);
    if (!exportOk) failed = true;

    // 9. Usage summary
    const usage = await requestJson<{ skuCount: number }>('/usage/summary', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const usageOk =
      usage.status === 200 &&
      usage.body.success &&
      (usage.body.data?.skuCount ?? 0) >= items.length;
    logResult(
      '9. Fetch usage summary',
      usageOk,
      `status=${usage.status}, skuCount=${usage.body.data?.skuCount ?? 0}`
    );
    if (!usageOk) failed = true;

    // 10. Delete document
    const del = await requestJson<{ deleted: boolean }>(
      `/documents/${documentId}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    const delOk =
      del.status === 200 && del.body.success && del.body.data?.deleted === true;
    logResult('10. Delete document', delOk, `status=${del.status}`);
    if (!delOk) failed = true;
  } catch (err) {
    logResult(
      'Smoke execution',
      false,
      err instanceof Error ? err.message : String(err)
    );
    failed = true;
  }

  process.exit(failed ? 1 : 0);
}

void runSmoke();