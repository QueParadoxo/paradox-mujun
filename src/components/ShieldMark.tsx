import { SHIELD_GLYPH_PATH } from './shieldGlyph';

interface Props {
  /** Tamanho em px do glifo (o quadrado é desenhado por quem usa). */
  size?: number;
  className?: string;
}

/** Kanji 盾 em SVG próprio; herda a cor do texto (`currentColor`). */
export function ShieldMark({ size = 20, className }: Props) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
      focusable="false"
    >
      <path d={SHIELD_GLYPH_PATH} fill="currentColor" />
    </svg>
  );
}

/** Logo completo: quadrado arredondado de 14px preenchido com o destaque. */
export function LogoMark({ size = 48 }: { size?: number }) {
  return (
    <span className="logo-mark" style={{ width: size, height: size }} aria-hidden="true">
      <ShieldMark size={Math.round(size * 0.5)} />
    </span>
  );
}
