import React from 'react';
import Link from 'next/link';
import { ArrowLeftIcon } from '../../components/icons';
import BrandLogo from '../../components/BrandLogo';

export default function TermsOfService() {
  return (
    <div className="min-h-screen bg-surface-50 text-surface-900 py-12 px-4 sm:px-6 lg:px-8 antialiased">
      <div className="max-w-3xl mx-auto space-y-8 animate-fade-in">

        <div className="flex items-center justify-between pb-6 border-b border-surface-200/80">
          <BrandLogo size="md" />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-surface-600 hover:text-brand-600 transition-colors"
          >
            <ArrowLeftIcon className="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </Link>
        </div>

        <div className="space-y-3">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-surface-900 tracking-tight">
            Terms of Service
          </h1>
          <p className="text-xs text-surface-500 font-medium">
            Last updated: September 2026
          </p>
        </div>

        <div className="glass-card p-8 sm:p-10 space-y-8 text-surface-700 leading-relaxed text-sm">
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-surface-900">1. What Drop Autopilot does</h2>
            <p className="text-surface-600 leading-relaxed">
              Drop Autopilot automates Instagram comment-to-DM delivery for Instagram
              Business and Creator accounts via the official Meta Graph API. You pick
              one of your own posts or reels, set a trigger keyword and reply template,
              and we send a single private DM to commenters who use the keyword.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-surface-900">2. Instagram authorization &amp; automation consent</h2>
            <ul className="space-y-2 list-disc pl-5 text-surface-600">
              <li>You connect via Business Login for Instagram (OAuth). We never see or store your Instagram password.</li>
              <li>You grant <span className="font-mono text-xs">instagram_business_basic</span>, <span className="font-mono text-xs">instagram_business_manage_comments</span>, and <span className="font-mono text-xs">instagram_business_manage_messages</span> — the minimum scopes for this use case.</li>
              <li>You consent to automated private replies being sent from your account when your campaign conditions match.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-surface-900">3. Platform messaging limits</h2>
            <ul className="space-y-2 list-disc pl-5 text-surface-600">
              <li>At most one private-reply DM per comment, sent within 7 days of the comment (during live broadcasts only, for Live comments).</li>
              <li>Follow-up messages only if the recipient replies first, within Meta&apos;s 24-hour messaging window.</li>
              <li>We throttle delivery (600 DMs per account per hour, one DM per commenter per 24 hours) to protect your account standing.</li>
              <li>Human follow-up happens natively in your Instagram inbox — our Human Agent escalation path. We do not run a separate bot inbox.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-surface-900">4. Acceptable use</h2>
            <ul className="space-y-2 list-disc pl-5 text-surface-600">
              <li>No spam, misleading links, or prohibited content. You are responsible for your keywords, messages, and linked destinations.</li>
              <li>Only automate accounts you own or are authorized to manage. Misuse may lead to suspension and Meta enforcement against your IG account.</li>
              <li>You must comply with Meta Platform Terms and Instagram Community Guidelines at all times.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-surface-900">5. Billing &amp; cancellation</h2>
            <p className="text-surface-600 leading-relaxed">
              Paid plans are billed per the pricing shown at checkout and renew until
              cancelled. Cancel anytime from your dashboard; access continues until the
              end of the paid period. See your Creator Studio for current limits.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-surface-900">6. Data &amp; deletion</h2>
            <p className="text-surface-600 leading-relaxed">
              How we handle Instagram data is described in our{' '}
              <Link href="/privacy" className="text-brand-600 font-semibold hover:underline">
                Privacy Policy
              </Link>
              . You can wipe connection data instantly via Disconnect in your dashboard,
              via Instagram Settings → Accounts Center → Apps and Websites, or by
              tracking a request at{' '}
              <Link href="/data-deletion" className="text-brand-600 font-semibold hover:underline">
                Data Deletion
              </Link>
              . Contact{' '}
              <a href="mailto:privacy@dropautopilot.com" className="text-brand-600 font-semibold hover:underline">
                privacy@dropautopilot.com
              </a>{' '}
              for help.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-surface-900">7. Contact</h2>
            <p className="text-surface-600 leading-relaxed">
              Support:{' '}
              <a href="mailto:support@dropautopilot.com" className="text-brand-600 font-semibold hover:underline">
                support@dropautopilot.com
              </a>
              . Privacy:{' '}
              <a href="mailto:privacy@dropautopilot.com" className="text-brand-600 font-semibold hover:underline">
                privacy@dropautopilot.com
              </a>
              .
            </p>
          </section>
        </div>

        <div className="text-center text-xs text-surface-400 pb-8 space-x-4">
          <span>© {new Date().getFullYear()} Drop Autopilot. All rights reserved.</span>
          <Link href="/privacy" className="hover:text-surface-700 underline">Privacy</Link>
          <Link href="/data-deletion" className="hover:text-surface-700 underline">Data Deletion</Link>
        </div>
      </div>
    </div>
  );
}
