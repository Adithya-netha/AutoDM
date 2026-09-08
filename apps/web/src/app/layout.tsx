import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Fraunces } from "next/font/google";
import "./globals.css";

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
  title: "Drop Autopilot — Instagram Comment-to-DM Automation for Creators & Brands",
  description: "Drop links, promo codes, and lead magnets into private Instagram DMs on 100% autopilot the second someone comments. Built on the official Meta Graph API.",
  metadataBase: new URL(appUrl),
  alternates: {
    canonical: appUrl,
  },
  ...(metaVerificationCode
    ? {
        verification: {
          other: {
            'facebook-domain-verification': metaVerificationCode,
          },
        },
      }
    : {}),
  keywords: [
    "Instagram comment automation",
    "Drop Autopilot",
    "DropAutopilot",
    "Instagram auto DM",
    "comment to DM automation",
    "Meta Graph API Instagram",
    "Instagram sales autopilot",
    "Instagram creator automation",
  ],
  openGraph: {
    title: "Drop Autopilot — Instagram Comment-to-DM Automation",
    description: "Turn every Instagram comment into a private DM sale on 100% autopilot. Built on the official Meta Graph API.",
    url: appUrl,
    siteName: "Drop Autopilot",
    type: "website",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "Drop Autopilot — Instagram Comment-to-DM Automation",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Drop Autopilot — Instagram Comment-to-DM Automation",
    description: "Drop links, promo codes, and lead magnets into private Instagram DMs on autopilot.",
    images: ["/og-image.jpg"],
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
    apple: "/favicon.svg",
  },
  manifest: "/site.webmanifest",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${plusJakartaSans.variable} ${displaySerif.variable} ${plusJakartaSans.className}`}>
        {children}
      </body>
    </html>
  );
}
