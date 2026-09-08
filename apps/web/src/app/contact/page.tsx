import React from 'react';
import Link from 'next/link';
import {
  ArrowLeftIcon,
  MailIcon,
  ShieldCheckIcon,
  CheckCircle2Icon,
  ExternalLinkIcon,
  InstagramIcon,
  InfoIcon,
} from '@/components/icons';
import BrandLogo from '@/components/BrandLogo';

export const metadata = {
  title: 'Contact Us & Business Information — Drop Autopilot',
  description:
    'Official contact, registered business address, support channels, and Consumer Grievance Officer details for Drop Autopilot by Khagaya Automations.',
};

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-surface-50 text-surface-900 py-12 px-4 sm:px-6 lg:px-8 antialiased">
      <div className="max-w-4xl mx-auto space-y-10 animate-fade-in">

        {/* Navigation Bar */}
        <div className="flex items-center justify-between pb-6 border-b border-surface-200/80">
          <BrandLogo size="md" />
          <div className="flex items-center gap-4 text-xs font-semibold text-surface-600">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 hover:text-brand-600 transition-colors"
            >
              <ArrowLeftIcon className="w-3.5 h-3.5" />
              <span>Back to Home</span>
            </Link>
          </div>
        </div>

        {/* Header Title */}
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-xs font-bold text-emerald-800">
            <ShieldCheckIcon className="w-4 h-4 text-emerald-700" />
            <span>Official Business Details &amp; Support Channels</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-surface-900 tracking-tight">
            Contact Us
          </h1>
          <p className="text-sm text-surface-600 max-w-2xl leading-relaxed">
            We are here to assist you. Whether you need technical assistance, have billing inquiries, or wish to reach our data privacy &amp; grievance officer, our team responds promptly.
          </p>
        </div>

        {/* Support Channels Grid */}
        <div className="grid md:grid-cols-2 gap-6">

          {/* Card 1: General & Technical Support */}
          <div className="bg-white rounded-2xl border border-surface-200 p-6 sm:p-8 space-y-4 shadow-card hover:border-brand-300 transition-all">
            <div className="w-10 h-10 rounded-xl bg-brand-50 border border-brand-100 flex items-center justify-center text-brand-600">
              <MailIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-surface-900">Customer Support</h2>
              <p className="text-xs text-surface-500 mt-1">
                Campaign setups, Instagram reconnection, DM delivery questions, or plan upgrades.
              </p>
            </div>
            <div className="pt-2 space-y-2 text-sm">
              <a
                href="mailto:support@dropautopilot.com"
                className="inline-flex items-center gap-2 font-bold text-brand-700 hover:underline break-all"
              >
                <span>support@dropautopilot.com</span>
              </a>
              <p className="text-xs text-surface-500">
                <strong>Response Window:</strong> Within 24 business hours (Monday – Friday, 9:00 AM – 6:00 PM IST)
              </p>
            </div>
          </div>

          {/* Card 2: Consumer Grievance & Privacy Officer */}
          <div className="bg-white rounded-2xl border border-surface-200 p-6 sm:p-8 space-y-4 shadow-card hover:border-brand-300 transition-all">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-700">
              <ShieldCheckIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-surface-900">Consumer Grievance &amp; Privacy</h2>
              <p className="text-xs text-surface-500 mt-1">
                Designated under the Consumer Protection (E-Commerce) Rules, 2020 &amp; IT Rules, 2021.
              </p>
            </div>
            <div className="pt-2 space-y-2 text-sm">
              <a
                href="mailto:privacy@dropautopilot.com"
                className="inline-flex items-center gap-2 font-bold text-emerald-800 hover:underline break-all"
              >
                <span>privacy@dropautopilot.com</span>
              </a>
              <p className="text-xs text-surface-500">
                <strong>Statutory SLA:</strong> Acknowledged within 48 hours; resolved within 30 days.
              </p>
            </div>
          </div>

        </div>

        {/* Business Registration & Entity Details */}
        <div className="glass-card p-6 sm:p-8 space-y-6 text-surface-700 text-sm">
          <div className="border-b border-surface-200 pb-4">
            <h2 className="text-lg font-bold text-surface-900">
              Registered Business Entity Information
            </h2>
            <p className="text-xs text-surface-500 mt-0.5">
              Official commercial registration records for verification and billing audits.
            </p>
          </div>

          <dl className="grid sm:grid-cols-2 gap-y-4 gap-x-6 text-xs">
            <div className="space-y-1">
              <dt className="font-semibold text-surface-500 uppercase tracking-wider">Legal Business Name</dt>
              <dd className="font-bold text-sm text-surface-900">Khagaya Automations</dd>
            </div>

            <div className="space-y-1">
              <dt className="font-semibold text-surface-500 uppercase tracking-wider">Product / Trade Name</dt>
              <dd className="font-bold text-sm text-surface-900">Drop Autopilot</dd>
            </div>

            <div className="space-y-1">
              <dt className="font-semibold text-surface-500 uppercase tracking-wider">Country of Registration</dt>
              <dd className="font-bold text-sm text-surface-900">India</dd>
            </div>

            <div className="space-y-1">
              <dt className="font-semibold text-surface-500 uppercase tracking-wider">Nature of Business</dt>
              <dd className="font-bold text-sm text-surface-900">SaaS / Instagram Comment Automation Software</dd>
            </div>

            <div className="sm:col-span-2 space-y-1 pt-2 border-t border-surface-100">
              <dt className="font-semibold text-surface-500 uppercase tracking-wider">Registered Physical Office Address</dt>
              <dd className="font-semibold text-sm text-surface-800 leading-relaxed">
                Medipally, Jagitial, Telangana 505453, India
              </dd>
            </div>

            <div className="sm:col-span-2 space-y-1 pt-2 border-t border-surface-100">
              <dt className="font-semibold text-surface-500 uppercase tracking-wider">Official Domain &amp; Web Property</dt>
              <dd className="font-semibold text-sm text-surface-800">
                https://dropautopilot.com
              </dd>
            </div>
          </dl>
        </div>

        {/* Self-Serve Actions Card */}
        <div className="rounded-2xl border border-surface-200 bg-white p-6 space-y-3 shadow-card">
          <div className="flex items-center gap-2">
            <InfoIcon className="w-4 h-4 text-brand-600 shrink-0" />
            <h3 className="text-sm font-bold text-surface-900">Looking for immediate account actions?</h3>
          </div>
          <div className="grid sm:grid-cols-2 gap-4 pt-1 text-xs text-surface-600">
            <div className="p-3 rounded-xl bg-surface-50 border border-surface-200/70 space-y-1">
              <p className="font-bold text-surface-900">Revoke Instagram Access:</p>
              <p>You can disconnect your Instagram account anytime with one click in your Creator Studio settings or via Instagram App Settings.</p>
            </div>
            <div className="p-3 rounded-xl bg-surface-50 border border-surface-200/70 space-y-1">
              <p className="font-bold text-surface-900">User Data Deletion:</p>
              <p>
                Submit and track automated GDPR/CCPA data purge requests on our{' '}
                <Link href="/data-deletion" className="text-brand-600 font-semibold underline">
                  Data Deletion Tracker
                </Link>.
              </p>
            </div>
          </div>
        </div>

        {/* Meta Trademark & Non-Affiliation Disclaimer */}
        <div className="rounded-2xl border border-surface-200/80 bg-surface-100/60 p-5 space-y-2 text-xs text-surface-500 leading-relaxed">
          <p className="font-bold text-surface-700 uppercase tracking-wider text-[10px]">Independent Third-Party Integration Disclaimer</p>
          <p>
            Drop Autopilot is an independent software product owned, developed, and operated by Khagaya Automations. Drop Autopilot is not affiliated with, sponsored, endorsed, or certified by Instagram, Meta Platforms, Inc., or any of their affiliates. Drop Autopilot operates exclusively through the official, permission-scoped Meta Graph API adhering to all Meta Platform Terms and Instagram Community Guidelines. Instagram and Meta are registered trademarks of Meta Platforms, Inc.
          </p>
        </div>

        {/* Footer Navigation */}
        <div className="text-center text-xs text-surface-400 pb-8 space-y-3">
          <div className="space-x-4">
            <span>© {new Date().getFullYear()} Drop Autopilot by Khagaya Automations. All rights reserved.</span>
            <Link href="/" className="hover:text-surface-700 underline">Home</Link>
            <Link href="/privacy" className="hover:text-surface-700 underline">Privacy</Link>
            <Link href="/terms" className="hover:text-surface-700 underline">Terms</Link>
            <Link href="/data-deletion" className="hover:text-surface-700 underline">Data Deletion</Link>
          </div>
        </div>

      </div>
    </div>
  );
}
