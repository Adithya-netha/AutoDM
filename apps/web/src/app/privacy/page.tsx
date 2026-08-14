import React from "react";

export default function PrivacyPolicy() {
  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto bg-white p-8 rounded-lg shadow-sm border border-gray-100">
        <h1 className="text-3xl font-bold mb-6 text-gray-900">Privacy Policy</h1>
        
        <p className="mb-4 text-gray-600">
          Last updated: {new Date().toLocaleDateString()}
        </p>

        <section className="mb-8">
          <h2 className="text-2xl font-semibold mb-4 text-gray-800">1. Introduction</h2>
          <p className="text-gray-600 mb-4">
            Welcome to AutoDM ("we," "our," or "us"). We are committed to protecting your personal information and your right to privacy. 
            This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you visit our website 
            and use our Instagram automation services.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-2xl font-semibold mb-4 text-gray-800">2. Information We Collect</h2>
          <p className="text-gray-600 mb-4">
            When you use AutoDM, we collect the following types of information:
          </p>
          <ul className="list-disc pl-6 text-gray-600 space-y-2 mb-4">
            <li><strong>Account Information:</strong> Your email address and basic profile details when you sign up.</li>
            <li><strong>Meta/Instagram Data:</strong> We connect to your Meta Business account to automate comments and Direct Messages on your behalf. This requires access to your Instagram profile, media, comments, and messages.</li>
            <li><strong>Usage Data:</strong> Information about your interactions with our platform, such as the campaigns you create and the automation logs.</li>
          </ul>
        </section>

        <section className="mb-8">
          <h2 className="text-2xl font-semibold mb-4 text-gray-800">3. How We Use Your Information</h2>
          <p className="text-gray-600 mb-4">
            We use the information we collect primarily to provide, maintain, and improve our services:
          </p>
          <ul className="list-disc pl-6 text-gray-600 space-y-2 mb-4">
            <li>To operate the AutoDM comment-to-DM automation pipeline.</li>
            <li>To authenticate your access to our dashboard.</li>
            <li>To communicate with you regarding service updates, security alerts, and billing.</li>
            <li>To comply with Meta's Platform Terms and Developer Policies.</li>
          </ul>
        </section>

        <section className="mb-8">
          <h2 className="text-2xl font-semibold mb-4 text-gray-800">4. Sharing Your Information</h2>
          <p className="text-gray-600 mb-4">
            We do not sell, trade, or rent your personal identification information to others. 
            We only share your information with trusted third-party service providers (such as Supabase for database hosting, Cloudflare for infrastructure, and Dodo Payments for billing) strictly for the purpose of operating our service.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-2xl font-semibold mb-4 text-gray-800">5. Data Retention & Deletion</h2>
          <p className="text-gray-600 mb-4">
            We retain your information only for as long as is necessary for the purposes set out in this Privacy Policy. 
            You may request the deletion of your account and associated data at any time. When you disconnect your Instagram account or delete a campaign, the associated automation logs are cascaded and deleted from our active database.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-2xl font-semibold mb-4 text-gray-800">6. Third-Party Platforms</h2>
          <p className="text-gray-600 mb-4">
            Our service relies on the Meta Graph API. By using our service, you are also bound by the privacy policies and terms of Meta Platforms, Inc. We recommend reviewing Meta's privacy policy to understand how they handle your data.
          </p>
        </section>

        <section>
          <h2 className="text-2xl font-semibold mb-4 text-gray-800">7. Contact Us</h2>
          <p className="text-gray-600 mb-4">
            If you have questions or comments about this Privacy Policy, please contact us at support@dropautopilot.com.
          </p>
        </section>
      </div>
    </div>
  );
}
