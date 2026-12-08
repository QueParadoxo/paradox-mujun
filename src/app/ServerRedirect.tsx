import { Navigate, useParams } from 'react-router';
import { firstTextChannelId, getServer } from '../mocks/data';

/** `#/channels/:serverId` → primeiro canal de texto. */
export default function ServerRedirect() {
  const { serverId } = useParams();
  const server = getServer(serverId);
  const first = server ? firstTextChannelId(server) : undefined;
  return (
    <Navigate to={server && first ? `/channels/${server.id}/${first}` : '/channels/@me'} replace />
  );
}
