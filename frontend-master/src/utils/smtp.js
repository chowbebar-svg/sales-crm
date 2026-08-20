/** Shared SMTP helpers for CRM send + settings */

export function isSmtpConfigured(smtp) {
  if (!smtp) return false;
  return Boolean(
    String(smtp.host || '').trim() &&
      String(smtp.user || '').trim() &&
      String(smtp.pass || '').trim()
  );
}

export function smtpMissingMessage() {
  return 'Your personal SMTP is not set. Go to Settings & Mail, enter YOUR Host / Email / App Password, click Save My Credentials, then try again. Each employee uses their own mailbox.';
}
