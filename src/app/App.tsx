import { HashRouter, Navigate, Route, Routes } from 'react-router';
import { supabaseConfigError } from '../lib/supabase';
import { ConfigErrorScreen } from './ConfigErrorScreen';
import { PlaceholderPage } from './PlaceholderPage';

export function App() {
  if (supabaseConfigError) {
    return <ConfigErrorScreen message={supabaseConfigError} />;
  }

  return (
    <HashRouter>
      <Routes>
        <Route path="/login" element={<PlaceholderPage route="#/login" />} />
        <Route path="/channels/@me" element={<PlaceholderPage route="#/channels/@me" />} />
        <Route
          path="/channels/:serverId/:channelId"
          element={<PlaceholderPage route="#/channels/:serverId/:channelId" />}
        />
        <Route path="/invite/:code" element={<PlaceholderPage route="#/invite/:code" />} />
        <Route path="/reset-password" element={<PlaceholderPage route="#/reset-password" />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </HashRouter>
  );
}
