# CustomsIQ

Customs Clearance & HS Code Auto-Classifier MVP. CustomsIQ helps small Indian importers/exporters and junior CHA (Customs House Agent) staff extract commercial invoices, review top 3 HS / ITC-HS code candidates with GRI-grounded reasoning, answer clarifying questions when deciding attributes are missing, record human approvals with an append-only audit trail, and export a **PRE-DECLARATION DRAFT** (PDF or JSON). It also includes a CSV batch classification mode (up to 50 SKUs) and per-month SKU usage metering.

> **Decision support only — NOT a customs filing.** The importer/exporter remains legally responsible for verifying and declaring accurate HS / ITC-HS codes.

---

## Architecture Summary

- **Frontend (`frontend/`)**: Next.js 14.2.x (App Router), TypeScript (`strict`), Tailwind CSS 3.4.x, `lucide-react`. Client-rendered authenticated workspace (`AuthGuard`), strict 60/30/10 Sand/Espresso/Flare palette, no external UI kits or state libraries.
- **Backend (`backend/`)**: Node.js (>=18.18), Express 4.x, TypeScript (`strict`), Mongoose 8 (MongoDB), Zod 3 strict validation, `helmet`, `cors`, `express-rate-limit`, `multer` (in-memory file handling only — invoices are never persisted to disk), `papaparse`, `pdfkit`, `vitest`.
- **LLM Layer**: Plain REST `fetch` against the Google Gemini API (`LLM_PROVIDER=gemini`) or a zero-network deterministic mock provider (`LLM_PROVIDER=mock`).

### Classification Pipeline

```text
  [Line Item / SKU: description, material, use, additionalInfo]
                               |
                               v
             1. Check ClassificationCache (SHA-256)
                (normalized fields + provider; 30d TTL)
                   |                        |
                 [Hit]                    [Miss]
                   |                        |
                   |                        v
                   |       2. LLM extractAttributes()
                   |          -> structured attributes + 3..8 searchTerms
                   |                        |
                   |                        v
                   |       3. MongoDB retrieval.service.ts
                   |          -> $text search on TariffCode.description (top 15)
                   |          -> fallback: escaped case-insensitive regex OR
                   |                        |
                   |            +-----------+-----------+
                   |            | 0 hits                | >=1 hit
                   |            v                       v
                   |     status="no_match"    4. LLM rankCandidates()
                   |     (no rank LLM call)      (strictly from candidate list)
                   |                                    |
                   |                                    v
                   |                          5. classificationGuard.ts
                   |                             - drop invented codes
                   |                             - dedupe, clamp [0,1], top 3
                   |                             - attach DB description/duty
                   |                             - assign status & confidenceLabel
                   |                                    |
                   v                                    v
             6. Log SKU_CLASSIFIED audit entry (usage metering)
                               |
                               v
             7. Human Review & Approval (required before export)
```

---

## Prerequisites

- **Node.js** `>= 18.18` (and `npm`)
- **MongoDB** (local `mongod` or accessible MongoDB URI, e.g. `mongodb://127.0.0.1:27017/customsiq`)

---

## Setup Commands

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
# Edit backend/.env if needed (defaults work out of the box with local MongoDB and LLM_PROVIDER=mock)
npm run seed
npm run dev
```

*(On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.)*

### 2. Frontend

In a second terminal:

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

*(On Windows PowerShell, use `Copy-Item .env.example .env.local`.)*

Open `http://localhost:3000` in your browser.

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Default (`.env.example`) | Description |
| --- | --- | --- |
| `PORT` | `5000` | Express server port |
| `NODE_ENV` | `development` | `development`, `production`, or `test` |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/customsiq` | MongoDB connection string |
| `JWT_SECRET` | *(32+ char secret)* | Signing secret for JWTs (minimum 32 chars) |
| `JWT_EXPIRES_IN` | `7d` | JWT expiration duration |
| `CORS_ORIGIN` | `http://localhost:3000` | Allowed frontend origin |
| `LLM_PROVIDER` | `mock` | `mock` or `gemini` |
| `GEMINI_API_KEY` | *(empty)* | Required only when `LLM_PROVIDER=gemini` |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Gemini model ID (verify current model name in Google AI Studio) |
| `GEMINI_FALLBACK_MODEL` | `""` | Optional fallback Gemini model ID on 404/429/5xx |
| `GEMINI_INLINE_MAX_MB` | `14` | Max inline file size in MB for Gemini invoice extraction |
| `GEMINI_EXTRACTION_TIMEOUT_MS` | `120000` | Per-attempt timeout in ms for Gemini invoice extraction |
| `INVITE_CODE` | `""` | Optional invite code required for `POST /api/auth/register` |
| `MAX_UPLOAD_MB` | `15` | Max commercial invoice upload size in MB (match `NEXT_PUBLIC_MAX_UPLOAD_MB` on frontend; frontend check is browser-only) |
| `PRICE_PER_SKU_USD` | `2.50` | Metered price per classified SKU in USD |
| `TARIFF_CSV_PATH` | `data/tariff/itc_hs_SAMPLE.csv` | Path (relative to `backend/`) to tariff CSV for seeding |

