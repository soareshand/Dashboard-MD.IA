import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE, verifySession, verifyAgentKey } from '@/lib/auth';

// Rotas que continuam públicas: quiz dos médicos (e os POSTs que ele faz) e o próprio login.
const PUBLIC_PREFIXES = ['/quiz/', '/login', '/api/auth/', '/api/submit-', '/api/validate-token', '/api/ping'];

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (PUBLIC_PREFIXES.some(p => pathname === p || pathname.startsWith(p))) return NextResponse.next();

  // Agente de IA: chave Bearer, leitura + escrita em allowlist, apenas em /api/*.
  if (pathname.startsWith('/api/') && await verifyAgentKey(req.headers, process.env.AGENT_API_KEY, req.method, pathname)) {
    return NextResponse.next();
  }

  const ok = await verifySession(req.cookies.get(SESSION_COOKIE)?.value, process.env.AUTH_SECRET);
  if (ok) return NextResponse.next();

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  const url = req.nextUrl.clone();
  url.pathname = '/login';
  url.search = '';
  if (pathname !== '/') url.searchParams.set('next', pathname + search);
  else if (search) url.searchParams.set('next', '/dashboard' + search);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:png|jpg|jpeg|svg|ico|webp|gif)$).*)'],
};
