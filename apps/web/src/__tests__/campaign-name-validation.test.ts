import { describe, it, expect } from 'vitest';

describe('Campaign Name Validation & Uniqueness Logic', () => {
  function validateCampaignName(rawName: string | undefined | null): { valid: boolean; name?: string; error?: string } {
    const trimmed = rawName?.trim();
    if (!trimmed || trimmed.length < 2) {
      return { valid: false, error: 'Campaign name must be at least 2 characters.' };
    }
    if (trimmed.length > 80) {
      return { valid: false, error: 'Campaign name must not exceed 80 characters.' };
    }
    return { valid: true, name: trimmed };
  }

  function formatDuplicateError(name: string): string {
    return `You already have an automation named "${name}". Please choose a different name.`;
  }

  it('rejects empty or whitespace-only campaign names', () => {
    expect(validateCampaignName('')).toEqual({
      valid: false,
      error: 'Campaign name must be at least 2 characters.',
    });
    expect(validateCampaignName('   ')).toEqual({
      valid: false,
      error: 'Campaign name must be at least 2 characters.',
    });
    expect(validateCampaignName(undefined)).toEqual({
      valid: false,
      error: 'Campaign name must be at least 2 characters.',
    });
  });

  it('rejects campaign names with fewer than 2 characters', () => {
    expect(validateCampaignName('a')).toEqual({
      valid: false,
      error: 'Campaign name must be at least 2 characters.',
    });
  });

  it('rejects campaign names longer than 80 characters', () => {
    const longName = 'A'.repeat(81);
    expect(validateCampaignName(longName)).toEqual({
      valid: false,
      error: 'Campaign name must not exceed 80 characters.',
    });
  });

  it('trims whitespace and accepts valid names between 2 and 80 characters', () => {
    const result = validateCampaignName('  Summer Reel 2026  ');
    expect(result.valid).toBe(true);
    expect(result.name).toBe('Summer Reel 2026');
  });

  it('formats friendly duplicate campaign error message', () => {
    const errMsg = formatDuplicateError('Summer Reel 2026');
    expect(errMsg).toBe('You already have an automation named "Summer Reel 2026". Please choose a different name.');
  });
});
