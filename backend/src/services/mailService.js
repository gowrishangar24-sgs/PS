const nodemailer = require('nodemailer');
const env = require('../config/env');
const EmailLog = require('../models/EmailLog');

let transporter = null;
function safeErrorMessage(error) {
  let message = String(error?.message || 'Unknown email error');
  [env.MAIL_PASS, env.BREVO_API_KEY].filter(Boolean).forEach((secret) => {
    message = message.split(secret).join('[REDACTED]');
  });
  return message.replace(/\b\d{4,8}\b/g, '[REDACTED]').slice(0, 500);
}

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: env.MAIL_USER, pass: env.MAIL_PASS },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
  }
  return transporter;
}

/**
 * Sends an email and ALWAYS records it in EmailLog. Never throws.
 * Returns 'sent' | 'failed' | 'pending_smtp'.
 */
async function sendMail({ eventType, to, subject, html, text, meta = {} }) {
  const recipients = [...new Set([].concat(to || []).filter(Boolean))];
  let status = 'sent';
  let errorMessage = '';

  if (!env.emailConfigured()) {
    status = 'pending_smtp';
    console.log('\n[EMAIL - provider not configured, logged only]');
    console.log('  To     :', recipients.join(', '));
    console.log('  Subject:', subject);
    console.log('  Preview:', (text || html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 300), '\n');
  } else {
    try {
      if (env.BREVO_API_KEY) {
        const senderEmail = env.BREVO_SENDER_EMAIL || env.MAIL_USER;
        if (!senderEmail) throw new Error('BREVO_SENDER_EMAIL or MAIL_USER must be configured.');
        const response = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: {
            'api-key': env.BREVO_API_KEY,
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            sender: { name: env.MAIL_FROM_NAME, email: senderEmail },
            to: recipients.map((email) => ({ email })),
            subject,
            htmlContent: html,
            textContent: text,
          }),
          signal: AbortSignal.timeout(15000),
        });
        if (!response.ok) {
          const responseText = await response.text();
          throw new Error(`Brevo email API returned ${response.status}${responseText ? `: ${responseText.slice(0, 500)}` : ''}`);
        }
      } else {
        await getTransporter().sendMail({
          from: `"${env.MAIL_FROM_NAME}" <${env.MAIL_USER}>`,
          to: recipients.join(','),
          subject,
          html,
          text,
        });
      }
    } catch (err) {
      status = 'failed';
      errorMessage = safeErrorMessage(err);
      console.error('[EMAIL FAILED]', eventType, '-', errorMessage);
    }
  }

  try {
    await EmailLog.create({
      eventType,
      recipients,
      subject,
      // Never store OTP values in logs
      payloadSnapshot: eventType === 'otp' ? { ...meta, otp: undefined } : meta,
      status,
      errorMessage,
    });
  } catch (err) {
    console.error('[EmailLog write failed]', err.message);
  }
  return status;
}

module.exports = { sendMail };
