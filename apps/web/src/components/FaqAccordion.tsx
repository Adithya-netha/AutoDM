'use client';

import { useState } from 'react';
import { ChevronDownIcon } from './icons';

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'Is AutoDM safe for my Instagram account? Could I get banned?',
    answer:
      'Yes, AutoDM is 100% safe. We use the Official Meta Graph API built specifically for Instagram creators and businesses. Unlike dangerous scraping bots or browser extensions that require your Instagram password, AutoDM connects via official Meta login, never sees your password, and strictly adheres to Instagram rate limits so your account remains 100% healthy.',
  },
  {
    question: 'How fast does the follower receive their DM after commenting?',
    answer:
      'Almost instantly! In most cases, our automated engine processes the comment and delivers the private message in under 2 seconds. This immediate response catches followers right when their interest is at its peak.',
  },
  {
    question: 'Do I need an Instagram Creator or Business account?',
    answer:
      'Yes. Meta requires an Instagram Professional account (Creator or Business) to enable official automation features. Switching from a Personal account to a Creator account is 100% free and takes less than 30 seconds inside your Instagram app settings.',
  },
  {
    question: 'Can I automate multiple keywords on the same reel or post?',
    answer:
      'Yes! You can configure custom keywords for each post or reel. AutoDM performs smart keyword detection, so if a user types "Can you please send me the link?", it automatically detects the keyword "link" and sends the message.',
  },
  {
    question: 'What happens when I reach the Free plan limit?',
    answer:
      'On the Free plan, you can run 1 active campaign and send up to 100 automated DMs each month. If you need more campaigns or unlimited sends, you can upgrade to AutoDM Pro for just $9/month anytime.',
  },
];

export default function FaqAccordion() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="space-y-3">
      {FAQ_ITEMS.map((faq, i) => {
        const isOpen = openIndex === i;
        return (
          <div
            key={i}
            className={`rounded-xl border overflow-hidden transition-all duration-300 backdrop-blur-md ${
              isOpen
                ? 'border-white/20 bg-white/10 shadow-[0_0_15px_rgba(255,255,255,0.05)]'
                : 'border-white/5 bg-white/5 hover:bg-white/10 hover:border-white/10'
            }`}
          >
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? null : i)}
              className="w-full p-5 flex items-center justify-between gap-4 text-left"
            >
              <span className={`font-medium text-sm transition-colors ${isOpen ? 'text-white' : 'text-slate-300'}`}>
                {faq.question}
              </span>
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-all duration-300 ${
                isOpen ? 'bg-white/10 rotate-180' : 'bg-white/5'
              }`}>
                <ChevronDownIcon className={`w-4 h-4 transition-colors ${isOpen ? 'text-white' : 'text-slate-400'}`} />
              </div>
            </button>

            <div className={`faq-answer ${isOpen ? 'faq-open' : ''}`}>
              <div className="px-5 pb-5 text-sm text-slate-300 leading-relaxed border-t border-white/5 pt-4">
                {faq.answer}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
