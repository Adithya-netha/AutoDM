'use client';

import { useState } from 'react';
import { ChevronDownIcon } from './icons';
import { FAQ_ITEMS, type FaqItem } from '@/lib/faq-data';

export type { FaqItem };
export { FAQ_ITEMS };

export default function FaqAccordion() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="space-y-2.5">
      {FAQ_ITEMS.map((faq, i) => {
        const isOpen = openIndex === i;
        const headingId = `faq-heading-${i}`;
        const contentId = `faq-content-${i}`;
        return (
          <div
            key={i}
            className={`rounded-2xl border overflow-hidden transition-all duration-200 bg-white ${
              isOpen
                ? 'border-surface-900 shadow-card'
                : 'border-surface-200 hover:border-surface-300'
            }`}
          >
            <button
              type="button"
              id={headingId}
              aria-expanded={isOpen}
              aria-controls={contentId}
              onClick={() => setOpenIndex(isOpen ? null : i)}
              className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer transition-colors"
            >
              <span className="font-bold text-sm text-surface-900">
                {faq.question}
              </span>
              <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-all duration-200 ${
                isOpen ? 'bg-brand-600 text-white rotate-180' : 'bg-surface-100 text-surface-500'
              }`}>
                <ChevronDownIcon className="w-3.5 h-3.5" />
              </div>
            </button>

            <div
              id={contentId}
              role="region"
              aria-labelledby={headingId}
              className={`faq-answer ${isOpen ? 'faq-open' : ''}`}
            >
              <div className="px-5 pb-5 text-sm text-surface-600 leading-relaxed border-t border-surface-100 pt-3.5">
                {faq.answer}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
