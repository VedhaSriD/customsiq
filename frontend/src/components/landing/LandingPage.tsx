import Link from 'next/link';
import {
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Layers,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  BarChart3,
} from 'lucide-react';
import { LandingNav } from './LandingNav';
import { LandingFaq } from './LandingFaq';

const STEPS = [
  {
    step: '01',
    title: 'Upload invoice or batch CSV',
    description:
      'Drop a commercial invoice (PDF, PNG, or JPG up to 15 MB) or upload a SKU CSV (up to 50 rows).',
  },
  {
    step: '02',
    title: 'Extract line items',
    description:
      'Header fields (invoice number, date, currency, incoterm, declared total) and line items are extracted in memory.',
  },
  {
    step: '03',
    title: 'Classify with HS candidates',
    description:
      'Run one-click Classify all or per-row Classify to retrieve ranked HS code candidates, confidence labels, and tariff reasoning.',
  },
  {
    step: '04',
    title: 'Review, approve & export',
    description:
      'Approve or override each line item, then export a formatted PDF or JSON report.',
  },
];

const FEATURES = [
  {
    icon: FileText,
    title: 'Invoice Upload & Extraction',
    description:
      'Supports PDF, PNG, and JPG up to 15 MB; extracts invoice header fields and line items in memory.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Batch CSV Processing',
    description:
      'Classify up to 50 SKUs per CSV upload, retry failed rows without losing results, and download results as CSV.',
  },
  {
    icon: Sparkles,
    title: 'HS Code Candidate Suggestions',
    description:
      'Ranked candidates with confidence labels (high, medium, low), tariff rationale, and clarifying questions.',
  },
  {
    icon: SlidersHorizontal,
    title: 'Editable Line Items & Totals Check',
    description:
      'Edit descriptions, quantities, unit prices, and origin; automatic notice when line totals differ from declared total.',
  },
  {
    icon: Layers,
    title: 'One-Click "Classify all"',
    description:
      'Classify all pending line items in a document with per-item status and failure reporting.',
  },
  {
    icon: ShieldCheck,
    title: 'Human Approval & Manual Override',
    description:
      'Every line item requires explicit human approval or manual tariff schedule search override.',
  },
  {
    icon: CheckCircle2,
    title: 'PDF & JSON Export',
    description:
      'Export approved classifications as a formatted PDF report or structured JSON with approval timestamps.',
  },
  {
    icon: BarChart3,
    title: 'Usage Metering',
    description:
      'Track per-SKU classification usage and estimated cost on the Usage page.',
  },
];

