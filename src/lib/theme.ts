/**
 * Motor de tema do Paradox Mujun (Proposta D — Obsidiana Nocturne).
 *
 * Só funções puras (sem DOM nem localStorage), para poderem ser testadas
 * isoladamente. A lógica segue a prévia `docs/previas/proposta-d.html`:
 * - `--accent` é calibrado para contraste >= 3.5:1 contra `--bg-elevated`;
 * - `--accent-text` é calibrado para contraste >= 4.5:1 contra `--bg-base`;
 * - `--accent-contrast` (texto sobre o botão) é escolhido para >= 4.5:1.
 */

export type ThemeMode = 'dark' | 'light' | 'oled';

export const THEME_MODES: readonly ThemeMode[] = ['dark', 'light', 'oled'];

/** D2 Violeta Mujun — destaque padrão oficial (`accent_color = null` no banco). */
export const DEFAULT_ACCENT = '#7C3AED';

export interface AccentPreset {
  name: string;
  hex: string;
}

/** Os 8 presets da Proposta D (mesma ordem da prévia). */
export const ACCENT_PRESETS: readonly AccentPreset[] = [
  { name: 'Violeta Mujun (Padrão)', hex: '#7C3AED' },
  { name: 'Índigo Nocturne', hex: '#5A52E8' },
  { name: 'Fúcsia', hex: '#C026D3' },
  { name: 'Esmeralda', hex: '#10B981' },
  { name: 'Ciano', hex: '#0EA5E9' },
  { name: 'Rubi', hex: '#F43F5E' },
  { name: 'Âmbar', hex: '#F59E0B' },
  { name: 'Grafite', hex: '#64748B' },
];

/** `--bg-elevated` de cada modo (superfície onde o botão de destaque aparece). */
export const SURFACE_BY_MODE: Readonly<Record<ThemeMode, string>> = {
  dark: '#0D0D11',
  light: '#FFFFFF',
  oled: '#08080B',
};

/** `--bg-base` de cada modo (fundo do chat, onde links e menções aparecem). */
export const BASE_BY_MODE: Readonly<Record<ThemeMode, string>> = {
  dark: '#000000',
  light: '#FFFFFF',
  oled: '#000000',
};

/** Valores oficiais do D2 em escuro/OLED (tabela da identidade visual). */
const OFFICIAL_DEFAULT_DARK = {
  accent: '#7C3AED',
  accentHover: '#6D28D9',
  accentText: '#B794FF',
} as const;

export const MIN_SURFACE_RATIO = 3.5;
export const MIN_TEXT_RATIO = 4.5;

const DARK_TEXT = '#09090B';
const WHITE = '#FFFFFF';
const BLACK = '#000000';

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface Hsl {
  h: number;
  s: number;
  l: number;
}

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'dark' || value === 'light' || value === 'oled';
}

/** Aceita `#RRGGBB` (ou `RRGGBB`) e devolve em maiúsculas; senão `null`. */
export function normalizeHex(value: string): string | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(value.trim());
  return m?.[1] ? `#${m[1].toUpperCase()}` : null;
}

export function hexToRgb(hex: string): Rgb {
  const normalized = normalizeHex(hex);
  if (!normalized) throw new Error(`Cor inválida: ${hex}`);
  const n = parseInt(normalized.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  return (
    '#' +
    [r, g, b]
      .map((v) =>
        Math.max(0, Math.min(255, Math.round(v)))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
      .toUpperCase()
  );
}

export function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
    else if (max === gn) h = ((bn - rn) / d + 2) / 6;
    else h = ((rn - gn) / d + 4) / 6;
  }
  return { h: h * 360, s: s * 100, l: l * 100 };
}

export function hslToRgb({ h, s, l }: Hsl): Rgb {
  const hn = h / 360;
  const sn = s / 100;
  const ln = l / 100;
  if (sn === 0) {
    const v = ln * 255;
    return { r: v, g: v, b: v };
  }
  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  const channel = (t0: number): number => {
    let t = t0;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return { r: channel(hn + 1 / 3) * 255, g: channel(hn) * 255, b: channel(hn - 1 / 3) * 255 };
}

/** Luminância relativa WCAG 2.1. */
export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const [rl, gl, bl] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }) as [number, number, number];
  return 0.2126 * rl + 0.7152 * gl + 0.0722 * bl;
}

/** Razão de contraste WCAG entre duas cores (1 a 21). */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function shiftLightness(hex: string, delta: number, min = 0, max = 100): string {
  const hsl = rgbToHsl(hexToRgb(hex));
  return rgbToHex(hslToRgb({ ...hsl, l: Math.max(min, Math.min(max, hsl.l + delta)) }));
}

/**
 * Ajusta a luminosidade (HSL L, passos de 2%) até atingir `minRatio` contra `bgHex`:
 * clareia nos modos escuros e escurece no claro.
 */
