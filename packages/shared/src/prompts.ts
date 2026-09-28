// packages/shared/src/prompts.ts
// Centralized definitions, limits, and serialization helpers for Lead Capture & DM prompts.

export const SIMULATOR_DEFAULTS = {
  creatorHandle: "alexcreates",
  creatorName: "Alex",
  followerName: "Alex",
  followerPhone: "98765 43210",
  followerPhoneDigits: "9876543210",
  followerEmail: "alex@example.com",
} as const;

export const DEFAULT_LEAD_PROMPTS = {
  name: "Hey! Before I send your link, what's your first name?",
  email: "Hey! What's your best email address so I can send the link?",
  phone: "Awesome! What's the best phone number to send this to?",
} as const;

export const DEFAULT_CAMPAIGN_MESSAGES = {
  replyMessage: "Hey! Here's the link you requested 👇",
  followGatePrompt: "Hey! Please follow our account first, then tap below (or reply 'DONE') to unlock your link 👇",
  followGateButton: "I Followed! 🔓",
  followGateRetry: "We couldn't verify your follow yet! Please make sure you hit Follow on our profile, then tap below (or reply 'DONE'):",
  followGateFallbackDelivery: "We couldn't verify your follow just yet, but here's your link anyway:",

  // Sequential chained prompts
  secondStepEmail: "Got it! And what is your best email address?",
  secondStepPhone: "Got it! And what is your phone number?",

  // Validation retry errors (India-native 10-digit mobile format)
  invalidEmail: "Oops, that doesn't look like a valid email. Please reply with your email address (e.g. name@example.com):",
  invalidPhone: "Please reply with a valid 10-digit mobile number (e.g. 9876543210):",

  /**
   * Sent when the follow status cannot be verified (Meta Code 230 — the
   * stranger has never messaged the business, so no lookup is possible yet).
   * A TEXT reply grants profile consent, making the next lookup succeed for
   * real. Never framed as an accusation — unknown is not non-follower.
   */
  consentAsk: "Almost there! Just reply YES (any text works) and I'll send it right over 👇",

  /** Soft nudge appended when delivering after unverifiable status. */
  followNudge: "\n\nP.S. Following us helps make sure you never miss a drop 🙌",
} as const;

/**
 * Neutral public comment replies ("acknowledgements") posted under the
 * follower's comment after the DM goes out. Rotated round-robin per campaign
 * so Instagram never sees the same automated text twice in a row.
 * Deliberately neutral: no follow mention, no link, no keyword.
 */
export const PUBLIC_REPLY_ROTATION = [
  "Sent! Please check your DM 📩",
  "Just sent it — check your DMs 🙌",
  "It's on its way! Please check your inbox 📬",
  "Done! Your DM is waiting ✅",
  "Check your DMs — just sent it over 🚀",
] as const;

/**
 * Mention variants of the public acknowledgement, used when the commenter's
 * username is known (delivered free inside the Meta webhook payload).
 * {user} is replaced with a validated @username mention.
 */
export const PUBLIC_REPLY_MENTION_ROTATION = [
  "@{user} sent! Please check your DM 📩",
  "@{user} just sent it — check your DMs 🙌",
  "@{user} it's on its way! Please check your inbox 📬",
  "@{user} done! Your DM is waiting ✅",
  "@{user} check your DMs — just sent it over 🚀",
] as const;

/** Instagram username alphabet — anything else is never @mentioned. */
const IG_USERNAME_PATTERN = /^[A-Za-z0-9._]{1,30}$/;

/**
 * Returns a validated "@username" mention, or null when the value is missing
 * or fails the username alphabet (webhook values are untrusted input — a
 * crafted value must never become an arbitrary mention).
 */
export function toSafeMention(username: string | null | undefined): string | null {
  const clean = (username || "").trim();
  if (!IG_USERNAME_PATTERN.test(clean)) return null;
  return `@${clean}`;
}

/**
 * Picks the public acknowledgement text: @mention rotation when the username
 * is known and valid, neutral rotation otherwise. Index is the per-campaign
 * round-robin counter so consecutive replies always differ.
 */
