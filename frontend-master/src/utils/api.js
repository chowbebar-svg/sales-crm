/** Backend API base URL (Render in production). */
export function getApiBaseUrl() {
  const raw =
    (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_API_URL) ||
    'https://backend-okzn.onrender.com';
  return String(raw).replace(/\/$/, '');
}

export function sendEmailApiUrl() {
  return `${getApiBaseUrl()}/api/send-email`;
}