export function adjustForBackground(
  hex: string,
  bgHex: string,
  mode: ThemeMode,
  minRatio: number,
): { hex: string; adjusted: boolean } {
  let current = normalizeHex(hex) ?? DEFAULT_ACCENT;
  const hsl = rgbToHsl(hexToRgb(current));
  const step = mode === 'light' ? -2 : 2;
  let adjusted = false;
  for (let i = 0; i < 45 && contrastRatio(current, bgHex) < minRatio; i++) {
    hsl.l = Math.max(8, Math.min(92, hsl.l + step));
    current = rgbToHex(hslToRgb(hsl));
    adjusted = true;
  }
  return { hex: current, adjusted };
}

/** Escolhe o texto sobre o botão e, se preciso, mexe no botão (±1%) até >= 4.5:1. */
export function resolveButtonText(buttonHex: string): { button: string; text: string } {
  const pick = (bg: string): string => {
    const white = contrastRatio(bg, WHITE);
    const dark = contrastRatio(bg, DARK_TEXT);
    if (Math.max(white, dark) >= MIN_TEXT_RATIO) return white >= dark ? WHITE : DARK_TEXT;
    return contrastRatio(bg, BLACK) >= white ? BLACK : WHITE;
  };
  let button = buttonHex;
  let text = pick(button);
  // Tons intermediários raros: afasta o botão do texto escolhido até cumprir AA.
  for (let i = 0; i < 25 && contrastRatio(button, text) < MIN_TEXT_RATIO; i++) {
    button = shiftLightness(button, text === WHITE ? -1 : 1);
    text = pick(button);
  }
  return { button, text };
}

export interface AccentTokens {
  accent: string;
  accentHover: string;
  accentContrast: string;
  accentText: string;
  accentSoft: string;
  accentGlow: string;
  mentionBg: string;
  mentionBorder: string;
}

export interface ResolvedAccent {
  /** Cor escolhida pelo usuário (normalizada) ou o padrão. */
  source: string;
  tokens: AccentTokens;
  /** O tom foi calibrado automaticamente para manter a leitura neste modo. */
  adjusted: boolean;
  /** Contraste do texto sobre o botão (`--accent-contrast` em `--accent`). */
  buttonRatio: number;
  /** Contraste de `--accent-text` sobre `--bg-base`. */
  textRatio: number;
}

/**
 * Calcula todos os tokens `--accent*` para uma cor e um modo.
 * `rawAccent` nulo ou inválido usa o padrão D2 (#7C3AED).
 */
export function resolveAccentTokens(rawAccent: string | null, mode: ThemeMode): ResolvedAccent {
  const source = (rawAccent && normalizeHex(rawAccent)) || DEFAULT_ACCENT;
  const surface = SURFACE_BY_MODE[mode];
  const base = BASE_BY_MODE[mode];

  let accent: string;
  let hover: string;
  let text: string;
  let adjusted: boolean;

  if (source === DEFAULT_ACCENT && mode !== 'light') {
    // Valores oficiais testados da identidade visual (D2 em escuro/OLED).
    accent = OFFICIAL_DEFAULT_DARK.accent;
    hover = OFFICIAL_DEFAULT_DARK.accentHover;
    text = OFFICIAL_DEFAULT_DARK.accentText;
    adjusted = false;
  } else {
    const forSurface = adjustForBackground(source, surface, mode, MIN_SURFACE_RATIO);
    const forText = adjustForBackground(source, base, mode, MIN_TEXT_RATIO);
    accent = forSurface.hex;
    text = forText.hex;
    adjusted = forSurface.adjusted || forText.adjusted;
    const hsl = rgbToHsl(hexToRgb(accent));
    hover = rgbToHex(hslToRgb({ ...hsl, l: Math.max(10, Math.min(90, hsl.l - 7)) }));
  }

  const button = resolveButtonText(accent);
  if (button.button !== accent) {
    accent = button.button;
    adjusted = true;
  }

  const { r, g, b } = hexToRgb(accent);
  const rgb = `${r}, ${g}, ${b}`;
  return {
    source,
    adjusted,
    buttonRatio: contrastRatio(accent, button.text),
    textRatio: contrastRatio(text, base),
    tokens: {
      accent,
      accentHover: hover,
      accentContrast: button.text,
      accentText: text,
      accentSoft: `rgba(${rgb}, 0.16)`,
      accentGlow: `0 8px 20px rgba(${rgb}, 0.28)`,
      mentionBg: `rgba(${rgb}, 0.15)`,
      mentionBorder: accent,
    },
  };
}

/** Converte os tokens em variáveis CSS prontas para `style.setProperty`. */
export function accentTokensToCssVars(tokens: AccentTokens): Record<string, string> {
  return {
    '--accent': tokens.accent,
    '--accent-hover': tokens.accentHover,
    '--accent-contrast': tokens.accentContrast,
    '--accent-text': tokens.accentText,
    '--accent-soft': tokens.accentSoft,
    '--accent-glow': tokens.accentGlow,
    '--mention-bg': tokens.mentionBg,
    '--mention-border': tokens.mentionBorder,
  };
}
