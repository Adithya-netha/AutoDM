import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Fraunces } from "next/font/google";
import "./globals.css";
import JsonLd from "@/components/JsonLd";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  weight: ["300", "400", "500", "600", "700", "800"],
  display: "swap",
});

const displaySerif = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  display: "swap",
});

const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://dropautopilot.com";

const metaVerificationCode =
  process.env.META_DOMAIN_VERIFICATION_CODE ||
  process.env.NEXT_PUBLIC_META_DOMAIN_VERIFICATION_CODE;

export const metadata: Metadata = {
  title: {
    default: "Drop Autopilot — #1 Instagram Auto DM & Comment-to-DM Automation Tool (2026)",
    template: "%s | Drop Autopilot",
  },
  description:
    "Drop Autopilot is the best Instagram auto DM tool for creators and brands. Automatically send DMs when someone comments on your Reels or posts — built on the official Meta Graph API. Free to start, no password required.",
  metadataBase: new URL(appUrl),
  alternates: {
    canonical: appUrl,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  ...(metaVerificationCode
    ? {
        verification: {
          other: {
            "facebook-domain-verification": metaVerificationCode,
          },
        },
      }
    : {}),
  keywords: [
    "Instagram auto DM",
    "auto DM Instagram",
    "Instagram automation",
    "Instagram comment to DM",
    "comment to DM automation",
    "Instagram DM automation tool",
    "leads automation Instagram",
    "leads generator Instagram",
    "Instagram lead generation",
    "ManyChat alternative",
    "ManyChat alternative free",
    "Instagram comment automation",
    "Drop Autopilot",
    "DropAutopilot",
    "Meta Graph API Instagram",
    "Instagram sales autopilot",
    "Instagram creator automation",
    "Instagram DM bot safe",
    "send DM on comment Instagram",
    "auto reply Instagram comments",
    "Instagram marketing automation",
    "Instagram growth tool",
  ],
  authors: [{ name: "Khagaya Automations", url: appUrl }],
  creator: "Khagaya Automations",
  publisher: "Khagaya Automations",
  category: "Technology",
  openGraph: {
    title: "Drop Autopilot — #1 Instagram Auto DM & Comment-to-DM Automation Tool",
    description:
      "The best Instagram auto DM tool. Turn every comment into a delivered DM on autopilot. Official Meta API, no password required. Free to start.",
    url: appUrl,
    siteName: "Drop Autopilot",
    type: "website",
    locale: "en_US",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "Drop Autopilot — Instagram Auto DM Automation Tool",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Drop Autopilot — #1 Instagram Auto DM Tool",
    description:
      "The best Instagram auto DM and comment-to-DM automation. Drop links into DMs the second someone comments. Official Meta API. Free to start.",
    images: ["/og-image.jpg"],
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
    apple: "/meta-app-icon-1024.png",
  },
  manifest: "/site.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#D62976",
};

/* ─── Global JSON-LD: Organization + WebSite ─── */
const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Khagaya Automations",
  legalName: "Khagaya Automations",
  url: appUrl,
  logo: `${appUrl}/favicon.svg`,
  description:
    "Khagaya Automations builds Drop Autopilot, the #1 Instagram auto DM and comment-to-DM automation tool for creators and brands.",
  brand: {
    "@type": "Brand",
    name: "Drop Autopilot",
    url: appUrl,
  },
  address: {
    "@type": "PostalAddress",
    addressLocality: "Medipally, Jagitial",
    addressRegion: "Telangana",
    postalCode: "505453",
    addressCountry: "IN",
  },
  contactPoint: [
    {
      "@type": "ContactPoint",
      email: "support@dropautopilot.com",
      contactType: "customer support",
      availableLanguage: ["English"],
    },
    {
      "@type": "ContactPoint",
      email: "privacy@dropautopilot.com",
      contactType: "data protection",
      availableLanguage: ["English"],
    },
  ],
  sameAs: ["https://instagram.com/dropautopilot"],
  foundingDate: "2025",
};

const webSiteSchema = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Drop Autopilot",
  alternateName: ["DropAutopilot", "Drop Auto Pilot"],
  url: appUrl,
  description:
    "Drop Autopilot is the best Instagram auto DM tool — automate comment-to-DM delivery for lead generation, link sharing, and sales on autopilot.",
  publisher: {
    "@type": "Organization",
    name: "Khagaya Automations",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body
        className={`${plusJakartaSans.variable} ${displaySerif.variable} ${plusJakartaSans.className}`}
      >
        <JsonLd data={[organizationSchema, webSiteSchema]} />
        {children}
      </body>
    </html>
  );
}
