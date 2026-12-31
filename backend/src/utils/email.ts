// Sends 6-digit OTP emails via Brevo (optional; logs to console in non-production dev when unset).
import { env } from '../config/env.js';

const escapeHtml = (s: string) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

export async function sendOtpEmail(
  toEmail: string,
  toName: string,
  otp: string,
  enrollment: string,
  purpose: 'register' | 'reset' = 'register',
) {
  if (!env.BREVO_API_KEY) {
    if (!env.isProduction) {
      console.log(`[email] Dev ${purpose} OTP for ${enrollment || toEmail} (${toEmail}): ${otp}`);
    } else {
      console.error(`[email] BREVO_API_KEY is not configured in production; cannot deliver ${purpose} OTP.`);
    }
    return;
  }

  const isReset = purpose === 'reset';
  const safeName = escapeHtml(toName);
  const safeEnrollment = escapeHtml(enrollment);
  const safeOtp = escapeHtml(otp);
  const heading = isReset ? 'Reset your password' : 'Verify your email';
  const subject = isReset ? 'Your AttendX password reset OTP' : 'Your AttendX verification code';
  const intro = isReset
    ? `Hi <strong>${safeName}</strong>, use this one-time code to reset your AttendX password${safeEnrollment ? ` for enrollment <strong>${safeEnrollment}</strong>` : ''}.`
    : `Hi <strong>${safeName}</strong>, use this one-time verification code to complete your AttendX registration for enrollment <strong>${safeEnrollment}</strong>.`;

  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:32px 16px;background:#FAF7F0;font-family:Inter,system-ui,sans-serif;color:#142B49">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto;background:#FFFFFF;border:1px solid #ECE6DA;border-radius:14px;overflow:hidden">
      <tr>
        <td style="background:#142B49;padding:24px 32px;text-align:center">
          <strong style="color:#FFFFFF;font-size:20px">Attend<span style="color:#E58B32">X</span></strong>
          <p style="margin:4px 0 0;color:#DCEBDD;font-size:12px">Central University of Rajasthan</p>
        </td>
      </tr>
      <tr>
        <td style="padding:28px 32px">
          <h2 style="margin:0 0 12px;font-size:18px;color:#142B49">${heading}</h2>
          <p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:#475467">${intro}</p>
          <p style="text-align:center;margin:24px 0;padding:16px;background:#FAF7F0;border:1px solid #ECE6DA;border-radius:10px;font-size:28px;font-weight:700;letter-spacing:8px;color:#142B49">${safeOtp}</p>
          <p style="margin:0 0 12px;font-size:13px;color:#475467">
            This code expires in <strong>10 minutes</strong>. Do not share it with anyone.
          </p>
          <p style="margin:0;font-size:12px;color:#667085">
            If you did not request this code, you can safely ignore this email.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': env.BREVO_API_KEY,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { name: 'AttendX CURAJ', email: env.SENDER_EMAIL || 'noreply@curaj.ac.in' },
      to: [{ email: toEmail, name: toName }],
      subject,
      htmlContent: html,
    }),
  });

  if (!response.ok) {
    throw new Error(`Email service returned ${response.status}`);
  }
}
