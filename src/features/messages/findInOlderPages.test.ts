import { describe, expect, it, vi } from 'vitest';
import { findInOlderPages } from './findInOlderPages';
describe('localizar resposta antiga', () => {
  it('percorre as paginas ate encontrar a mensagem', async () => {
    const next = vi
      .fn()
      .mockResolvedValueOnce({ rows: [{ id: '2' }], hasMore: true })
      .mockResolvedValueOnce({ rows: [{ id: '1' }], hasMore: false });
    expect(await findInOlderPages('1', next)).toBe(true);
    expect(next).toHaveBeenCalledTimes(2);
  });
  it('para no inicio quando a mensagem nao existe', async () => {
    const next = vi.fn().mockResolvedValue({ rows: [], hasMore: false });
    expect(await findInOlderPages('ausente', next)).toBe(false);
    expect(next).toHaveBeenCalledTimes(1);
  });
});
