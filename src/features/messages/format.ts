import type { Message } from '../../types/domain';

const timeFormat = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
const dayFormat = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long' });
const fullDayFormat = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: 'long',
  year: 'numeric',
});
const fullFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeStyle: 'short' });

export function formatTime(iso: string): string {
  return timeFormat.format(new Date(iso));
}

export function formatFullDate(iso: string): string {
  return fullFormat.format(new Date(iso));
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/** Rótulo do separador de data: "Hoje · 08 de dezembro", "Ontem · …" ou data completa. */
export function formatDayLabel(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (dayKey(d) === dayKey(now)) return `Hoje · ${dayFormat.format(d)}`;
  if (dayKey(d) === dayKey(yesterday)) return `Ontem · ${dayFormat.format(d)}`;
  return fullDayFormat.format(d);
}

/** Mensagens do mesmo autor, no mesmo dia, até 7 minutos depois, sem resposta. */
const GROUP_WINDOW_MS = 7 * 60 * 1000;

export type FeedItem =
  | { kind: 'day'; key: string; label: string }
  | { kind: 'message'; key: string; message: Message; grouped: boolean };

export function buildFeed(messages: Message[], now = new Date()): FeedItem[] {
  const items: FeedItem[] = [];
  let previous: Message | undefined;
  for (const message of messages) {
    const date = new Date(message.createdAt);
    const newDay = !previous || dayKey(new Date(previous.createdAt)) !== dayKey(date);
    if (newDay) {
      items.push({
        kind: 'day',
        key: `day-${dayKey(date)}`,
        label: formatDayLabel(message.createdAt, now),
      });
    }
    const grouped =
      !newDay &&
      previous !== undefined &&
      previous.authorId === message.authorId &&
      !message.replyTo &&
      date.getTime() - new Date(previous.createdAt).getTime() <= GROUP_WINDOW_MS;
    items.push({ kind: 'message', key: message.id, message, grouped });
    previous = message;
  }
  return items;
}
