// Sessão assinada (HMAC-SHA256) via Web Crypto — funciona no Edge (middleware) e no Node.

export const SESSION_COOKIE = 'mdia_session';
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 dias

const enc = new TextEncoder();

function toB64Url(bytes: Uint8Array): string {
  let s = '';
  bytes.forEach(b => { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64Url(str: string): string {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  return atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
}

async function sign(data: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  return toB64Url(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data))));
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function createSession(user: string, secret: string): Promise<string> {
  const payload = toB64Url(enc.encode(JSON.stringify({ u: user, exp: Date.now() + SESSION_MAX_AGE * 1000 })));
  return `${payload}.${await sign(payload, secret)}`;
}

export async function verifySession(token: string | undefined, secret: string | undefined): Promise<boolean> {
  if (!token || !secret) return false;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;
  if (!safeEqual(sig, await sign(payload, secret))) return false;
  try {
    const { exp } = JSON.parse(fromB64Url(payload));
    return typeof exp === 'number' && exp > Date.now();
  } catch {
    return false;
  }
}

// AUTH_USERS="usuario1:senha1,usuario2:senha2"
export function parseUsers(raw: string | undefined): Array<{ user: string; pass: string }> {
  return (raw ?? '')
    .split(',')
    .map(p => p.trim())
    .filter(Boolean)
    .map(p => {
      const i = p.indexOf(':');
      return i > 0 ? { user: p.slice(0, i).trim(), pass: p.slice(i + 1) } : null;
    })
    .filter((u): u is { user: string; pass: string } => u !== null && u.pass.length > 0);
}
