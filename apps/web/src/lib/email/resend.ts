// apps/web/src/lib/email/resend.ts
// Resend email delivery client for AutoDM.

import { Resend } from 'resend';
import { createLogger } from '@AutoDM/shared';
import { renderSignupVerificationEmail, renderPasswordResetEmail } from './templates';

const log = createLogger('Web.Email');

let resendClient: Resend | null = null;

export function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    log.warn('RESEND_API_KEY is not configured — email dispatch is disabled');
    return null;
  }
  if (!resendClient) {
    resendClient = new Resend(apiKey);
  }
  return resendClient;
}

export interface SendEmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

/**
 * Sends an account verification email with a secure link via Resend.
 */
export async function sendSignupVerificationEmail(params: {
  to: string;
  otpCode?: string;
  verificationUrl?: string;
}): Promise<SendEmailResult> {
  const resend = getResendClient();
  const from = process.env.RESEND_FROM_EMAIL || 'Drop Autopilot <team@dropautopilot.com>';
  const replyTo = process.env.RESEND_REPLY_TO || 'support@dropautopilot.com';

  if (!resend) {
    log.error('Cannot send verification email: RESEND_API_KEY is missing');
    return { success: false, error: 'Email delivery service is not configured' };
  }

  const { html, text } = renderSignupVerificationEmail({
    email: params.to,
    otpCode: params.otpCode,
    verificationUrl: params.verificationUrl,
  });

  try {
    const { data, error } = await resend.emails.send({
      from,
      to: params.to,
      replyTo,
      subject: 'Verify your Drop Autopilot account',
      html,
      text,
    });

    if (error) {
      log.error('Resend API returned an error', { err: error, to: params.to });
      return { success: false, error: error.message };
    }

    log.info('Verification email sent successfully', { to: params.to, messageId: data?.id });
    return { success: true, messageId: data?.id };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    log.error('Unexpected failure while sending verification email', { err, to: params.to });
    return { success: false, error: errorMsg };
  }
}

/**
 * Sends a password reset email with a 15-minute expiration link via Resend.
 */
export async function sendPasswordResetEmail(params: {
  to: string;
  resetUrl: string;
}): Promise<SendEmailResult> {
  const resend = getResendClient();
  const from = process.env.RESEND_FROM_EMAIL || 'Drop Autopilot <team@dropautopilot.com>';
  const replyTo = process.env.RESEND_REPLY_TO || 'support@dropautopilot.com';

  if (!resend) {
    log.error('Cannot send password reset email: RESEND_API_KEY is missing');
    return { success: false, error: 'Email delivery service is not configured' };
  }

  const { html, text } = renderPasswordResetEmail({
    email: params.to,
    resetUrl: params.resetUrl,
  });

  try {
    const { data, error } = await resend.emails.send({
      from,
      to: params.to,
      replyTo,
      subject: 'Reset your Drop Autopilot password',
      html,
      text,
    });

    if (error) {
      log.error('Resend API returned an error', { err: error, to: params.to });
      return { success: false, error: error.message };
    }

    log.info('Password reset email sent successfully', { to: params.to, messageId: data?.id });
    return { success: true, messageId: data?.id };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    log.error('Unexpected failure while sending password reset email', { err, to: params.to });
    return { success: false, error: errorMsg };
  }
}
