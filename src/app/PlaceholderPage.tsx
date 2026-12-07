import { Link, useParams } from 'react-router';
import { supabaseHost } from '../lib/supabase';

interface Props {
  route: string;
}

/** Página provisória do Lote 0A: mostra a rota atual e o status da conexão. */
export function PlaceholderPage({ route }: Props) {
  const params = useParams();
  const paramText = Object.entries(params)
    .map(([key, value]) => `${key}: ${value ?? ''}`)
    .join(' · ');

  return (
    <main className="screen">
      <h1>Paradox Mujun — em construção</h1>
      <p>
        Rota: <code>{route}</code>
        {paramText && <span className="detail"> ({paramText})</span>}
      </p>
      <p className={supabaseHost ? 'status ok' : 'status error'}>
        {supabaseHost ? `Supabase configurado (${supabaseHost}).` : 'Supabase não configurado.'}
      </p>
      <nav className="links" aria-label="Rotas provisórias">
        <Link to="/login">#/login</Link>
        <Link to="/channels/@me">#/channels/@me</Link>
        <Link to="/channels/exemplo-servidor/exemplo-canal">#/channels/:serverId/:channelId</Link>
        <Link to="/invite/exemplo">#/invite/:code</Link>
        <Link to="/reset-password">#/reset-password</Link>
      </nav>
    </main>
  );
}
