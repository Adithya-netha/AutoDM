import { describe, it, expect } from "vitest";
import {
  DEFAULT_LEAD_PROMPTS,
  DEFAULT_CAMPAIGN_MESSAGES,
  PROMPT_LIMITS,
  serializeLeadPrompts,
  parseLeadPrompts,
  formatNameFollowupPrompt,
} from "../prompts.js";

describe("prompts helpers", () => {
  it("serializes prompts correctly with defaults when fields are empty", () => {
    const serialized = serializeLeadPrompts({
      leadAskName: true,
      leadCaptureField: 'both',
    });

    const parsed = JSON.parse(serialized);
    expect(parsed.name).toBe(DEFAULT_LEAD_PROMPTS.name);
    expect(parsed.email).toBe(DEFAULT_LEAD_PROMPTS.email);
    expect(parsed.phone).toBe(DEFAULT_CAMPAIGN_MESSAGES.secondStepPhone);

    const serializedPhoneOnly = serializeLeadPrompts({
      leadCaptureField: 'phone',
    });
    const parsedPhoneOnly = JSON.parse(serializedPhoneOnly);
    expect(parsedPhoneOnly.phone).toBe(DEFAULT_LEAD_PROMPTS.phone);
  });

  it("serializes custom prompts when provided", () => {
    const serialized = serializeLeadPrompts({
      leadAskName: true,
      namePrompt: "What should I call you?",
      leadCaptureField: 'email',
      emailPrompt: "Drop your email below:",
    });

    const parsed = JSON.parse(serialized);
    expect(parsed.name).toBe("What should I call you?");
    expect(parsed.email).toBe("Drop your email below:");
    expect(parsed.phone).toBeUndefined();
  });

  it("parses serialized JSON format correctly", () => {
    const jsonStr = JSON.stringify({
      name: "Hey friend, what is your first name?",
      email: "Send your email:",
      phone: "Send your phone number:",
    });

    const result = parseLeadPrompts(jsonStr);
    expect(result.namePrompt).toBe("Hey friend, what is your first name?");
    expect(result.emailPrompt).toBe("Send your email:");
    expect(result.phonePrompt).toBe("Send your phone number:");
  });

  it("safely handles legacy plain strings as email and phone prompts", () => {
    const legacyStr = "Where should we send your free download? Reply with email 👇";
    const result = parseLeadPrompts(legacyStr);

    expect(result.namePrompt).toBe(DEFAULT_LEAD_PROMPTS.name);
    expect(result.emailPrompt).toBe(legacyStr);
    expect(result.phonePrompt).toBe(legacyStr);
  });

  it("safely handles null, undefined, or empty string", () => {
    expect(parseLeadPrompts(null)).toEqual({
      namePrompt: DEFAULT_LEAD_PROMPTS.name,
      emailPrompt: DEFAULT_LEAD_PROMPTS.email,
      phonePrompt: DEFAULT_LEAD_PROMPTS.phone,
    });

    expect(parseLeadPrompts("")).toEqual({
      namePrompt: DEFAULT_LEAD_PROMPTS.name,
      emailPrompt: DEFAULT_LEAD_PROMPTS.email,
      phonePrompt: DEFAULT_LEAD_PROMPTS.phone,
    });
  });

  it("safely handles malformed JSON starting with curly brace without throwing", () => {
    const malformed = "{not-a-valid-json";
    const result = parseLeadPrompts(malformed);
    expect(result.emailPrompt).toBe(malformed);
    expect(result.phonePrompt).toBe(malformed);
    expect(result.namePrompt).toBe(DEFAULT_LEAD_PROMPTS.name);
  });

  it("has appropriate character limits defined", () => {
    expect(PROMPT_LIMITS.maxIndividualPromptChars).toBe(250);
    expect(PROMPT_LIMITS.maxSerializedPromptChars).toBe(1000);
  });

  it("formats name follow-up prompts correctly with natural phrasing and strips double greetings", () => {
    const defaultEmailFollowup = formatNameFollowupPrompt("Rahul", "email");
    expect(defaultEmailFollowup).toBe("Thanks Rahul! What's your best email address so I can send the link?");

    const customEmailFollowup = formatNameFollowupPrompt("Priya", "email", "What email should I send this to?");
    expect(customEmailFollowup).toBe("Thanks Priya! What email should I send this to?");

    const customWithLeadingHey = formatNameFollowupPrompt("Priya", "email", "Hey! What email should I send this to?");
    expect(customWithLeadingHey).toBe("Thanks Priya! What email should I send this to?");

    const defaultPhoneFollowup = formatNameFollowupPrompt("Aarav", "phone");
    expect(defaultPhoneFollowup).toBe("Thanks Aarav! What's the best phone number to send this to?");
  });
});

