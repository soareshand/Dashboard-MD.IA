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

// Acesso de agentes de IA: chave estática em AGENT_API_KEY, enviada como
// "Authorization: Bearer <chave>" (ou header "x-api-key").
// Leitura (GET/HEAD) em qualquer /api/*; escrita (POST/PUT) apenas nas rotas da allowlist abaixo. Nunca DELETE.
const AGENT_WRITE_ROUTES: RegExp[] = [
  /^\/api\/contatos(\/[^/]+)?\/?$/,    // Monitoramento de Contato: criar e editar
  /^\/api\/clientes(\/[^/]+)?\/?$/,    // Clientes (membros): criar e editar
  /^\/api\/contratos(\/[^/]+)?\/?$/,   // Financeiro: contratos
  /^\/api\/renovacoes(\/[^/]+)?\/?$/,  // Financeiro: renovações
  /^\/api\/registrar-presenca\/?$/,    // Presença: registra uma sessão (substitui a sessão da data)
  // Fora de propósito: /api/presenca-clear (apaga toda a presença) e qualquer DELETE.
];

function agentMethodAllowed(method: string, pathname: string): boolean {
  if (method === 'GET' || method === 'HEAD') return true;
  if (method === 'POST' || method === 'PUT') return AGENT_WRITE_ROUTES.some(r => r.test(pathname));
  return false;
}

export async function verifyAgentKey(headers: Headers, expected: string | undefined, method: string, pathname: string): Promise<boolean> {
  if (!expected || expected.length < 24) return false;
  if (!agentMethodAllowed(method, pathname)) return false;
  const auth = headers.get('authorization') ?? '';
  const provided = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : (headers.get('x-api-key') ?? '').trim();
  if (!provided) return false;
  // Compara hashes para tempo constante independente do tamanho.
  const h = async (s: string) => toB64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))));
  return safeEqual(await h(provided), await h(expected));
}
