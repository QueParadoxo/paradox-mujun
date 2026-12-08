import { CircleAlert, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { BrandBackground } from '../../components/BrandBackground';
import { messageOf } from '../../lib/errors';
import { joinServerByInvite } from '../servers/serverApi';
import { serverInitials } from '../servers/serverModel';
import { useInvitePreview, useMyServers, useServerInvalidation } from '../servers/useServers';
import { extractInviteCode } from './inviteCode';
import '../auth/LoginPage.css';
import './InvitePage.css';

/** `#/invite/:code` — prévia do servidor e botão para entrar. */
export default function InvitePage() {
  const params = useParams();
  const code = extractInviteCode(params.code ?? '');
  const navigate = useNavigate();
  const invalidate = useServerInvalidation();
  const preview = useInvitePreview(code);
  const myServers = useMyServers();
  const [busy, setBusy] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const data = preview.data;
  const isMember = Boolean(data?.server_id && myServers.data?.some((s) => s.id === data.server_id));

  const onJoin = async () => {
    if (!code) return;
    setBusy(true);
    setJoinError(null);
    try {
      const result = await joinServerByInvite(code);
      await invalidate.servers();
      void navigate(
        result.channelId
          ? `/channels/${result.serverId}/${result.channelId}`
          : `/channels/${result.serverId}`,
        { replace: true },
      );
    } catch (err) {
      setJoinError(messageOf(err));
      setBusy(false);
    }
  };

  let body;
  if (!code) {
    body = (
      <InviteProblem message="Este link de convite não é válido. Confira se ele foi copiado inteiro." />
    );
  } else if (preview.isPending || myServers.isPending) {
    body = (
      <p className="invite-loading" aria-busy="true">
        Carregando convite…
      </p>
    );
  } else if (preview.isError) {
    body = <InviteProblem message={messageOf(preview.error)} />;
  } else if (!data || !data.server_id) {
    body = <InviteProblem message={data?.reason ?? 'Convite não encontrado.'} />;
  } else {
    const name = data.server_name ?? 'Servidor';
    body = (
      <>
        <p className="invite-kicker">Você recebeu um convite para entrar em</p>
        <div className="invite-server">
          <span className="invite-icon" aria-hidden="true">
            {data.icon_url ? <img src={data.icon_url} alt="" /> : serverInitials(name)}
          </span>
          <h1 className="invite-name">{name}</h1>
          <p className="invite-members">
            <Users size={14} aria-hidden="true" />
            {data.member_count} {data.member_count === 1 ? 'membro' : 'membros'}
          </p>
        </div>

        {isMember ? (
          <>
            <p className="form-notice is-ok" role="status">
              Você já está neste servidor.
            </p>
            <Link to={`/channels/${data.server_id}`} className="btn btn-primary btn-block">
              Abrir servidor
            </Link>
          </>
        ) : data.is_valid ? (
          <>
            {joinError && (
              <p className="form-notice is-error" role="alert">
                {joinError}
              </p>
            )}
            <button
              type="button"
              className="btn btn-primary btn-block"
              onClick={onJoin}
              disabled={busy}
            >
              {busy ? 'Entrando…' : 'Entrar no servidor'}
            </button>
          </>
        ) : (
          <p className="form-notice is-error" role="alert">
            <CircleAlert size={14} aria-hidden="true" className="invite-alert-icon" />
            {data.reason ?? 'Este convite não pode mais ser usado.'}
          </p>
        )}
      </>
    );
  }

  return (
    <BrandBackground>
      <main className="login-view">
        <div className="login-stack">
          <div className="login-card invite-card">{body}</div>
          <Link to="/channels/@me" className="login-back invite-back">
            Ir para o Início
          </Link>
        </div>
      </main>
    </BrandBackground>
  );
}

function InviteProblem({ message }: { message: string }) {
  return (
    <div className="invite-problem">
      <CircleAlert size={32} aria-hidden="true" />
      <h1 className="invite-name">Convite indisponível</h1>
      <p role="alert">{message}</p>
    </div>
  );
}
