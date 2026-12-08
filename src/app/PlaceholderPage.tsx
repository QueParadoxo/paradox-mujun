import { Link, useParams } from 'react-router';
import { LogoMark } from '../components/ShieldMark';
import { supabaseHost } from '../lib/supabase';

interface Props {
  route: string;
}

/** Rotas que ainda não têm tela (convite e nova senha): mostra a rota e a conexão. */
export function PlaceholderPage({ route }: Props) {
  const params = useParams();
  const paramText = Object.entries(params)
    .map(([key, value]) => `${key}: ${value ?? ''}`)
    .join(' · ');

  return (
    <main className="screen">
      <div className="screen-card">
        <LogoMark size={40} />
        <h1>Paradox Mujun — em construção</h1>
        <p>
          Rota: <code>{route}</code>
          {paramText && <span className="muted"> ({paramText})</span>}
        </p>
        <p className={supabaseHost ? 'text-ok' : 'text-error'}>
          {supabaseHost ? `Supabase configurado (${supabaseHost}).` : 'Supabase não configurado.'}
        </p>
        <nav className="screen-links" aria-label="Atalhos">
          <Link to="/login">Ir para o login</Link>
          <Link to="/channels/@me">Abrir o app</Link>
        </nav>
      </div>
    </main>
  );
}
