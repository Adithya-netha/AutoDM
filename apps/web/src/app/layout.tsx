import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  weight: ["300", "400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "DropAutopilot — Instagram Comment-to-DM Automation for Creators & Brands",
  description: "Drop links, promo codes, and lead magnets into private Instagram DMs on 100% autopilot the second someone comments. Built on the official Meta Graph API.",
  metadataBase: new URL("https://dropautopilot.com"),
  alternates: {
    canonical: "https://dropautopilot.com",
  },
  keywords: [
    "Instagram comment automation",
    "DropAutopilot",
    "Instagram auto DM",
    "comment to DM automation",
    "Meta Graph API Instagram",
    "Instagram sales autopilot",
    "Instagram creator automation",
  ],
  openGraph: {
    title: "DropAutopilot — Instagram Comment-to-DM Automation",
    description: "Turn every Instagram comment into a private DM sale on 100% autopilot. Built on the official Meta Graph API.",
    url: "https://dropautopilot.com",
    siteName: "DropAutopilot",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "DropAutopilot — Instagram Comment-to-DM Automation",
    description: "Drop links, promo codes, and lead magnets into private Instagram DMs on autopilot.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${plusJakartaSans.variable} ${plusJakartaSans.className}`}>
        {children}
      </body>
    </html>
  );
}
