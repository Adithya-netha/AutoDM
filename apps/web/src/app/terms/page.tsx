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

          <section className="space-y-4">
            <h2 className="text-lg font-bold text-surface-900">5. Billing, Pricing &amp; Cancellation</h2>
            <div className="space-y-3 text-surface-600">
              <p>
                <strong>Pricing &amp; Taxes:</strong> AutoDM (Drop Autopilot) offers subscription plans
                billed in Indian Rupees (INR) for Indian customers via Cashfree Payments, and United States
                Dollars (USD) for international customers. Prices displayed at checkout are inclusive of
                applicable taxes unless explicitly noted.
              </p>
              <p>
                <strong>Subscription &amp; Auto-Renewal:</strong> Paid subscriptions are billed on a recurring basis
                (monthly or annually) depending on your selection. Subscriptions automatically renew at the end of each billing cycle
                unless cancelled prior to the renewal date.
              </p>
              <p>
                <strong>Cancellation:</strong> You may cancel your subscription at any time directly through your
                account dashboard. Upon cancellation, your access to paid features will continue until the end of your
                current billing period, with no subsequent charges.
              </p>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-bold text-surface-900">6. Refund Policy (Cashfree &amp; Online Payments)</h2>
            <div className="space-y-3 text-surface-600">
              <p>
                We stand behind the quality of AutoDM. Our refund terms are as follows:
              </p>
              <ul className="space-y-2 list-disc pl-5">
                <li>
                  <strong>7-Day Money-Back Guarantee:</strong> If you are a first-time subscriber and are unsatisfied
                  with the service, you may request a full refund within 7 calendar days of your initial purchase by emailing{' '}
                  <a href="mailto:support@dropautopilot.com" className="text-brand-600 font-semibold hover:underline">
                    support@dropautopilot.com
                  </a>.
                </li>
                <li>
                  <strong>Processing Timeline:</strong> Approved refunds are credited back to the original payment source
                  (UPI, Credit/Debit Card, or Netbanking via Cashfree) within <strong>5 to 7 business days</strong> from
                  the date of approval.
                </li>
                <li>
                  <strong>Technical Failures / Double Deductions:</strong> If an account is debited twice for the same billing
                  period due to a payment gateway timeout or technical failure, the duplicate charge will be refunded
                  automatically or upon receiving proof of transaction within 24 hours.
                </li>
                <li>
                  <strong>Abuse Prevention:</strong> Accounts terminated due to violations of our Acceptable Use Policy
                  (spamming, harassment, or violating Meta Platform Policies) are not eligible for refunds.
                </li>
              </ul>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-surface-900">7. Data Protection &amp; Deletion</h2>
            <p className="text-surface-600 leading-relaxed">
              How we process, store, and protect Instagram data is governed by our{' '}
              <Link href="/privacy" className="text-brand-600 font-semibold hover:underline">
                Privacy Policy
              </Link>
              . You can revoke permissions instantly via the Disconnect button in your dashboard,
              through Instagram Settings → Accounts Center → Apps and Websites, or by tracking a deletion request at{' '}
              <Link href="/data-deletion" className="text-brand-600 font-semibold hover:underline">
                Data Deletion Status
              </Link>
              .
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-bold text-surface-900">8. Customer Support &amp; Grievance Redressal</h2>
            <div className="space-y-2 text-surface-600">
              <p>
                For customer support, billing inquiries, or technical assistance:
              </p>
              <ul className="space-y-1 list-disc pl-5">
                <li><strong>Customer Support Email:</strong> <a href="mailto:support@dropautopilot.com" className="text-brand-600 font-semibold hover:underline">support@dropautopilot.com</a></li>
                <li><strong>Privacy &amp; Compliance Email:</strong> <a href="mailto:privacy@dropautopilot.com" className="text-brand-600 font-semibold hover:underline">privacy@dropautopilot.com</a></li>
                <li><strong>Support Hours:</strong> Monday – Friday, 9:00 AM – 6:00 PM IST (Response SLA: 24–48 hours)</li>
              </ul>
              <div className="pt-2 text-xs border-t border-surface-100 space-y-1 text-surface-500">
                <p><strong>Operating Entity:</strong> AutoDM / Drop Autopilot Technologies</p>
                <p><strong>Grievance Officer:</strong> Adithya Netha, Grievance Officer, Drop Autopilot Technologies</p>
                <p><strong>Registered Address:</strong> Hyderabad, Telangana, India - 500081</p>
              </div>
            </div>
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
