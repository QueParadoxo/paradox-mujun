import { ImagePlus } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { ALLOWED_IMAGE_TYPES } from '../../lib/storage';

interface Props {
  /** Ícone atual (URL pública) — `null` se não tiver. */
  currentUrl: string | null;
  initials: string;
  /** `undefined` = sem mudança; `File` = novo ícone; `null` = remover. */
  value: File | null | undefined;
  onChange: (value: File | null | undefined) => void;
  disabled?: boolean;
}

/** Escolha do ícone do servidor com prévia (o envio acontece ao salvar). */
export function IconPicker({ currentUrl, initials, value, onChange, disabled }: Props) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const shown = value === null ? null : value instanceof File ? preview : currentUrl;

  const pick = (file: File) => {
    onChange(file);
    setPreview(null);
    const reader = new FileReader();
    reader.onload = () => setPreview(typeof reader.result === 'string' ? reader.result : null);
    reader.readAsDataURL(file);
  };

  return (
    <div className="icon-picker">
      <div className="icon-preview" aria-hidden="true">
        {shown ? <img src={shown} alt="" /> : initials || <ImagePlus size={24} />}
      </div>
      <div className="icon-picker-actions">
        <div className="row">
          <button
            type="button"
            className="btn"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
          >
            <ImagePlus size={14} aria-hidden="true" />
            {shown ? 'Trocar ícone' : 'Escolher ícone'}
          </button>
          {(shown || value instanceof File) && (
            <button
              type="button"
              className="btn"
              disabled={disabled}
              onClick={() => {
                onChange(currentUrl ? null : undefined);
                setPreview(null);
                if (inputRef.current) inputRef.current.value = '';
              }}
            >
              Remover
            </button>
          )}
        </div>
        <span>Opcional. JPG, PNG, WebP ou GIF (até 2 MB depois de comprimir).</span>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          className="sr-only"
          tabIndex={-1}
          aria-label="Arquivo do ícone"
          accept={ALLOWED_IMAGE_TYPES.join(',')}
          disabled={disabled}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) pick(file);
          }}
        />
      </div>
    </div>
  );
}
