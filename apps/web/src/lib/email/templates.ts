// apps/web/src/lib/email/templates.ts
// Branded HTML and plaintext email templates for AutoDM.

export interface VerificationEmailProps {
  email: string;
  otpCode?: string;
  verificationUrl?: string;
}

export interface PasswordResetEmailProps {
  email: string;
  resetUrl: string;
}

const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://dropautopilot.com';

/**
 * Escapes unsafe HTML characters to prevent XSS in email clients.
 */
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function renderSignupVerificationEmail({
  email,
  otpCode,
  verificationUrl,
}: VerificationEmailProps): { html: string; text: string } {
  const safeEmail = escapeHtml(email);
  const safeOtp = otpCode ? escapeHtml(otpCode.trim()) : '';
  const safeUrl = verificationUrl ? escapeHtml(verificationUrl) : '';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Verify your Drop Autopilot account</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background-color: #FAFAF8;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #1c1917;
      -webkit-font-smoothing: antialiased;
    }
    .wrapper {
      width: 100%;
      background-color: #FAFAF8;
      padding: 40px 16px;
    }
    .container {
      max-width: 540px;
      margin: 0 auto;
      background-color: #ffffff;
      border-radius: 16px;
      border: 1px solid #e7e5e4;
      overflow: hidden;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.03);
    }
    .header {
      background: linear-gradient(135deg, #D62976 0%, #962FBF 100%);
      padding: 24px;
      text-align: center;
    }
    .brand-name {
      color: #ffffff;
      font-size: 18px;
      font-weight: 800;
      letter-spacing: -0.5px;
      display: inline-block;
      vertical-align: middle;
    }
    .logo-img {
      display: inline-block;
      width: 32px;
      height: 32px;
      border-radius: 8px;
      vertical-align: middle;
      margin-right: 8px;
      border: 0;
    }
    .content {
      padding: 32px 28px;
    }
    h1 {
      font-size: 20px;
      font-weight: 700;
      color: #1c1917;
      margin: 0 0 12px 0;
      letter-spacing: -0.3px;
    }
    p {
      font-size: 14px;
      line-height: 1.6;
      color: #57534e;
      margin: 0 0 20px 0;
    }
    .otp-container {
      text-align: center;
      margin: 28px 0;
    }
    .otp-badge {
      display: inline-block;
      background-color: #f5f5f4;
      border: 2px dashed #d6d3d1;
      border-radius: 14px;
      padding: 16px 28px;
      letter-spacing: 8px;
      font-family: 'Courier New', Courier, monospace;
      font-size: 32px;
      font-weight: 800;
      color: #1c1917;
    }
    .btn-container {
      text-align: center;
      margin: 20px 0 28px 0;
    }
    .btn {
      display: inline-block;
      background: linear-gradient(135deg, #D62976 0%, #962FBF 100%);
      color: #ffffff !important;
      font-size: 14px;
      font-weight: 700;
      text-decoration: none;
      padding: 13px 28px;
      border-radius: 12px;
      box-shadow: 0 4px 14px rgba(214, 41, 118, 0.3);
    }
    .footer {
      padding: 20px 28px;
      background-color: #fafaf9;
      border-top: 1px solid #f5f5f4;
      text-align: center;
      font-size: 12px;
      color: #a8a29e;
      line-height: 1.5;
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="container">
      <div class="header">
        <img src="${appUrl}/favicon.svg" alt="Drop Autopilot" class="logo-img" width="32" height="32" />
        <span class="brand-name">Drop Autopilot</span>
      </div>
      <div class="content">
        <h1>Verify your email address</h1>
        <p>
          Welcome to Drop Autopilot! Please enter the 6-digit verification code below to verify that <strong>${safeEmail}</strong> belongs to you.
        </p>

        ${safeOtp ? `
        <div class="otp-container">
          <div style="font-size: 12px; font-weight: 700; color: #78716c; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px;">
            Your Verification Code
          </div>
          <div class="otp-badge">
            ${safeOtp}
          </div>
          <div style="font-size: 12px; color: #78716c; margin-top: 8px;">
            Enter this code on the verification screen to activate your account.
          </div>
        </div>
        ` : ''}

        ${safeUrl ? `
        <div class="btn-container">
          <a href="${safeUrl}" class="btn" target="_blank" rel="noopener noreferrer">
            Verify &amp; Activate Account →
          </a>
        </div>
        ` : ''}

        <p style="font-size: 13px; color: #78716c; margin-bottom: 0;">
          This verification code is valid for <strong>10 minutes</strong>. If you did not create a Drop Autopilot account, you can safely ignore this email.
        </p>
      </div>
      <div class="footer">
        © ${new Date().getFullYear()} Drop Autopilot. Official Instagram Graph API Automation.<br>
        If you have questions or need help, contact us at support@dropautopilot.com.
      </div>
    </div>
  </div>
</body>
</html>`;

  const text = `Verify your Drop Autopilot account

Welcome to Drop Autopilot! Please confirm your email address (${email}) using your 6-digit verification code:

${otpCode ? `VERIFICATION CODE: ${otpCode}\n\n` : ''}${verificationUrl ? `Or visit this link directly to verify:\n${verificationUrl}\n\n` : ''}This code is valid for 10 minutes. If you did not create an account, you can ignore this email.

© ${new Date().getFullYear()} Drop Autopilot
`;

  return { html, text };
}

export function renderPasswordResetEmail({
  email,
  resetUrl,
}: PasswordResetEmailProps): { html: string; text: string } {
  const safeEmail = escapeHtml(email);
  const safeUrl = escapeHtml(resetUrl);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Reset your Drop Autopilot password</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background-color: #FAFAF8;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #1c1917;
      -webkit-font-smoothing: antialiased;
    }
    .wrapper {
      width: 100%;
      background-color: #FAFAF8;
      padding: 40px 16px;
    }
    .container {
      max-width: 540px;
      margin: 0 auto;
      background-color: #ffffff;
      border-radius: 16px;
      border: 1px solid #e7e5e4;
      overflow: hidden;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.03);
    }
    .header {
      padding: 24px 32px;
      border-bottom: 1px solid #f5f5f4;
      text-align: left;
    }
    .logo-img {
      display: inline-block;
      width: 36px;
      height: 36px;
      border-radius: 10px;
      vertical-align: middle;
      margin-right: 10px;
      border: 0;
    }
    .brand-name {
      font-size: 18px;
      font-weight: 800;
      color: #1c1917;
      vertical-align: middle;
      letter-spacing: -0.5px;
    }
    .content {
      padding: 32px;
    }
    h1 {
      font-size: 22px;
      font-weight: 800;
      color: #1c1917;
      margin: 0 0 16px 0;
      letter-spacing: -0.5px;
    }
    p {
      font-size: 14px;
      line-height: 1.6;
      color: #57534e;
      margin: 0 0 24px 0;
    }
    .btn-container {
      text-align: center;
      margin: 32px 0;
    }
    .btn {
      display: inline-block;
      background: linear-gradient(135deg, #D62976 0%, #962FBF 100%);
      color: #ffffff !important;
      text-decoration: none;
      font-size: 14px;
      font-weight: 700;
      padding: 14px 32px;
      border-radius: 12px;
      box-shadow: 0 4px 14px rgba(214, 41, 118, 0.35);
    }
    .fallback-box {
      background-color: #fafaf9;
      border: 1px solid #f5f5f4;
      border-radius: 10px;
      padding: 16px;
      margin-top: 24px;
    }
    .fallback-label {
      font-size: 11px;
      font-weight: 600;
      color: #78716c;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 6px;
    }
    .fallback-url {
      font-size: 12px;
      color: #C22665;
      word-break: break-all;
      font-family: monospace;
      line-height: 1.4;
    }
    .footer {
      padding: 24px 32px;
      background-color: #fafaf9;
      border-top: 1px solid #f5f5f4;
      font-size: 12px;
      color: #a8a29e;
      line-height: 1.5;
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="container">
      <div class="header">
        <img src="${appUrl}/favicon.svg" alt="Drop Autopilot" class="logo-img" width="36" height="36" />
        <span class="brand-name">Drop Autopilot</span>
      </div>
      <div class="content">
        <h1>Reset your password</h1>
        <p>
          We received a request to reset the password for your Drop Autopilot account (<strong>${safeEmail}</strong>). Click the button below to choose a new password.
        </p>

        <div class="btn-container">
          <a href="${safeUrl}" class="btn" target="_blank" rel="noopener noreferrer">
            Reset Password →
          </a>
        </div>

        <p style="font-size: 13px; color: #78716c; margin-bottom: 0;">
          This password reset link is valid for <strong>15 minutes</strong>. If you did not request a password reset, you can safely ignore this email — your password will remain unchanged.
        </p>

        <div class="fallback-box">
          <div class="fallback-label">Or copy &amp; paste this link in your browser:</div>
          <div class="fallback-url">${safeUrl}</div>
        </div>
      </div>
      <div class="footer">
        © ${new Date().getFullYear()} Drop Autopilot. Official Instagram Graph API Automation.<br>
        If you have questions or need help, contact us at support@dropautopilot.com.
      </div>
    </div>
  </div>
</body>
</html>`;

  const text = `Reset your Drop Autopilot password

We received a request to reset the password for your Drop Autopilot account (${email}). Click the link below to set a new password:

${resetUrl}

This link is valid for 15 minutes. If you did not request a password reset, you can safely ignore this email.

© ${new Date().getFullYear()} Drop Autopilot
`;

  return { html, text };
}
