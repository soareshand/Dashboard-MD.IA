import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

// Mantém o projeto Supabase ativo (o plano gratuito pausa após ~7 dias sem atividade).
// Chamado diariamente pelo Vercel Cron (vercel.json). Faz uma consulta mínima e não retorna dados.
export async function GET() {
  const { error } = await supabase.from('clientes').select('id', { head: true, count: 'exact' }).limit(1);
  if (error) {
    console.error('[ping] supabase error', error.message);
    return NextResponse.json({ ok: false }, { status: 503 });
  }
  return NextResponse.json({ ok: true, at: new Date().toISOString() });
}
