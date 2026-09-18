import nextEnv from '@next/env';
import path from 'path';
import { fileURLToPath } from 'url';

const { loadEnvConfig } = nextEnv;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load root monorepo .env files into process.env so web app has access to shared environment variables
const projectDir = path.resolve(__dirname, '../..');
loadEnvConfig(projectDir);

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    PRO_PRICE_INR: process.env.PRO_PRICE_INR,
    PRO_PRICE_USD: process.env.PRO_PRICE_USD,
    PRO_YEARLY_DISCOUNT_PERCENT: process.env.PRO_YEARLY_DISCOUNT_PERCENT,
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.cdninstagram.com',
      },
      {
        protocol: 'https',
        hostname: '**.fbcdn.net',
      },
    ],
  },
  output: process.env.OUTPUT_STANDALONE === 'true' || process.platform !== 'win32' ? 'standalone' : undefined,
  transpilePackages: ['@AutoDM/db', '@AutoDM/shared'],
  compress: true,
  poweredByHeader: false,
  experimental: {
    // Tree-shake per-module imports from large barrel packages at build time.
    optimizePackageImports: ['@supabase/supabase-js', '@supabase/ssr'],
  },

  async headers() {
    // Content-Security-Policy: 'unsafe-inline' is required by Next.js
    // hydration/inline bootstrap scripts; 'unsafe-eval' is needed by
    // React Refresh in development only. Instagram CDN thumbnails are
    // loaded client-side, hence the permissive https: img-src.
    const isDev = process.env.NODE_ENV !== 'production';
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    let customSupabaseOrigin = '';
    if (supabaseUrl) {
      try {
        customSupabaseOrigin = new URL(supabaseUrl).origin;
      } catch {
        // ignore malformed url
      }
    }

    const connectSrc = [
      "'self'",
      "https://*.supabase.co",
      "wss://*.supabase.co",
      "https://*.cashfree.com",
      "https://*.cashfree.in",
      "https://cloudflareinsights.com",
      "https://*.cloudflareinsights.com",
      ...(customSupabaseOrigin ? [customSupabaseOrigin] : []),
    ].join(' ');

    const scriptSrc = [
      "'self'",
      "'unsafe-inline'",
      "https://sdk.cashfree.com",
      "https://*.cashfree.com",
      "https://static.cloudflareinsights.com",
      ...(isDev ? ["'unsafe-eval'"] : []),
    ].join(' ');

    const frameSrc = [
      "'self'",
      "https://sdk.cashfree.com",
      "https://*.cashfree.com",
      "https:", // Required for bank 3DS authentication challenge iframes
    ].join(' ');

    const styleSrc = [
      "'self'",
      "'unsafe-inline'",
      "https://sdk.cashfree.com",
    ].join(' ');

    const formAction = [
      "'self'",
      "https://*.cashfree.com",
      "https://*.cashfree.in",
      "https:",
    ].join(' ');

    const csp = [
      "default-src 'self'",
      `script-src ${scriptSrc}`,
      `style-src ${styleSrc}`,
      "img-src 'self' data: blob: https: https://sdk.cashfree.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      `connect-src ${connectSrc}`,
      `frame-src ${frameSrc}`,
      `form-action ${formAction}`,
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'none'",
    ].join('; ');

    return [
      {
        // Immutable hashed Next.js build assets — safe for 1-year edge caching.
        source: '/_next/static/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        // Rarely-changing public brand assets.
        source: '/:file(og-image.jpg|meta-app-icon-1024.png|favicon.svg)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
        ],
      },
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
          // Enforced at the app layer so TLS is never optional, even if the
          // reverse proxy (Caddy/Nginx/Cloudflare) is misconfigured.
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
          { key: 'Content-Security-Policy', value: csp },
        ],
      },
    ];
  },
  webpack: (config) => {
    config.resolve.extensionAlias = {
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
      '.cjs': ['.cts', '.cjs'],
    };
    return config;
  },
};

export default nextConfig;