export function pickPublicReply(index: number, username?: string | null): string {
  const templates = PUBLIC_REPLY_ROTATION;
  const mention = toSafeMention(username);
  if (mention) {
    const mentionTemplates = PUBLIC_REPLY_MENTION_ROTATION;
    const text = mentionTemplates[index % mentionTemplates.length] ?? mentionTemplates[0];
    return text.replace("{user}", mention.slice(1));
  }
  return templates[index % templates.length] ?? templates[0];
}

export const PROMPT_LIMITS = {
  maxIndividualPromptChars: 250,
  maxSerializedPromptChars: 1000,
} as const;

export interface LeadPrompts {
  namePrompt: string;
  emailPrompt: string;
  phonePrompt: string;
}

export interface SerializePromptsInput {
  leadAskName?: boolean;
  namePrompt?: string;
  leadCaptureField: 'email' | 'phone' | 'both';
  emailPrompt?: string;
  phonePrompt?: string;
}

/**
 * Formats a personalized follow-up prompt addressed to the user by first name.
 * Automatically cleans leading double greetings (e.g. "Hey!", "Awesome!") so
 * the response flows naturally after "Thanks [Name]!".
 */
export function formatNameFollowupPrompt(
  firstName: string,
  field: 'email' | 'phone',
  customPrompt?: string | null
): string {
  const name = firstName.trim() || SIMULATOR_DEFAULTS.followerName;
  const raw = customPrompt?.trim();

  if (raw) {
    // Strip redundant leading greetings if present in prompt
    const cleaned = raw.replace(/^(hey!|hey,|hey|awesome!|hi!|hello!)\s*/i, '');
    const promptText = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    return `Thanks ${name}! ${promptText}`;
  }

  if (field === 'phone') {
    return `Thanks ${name}! What's the best phone number to send this to?`;
  }
  return `Thanks ${name}! What's your best email address so I can send the link?`;
}

/**
 * Serializes active lead capture prompts into a compact JSON string.
 */
export function serializeLeadPrompts(input: SerializePromptsInput): string {
  const payload: Record<string, string> = {};

  if (input.leadAskName) {
    const trimmed = input.namePrompt?.trim();
    payload.name = trimmed || DEFAULT_LEAD_PROMPTS.name;
  }

  if (input.leadCaptureField === 'email' || input.leadCaptureField === 'both') {
    const trimmed = input.emailPrompt?.trim();
    payload.email = trimmed || DEFAULT_LEAD_PROMPTS.email;
  }

  if (input.leadCaptureField === 'phone' || input.leadCaptureField === 'both') {
    const trimmed = input.phonePrompt?.trim();
    const fallbackPhone =
      input.leadCaptureField === 'both'
        ? DEFAULT_CAMPAIGN_MESSAGES.secondStepPhone
        : DEFAULT_LEAD_PROMPTS.phone;
    payload.phone = trimmed || fallbackPhone;
  }

  return JSON.stringify(payload);
}

/**
 * Safely parses prompt configuration from a raw database string.
 * Supports:
 * 1. Serialized JSON format: {"name":"...","email":"...","phone":"..."}
 * 2. Legacy plain string format (backward-compatible)
 * 3. Null / undefined / empty fallback to defaults
 */
export function parseLeadPrompts(rawPrompt: string | null | undefined): LeadPrompts {
  const defaults: LeadPrompts = {
    namePrompt: DEFAULT_LEAD_PROMPTS.name,
    emailPrompt: DEFAULT_LEAD_PROMPTS.email,
    phonePrompt: DEFAULT_LEAD_PROMPTS.phone,
  };

  if (!rawPrompt) {
    return defaults;
  }

  const trimmed = rawPrompt.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (typeof parsed === 'object' && parsed !== null) {
        return {
          namePrompt:
            typeof parsed.name === 'string' && parsed.name.trim()
              ? parsed.name.trim()
              : defaults.namePrompt,
          emailPrompt:
            typeof parsed.email === 'string' && parsed.email.trim()
              ? parsed.email.trim()
              : defaults.emailPrompt,
          phonePrompt:
            typeof parsed.phone === 'string' && parsed.phone.trim()
              ? parsed.phone.trim()
              : defaults.phonePrompt,
        };
      }
    } catch {
      // Non-JSON or invalid JSON: fall back to legacy plain text handling below
    }
  }

  // Legacy single text string stored in DB
  return {
    namePrompt: defaults.namePrompt,
    emailPrompt: trimmed,
    phonePrompt: trimmed,
  };
}
