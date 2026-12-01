import fs from 'fs';
import path from 'path';
import Papa from 'papaparse';
import { z } from 'zod';
import { connectDB, disconnectDB } from '../config/db';
import { env } from '../config/env';
import { ClassificationCache } from '../models/ClassificationCache.model';
import { TariffCode } from '../models/TariffCode.model';

const tariffRowSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d+$/, 'Code must contain digits only'),
  description: z.string().trim().min(1, 'Description is required'),
  chapter: z.string().trim().min(1, 'Chapter is required'),
  heading: z.string().trim().min(1, 'Heading is required'),
  dutyBasic: z.preprocess(
    (val) => {
      if (val === undefined || val === null) return null;
      const str = String(val).trim();
      if (str === '') return null;
      const num = Number(str);
      return Number.isNaN(num) ? val : num;
    },
    z.number().finite().nullable()
  ),
  unit: z.preprocess((val) => {
    if (val === undefined || val === null) return null;
    const str = String(val).trim();
    return str === '' ? null : str;
  }, z.string().nullable()),
});

async function seedTariff(): Promise<void> {
  const csvPath = path.resolve(process.cwd(), env.TARIFF_CSV_PATH);
  const sourceName = path.basename(csvPath);

  if (!fs.existsSync(csvPath)) {
    throw new Error(`Tariff CSV file not found at ${csvPath}`);
  }

  const csvText = fs.readFileSync(csvPath, 'utf8');
  const parsed = Papa.parse<Record<string, unknown>>(csvText, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (header) => header.trim(),
  });

  if (parsed.errors.length > 0) {
    console.warn(
      `[Seed] CSV parser warnings: ${parsed.errors
        .map((e) => `row ${e.row ?? '?'}: ${e.message}`)
        .join('; ')}`
    );
  }

  await connectDB();
  await TariffCode.init();

  let upsertedCount = 0;
  let modifiedCount = 0;
  let skippedCount = 0;

  for (let i = 0; i < parsed.data.length; i++) {
    const rawRow = parsed.data[i];
    const result = tariffRowSchema.safeParse(rawRow);
    if (!result.success) {
      skippedCount++;
      const issues = result.error.issues
        .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
        .join(', ');
      console.warn(`[Seed] Skipping row ${i + 2}: ${issues}`);
      continue;
    }

    const row = result.data;
    const res = await TariffCode.updateOne(
      { code: row.code },
      {
        $set: {
          code: row.code,
          description: row.description,
          chapter: row.chapter,
          heading: row.heading,
          dutyBasic: row.dutyBasic,
          unit: row.unit,
          country: 'IN',
          source: sourceName,
        },
      },
      { upsert: true }
    );

    if (res.upsertedCount > 0) {
      upsertedCount++;
    } else if (res.modifiedCount > 0) {
      modifiedCount++;
    }
  }

  const cacheResult = await ClassificationCache.deleteMany({});
  const totalCount = await TariffCode.countDocuments();

  console.log(`[Seed] Source: ${sourceName}`);
  console.log(
    `[Seed] Inserted: ${upsertedCount}, Updated: ${modifiedCount}, Skipped: ${skippedCount}, Total in DB: ${totalCount}`
  );
  console.log(
    `[Seed] Cleared ClassificationCache entries: ${cacheResult.deletedCount}`
  );

  if (sourceName.toUpperCase().includes('SAMPLE')) {
    console.warn(
      '\n====================================================================\n' +
        'WARNING: Loaded SAMPLE tariff dataset (' +
        sourceName +
        ').\n' +
        'Official ITC-HS tariff data MUST be loaded before any real-world use.\n' +
        '====================================================================\n'
    );
  }

  await disconnectDB();
}

seedTariff().catch(async (err: unknown) => {
  console.error(
    '[Seed] Failed:',
    err instanceof Error ? err.message : String(err)
  );
  await disconnectDB().catch(() => undefined);
  process.exit(1);
});