### Frontend (`frontend/.env.local`)

| Variable | Default (`.env.example`) | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `http://localhost:5000/api` | Base URL for backend API calls |

---

## Scripts

### Backend (`backend/package.json`)

| Script | Command | Purpose |
| --- | --- | --- |
| `npm run dev` | `tsx watch src/server.ts` | Start backend in watch mode |
| `npm run build` | `tsc -p tsconfig.json` | Compile TypeScript to `dist/` |
| `npm start` | `node dist/server.js` | Run compiled production server |
| `npm run seed` | `tsx src/scripts/seed-tariff.ts` | Upsert tariff CSV into MongoDB and clear cache |
| `npm run eval` | `tsx src/scripts/eval.ts` | Run classification pipeline over labeled eval CSV |
| `npm run smoke` | `tsx src/scripts/smoke.ts` | End-to-end API smoke check against running server |
| `npm test` | `vitest run` | Run unit tests (no DB or network required) |
| `npm run typecheck` | `tsc --noEmit` | Run strict TypeScript check |

### Frontend (`frontend/package.json`)

| Script | Command | Purpose |
| --- | --- | --- |
| `npm run dev` | `next dev` | Start Next.js dev server on port 3000 |
| `npm run build` | `next build` | Production build |
| `npm start` | `next start` | Serve production Next.js build |
| `npm run lint` | `next lint` | Run Next.js ESLint checks |
| `npm run typecheck` | `tsc --noEmit` | Run strict TypeScript check |

---

## Switching from `mock` to `gemini`

1. Obtain an API key from Google AI Studio and verify the current Gemini model identifier.
2. In `backend/.env`, set:
   ```env
   LLM_PROVIDER=gemini
   GEMINI_API_KEY=your-google-ai-studio-api-key
   GEMINI_MODEL=gemini-2.5-flash
   ```
3. Restart the backend server. `ClassificationCache` keys include the provider name, so mock and Gemini cache entries stay isolated.

---

## Loading Official Tariff Data

The repository ships with a small sample file (`backend/data/tariff/itc_hs_SAMPLE.csv`, 41 sample 6-digit HS headings with empty `dutyBasic` fields).

To load an official ITC-HS tariff CSV:

1. Prepare a CSV with header: `code,description,chapter,heading,dutyBasic,unit`.
   - `code`: digits only (e.g. 6-digit HS or 8-digit ITC-HS)
   - `description`: official tariff heading/subheading wording
   - `chapter`, `heading`: digits/strings
   - `dutyBasic`: numeric basic customs duty percentage or empty
   - `unit`: UQC/unit string or empty
2. Set `TARIFF_CSV_PATH` in `backend/.env` to the path of your official CSV (without `"SAMPLE"` in the filename).
3. Run:
   ```bash
   cd backend
   npm run seed
   ```
   Seeding is idempotent (upserts by `code`) and clears `ClassificationCache` so stale suggestions are never reused.

---

## Running Evaluation

```bash
cd backend
# Run against the bundled sample evaluation CSV:
npm run eval

# Or pass a custom labeled CSV path (columns: description,expectedCode):
npm run eval -- data/eval/my_labeled_set.csv
```

The script prints Top-1 hit rate, Top-3 hit rate, and any misses.

---

## API Endpoints

