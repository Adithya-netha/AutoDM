import React from 'react';
import Link from 'next/link';
import { ShieldCheckIcon, ArrowLeftIcon, ExternalLinkIcon } from '../../components/icons';
import BrandLogo from '../../components/BrandLogo';

export default function PrivacyPolicy() {
  return (
    <div className="min-h-screen bg-surface-50 text-surface-900 py-12 px-4 sm:px-6 lg:px-8 antialiased">
      <div className="max-w-3xl mx-auto space-y-8 animate-fade-in">

        {/* Navigation Bar */}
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

        {/* Header Title */}
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-xs font-bold text-emerald-700">
            <ShieldCheckIcon className="w-4 h-4 text-emerald-700" />
            <span>Meta Graph API Compliant Policy</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-surface-900 tracking-tight">
            Privacy Policy
          </h1>
          <p className="text-xs text-surface-500 font-medium">
            Last updated: September 2026 · Official Meta Developer Platform Terms Adherent
          </p>
        </div>

        {/* Content Card */}
        <div className="glass-card p-8 sm:p-10 space-y-8 text-surface-700 leading-relaxed text-sm">
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-surface-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-brand-50 text-brand-600 text-xs font-bold flex items-center justify-center">1</span>
              Introduction
            </h2>
            <p className="text-surface-600 leading-relaxed">
              Welcome to Drop Autopilot (&quot;we,&quot; &quot;our,&quot; or &quot;us&quot;). We are deeply committed to protecting your personal information and your right to privacy. This Privacy Policy explains how we collect, use, process, and safeguard your data when you visit our website and use our Instagram comment automation platform.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-surface-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-brand-50 text-brand-600 text-xs font-bold flex items-center justify-center">2</span>
              Information We Collect
            </h2>
            <p className="text-surface-600 leading-relaxed">
              When you use Drop Autopilot, we collect minimal information strictly required to operate the service:
            </p>
            <ul className="space-y-2.5 list-disc pl-5 text-surface-600">
              <li><strong>Account Information:</strong> Your email address and basic profile credentials when you create an account.</li>
              <li><strong>Meta/Instagram Data:</strong> We connect to your Meta Business account via official OAuth 2.0 to automate comments and Direct Messages on your behalf. We access only authorized permissions: public posts, reels, incoming comment webhooks, and private replies. We NEVER see or store your Instagram password.</li>
              <li><strong>Automation Telemetry:</strong> Metrics on comments processed, DMs delivered, and campaign status logs to display in your Creator Studio.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-surface-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-brand-50 text-brand-600 text-xs font-bold flex items-center justify-center">2b</span>
              Instagram Permissions We Request
            </h2>
            <p className="text-surface-600 leading-relaxed">
              We use Business Login for Instagram and request only the three permissions
              strictly required for comment-to-DM automation. We never request posting,
              insights, or ads permissions.
            </p>
            <ul className="space-y-2.5 list-disc pl-5 text-surface-600">
              <li><strong>instagram_business_basic:</strong> Resolves your Instagram Business/Creator ID and username and lists your own posts/reels so you can pick a campaign post in Creator Studio.</li>
              <li><strong>instagram_business_manage_comments:</strong> Receives comment webhooks on your media and reads comment text to match the trigger keyword you configured (e.g. LINK).</li>
              <li><strong>instagram_business_manage_messages:</strong> Sends exactly one private-reply DM per matching comment via the official API, within 7 days of the comment. Follow-up messages are only sent if the recipient replies first, within the 24-hour messaging window.</li>
            </ul>
            <p className="text-surface-600 leading-relaxed">
              Human follow-up happens natively in your Instagram app inbox — we do not
              operate a separate bot inbox. After our single automated private reply,
              you continue any conversation 1:1 in Instagram within Meta&apos;s
              platform windows. This is our Human Agent escalation path.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-surface-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-brand-50 text-brand-600 text-xs font-bold flex items-center justify-center">3</span>
              How We Use Your Information
            </h2>
            <p className="text-surface-600 leading-relaxed">
              We process your data strictly to provide and maintain the automation engine:
            </p>
            <ul className="space-y-2 list-disc pl-5 text-surface-600">
              <li>To listen to comment webhooks matching your designated keywords and dispatch instant private DMs.</li>
              <li>To authenticate your session securely in the Creator Studio.</li>
              <li>To prevent rate-limit violations and protect your Instagram account standing.</li>
              <li>To comply fully with Meta’s Platform Terms and Developer Policies.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-surface-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-brand-50 text-brand-600 text-xs font-bold flex items-center justify-center">4</span>
              Zero Data Selling
            </h2>
            <p className="text-surface-600 leading-relaxed">
              We never sell, rent, monetize, or trade your personal or Instagram audience data to third parties. Data is processed exclusively to deliver your requested automations.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-bold text-surface-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-brand-50 text-brand-600 text-xs font-bold flex items-center justify-center">5</span>
              Data Retention &amp; Instant Deletion
            </h2>
            <p className="text-surface-600 leading-relaxed">
              You retain total control over your data. Disconnecting your Instagram account or deleting a campaign permanently purges the stored access tokens and associated automation logs.
            </p>
            <ul className="space-y-2 list-disc pl-5 text-surface-600">
              <li><strong>Instagram access tokens:</strong> stored server-side only, deleted immediately on Disconnect, app removal, or data-deletion request.</li>
              <li><strong>Campaigns &amp; reply templates:</strong> deleted when you delete the campaign or disconnect; never retained after account deletion.</li>
              <li><strong>Comment/DM delivery logs:</strong> operational records kept up to 90 days for abuse prevention and billing reconciliation, then purged.</li>
            </ul>

            <div className="p-4 rounded-2xl bg-surface-50 border border-surface-200/80 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-surface-900">
                Meta Data Deletion Callback Support
              </h3>
              <p className="text-xs text-surface-600 leading-relaxed">
                If you remove Drop Autopilot via Instagram Settings (<span className="font-semibold text-surface-800">Settings → Security → Apps and Websites</span>), Instagram forwards an automated GDPR/CCPA deletion request to us. You can track the status of any deletion request anytime using our tracker:
              </p>
              <div className="pt-1">
                <Link
                  href="/data-deletion"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-600 hover:text-brand-700 transition-colors"
                >
                  <span>Check Meta Data Deletion Status</span>
                  <ExternalLinkIcon className="w-3 h-3" />
                </Link>
              </div>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-bold text-surface-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-brand-50 text-brand-600 text-xs font-bold flex items-center justify-center">6</span>
              Subprocessors &amp; Third-Party Providers
            </h2>
            <p className="text-surface-600 leading-relaxed">
              We work with trusted third-party service providers to deliver database hosting, authentication, payment processing, and messaging infrastructure. Each subprocessor is evaluated for stringent data privacy and security standards:
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border border-surface-200 rounded-xl overflow-hidden">
                <thead className="bg-surface-100/75 text-surface-900 font-bold border-b border-surface-200">
                  <tr>
                    <th className="p-3">Service Provider</th>
                    <th className="p-3">Purpose</th>
                    <th className="p-3">Data Processed</th>
                    <th className="p-3">Compliance &amp; Security</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-200 text-surface-600">
                  <tr>
                    <td className="p-3 font-semibold text-surface-900">Meta Platforms, Inc.</td>
                    <td className="p-3">Instagram Graph API integration, webhook ingestion &amp; DM dispatch</td>
                    <td className="p-3">Instagram Business Account ID, comment triggers, automated DM replies</td>
                    <td className="p-3">SOC 2 / ISO 27001, Meta Platform Terms Adherent</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-surface-900">Supabase, Inc.</td>
                    <td className="p-3">Cloud PostgreSQL database &amp; session authentication</td>
                    <td className="p-3">User email, hashed passwords, encrypted tokens, campaign rules</td>
                    <td className="p-3">SOC 2 Type II, Encryption at Rest (AES-256)</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-surface-900">Cashfree Payments India Pvt. Ltd.</td>
                    <td className="p-3">Payment processing for Indian subscriptions (UPI, Cards, Netbanking)</td>
                    <td className="p-3">Customer ID, order ID, transaction status, billing amount</td>
                    <td className="p-3">PCI-DSS Level 1, RBI Authorized Entity</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-surface-900">Resend, Inc.</td>
                    <td className="p-3">Transactional email delivery (email verification, password reset)</td>
                    <td className="p-3">User email address</td>
                    <td className="p-3">SOC 2 Type II, TLS 1.3 Encryption</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-xs text-surface-500 leading-relaxed">
              <strong>Data Retention:</strong> Database backups are retained on a rolling 7-day window. In-memory Redis queues enforce strict 24-hour TTL limits on rate-limiting throttles and flush completed job records automatically. Access tokens are deleted permanently the moment an account disconnects.
            </p>
          </section>

          <section className="space-y-3 pt-2 border-t border-surface-100">
            <h2 className="text-lg font-bold text-surface-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-brand-50 text-brand-600 text-xs font-bold flex items-center justify-center">7</span>
              Contact &amp; Data Protection Officer
            </h2>
            <div className="space-y-2 text-surface-600">
              <p>
                If you have inquiries regarding privacy practices, wish to exercise your rights under GDPR/CCPA, or require immediate data removal:
              </p>
              <ul className="space-y-1 list-disc pl-5">
                <li><strong>Privacy Team:</strong> <a href="mailto:privacy@dropautopilot.com" className="text-brand-600 font-semibold hover:underline">privacy@dropautopilot.com</a></li>
                <li><strong>Data Protection Officer:</strong> Adithya Netha (<a href="mailto:privacy@dropautopilot.com" className="text-brand-600 font-semibold hover:underline">privacy@dropautopilot.com</a>)</li>
                <li><strong>Entity Address:</strong> AutoDM / Drop Autopilot Technologies, Hyderabad, Telangana, India - 500081</li>
              </ul>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="text-center text-xs text-surface-400 pb-8 space-x-4">
          <span>© {new Date().getFullYear()} Drop Autopilot Inc. All rights reserved.</span>
          <Link href="/terms" className="hover:text-surface-700 underline">Terms</Link>
          <Link href="/data-deletion" className="hover:text-surface-700 underline">Data Deletion</Link>
        </div>
      </div>
    </div>
  );
}
