import React from 'react';
import Link from 'next/link';
import { SparklesIcon, ShieldCheckIcon, ArrowLeftIcon, ExternalLinkIcon } from '../../components/icons';

export default function PrivacyPolicy() {
  return (
    <div className="min-h-screen bg-surface-50 text-surface-900 py-12 px-4 sm:px-6 lg:px-8 antialiased">
      <div className="max-w-3xl mx-auto space-y-8 animate-fade-in">

        {/* Navigation Bar */}
        <div className="flex items-center justify-between pb-6 border-b border-surface-200/80">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-brand-gradient flex items-center justify-center shadow-brand-md text-white">
              <SparklesIcon className="w-4 h-4" />
            </div>
            <span className="text-lg font-extrabold text-surface-900 tracking-tight">AutoDM</span>
          </Link>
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
            <ShieldCheckIcon className="w-4 h-4 text-emerald-600" />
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

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-surface-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-brand-50 text-brand-600 text-xs font-bold flex items-center justify-center">6</span>
              Third-Party Services
            </h2>
            <p className="text-surface-600 leading-relaxed">
              Our service operates on the official Meta Graph API. By utilizing Drop Autopilot, you are also bound by Meta Platforms, Inc. Terms of Service and Privacy Guidelines.
            </p>
          </section>

          <section className="space-y-3 pt-2 border-t border-surface-100">
            <h2 className="text-lg font-bold text-surface-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-brand-50 text-brand-600 text-xs font-bold flex items-center justify-center">7</span>
              Contact Support
            </h2>
            <p className="text-surface-600 leading-relaxed">
              If you have inquiries regarding privacy practices or require immediate data removal, contact our data protection team at{' '}
              <a href="mailto:privacy@dropautopilot.com" className="text-brand-600 font-semibold hover:underline">
                privacy@dropautopilot.com
              </a>.
            </p>
          </section>
        </div>

        {/* Footer */}
        <div className="text-center text-xs text-surface-400 pb-8">
          © {new Date().getFullYear()} Drop Autopilot Inc. All rights reserved.
        </div>
      </div>
    </div>
  );
}
