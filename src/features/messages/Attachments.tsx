import { useEffect, useState } from 'react';
import { getSupabase } from '../../lib/supabase';
import { friendlyDataError, logSupabaseError } from '../../lib/errors';
import { attachmentPath, type AttachmentRow } from './messageExtras';

export const MAX_FILE_SIZE = 5 * 1024 * 1024;

export function FilePreview({ file, onRemove }: { file: File; onRemove: () => void }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => setUrl(typeof reader.result === 'string' ? reader.result : '');
    reader.readAsDataURL(file);
    return () => reader.abort();
  }, [file]);
  return (
    <span>
      {url && <img src={url} alt={`Prévia de ${file.name}`} />} {file.name}{' '}
      <button type="button" aria-label={`Remover ${file.name}`} onClick={onRemove}>
        ×
      </button>
    </span>
  );
}

async function compress(file: File): Promise<File> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return file;
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, file.type, 0.82),
    );
    return blob && blob.size < file.size ? new File([blob], file.name, { type: file.type }) : file;
  } finally {
    bitmap.close();
  }
}

// eslint-disable-next-line react-refresh/only-export-components
export async function uploadAttachments(
  files: File[],
  kind: 'channel' | 'dm',
  channelId: string,
  messageId: string,
  userId: string,
) {
  const db = getSupabase();
  for (const original of files) {
    const file = await compress(original).catch(() => original);
    if (file.size <= 0 || file.size > MAX_FILE_SIZE)
      throw new Error('Cada arquivo deve ter até 5 MB.');
    const path = attachmentPath(kind, channelId, crypto.randomUUID(), file.name);
    const uploaded = await db.storage
      .from('attachments')
      .upload(path, file, { contentType: file.type || 'application/octet-stream' });
    if (uploaded.error) {
      logSupabaseError('attachments.upload', uploaded.error);
      throw new Error(friendlyDataError(uploaded.error));
    }
    const { error } = await db
      .from('attachments')
      .insert({
        id: crypto.randomUUID(),
        message_id: messageId,
        uploader_id: userId,
        storage_path: path,
        file_name: file.name.slice(0, 255),
        mime_type: file.type || 'application/octet-stream',
        size_bytes: file.size,
        width: null,
        height: null,
      });
    if (error) {
      logSupabaseError('attachments.insert', error);
      const removed = await db.storage.from('attachments').remove([path]);
      if (removed.error) logSupabaseError('attachments.cleanup', removed.error);
      throw new Error(friendlyDataError(error));
    }
  }
}

export function Attachment({ attachment }: { attachment: AttachmentRow }) {
  const [url, setUrl] = useState('');
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      const { data, error: err } = await getSupabase()
        .storage.from('attachments')
        .createSignedUrl(attachment.storage_path, 900);
      if (!active) return;
      if (err) {
        logSupabaseError('attachments.signed_url', err);
        setError('Não foi possível carregar o anexo.');
      } else setUrl(data.signedUrl);
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 13 * 60 * 1000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [attachment.storage_path]);
  useEffect(() => {
    if (!open) return;
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [open]);
  if (error) return <p role="alert">{error}</p>;
  if (!url) return <p>Carregando anexo…</p>;
  if (attachment.mime_type.startsWith('image/'))
    return (
      <>
        <button
          type="button"
          className="attachment-image"
          onClick={() => setOpen(true)}
          aria-label={`Ampliar ${attachment.file_name}`}
        >
          <img src={url} alt={attachment.file_name} />
        </button>
        {open && (
          <div className="attachment-viewer" role="dialog" aria-label="Visualizador de imagem">
            <button type="button" onClick={() => setOpen(false)}>
              Fechar
            </button>
            <img src={url} alt={attachment.file_name} />
          </div>
        )}
      </>
    );
  return (
    <a href={url} download={attachment.file_name} target="_blank" rel="noopener noreferrer">
      📎 {attachment.file_name} ({Math.ceil(attachment.size_bytes / 1024)} KB) — Baixar
    </a>
  );
}
