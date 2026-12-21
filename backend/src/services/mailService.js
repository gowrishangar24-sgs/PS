const nodemailer = require('nodemailer');
const env = require('../config/env');
const EmailLog = require('../models/EmailLog');

let transporter = null;
function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: env.MAIL_USER, pass: env.MAIL_PASS },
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

  if (!env.smtpConfigured()) {
    status = 'pending_smtp';
    console.log('\n[EMAIL - SMTP not configured, logged only]');
    console.log('  To     :', recipients.join(', '));
    console.log('  Subject:', subject);
    console.log('  Preview:', (text || html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 300), '\n');
  } else {
    try {
      await getTransporter().sendMail({
        from: `"${env.MAIL_FROM_NAME}" <${env.MAIL_USER}>`,
        to: recipients.join(','),
        subject,
        html,
        text,
      });
    } catch (err) {
      status = 'failed';
      errorMessage = err.message;
      console.error('[EMAIL FAILED]', subject, '-', err.message);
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
