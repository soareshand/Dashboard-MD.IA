import { NextRequest, NextResponse } from 'next/server';
import { createHash, timingSafeEqual } from 'crypto';
import { SESSION_COOKIE, SESSION_MAX_AGE, createSession, parseUsers } from '@/lib/auth';

export const dynamic = 'force-dynamic';

function sha(s: string) {
  return createHash('sha256').update(s).digest();
}

export async function POST(req: NextRequest) {
  const secret = process.env.AUTH_SECRET;
  const users = parseUsers(process.env.AUTH_USERS);
  if (!secret || users.length === 0) {
    return NextResponse.json({ error: 'Login não configurado no servidor.' }, { status: 503 });
  }

  const { usuario, senha } = await req.json().catch(() => ({}));
  const u = String(usuario ?? '').trim().toLowerCase();
  const p = String(senha ?? '');

  // Compara todos os usuários em tempo constante, sem revelar qual campo errou.
  let match: string | null = null;
  for (const cand of users) {
    const userOk = timingSafeEqual(sha(cand.user.toLowerCase()), sha(u));
    const passOk = timingSafeEqual(sha(cand.pass), sha(p));
    if (userOk && passOk) match = cand.user;
  }

  if (!match) {
    await new Promise(r => setTimeout(r, 600));
    return NextResponse.json({ error: 'Usuário ou senha incorretos.' }, { status: 401 });
  }

  const prod = process.env.NODE_ENV === 'production';
  const res = NextResponse.json({ success: true });
  res.cookies.set(SESSION_COOKIE, await createSession(match, secret), {
    httpOnly: true,
    secure: prod,
    // 'none' permite o painel funcionar dentro do iframe (?embed=true) do CRM.
    sameSite: prod ? 'none' : 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
  return res;
}
