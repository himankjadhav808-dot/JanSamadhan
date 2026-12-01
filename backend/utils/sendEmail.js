'use strict';

/**
 * sendEmail({ to, subject, html, text })
 *
 * Priority:
 *   1. Resend HTTPS API  — when RESEND_API_KEY is set.
 *      Uses fetch() over port 443 so it works on Render where outbound SMTP
 *      ports 25 / 465 / 587 are blocked.
 *      "from" defaults to the Resend sandbox address (onboarding@resend.dev)
 *      which works without a verified domain.  Set RESEND_FROM in your env
 *      to override with a verified sender address.
 *
 *   2. Nodemailer SMTP   — when SMTP_HOST is set (Gmail, Brevo, etc.).
 *      Used for local dev with a real SMTP relay.
 *
 *   3. Ethereal          — dev-only auto-generated test inbox when neither
 *      RESEND_API_KEY nor SMTP_HOST is set.  Preview URL logged to console.
 *
 * Throws an Error on delivery failure so callers can roll back state and
 * return a 500 to the client rather than silently swallowing the error.
 */

const nodemailer = require('nodemailer');

// ---------------------------------------------------------------------------
// Resend HTTPS API
// ---------------------------------------------------------------------------
async function sendViaResend({ to, subject, html, text }) {
  const apiKey = process.env.RESEND_API_KEY;
  // Use a verified "from" when available; fall back to Resend sandbox sender.
  const from =
    process.env.RESEND_FROM ||
    process.env.SMTP_FROM    ||
    'JanSamadhan <onboarding@resend.dev>';

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from, to, subject, html, text }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '(no body)');
    throw new Error(`Resend API error ${response.status}: ${body}`);
  }

  const data = await response.json().catch(() => ({}));
  console.log(`[sendEmail] Resend delivery accepted — id: ${data.id ?? 'unknown'}`);
}

// ---------------------------------------------------------------------------
// Nodemailer SMTP or Ethereal fallback
// ---------------------------------------------------------------------------
async function sendViaNodemailer({ to, subject, html, text }) {
  let transporter;

  if (process.env.SMTP_HOST) {
    transporter = nodemailer.createTransport({
      host:   process.env.SMTP_HOST,
      port:   Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  } else {
    // Dev-only: auto-generated Ethereal inbox
    const testAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      auth: { user: testAccount.user, pass: testAccount.pass },
    });
  }

  const from =
    process.env.SMTP_FROM ||
    process.env.SMTP_USER  ||
    '"JanSamadhan" <no-reply@jansamadhan.app>';

  const info = await transporter.sendMail({ from, to, subject, html, text });

  if (!process.env.SMTP_HOST) {
    // Log the Ethereal preview URL in development
    console.log('[sendEmail] Ethereal preview:', nodemailer.getTestMessageUrl(info));
  }
}

// ---------------------------------------------------------------------------
// Public entry point
// ---------------------------------------------------------------------------
async function sendEmail({ to, subject, html, text }) {
  if (process.env.RESEND_API_KEY) {
    return sendViaResend({ to, subject, html, text });
  }
  return sendViaNodemailer({ to, subject, html, text });
}

module.exports = sendEmail;
