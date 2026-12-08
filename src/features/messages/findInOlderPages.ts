/** Percorre páginas na ordem do cursor até localizar uma mensagem ou chegar ao início. */
export async function findInOlderPages<T extends { id: string }>(
  id: string,
  next: () => Promise<{ rows: T[]; hasMore: boolean }>,
): Promise<boolean> {
  for (;;) {
    const { rows, hasMore } = await next();
    if (rows.some((row) => row.id === id)) return true;
    if (!hasMore) return false;
  }
}
