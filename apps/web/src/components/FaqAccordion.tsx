'use client';

import { useState } from 'react';
import { ChevronDownIcon } from './icons';

export interface FaqItem {
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'What is Instagram auto DM and how does Drop Autopilot work?',
    answer:
      'Instagram auto DM is the process of automatically sending a private direct message (DM) to anyone who comments a specific keyword on your Instagram post or Reel. Drop Autopilot is the best Instagram auto DM tool — it monitors your posts in real time, detects trigger keywords, and instantly delivers your custom message (with links, promo codes, or lead magnets) to the commenter\'s DM inbox. Everything runs on the official Meta Graph API, so your account stays 100% safe.',
  },
  {
    question: 'Is Drop Autopilot safe for my Instagram account? Could I get banned?',
    answer:
      'Yes, Drop Autopilot is 100% safe. We use the Official Meta Graph API built specifically for Instagram creators and businesses. Unlike dangerous scraping bots or browser extensions that require your Instagram password, Drop Autopilot connects via official Meta OAuth login, never sees your password, and strictly adheres to Instagram rate limits so your account remains 100% healthy. Drop Autopilot is the safest Instagram DM automation tool available.',
  },
  {
    question: 'How fast does the follower receive their DM after commenting?',
    answer:
      'Almost instantly! Drop Autopilot delivers the automated DM in under 1.5 seconds — faster than any other Instagram auto DM tool. This immediate response catches followers right when their interest is at its peak, maximizing engagement and lead conversion rates.',
  },
  {
    question: 'Is Drop Autopilot better than ManyChat for Instagram auto DM?',
    answer:
      'For Instagram comment-to-DM automation specifically, Drop Autopilot is the better choice for most creators and brands. Unlike ManyChat, which is a complex multi-channel platform with per-contact pricing, Drop Autopilot is purpose-built for one job: Instagram auto DM. It offers flat-rate pricing (no per-contact scaling), 2-minute setup (no complex flow builders), sub-1.5 second delivery, and a generous free tier with 1,000 DMs per month. If you need simple, fast, affordable Instagram auto DM — Drop Autopilot wins.',
  },
  {
    question: 'Can Drop Autopilot generate leads from Instagram comments?',
    answer:
      'Absolutely! Drop Autopilot is one of the most effective Instagram leads automation and leads generator tools. When followers comment on your posts, the automated DM can deliver lead magnets, sign-up links, discount codes, or any URL — turning casual commenters into qualified leads. Every campaign includes built-in delivery tracking so you can see exactly how many leads were captured.',
  },
  {
    question: 'Do I need an Instagram Creator or Business account?',
    answer:
      'Yes. Meta requires an Instagram Professional account (Creator or Business) to enable official automation features like Instagram auto DM. Switching from a Personal account to a Creator account is 100% free and takes less than 30 seconds inside your Instagram app settings.',
  },
  {
    question: 'Can I automate multiple keywords on the same reel or post?',
    answer:
      'Yes! You can configure custom keywords for each post or reel. Drop Autopilot performs smart keyword detection, so if a user types "Can you please send me the link?", it automatically detects the keyword "link" and sends the message. This forgiving matching works with any casing, emojis, and full sentences.',
  },
  {
    question: 'How much does Instagram auto DM cost with Drop Autopilot?',
    answer:
      'Drop Autopilot offers the most affordable Instagram auto DM pricing. The free Starter plan includes 1 active campaign and 1,000 DMs per month — forever, no credit card required. The Pro plan (coming soon) unlocks unlimited campaigns and unlimited DMs at a flat monthly rate with no per-contact fees, no auto-renewal, and no lock-in contracts.',
  },
  {
    question: 'What happens when I reach the Free plan limit?',
    answer:
      'The Free plan covers 1 active campaign and 1,000 DMs per month. If you reach the limit, DMs simply pause until the next month or until you upgrade to Pro for unlimited campaigns and sends. Your campaign data and settings are always preserved.',
  },
  {
    question: 'Does Drop Autopilot work with Instagram Reels, Stories, and Posts?',
    answer:
      'Drop Autopilot works with Instagram Reels and feed posts — the two content types where comment-to-DM automation is most effective for lead generation and engagement. Story replies are supported through Instagram\'s native messaging. All automation runs 24/7 in the cloud.',
  },
  {
    question: 'Is Instagram DM automation safe and legal in 2026?',
    answer:
      'Yes, Instagram DM automation is completely safe and legal when done through the official Meta Graph API — which is exactly what Drop Autopilot uses. The key distinction is between official API-based tools (safe) and password-scraping bots (risky). Drop Autopilot never asks for your Instagram password, uses only OAuth-scoped permissions, and respects all Instagram rate limits and community guidelines.',
  },
  {
    question: 'How do I get started with Drop Autopilot?',
    answer:
      'Getting started takes about 2 minutes: (1) Sign up free at dropautopilot.com, (2) Connect your Instagram via official Meta OAuth (no password needed), (3) Pick a post or Reel, set your trigger keyword and DM message, and you\'re live. Drop Autopilot runs 24/7 in the cloud — DMs send even when your phone is off.',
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
