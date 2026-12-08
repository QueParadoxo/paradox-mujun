import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from './useAuth';

interface FromState {
  from?: string;
}

/** Rotas do app: sem sessão → #/login (guardando a rota pedida). */
export function RequireAuth() {
  const { status } = useAuth();
  const location = useLocation();
  if (status !== 'signedIn') {
    return <Navigate to="/login" replace state={{ from: location.pathname } satisfies FromState} />;
  }
  return <Outlet />;
}

/** Só rotas internas do app (evita redirecionar para outro lugar). */
function isReturnTarget(path: string | undefined): path is string {
  return Boolean(path && (path.startsWith('/channels/') || path.startsWith('/invite/')));
}

/** Login e cadastro: com sessão → volta para a rota pedida (canal ou convite) ou #/channels/@me. */
export function GuestOnly() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'signedIn') {
    const from = (location.state as FromState | null)?.from;
    const target = isReturnTarget(from) ? from : '/channels/@me';
    return <Navigate to={target} replace />;
  }
  return <Outlet />;
}
