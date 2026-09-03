'use client';

import { useState } from 'react';
import { ChevronDownIcon } from './icons';

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'Is Drop Autopilot safe for my Instagram account? Could I get banned?',
    answer:
      'Yes, Drop Autopilot is 100% safe. We use the Official Meta Graph API built specifically for Instagram creators and businesses. Unlike dangerous scraping bots or browser extensions that require your Instagram password, Drop Autopilot connects via official Meta OAuth login, never sees your password, and strictly adheres to Instagram rate limits so your account remains 100% healthy.',
  },
  {
    question: 'How fast does the follower receive their DM after commenting?',
    answer:
      'Almost instantly! In most cases, our automated engine processes the comment and delivers the private message in under 1.5 seconds. This immediate response catches followers right when their interest is at its peak.',
  },
  {
    question: 'Do I need an Instagram Creator or Business account?',
    answer:
      'Yes. Meta requires an Instagram Professional account (Creator or Business) to enable official automation features. Switching from a Personal account to a Creator account is 100% free and takes less than 30 seconds inside your Instagram app settings.',
  },
  {
    question: 'Can I automate multiple keywords on the same reel or post?',
    answer:
      'Yes! You can configure custom keywords for each post or reel. Drop Autopilot performs smart keyword detection, so if a user types "Can you please send me the link?", it automatically detects the keyword "link" and sends the message.',
  },
  {
    question: 'What happens when I reach the Free plan limit?',
    answer:
      'The Free plan covers 1 active campaign and 1,000 DMs per month. Upgrade to Pro anytime for unlimited campaigns and sends.',
  },
];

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
