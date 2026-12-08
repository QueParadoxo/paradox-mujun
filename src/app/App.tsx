import { lazy, Suspense } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router';
import { GuestOnly, RequireAuth } from '../features/auth/RouteGuards';
import { supabaseConfigError } from '../lib/supabase';
import { ConfigErrorScreen } from './ConfigErrorScreen';
import { PlaceholderPage } from './PlaceholderPage';
import { RouteFallback } from './RouteFallback';

// Telas carregadas sob demanda (reduz o bundle inicial).
const LandingPage = lazy(() => import('../features/landing/LandingPage'));
const LoginPage = lazy(() => import('../features/auth/LoginPage'));
const RegisterPage = lazy(() => import('../features/auth/RegisterPage'));
const ResetPasswordPage = lazy(() => import('../features/auth/ResetPasswordPage'));
const AppShell = lazy(() => import('./AppShell'));
const ServerRedirect = lazy(() => import('./ServerRedirect'));

export function App() {
  if (supabaseConfigError) {
    return <ConfigErrorScreen message={supabaseConfigError} />;
  }

  return (
    <HashRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route element={<GuestOnly />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route element={<RequireAuth />}>
            <Route path="/channels/@me" element={<AppShell />} />
            <Route path="/channels/@me/:dmId" element={<AppShell />} />
            <Route path="/channels/:serverId" element={<ServerRedirect />} />
            <Route path="/channels/:serverId/:channelId" element={<AppShell />} />
            <Route path="/invite/:code" element={<PlaceholderPage route="#/invite/:code" />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </HashRouter>
  );
}
