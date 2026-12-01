import fs from 'fs';
import path from 'path';
import { Types } from 'mongoose';
import Papa from 'papaparse';
import { connectDB, disconnectDB } from '../config/db';
import { AuditLog } from '../models/AuditLog.model';
import { classifySku } from '../services/classification.service';

interface EvalRow {
  description: string;
  expectedCode: string;
}

async function runEval(): Promise<void> {
  const inputArg = process.argv[2] ?? 'data/eval/labeled_SAMPLE.csv';
  const csvPath = path.resolve(process.cwd(), inputArg);

  if (!fs.existsSync(csvPath)) {
    throw new Error(`Evaluation CSV not found at ${csvPath}`);
  }

  const csvText = fs.readFileSync(csvPath, 'utf8');
  const parsed = Papa.parse<Record<string, unknown>>(csvText, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });

  const rows: EvalRow[] = parsed.data
    .map((r) => ({
      description: String(r.description ?? '').trim(),
      expectedCode: String(r.expectedCode ?? '').trim(),
    }))
    .filter((r) => r.description.length > 0 && r.expectedCode.length > 0);

  if (rows.length === 0) {
    throw new Error('Evaluation CSV contains no valid description/expectedCode rows');
  }

  await connectDB();

  const evalUserId = new Types.ObjectId();
  let top1Hits = 0;
  let top3Hits = 0;
  const misses: Array<{
    description: string;
    expectedCode: string;
    predictedCodes: string[];
    status: string;
  }> = [];

  for (const row of rows) {
    const result = await classifySku({
      userId: evalUserId,
      documentId: null,
      itemId: null,
      description: row.description,
    });

    const predictedCodes = result.candidates.map((c) => c.code);
    const isTop1 = predictedCodes[0] === row.expectedCode;
    const isTop3 = predictedCodes.includes(row.expectedCode);

    if (isTop1) top1Hits++;
    if (isTop3) {
      top3Hits++;
    } else {
      misses.push({
        description: row.description,
        expectedCode: row.expectedCode,
        predictedCodes,
        status: result.status,
      });
    }
  }

  // Clean up synthetic eval audit records so user usage metrics stay clean
  await AuditLog.deleteMany({ user: evalUserId });
  await disconnectDB();

  const total = rows.length;
  const top1Rate = ((top1Hits / total) * 100).toFixed(1);
  const top3Rate = ((top3Hits / total) * 100).toFixed(1);

  console.log(`Evaluation file: ${csvPath}`);
  console.log(`Total rows: ${total}`);
  console.log(`Top-1 hit rate: ${top1Hits}/${total} (${top1Rate}%)`);
  console.log(`Top-3 hit rate: ${top3Hits}/${total} (${top3Rate}%)`);

  if (misses.length > 0) {
    console.log('\nMisses:');
    for (const miss of misses) {
      console.log(
        `  - "${miss.description}" | expected=${miss.expectedCode} | predicted=[${miss.predictedCodes.join(
          ', '
        )}] | status=${miss.status}`
      );
    }
  } else {
    console.log('\nMisses: none');
  }
}

runEval().catch(async (err: unknown) => {
  console.error(
    '[Eval] Failed:',
    err instanceof Error ? err.message : String(err)
  );
  await disconnectDB().catch(() => undefined);
  process.exit(1);
});
