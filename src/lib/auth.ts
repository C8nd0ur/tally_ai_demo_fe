const COOKIE = 'dt_access_token';
const AUTH_BASE = 'https://stgnexus.digit-tally.io/api/v1/account/auth';

export function getToken(): string | null {
  const match = document.cookie.match(new RegExp('(?:^|; )' + COOKIE + '=([^;]*)'));
  return match ? decodeURIComponent(match[1]) : null;
}

function setToken(token: string) {
  const expires = new Date(Date.now() + 8 * 60 * 60 * 1000).toUTCString();
  document.cookie = `${COOKIE}=${encodeURIComponent(token)}; expires=${expires}; path=/; SameSite=Strict`;
}

export function clearToken() {
  document.cookie = `${COOKIE}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
}

export async function signIn(email: string, password: string): Promise<void> {
  const r = await fetch(`${AUTH_BASE}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(json?.message || `HTTP ${r.status}`);
  const token = json?.data?.devToken ?? json?.devToken;
  if (!token) throw new Error('No access token in response');
  setToken(token);
}
