import { describe, expect, it } from 'vitest';
import {
  ACCENT_PRESETS,
  BASE_BY_MODE,
  DEFAULT_ACCENT,
  MIN_TEXT_RATIO,
  SURFACE_BY_MODE,
  THEME_MODES,
  accentTokensToCssVars,
  contrastRatio,
  hexToRgb,
  hslToRgb,
  normalizeHex,
  resolveAccentTokens,
  rgbToHex,
  rgbToHsl,
} from './theme';

describe('normalizeHex', () => {
  it('aceita #RRGGBB e RRGGBB e devolve em maiúsculas', () => {
    expect(normalizeHex('#7c3aed')).toBe('#7C3AED');
    expect(normalizeHex(' 7C3AED ')).toBe('#7C3AED');
  });

  it('recusa formatos inválidos', () => {
    expect(normalizeHex('#FFF')).toBeNull();
    expect(normalizeHex('roxo')).toBeNull();
    expect(normalizeHex('#7C3AEDFF')).toBeNull();
  });
});

describe('conversões de cor', () => {
  it('ida e volta RGB ↔ HEX ↔ HSL preserva a cor', () => {
    for (const { hex } of ACCENT_PRESETS) {
      expect(rgbToHex(hexToRgb(hex))).toBe(hex);
      expect(rgbToHex(hslToRgb(rgbToHsl(hexToRgb(hex))))).toBe(hex);
    }
  });
});

describe('contrastRatio', () => {
  it('preto e branco têm 21:1', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
  });

  it('a mesma cor tem 1:1', () => {
    expect(contrastRatio('#7C3AED', '#7C3AED')).toBeCloseTo(1, 5);
  });

  it('D2 Violeta com branco fica perto de 5.7:1 (tabela da identidade)', () => {
    expect(contrastRatio('#7C3AED', '#FFFFFF')).toBeCloseTo(5.7, 1);
  });
});

describe('resolveAccentTokens', () => {
  it('padrão no modo escuro usa os valores oficiais do D2', () => {
    const r = resolveAccentTokens(null, 'dark');
    expect(r.source).toBe(DEFAULT_ACCENT);
    expect(r.adjusted).toBe(false);
    expect(r.tokens).toMatchObject({
      accent: '#7C3AED',
      accentHover: '#6D28D9',
      accentContrast: '#FFFFFF',
      accentText: '#B794FF',
    });
  });

  it('cor inválida volta para o padrão', () => {
    expect(resolveAccentTokens('banana', 'oled').source).toBe(DEFAULT_ACCENT);
  });

  it('todos os presets cumprem WCAG AA em todos os modos', () => {
    for (const mode of THEME_MODES) {
      for (const { hex } of ACCENT_PRESETS) {
        const r = resolveAccentTokens(hex, mode);
        expect(r.buttonRatio).toBeGreaterThanOrEqual(MIN_TEXT_RATIO);
        expect(r.textRatio).toBeGreaterThanOrEqual(MIN_TEXT_RATIO);
        expect(contrastRatio(r.tokens.accentText, BASE_BY_MODE[mode])).toBeCloseTo(r.textRatio);
      }
    }
  });

  it('azul quase invisível no OLED é clareado e marcado como ajustado', () => {
    const r = resolveAccentTokens('#0D1126', 'oled');
    expect(r.adjusted).toBe(true);
    expect(contrastRatio(r.tokens.accent, SURFACE_BY_MODE.oled)).toBeGreaterThanOrEqual(3.5);
    expect(r.textRatio).toBeGreaterThanOrEqual(MIN_TEXT_RATIO);
  });

  it('amarelo claríssimo no modo claro é escurecido', () => {
    const r = resolveAccentTokens('#FEF9C3', 'light');
    expect(r.adjusted).toBe(true);
    expect(contrastRatio(r.tokens.accent, SURFACE_BY_MODE.light)).toBeGreaterThanOrEqual(3.5);
    expect(r.textRatio).toBeGreaterThanOrEqual(MIN_TEXT_RATIO);
  });

  it('cores livres aleatórias sempre terminam com texto do botão >= 4.5:1', () => {
    const samples = ['#777777', '#808080', '#3366FF', '#00FF00', '#FF00FF', '#123456', '#ABCDEF'];
    for (const mode of THEME_MODES) {
      for (const hex of samples) {
        expect(resolveAccentTokens(hex, mode).buttonRatio).toBeGreaterThanOrEqual(MIN_TEXT_RATIO);
      }
    }
  });

  it('gera as 8 variáveis CSS do destaque', () => {
    const vars = accentTokensToCssVars(resolveAccentTokens('#10B981', 'dark').tokens);
    expect(Object.keys(vars)).toEqual([
      '--accent',
      '--accent-hover',
      '--accent-contrast',
      '--accent-text',
      '--accent-soft',
      '--accent-glow',
      '--mention-bg',
      '--mention-border',
    ]);
    expect(vars['--accent-soft']).toMatch(/^rgba\(\d+, \d+, \d+, 0\.16\)$/);
  });
});
