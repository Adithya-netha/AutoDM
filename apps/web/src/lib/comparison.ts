// apps/web/src/lib/comparison.ts
// Single source of truth for the Drop Autopilot vs ManyChat vs others
// comparison table. Landing shows the first 10 rows, /alternatives shows all.

export type CompareTone = 'yes' | 'partial' | 'no';

export interface CompareCell {
  tone: CompareTone;
  text: string;
}

export interface CompareRow {
  feature: string;
  drop: CompareCell;
  many: CompareCell;
  others: CompareCell;
}

export const COMPARISON_ROWS: CompareRow[] = [
  {
    feature: 'Official Meta Graph API',
    drop: { tone: 'yes', text: 'Yes' },
    many: { tone: 'yes', text: 'Yes' },
    others: { tone: 'partial', text: 'Some use scrapers' },
  },
  {
    feature: 'No password required',
    drop: { tone: 'yes', text: 'OAuth only' },
    many: { tone: 'yes', text: 'OAuth' },
    others: { tone: 'no', text: 'Many require password' },
  },
  {
    feature: 'Free plan',
    drop: { tone: 'yes', text: '1,005 DMs/mo' },
    many: { tone: 'yes', text: '1,000 contacts' },
    others: { tone: 'partial', text: 'Varies' },
  },
  {
    feature: 'Setup time',
    drop: { tone: 'yes', text: '~2 minutes' },
    many: { tone: 'partial', text: '10–30 min (flow builder)' },
    others: { tone: 'partial', text: '15+ min' },
  },
  {
    feature: 'Pricing model',
    drop: { tone: 'yes', text: 'Flat rate — no per-contact fees' },
    many: { tone: 'partial', text: 'Scales with contacts ($15–$835/mo)' },
    others: { tone: 'partial', text: 'Varies' },
  },
  {
    feature: 'DM delivery speed',
    drop: { tone: 'yes', text: '< 1.5 seconds' },
    many: { tone: 'yes', text: '~2–5 seconds' },
    others: { tone: 'partial', text: '5–30 seconds' },
  },
  {
    feature: 'Auto-renewal / lock-in',
    drop: { tone: 'yes', text: 'No auto-renewal, cancel anytime' },
    many: { tone: 'partial', text: 'Auto-renews monthly' },
    others: { tone: 'partial', text: 'Most auto-renew' },
  },
  {
    feature: 'Comment-to-DM focus',
    drop: { tone: 'yes', text: 'Instagram auto DM (focused)' },
    many: { tone: 'partial', text: 'Multi-channel (complex)' },
    others: { tone: 'partial', text: 'Varies' },
  },
  {
    feature: 'Cloud-based 24/7',
    drop: { tone: 'yes', text: 'Always on' },
    many: { tone: 'yes', text: 'Always on' },
    others: { tone: 'no', text: 'Some need browser open' },
  },
  {
    feature: 'Lead generation',
    drop: { tone: 'yes', text: 'Built-in per campaign' },
    many: { tone: 'yes', text: 'With complex flows' },
    others: { tone: 'partial', text: 'Limited' },
  },
  {
    feature: 'Learning curve',
    drop: { tone: 'yes', text: 'Zero — pick post, set keyword, done' },
    many: { tone: 'partial', text: 'Moderate — flow builder required' },
    others: { tone: 'partial', text: 'Varies' },
  },
  {
    feature: 'Account safety',
    drop: { tone: 'yes', text: 'Official Meta API, rate-limited' },
    many: { tone: 'yes', text: 'Official Meta API' },
    others: { tone: 'no', text: 'Scraping = ban risk' },
  },
];

/** Rows shown on the landing page (full list lives on /alternatives). */
export const LANDING_COMPARISON_ROWS = COMPARISON_ROWS.slice(0, 10);
