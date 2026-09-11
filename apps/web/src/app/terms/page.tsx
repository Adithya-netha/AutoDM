import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowLeftIcon } from '../../components/icons';
import BrandLogo from '../../components/BrandLogo';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description:
    'Terms of Service for Drop Autopilot — the #1 Instagram auto DM and comment-to-DM automation tool. Review our acceptable use policy, payment terms, and Meta API compliance.',
};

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
          {/* 1. Overview */}
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-surface-900">1. What Drop Autopilot Does</h2>
            <p className="text-surface-600 leading-relaxed">
              Drop Autopilot is an Instagram comment-to-DM automation software product owned, developed, and operated by <strong>Khagaya Automations</strong> (&quot;Company&quot;, &quot;we&quot;, &quot;us&quot;, or &quot;our&quot;). Drop Autopilot helps creators, businesses, and brands automate private direct message (DM) delivery
              when followers comment on their Instagram posts or reels. You select your post, set a trigger keyword,
              and write your reply message. When someone comments with that keyword, our platform automatically sends
              your designated message directly to their inbox.
            </p>
          </section>

          {/* 2. Account Connection */}
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-surface-900">2. Account Connection &amp; Authorization</h2>
            <ul className="space-y-2 list-disc pl-5 text-surface-600">
              <li>
                <strong>Official Login:</strong> You connect your account securely through official Instagram authorization.
                We never see, ask for, or store your Instagram password.
              </li>
              <li>
                <strong>Scoped Access:</strong> You authorize Drop Autopilot strictly to view comments on your posts and send
                direct messages in response to those comments according to the campaigns you configure.
              </li>
              <li>
                <strong>Full Control:</strong> You can disconnect your Instagram account or revoke access at any time directly
                from your dashboard or through your Instagram account settings.
              </li>
            </ul>
          </section>

          {/* 3. Messaging Rules */}
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-surface-900">3. Messaging Rules &amp; Delivery</h2>
            <ul className="space-y-2 list-disc pl-5 text-surface-600">
              <li>
                Messages are delivered only when a follower comments on your selected post with your active trigger keyword.
              </li>
              <li>
                Automated messaging follows official Instagram platform standards to protect your account reputation and deliverability.
              </li>
              <li>
                Delivery pacing and safety limits are applied automatically to prevent spam-like activity and keep your account healthy.
              </li>
              <li>
                Conversations continue normally inside your native Instagram inbox so you can chat directly with your followers whenever you want.
              </li>
            </ul>
          </section>

          {/* 4. Acceptable Use */}
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-surface-900">4. Acceptable Use Policy</h2>
            <ul className="space-y-2 list-disc pl-5 text-surface-600">
              <li>
                You agree to use Drop Autopilot only for legitimate marketing, customer service, and engagement purposes.
              </li>
              <li>
                Spam, deceptive content, malicious links, phishing, harassment, and prohibited materials are strictly forbidden.
              </li>
              <li>
                You may only connect accounts that you own or are legally authorized to manage on behalf of a brand or client.
              </li>
              <li>
                You remain responsible for complying with Instagram&apos;s Community Guidelines and Terms of Use at all times.
              </li>
            </ul>
          </section>

          {/* 5. Plans & Payments */}
          <section className="space-y-4">
            <h2 className="text-lg font-bold text-surface-900">5. Plans &amp; Manual Payments (No Auto-Renewal)</h2>
            <div className="space-y-3 text-surface-600">
              <p>
                <strong>Duration-Based Access:</strong> Drop Autopilot offers paid Pro access on a fixed-duration basis
                (such as 1 month or 1 year of access).
              </p>
              <p>
                <strong>Manual Payments Only (No Recurring Subscriptions):</strong> All purchases are one-time payments.
                We do <strong>not</strong> operate a recurring subscription model and do <strong>not</strong> automatically debit your card
                or account. When your purchased access period ends, your account simply returns to the free Starter tier unless
                you choose to manually buy an additional period.
              </p>
              <p>
                <strong>Transparent Pricing &amp; Taxes:</strong> Prices are displayed clearly at checkout prior to purchase.
                Total amounts charged include all applicable taxes unless stated otherwise at the time of purchase.
              </p>
              <p>
                <strong>Secure Payment Processing:</strong> Payments are processed through secure, industry-standard online payment
                gateways. We do not store your full card details or banking credentials on our servers.
              </p>
            </div>
          </section>

          {/* 6. Refund Policy */}
          <section className="space-y-4">
            <h2 className="text-lg font-bold text-surface-900">6. Cancellation &amp; Refund Policy</h2>
            <div className="space-y-3 text-surface-600">
              <p>
                <strong>All Sales Are Final:</strong> Because Drop Autopilot is a digital service that provides immediate access
                to automated features, computing capacity, and messaging delivery, all purchases are final and non-refundable.
                We do not offer refunds, money-back guarantees, or credits for partially used time.
              </p>
              <p>
                <strong>Free Tier to Test First:</strong> We provide a free Starter tier so you can test keyword automation on your
                posts and evaluate the service thoroughly before making any purchase.
              </p>
              <p>
                <strong>Duplicate Charges:</strong> In the rare event of a verified technical error resulting in a duplicate deduction
                for the same purchase, please contact our support team with your transaction receipt so we can investigate and assist you.
              </p>
            </div>
          </section>

          {/* 7. Privacy & Data */}
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-surface-900">7. Data Protection &amp; Deletion</h2>
            <p className="text-surface-600 leading-relaxed">
              We treat your data with care. Full details on how we handle information are provided in our{' '}
              <Link href="/privacy" className="text-brand-600 font-semibold hover:underline">
                Privacy Policy
              </Link>
              . You can disconnect your account at any time, or submit and check a data deletion request on our{' '}
              <Link href="/data-deletion" className="text-brand-600 font-semibold hover:underline">
                Data Deletion Status
              </Link>{' '}
              page.
            </p>
          </section>

          {/* 8. Contact & Support */}
          <section className="space-y-4">
            <h2 className="text-lg font-bold text-surface-900">8. Customer Support &amp; Grievance Redressal</h2>
            <div className="space-y-2 text-surface-600">
              <p>
                If you have questions regarding these terms, your account, billing, or consumer grievances:
              </p>
              <ul className="space-y-1.5 list-disc pl-5">
                <li>
                  <strong>Support Email:</strong>{' '}
                  <a href="mailto:support@dropautopilot.com" className="text-brand-600 font-semibold hover:underline">
                    support@dropautopilot.com
                  </a>
                </li>
                <li>
                  <strong>Privacy &amp; Compliance:</strong>{' '}
                  <a href="mailto:privacy@dropautopilot.com" className="text-brand-600 font-semibold hover:underline">
                    privacy@dropautopilot.com
                  </a>
                </li>
                <li><strong>Support Hours:</strong> Monday – Friday, 9:00 AM – 6:00 PM IST (Response time: 24–48 hours)</li>
              </ul>
              <div className="pt-3 text-xs border-t border-surface-100 space-y-1 text-surface-500">
                <p><strong>Legal Entity:</strong> Khagaya Automations (Operating &quot;Drop Autopilot&quot;)</p>
                <p><strong>Registered Address:</strong> Medipally, Jagitial, Telangana 505453, India</p>
                <p><strong>Grievance Redressal:</strong> Acknowledged within 48 hours; addressed within 30 days under the Information Technology Rules, 2021.</p>
              </div>
            </div>
          </section>

          {/* 9. Meta Platform Terms & Independent Service */}
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-surface-900">9. Independent Service &amp; Meta Platform Compliance</h2>
            <p className="text-surface-600 leading-relaxed">
              Drop Autopilot is an independent software product developed and operated by Khagaya Automations. It is not affiliated with, sponsored, endorsed, or certified by Instagram, Meta Platforms, Inc., or any of their affiliates. Drop Autopilot connects to Instagram exclusively through official, permission-based Meta Graph APIs. Your use of the service is also subject to the <a href="https://developers.facebook.com/terms/" target="_blank" rel="noreferrer noopener" className="text-brand-600 font-semibold underline">Meta Platform Terms</a> and <a href="https://help.instagram.com/477434105621119" target="_blank" rel="noreferrer noopener" className="text-brand-600 font-semibold underline">Instagram Community Guidelines</a>.
            </p>
          </section>

          {/* 10. Governing Law & Dispute Resolution */}
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-surface-900">10. Governing Law &amp; Jurisdiction</h2>
            <p className="text-surface-600 leading-relaxed">
              These Terms and your use of Drop Autopilot are governed by and construed in accordance with the laws of <strong>India</strong>. To the extent permitted by applicable law, competent courts located in <strong>Telangana, India</strong> shall have jurisdiction over any disputes arising out of or relating to these Terms or the service.
            </p>
            <p className="text-surface-600 leading-relaxed">
              Nothing in these Terms limits or excludes any statutory right or remedy available to consumers under the <strong>Consumer Protection Act, 2019</strong> or applicable consumer-protection regulations. Before initiating any formal legal proceedings, we encourage users to contact our support team at <a href="mailto:support@dropautopilot.com" className="text-brand-600 font-semibold underline">support@dropautopilot.com</a> to seek an informal and prompt resolution.
            </p>
          </section>
        </div>

        <div className="text-center text-xs text-surface-400 pb-8 space-y-3">
          <p className="max-w-2xl mx-auto text-[11px] text-surface-400 leading-relaxed">
            Drop Autopilot is an independent software product operated by Khagaya Automations and is not affiliated with, sponsored, endorsed, or certified by Instagram or Meta Platforms, Inc. Instagram and Meta are registered trademarks of Meta Platforms, Inc.
          </p>
          <div className="space-x-4">
            <span>© {new Date().getFullYear()} Drop Autopilot by Khagaya Automations. All rights reserved.</span>
            <Link href="/privacy" className="hover:text-surface-700 underline">Privacy</Link>
            <Link href="/data-deletion" className="hover:text-surface-700 underline">Data Deletion</Link>
            <Link href="/contact" className="hover:text-surface-700 underline">Contact</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
