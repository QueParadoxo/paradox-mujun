import { useEffect, useState } from 'react';
export function useTimedOut(until: string | null | undefined) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    refresh();
    if (!until) return;
    const delay = new Date(until).getTime() - Date.now();
    if (delay <= 0) return;
    const timer = setTimeout(refresh, Math.min(delay + 50, 2147483647));
    return () => clearTimeout(timer);
  }, [until]);
  return Boolean(until && new Date(until).getTime() > now);
}
