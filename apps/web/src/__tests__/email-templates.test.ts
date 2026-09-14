import { describe, it, expect } from 'vitest';
import {
  renderSignupVerificationEmail,
  renderPasswordResetEmail,
} from '../lib/email/templates';

describe('renderSignupVerificationEmail', () => {
  it('renders a valid HTML email containing strictly the 6-digit OTP, logo, and escaped email without any magic links', () => {
    const email = 'user@example.com';
    const otpCode = '987654';

    const { html, text } = renderSignupVerificationEmail({ email, otpCode });

    expect(html).toContain('Verify your email address');
    expect(html).toContain('user@example.com');
    expect(html).toContain('987654');
    expect(html).toContain('Your Verification Code');
    expect(html).toContain('favicon.svg');
    expect(html).not.toContain('✈');
    expect(html).toContain('10 minutes');
    // Ensure no magic link verification button or link exists
    expect(html).not.toContain('Verify &amp; Activate Account');
    expect(html).not.toContain('auth/callback');

    expect(text).toContain('Verify your Drop Autopilot account');
    expect(text).toContain('VERIFICATION CODE: 987654');
    expect(text).toContain('10 minutes');
    expect(text).not.toContain('auth/callback');
  });

  it('safely escapes XSS characters in email and otp', () => {
    const maliciousEmail = '<script>alert("xss")</script>@example.com';
    const maliciousOtp = '<img src=x onerror=alert(1)>123456';

    const { html } = renderSignupVerificationEmail({
      email: maliciousEmail,
      otpCode: maliciousOtp,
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