All responses use `{ "success": true, "data": ... }` or `{ "success": false, "error": { "code": string, "message": string, "details"?: unknown } }`. All routes except `health`, `register`, and `login` require `Authorization: Bearer <jwt>`.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Health check |
| `POST` | `/api/auth/register` | Create user account (`{name, email, password}`) |
| `POST` | `/api/auth/login` | Sign in (`{email, password}`) |
| `GET` | `/api/auth/me` | Current authenticated user |
| `POST` | `/api/documents` | Upload invoice (`file` multipart: PDF/PNG/JPEG) |
| `GET` | `/api/documents` | List user's documents |
| `GET` | `/api/documents/:id` | Get full document with items & classifications |
| `PUT` | `/api/documents/:id` | Save edited header & line items (resets changed items) |
| `DELETE` | `/api/documents/:id` | Delete document and its audit logs |
| `POST` | `/api/documents/:id/items/:itemId/classify` | Classify single line item (`{additionalInfo?}`) |
| `POST` | `/api/documents/:id/classify-all` | Classify all unapproved items (concurrency 3) |
| `POST` | `/api/documents/:id/items/:itemId/approve` | Approve HS code (`{code, source}`) |
| `GET` | `/api/documents/:id/audit` | Fetch audit timeline (newest first) |
| `GET` | `/api/documents/:id/export?format=pdf\|json` | Export pre-declaration draft (`409` if unapproved) |
| `POST` | `/api/batch/classify` | Classify CSV batch (`file` multipart, max 1 MB / 50 rows) |
| `GET` | `/api/tariff/search?q=` | Search tariff schedule (min 2 chars, max 20) |
| `GET` | `/api/tariff/meta` | Loaded tariff count and distinct sources |
| `GET` | `/api/usage/summary?month=YYYY-MM` | Monthly SKU count and estimated USD cost |

---

## Assumptions

- The workspace directory `CustomsIQ/` serves as the `customsiq/` repository root containing `README.md`, `.gitignore`, `backend/`, and `frontend/`.
- In `PUT /api/documents/:id`, editing a line item's `description`, `material`, or `use` resets its classification to `pending` (and clears prior `additionalInfo` and approvals) and logs `ITEM_RESET`. Editing `additionalInfo` happens via `POST /api/documents/:id/items/:itemId/classify` (`{additionalInfo}`), which re-classifies and clears any prior approval.
- Single-item classification (`POST /api/documents/:id/items/:itemId/classify`) returns the updated line item as `data` per the API contract, while `classify-all` and `approve` return the updated `Document`.
- When `status === "needs_info"` is triggered by low top confidence (`< 0.50`) without an LLM-supplied `clarifyingQuestion`, the frontend displays a default clarifying prompt so the user can still supply `additionalInfo` and re-classify.
- `smoke.ts` reads `SMOKE_API_URL` (defaulting to `http://localhost:${PORT || 5000}/api`).

---

## Security Notes

- **JWT Storage in `localStorage`**: Per the MVP specification, the frontend stores the JWT in `window.localStorage` (`customsiq_token`) and sends it via `Authorization: Bearer <token>`. Any JavaScript running in the origin (e.g., via an XSS vulnerability) can read `localStorage`. Before production deployment with sensitive customer data, consider migrating to `HttpOnly`, `Secure`, `SameSite=Lax` cookies with CSRF protection.
- **Input & Query Safety**: All request bodies, path parameters, and query parameters are validated with strict Zod schemas. MongoDB ObjectIds are validated prior to queries, all document queries are scoped to `owner: req.user._id` (returning `404` for unauthorized access), and user strings are escaped via `escapeRegex` before regex construction.
- **No Disk Storage of Invoices**: Uploaded commercial invoices are processed strictly in memory via `multer.memoryStorage()` and discarded after extraction.
- **Sensitive Data Hygiene**: Request bodies, JWTs, passwords, and API keys are never logged. Passwords are hashed with `bcryptjs` (cost 12).

---

## Known Limitations

- **No Live ICEGATE / Customs Filing**: CustomsIQ produces pre-declaration drafts (`PDF` / `JSON`) for human review only and does not submit filings to ICEGATE or any customs EDI gateway.
- **Sample Tariff Dataset**: `itc_hs_SAMPLE.csv` contains 41 illustrative 6-digit headings with empty `dutyBasic` rates. Official 8-digit ITC-HS schedules and duty notifications must be loaded before operational use.
- **No Separate OCR Engine**: Invoice extraction relies solely on the configured multimodal LLM (`gemini`) or deterministic `mock` extractor; no standalone Tesseract/OCR pipeline is included.
- **`localStorage` Token Persistence**: See Security Notes above regarding the XSS trade-off of storing bearer tokens in `localStorage`.
