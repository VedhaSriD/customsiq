'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'What file types are supported?',
    answer:
      'Commercial invoices can be uploaded as PDF, PNG, or JPG files up to 15 MB. Batch SKU lists are supported as CSV files up to 1 MB and 50 rows.',
  },
  {
    question: 'Does CustomsIQ replace a licensed customs broker?',
    answer:
      'No. CustomsIQ is a decision-support tool. Every HS code suggestion must be reviewed and approved by a human before exporting.',
  },
  {
    question: 'How does the approval workflow work?',
    answer:
      'After running Classify all or per-row Classify, you review the suggested HS code candidates (or search the tariff schedule manually) and approve each line item. Export PDF and Export JSON are enabled once all line items are approved.',
  },
  {
    question: 'What export formats are available?',
    answer:
      'You can export a formatted PDF report (with line items, approved HS codes, totals check, and approval timestamps) or a structured JSON file.',
  },
  {
    question: 'How is my uploaded invoice file handled?',
    answer:
      'Uploaded invoice files are held in memory during extraction (via multer memoryStorage) and are not written to disk on the server. When AI extraction and classification are enabled, invoice content and item descriptions are sent to the configured AI provider (Google Gemini) to extract and classify line items.',
  },
  {
    question: 'Can I retry failed rows in a batch CSV?',
    answer:
      'Yes. If any rows fail during batch classification, you can click Retry failed rows to re-run only those rows without losing your successful results.',
  },
];

export function LandingFaq() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="divide-y divide-sand-200 rounded-xl border border-sand-200 bg-sand-50">
      {FAQ_ITEMS.map((item, index) => {
        const isOpen = openIndex === index;
        return (
          <div key={item.question}>
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={`faq-panel-${index}`}
              id={`faq-button-${index}`}
              onClick={() => setOpenIndex(isOpen ? null : index)}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-base font-semibold text-espresso transition-colors hover:bg-sand/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-flare"
            >
              <span>{item.question}</span>
              <ChevronDown
                aria-hidden="true"
                className={`h-5 w-5 shrink-0 text-espresso-700 transition-transform duration-200 motion-reduce:transition-none ${
                  isOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
            <div
              id={`faq-panel-${index}`}
              role="region"
              aria-labelledby={`faq-button-${index}`}
              hidden={!isOpen}
              className="px-5 pb-4 text-sm leading-relaxed text-espresso-700"
            >
              {item.answer}
            </div>
          </div>
        );
      })}
    </div>
  );
}
