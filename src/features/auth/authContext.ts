import type { Session, User } from '@supabase/supabase-js';
import { createContext } from 'react';

export type AuthStatus = 'loading' | 'signedIn' | 'signedOut';

export interface AuthContextValue {
  status: AuthStatus;
  session: Session | null;
  user: User | null;
  /** Sessão aberta pelo link de "Esqueci minha senha" (evento PASSWORD_RECOVERY). */
  recovery: boolean;
  finishRecovery(): void;
  signOut(): Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
