import { HashRouter, Navigate, Route, Routes } from 'react-router';
import { LoginPage } from '../features/auth/LoginPage';
import { supabaseConfigError } from '../lib/supabase';
import { AppShell, ServerRedirect } from './AppShell';
import { ConfigErrorScreen } from './ConfigErrorScreen';
import { PlaceholderPage } from './PlaceholderPage';

export function App() {
  if (supabaseConfigError) {
    return <ConfigErrorScreen message={supabaseConfigError} />;
  }

  return (
    <HashRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/channels/@me" element={<AppShell />} />
        <Route path="/channels/@me/:dmId" element={<AppShell />} />
        <Route path="/channels/:serverId" element={<ServerRedirect />} />
        <Route path="/channels/:serverId/:channelId" element={<AppShell />} />
        <Route path="/invite/:code" element={<PlaceholderPage route="#/invite/:code" />} />
        <Route path="/reset-password" element={<PlaceholderPage route="#/reset-password" />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </HashRouter>
  );
}
