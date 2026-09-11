import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://dropautopilot.com';

  return {
    rules: [
      // Default crawler rules
      {
        userAgent: '*',
        allow: [
          '/',
          '/login',
          '/terms',
          '/privacy',
          '/data-deletion',
          '/contact',
          '/alternatives',
          '/what-is-instagram-auto-dm',
          '/instagram-leads-automation',
        ],
        disallow: [
          '/dashboard',
          '/dashboard/*',
          '/reset-password',
          '/auth/*',
          '/api/*',
        ],
      },
      // Explicitly allow AI crawlers (critical for GEO — Generative Engine Optimization)
      {
        userAgent: 'GPTBot',
        allow: ['/'],
        disallow: ['/dashboard', '/dashboard/*', '/auth/*', '/api/*'],
      },
      {
        userAgent: 'ChatGPT-User',
        allow: ['/'],
        disallow: ['/dashboard', '/dashboard/*', '/auth/*', '/api/*'],
      },
      {
        userAgent: 'Google-Extended',
        allow: ['/'],
        disallow: ['/dashboard', '/dashboard/*', '/auth/*', '/api/*'],
      },
      {
        userAgent: 'PerplexityBot',
        allow: ['/'],
        disallow: ['/dashboard', '/dashboard/*', '/auth/*', '/api/*'],
      },
      {
        userAgent: 'Anthropic-AI',
        allow: ['/'],
        disallow: ['/dashboard', '/dashboard/*', '/auth/*', '/api/*'],
      },
      {
        userAgent: 'ClaudeBot',
        allow: ['/'],
        disallow: ['/dashboard', '/dashboard/*', '/auth/*', '/api/*'],
      },
      {
        userAgent: 'Amazonbot',
        allow: ['/'],
        disallow: ['/dashboard', '/dashboard/*', '/auth/*', '/api/*'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
