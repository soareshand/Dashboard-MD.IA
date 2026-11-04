'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';

export default function LoginForm() {
  const params = useSearchParams();
  const [usuario, setUsuario] = useState('');
  const [senha, setSenha] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario, senha }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Erro ao entrar.');
      const next = params.get('next');
      // só aceita caminhos internos
      window.location.href = next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro desconhecido.');
      setLoading(false);
    }
  }

  const inp = 'w-full bg-[#12122A] border border-[rgba(74,144,226,0.25)] rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-[#4A90E2] transition-all font-sora placeholder-[#555570]';

  return (
    <div className="min-h-screen bg-[#080812] flex items-center justify-center px-4">
      <form onSubmit={handleSubmit} className="card-gradient-border w-full max-w-sm p-8">
        <div className="flex flex-col items-center mb-6">
          <Image src="/MD.IA_Logotipo-removebg-preview.png" alt="MD.IA" width={64} height={64} className="rounded-xl object-contain mb-3" />
          <span className="font-orbitron text-[11px] font-bold text-[#3B9EF5] tracking-widest uppercase">MD.IA</span>
          <h1 className="font-orbitron text-2xl font-bold text-white tracking-wide">HUB</h1>
          <span className="text-xs text-[#a2a2b2] mt-1">Customer Success</span>
        </div>

        <label className="text-xs text-[#a2a2b2] mb-1 block">Usuário</label>
        <input
          value={usuario}
          onChange={e => setUsuario(e.target.value)}
          autoComplete="username"
          autoFocus
          className={inp + ' mb-4'}
        />
        <label className="text-xs text-[#a2a2b2] mb-1 block">Senha</label>
        <input
          type="password"
          value={senha}
          onChange={e => setSenha(e.target.value)}
          autoComplete="current-password"
          className={inp}
        />

        {error && <p className="text-[#F59E0B] text-xs mt-4">{error}</p>}

        <button
          type="submit"
          disabled={loading || !usuario || !senha}
          className="btn-glow w-full mt-6 py-3 rounded-xl text-white font-sora font-semibold text-sm disabled:opacity-60"
        >
          {loading ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}