const AUDIENCE = [
  {
    title: 'Importers & Exporters',
    description:
      'Prepare pre-declaration line-item classifications from commercial invoices before handing off to filing.',
  },
  {
    title: 'Customs Brokers & CHAs',
    description:
      'Review multi-line invoices faster with ranked HS code candidates, tariff reasoning, and manual override.',
  },
  {
    title: 'Trade Compliance Teams',
    description:
      'Standardize SKU classification reviews across batch CSVs and export consistent PDF and JSON records.',
  },
];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-sand text-espresso">
      <LandingNav />

      <main>
        {/* Hero */}
        <section className="border-b border-sand-200 bg-sand-50 py-14 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-3xl text-center">
              <p className="inline-block rounded-full border border-sand-200 bg-sand px-3 py-1 text-xs font-semibold uppercase tracking-wider text-espresso-700">
                HS Decision Support
              </p>
              <h1 className="mt-4 font-serif text-3xl font-bold tracking-tight text-espresso sm:text-5xl">
                Turn commercial invoices into reviewed HS code classifications
              </h1>
              <p className="mt-5 text-base leading-relaxed text-espresso-700 sm:text-lg">
                Upload a PDF invoice or batch SKU CSV, review AI-suggested HS code
                candidates with tariff rationale, and export PDF or JSON reports.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
                <Link
                  href="/dashboard"
                  className="rounded-md bg-espresso px-6 py-3 text-sm font-semibold text-sand-50 transition-colors hover:bg-espresso-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-flare focus-visible:ring-offset-2 focus-visible:ring-offset-sand-50"
                >
                  Open dashboard
                </Link>
                <a
                  href="#how-it-works"
                  className="rounded-md border border-sand-200 bg-sand px-6 py-3 text-sm font-semibold text-espresso transition-colors hover:bg-sand-200/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-flare focus-visible:ring-offset-2 focus-visible:ring-offset-sand-50"
                >
                  See how it works
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Product Preview */}
        <section
          aria-labelledby="preview-heading"
          className="border-b border-sand-200 bg-sand py-14 sm:py-16"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2
                id="preview-heading"
                className="font-serif text-2xl font-bold text-espresso sm:text-3xl"
              >
                Built for line-by-line customs review
              </h2>
              <p className="mt-2 text-sm text-espresso-700 sm:text-base">
                Inspect extracted invoice headers, compare ranked HS candidates,
                and approve every classification before exporting.
              </p>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-2">
              <div className="rounded-xl border border-sand-200 bg-sand-50 p-5 shadow-sm">
                <div className="flex items-center justify-between border-b border-sand-200 pb-3">
                  <span className="font-serif text-sm font-bold text-espresso">
                    sample_commercial_invoice.pdf
                  </span>
                  <span className="rounded bg-espresso px-2 py-0.5 font-mono text-xs font-semibold text-sand-50">
                    APPROVED
                  </span>
                </div>
                <div className="mt-4 space-y-2.5 text-xs sm:text-sm">
                  <div className="flex items-center justify-between rounded border border-sand-200 bg-sand px-3 py-2">
                    <span className="truncate pr-3 text-espresso">
                      Men&apos;s knitted cotton T-shirts, round neck
                    </span>
                    <span className="shrink-0 font-mono font-semibold text-espresso">
                      610910
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded border border-sand-200 bg-sand px-3 py-2">
                    <span className="truncate pr-3 text-espresso">
                      Vacuum insulated stainless steel bottle 750 ml
                    </span>
                    <span className="shrink-0 font-mono font-semibold text-espresso">
                      961700
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded border border-sand-200 bg-sand px-3 py-2">
                    <span className="truncate pr-3 text-espresso">
                      Plastic toy building blocks set, 120 pieces
                    </span>
                    <span className="shrink-0 font-mono font-semibold text-espresso">
                      950300
                    </span>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2 pt-2">
                  <span className="rounded bg-flare px-3 py-1.5 text-xs font-semibold text-sand-50">
                    Export PDF
                  </span>
                  <span className="rounded border border-sand-200 bg-sand px-3 py-1.5 text-xs font-semibold text-espresso">
                    Export JSON
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-sand-200 bg-sand-50 p-5 shadow-sm">
                <div className="flex items-center justify-between border-b border-sand-200 pb-3">
                  <span className="font-serif text-sm font-bold text-espresso">
                    Batch CSV Classification
                  </span>
                  <span className="font-mono text-xs text-espresso-700">
                    max 50 rows
                  </span>
                </div>
                <div className="mt-4 space-y-2.5 text-xs sm:text-sm">
                  <div className="grid grid-cols-12 gap-2 px-2 font-semibold text-espresso-700">
                    <span className="col-span-3">SKU</span>
                    <span className="col-span-6">Description</span>
                    <span className="col-span-3 text-right">HS Code</span>
                  </div>
                  <div className="grid grid-cols-12 items-center gap-2 rounded border border-sand-200 bg-sand px-2 py-2">
                    <span className="col-span-3 font-mono text-xs">SKU-001</span>
                    <span className="col-span-6 truncate">
                      Men&apos;s knitted T-shirt
                    </span>
                    <span className="col-span-3 text-right font-mono font-semibold">
                      610910
                    </span>
                  </div>
                  <div className="grid grid-cols-12 items-center gap-2 rounded border border-sand-200 bg-sand px-2 py-2">
                    <span className="col-span-3 font-mono text-xs">SKU-002</span>
                    <span className="col-span-6 truncate">
                      Vacuum insulated bottle
                    </span>
                    <span className="col-span-3 text-right font-mono font-semibold">
                      961700
                    </span>
                  </div>
                  <div className="grid grid-cols-12 items-center gap-2 rounded border border-sand-200 bg-sand px-2 py-2">
                    <span className="col-span-3 font-mono text-xs">SKU-003</span>
                    <span className="col-span-6 truncate">
                      Portable power bank
                    </span>
                    <span className="col-span-3 text-right font-mono font-semibold">
                      850760
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section
          id="how-it-works"
          className="scroll-mt-16 border-b border-sand-200 bg-sand-50 py-14 sm:py-16"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="font-serif text-2xl font-bold text-espresso sm:text-3xl">
                How it works
              </h2>
              <p className="mt-2 text-sm text-espresso-700 sm:text-base">
                Four steps from raw commercial invoice to reviewed HS codes.
              </p>
            </div>
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-xl border border-sand-200 bg-sand p-5"
                >
                  <span className="font-mono text-xs font-bold text-flare">
                    STEP {item.step}
                  </span>
                  <h3 className="mt-2 font-serif text-lg font-bold text-espresso">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-espresso-700">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features */}
        <section
          id="features"
          className="scroll-mt-16 border-b border-sand-200 bg-sand py-14 sm:py-16"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="font-serif text-2xl font-bold text-espresso sm:text-3xl">
                Features built for customs workflows
              </h2>
              <p className="mt-2 text-sm text-espresso-700 sm:text-base">
                Every capability is backed by the CustomsIQ dashboard.
              </p>
            </div>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div
                    key={feature.title}
                    className="rounded-xl border border-sand-200 bg-sand-50 p-5"
                  >
                    <Icon
                      aria-hidden="true"
                      className="h-5 w-5 text-flare"
                    />
                    <h3 className="mt-3 font-serif text-base font-bold text-espresso">
                      {feature.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-espresso-700">
                      {feature.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Human in the loop */}
        <section className="border-b border-sand-200 bg-sand-50 py-14 sm:py-16">
          <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
            <h2 className="font-serif text-2xl font-bold text-espresso sm:text-3xl">
              Decision support, not autopilot
            </h2>
            <p className="mt-4 text-base leading-relaxed text-espresso-700">
              CustomsIQ suggests ranked HS code candidates and cites tariff
              reasoning, but a human reviewer approves every classification
              before export. Built to assist your compliance workflow—never to
              replace qualified customs judgment.
            </p>
          </div>
        </section>

        {/* Who it is for */}
        <section className="border-b border-sand-200 bg-sand py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="text-center font-serif text-2xl font-bold text-espresso sm:text-3xl">
              Who it is for
            </h2>
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {AUDIENCE.map((item) => (
                <div
                  key={item.title}
                  className="rounded-xl border border-sand-200 bg-sand-50 p-6"
                >
                  <h3 className="font-serif text-lg font-bold text-espresso">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-espresso-700">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section
          id="faq"
          className="scroll-mt-16 border-b border-sand-200 bg-sand-50 py-14 sm:py-16"
        >
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <h2 className="text-center font-serif text-2xl font-bold text-espresso sm:text-3xl">
              Frequently asked questions
            </h2>
            <div className="mt-8">
              <LandingFaq />
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="bg-espresso py-14 text-sand-50 sm:py-16">
          <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
            <h2 className="font-serif text-2xl font-bold text-sand-50 sm:text-3xl">
              Ready to review your next commercial invoice?
            </h2>
            <p className="mt-3 text-sm text-sand-200 sm:text-base">
              Open the dashboard to upload a commercial invoice or batch SKU
              CSV.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/dashboard"
                className="rounded-md bg-flare px-6 py-3 text-sm font-semibold text-sand-50 transition-colors hover:bg-flare-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-sand-50 focus-visible:ring-offset-2 focus-visible:ring-offset-espresso"
              >
                Open dashboard
              </Link>
              <Link
                href="/register"
                className="rounded-md border border-espresso-300 px-6 py-3 text-sm font-semibold text-sand-50 transition-colors hover:bg-espresso-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sand-50 focus-visible:ring-offset-2 focus-visible:ring-offset-espresso"
              >
                Create account
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-sand-200 bg-sand-50 py-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <p className="font-serif text-base font-bold text-espresso">
                CustomsIQ
              </p>
              <p className="text-xs text-espresso-700">HS Decision Support</p>
            </div>
            <div className="flex items-center gap-5 text-sm font-medium text-espresso-700">
              <a
                href="https://github.com/bruthvik070502"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded hover:text-espresso focus:outline-none focus-visible:ring-2 focus-visible:ring-flare"
              >
                GitHub
              </a>
              <a
                href="https://www.linkedin.com/in/ruthvik-batchu-1104a334a/"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded hover:text-espresso focus:outline-none focus-visible:ring-2 focus-visible:ring-flare"
              >
                LinkedIn
              </a>
            </div>
          </div>
          <p className="mt-6 border-t border-sand-200 pt-6 text-xs leading-relaxed text-espresso-700">
            Disclaimer: Classifications generated by CustomsIQ are decision
            support only and should be verified by a qualified customs
            professional before filing.
          </p>
        </div>
      </footer>
    </div>
  );
}
