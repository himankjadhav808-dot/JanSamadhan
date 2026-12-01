'use strict';

/**
 * sendEmail({ to, subject, html, text })
 *
 * Delivery priority (first matching env var wins):
 *   1. Brevo  HTTPS API  — when BREVO_API_KEY  is set  (port 443, Render-safe)
 *   2. Resend HTTPS API  — when RESEND_API_KEY is set  (port 443, Render-safe)
 *   3. Nodemailer SMTP   — when SMTP_HOST      is set  (local dev / VPS)
 *   4. Ethereal          — dev-only auto inbox when nothing else is configured
 *
 * Throws an Error on delivery failure so callers can roll back state and
 * return a 500 to the client rather than silently swallowing the error.
 */

const nodemailer = require('nodemailer');

// ---------------------------------------------------------------------------
// Priority 1 — Brevo transactional API (https://api.brevo.com/v3/smtp/email)
// ---------------------------------------------------------------------------
async function sendViaBrevo({ to, subject, html, text }) {
  const apiKey      = process.env.BREVO_API_KEY.trim();
  const senderEmail = (process.env.BREVO_SENDER_EMAIL || '').trim();
  const senderName  = (process.env.BREVO_SENDER_NAME  || 'JanSamadhan').trim();

  if (!senderEmail) {
    throw new Error(
      '[sendEmail] BREVO_SENDER_EMAIL is not set. ' +
      'Add a verified sender address to your environment variables.'
    );
  }

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key':      apiKey,
      'Content-Type': 'application/json',
      'Accept':       'application/json',
    },
    body: JSON.stringify({
      sender:      { name: senderName, email: senderEmail },
      to:          [{ email: to }],
      subject,
      htmlContent: html,
      textContent: text,
    }),
  });

  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const json = await response.json();
      detail = `HTTP ${response.status} — ${json.message || JSON.stringify(json)}`;
    } catch {
      const raw = await response.text().catch(() => '(no body)');
      detail = `HTTP ${response.status} — ${raw}`;
    }
    throw new Error(`[sendEmail] Brevo API error: ${detail}`);
  }

  const data = await response.json().catch(() => ({}));
  console.log(`[sendEmail] Sent via Brevo to ${to} (messageId: ${data.messageId || 'n/a'})`);
}

// ---------------------------------------------------------------------------
// Priority 2 — Resend transactional API (https://api.resend.com/emails)
// ---------------------------------------------------------------------------
async function sendViaResend({ to, subject, html, text }) {
  const apiKey = process.env.RESEND_API_KEY.trim();
  const from   =
    (process.env.RESEND_FROM || process.env.SMTP_FROM || '').trim() ||
    'JanSamadhan <onboarding@resend.dev>';

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization:  `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from, to, subject, html, text }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '(no body)');
    throw new Error(`[sendEmail] Resend API error ${response.status}: ${body}`);
  }

  const data = await response.json().catch(() => ({}));
  console.log(`[sendEmail] Sent via Resend to ${to} (id: ${data.id ?? 'unknown'})`);
}

// ---------------------------------------------------------------------------
// Priority 3 — Nodemailer SMTP  |  Priority 4 — Ethereal (dev fallback)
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
    (process.env.SMTP_FROM || process.env.SMTP_USER || '').trim() ||
    '"JanSamadhan" <no-reply@jansamadhan.app>';

  const info = await transporter.sendMail({ from, to, subject, html, text });

  if (!process.env.SMTP_HOST) {
    console.log('[sendEmail] Ethereal preview:', nodemailer.getTestMessageUrl(info));
  } else {
    console.log(`[sendEmail] Sent via SMTP to ${to}`);
  }
}

// ---------------------------------------------------------------------------
// Public entry point — dispatches to the first configured provider
// ---------------------------------------------------------------------------
async function sendEmail({ to, subject, html, text }) {
  if (process.env.BREVO_API_KEY)  return sendViaBrevo({ to, subject, html, text });
  if (process.env.RESEND_API_KEY) return sendViaResend({ to, subject, html, text });
  return sendViaNodemailer({ to, subject, html, text });
}

module.exports = sendEmail;
