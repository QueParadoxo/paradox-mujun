import { useEffect, useState } from 'react';
import { validateUsername } from '../../lib/validation';
import { checkUsernameAvailable } from './authApi';

export type UsernameCheck =
  | { state: 'empty' }
  | { state: 'invalid'; message: string }
  | { state: 'checking' }
  | { state: 'available' }
  | { state: 'taken' }
  | { state: 'error'; message: string };

const DEBOUNCE_MS = 400;

type Result = { username: string; available: boolean } | { username: string; error: string };

/** Confere o @usuário na RPC `is_username_available` enquanto a pessoa digita. */
export function useUsernameAvailability(raw: string): UsernameCheck {
  const username = raw.trim();
  const formatError = username ? validateUsername(username) : null;
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    if (!username || formatError) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void checkUsernameAvailable(username).then((res) => {
        if (cancelled) return;
        setResult(res.ok ? { username, available: res.data } : { username, error: res.error });
      });
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [username, formatError]);

  if (!username) return { state: 'empty' };
  if (formatError) return { state: 'invalid', message: formatError };
  if (!result || result.username !== username) return { state: 'checking' };
  if ('error' in result) return { state: 'error', message: result.error };
  return result.available ? { state: 'available' } : { state: 'taken' };
}
