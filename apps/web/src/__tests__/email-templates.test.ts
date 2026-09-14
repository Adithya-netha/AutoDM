import { describe, it, expect } from 'vitest';
import {
  renderSignupVerificationEmail,
  renderPasswordResetEmail,
} from '../lib/email/templates';

describe('renderSignupVerificationEmail', () => {
  it('renders a valid HTML email containing the 6-digit OTP, logo, and escaped email', () => {
    const email = 'user@example.com';
    const otpCode = '987654';
    const verificationUrl = 'https://dropautopilot.com/auth/callback?code=test-code-123';

    const { html, text } = renderSignupVerificationEmail({ email, otpCode, verificationUrl });

    expect(html).toContain('Verify your email address');
    expect(html).toContain('user@example.com');
    expect(html).toContain('987654');
    expect(html).toContain('favicon.svg');
    expect(html).not.toContain('✈');
    expect(html).toContain('10 minutes');

    expect(text).toContain('Verify your Drop Autopilot account');
    expect(text).toContain('987654');
    expect(text).toContain('10 minutes');
    expect(text).toContain(verificationUrl);
  });

  it('safely escapes XSS characters in email, otp, and url', () => {
    const maliciousEmail = '<script>alert("xss")</script>@example.com';
    const maliciousOtp = '<img src=x onerror=alert(1)>123456';
    const maliciousUrl = 'https://example.com/callback?foo="><script>alert(1)</script>';

    const { html } = renderSignupVerificationEmail({
      email: maliciousEmail,
      otpCode: maliciousOtp,
      verificationUrl: maliciousUrl,
    });

    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&lt;img src=x');
  });
});

describe('renderPasswordResetEmail', () => {
  it('renders a valid HTML email containing 15-minute expiration, logo, and reset button', () => {
    const email = 'creator@example.com';
    const resetUrl = 'https://dropautopilot.com/auth/callback?code=reset-123&next=/reset-password';

    const { html, text } = renderPasswordResetEmail({ email, resetUrl });

    expect(html).toContain('Reset your password');
    expect(html).toContain('creator@example.com');
    expect(html).toContain('Reset Password →');
    expect(html).toContain('15 minutes');
    expect(html).toContain('favicon.svg');
    expect(html).not.toContain('✈');
    expect(html).toContain('https://dropautopilot.com/auth/callback?code=reset-123&amp;next=/reset-password');

    expect(text).toContain('Reset your Drop Autopilot password');
    expect(text).toContain('15 minutes');
    expect(text).toContain(resetUrl);
  });

  it('safely escapes XSS characters in password reset templates', () => {
    const maliciousEmail = '<img src=x onerror=alert(1)>@test.com';
    const maliciousUrl = 'https://example.com/reset?token="><svg onload=alert(1)>';

    const { html } = renderPasswordResetEmail({
      email: maliciousEmail,
      resetUrl: maliciousUrl,
    });

    expect(html).not.toContain('<img src=x');
    expect(html).not.toContain('<svg');
    expect(html).toContain('&lt;img src=x');
    expect(html).toContain('&lt;svg');
  });
});
