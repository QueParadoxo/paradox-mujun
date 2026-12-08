import { useCallback, useSyncExternalStore } from 'react';

/** `true` enquanto a media query casar (atualiza ao redimensionar). */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mql = window.matchMedia(query);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Abaixo de 1024px as colunas laterais viram gavetas (plano técnico, seção 11). */
export const NARROW_QUERY = '(max-width: 1023px)';
/** Celular: Configurações vira lista + tela com "Voltar". */
export const PHONE_QUERY = '(max-width: 768px)';
