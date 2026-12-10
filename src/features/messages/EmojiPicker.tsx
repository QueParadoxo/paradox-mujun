import { useState } from 'react';

const groups = [
  {
    name: 'Rostos',
    items: [
      ['😀', 'sorriso'],
      ['😂', 'rindo'],
      ['😍', 'apaixonado'],
      ['😢', 'triste'],
      ['😮', 'surpreso'],
      ['🤔', 'pensando'],
      ['🥳', 'festa'],
      ['😭', 'chorando'],
    ],
  },
  {
    name: 'Gestos',
    items: [
      ['👍', 'legal'],
      ['👎', 'não gostei'],
      ['👏', 'aplausos'],
      ['🙏', 'obrigado'],
      ['👀', 'olhos'],
      ['💪', 'força'],
      ['👋', 'oi'],
    ],
  },
  {
    name: 'Símbolos',
    items: [
      ['❤️', 'coração'],
      ['🔥', 'fogo'],
      ['🎉', 'comemoração'],
      ['✨', 'brilho'],
      ['✅', 'sim'],
      ['❌', 'não'],
      ['💡', 'ideia'],
    ],
  },
] as const;

export function EmojiPicker({
  userId,
  onChoose,
  onClose,
}: {
  userId: string;
  onChoose: (emoji: string) => void;
  onClose: () => void;
}) {
  const key = `mujun:${userId}:recent-emojis`;
  const [query, setQuery] = useState('');
  const [recent, setRecent] = useState<string[]>(() => {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(parsed)
        ? parsed.filter((x): x is string => typeof x === 'string').slice(0, 12)
        : [];
    } catch {
      return [];
    }
  });
  const choose = (emoji: string) => {
    const next = [emoji, ...recent.filter((item) => item !== emoji)].slice(0, 12);
    setRecent(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* armazenamento opcional */
    }
    onChoose(emoji);
    onClose();
  };
  return (
    <div className="emoji-picker" role="dialog" aria-label="Escolher emoji">
      <button type="button" onClick={onClose} aria-label="Fechar seletor de emoji">
        ×
      </button>
      <input
        aria-label="Buscar emoji"
        placeholder="Buscar emoji"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {!query && recent.length > 0 && (
        <section>
          <strong>Usados recentemente</strong>
          <div>
            {recent.map((emoji) => (
              <button type="button" key={emoji} onClick={() => choose(emoji)}>
                {emoji}
              </button>
            ))}
          </div>
        </section>
      )}
      {groups.map((group) => {
        const items = group.items.filter(([emoji, label]) =>
          `${emoji} ${label}`.toLowerCase().includes(query.toLowerCase()),
        );
        return (
          items.length > 0 && (
            <section key={group.name}>
              <strong>{group.name}</strong>
              <div>
                {items.map(([emoji, label]) => (
                  <button
                    key={emoji}
                    type="button"
                    aria-label={label}
                    onClick={() => choose(emoji)}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </section>
          )
        );
      })}
    </div>
  );
}
