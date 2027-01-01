import { COLOR_WHITE } from 'gandini';
import { COLOR_BLACK, COLOR_GLOBAL_BG, COLOR_DARK_GREY, COLOR_LIGHT_GREY, BRAND_BASIC, BRAND_PRO, TINT, PALETTES } from 'gandini/tokens';

/**
 * The Open Road Society palette, as alfa ships it.
 *
 * Dark here, `lightColors` below for the light theme. `primaryAlt` is the basic member's blue and `pro` the Pro red;
 * `useColors` swaps one for the other so a screen written against `primaryAlt`
 * follows the account without asking. Hex throughout — a dozen places tint
 * these by appending an alpha pair (`primaryAlt + '22'`), which only works on a
 * hex string — so the colours tinted that way (brand, card) stay hex; the
 * borders and quiet greys are gandini's see-through TINTs.
 */
export const colors = {
  // Grounds and surfaces — gandini's core palette.
  brg:       COLOR_DARK_GREY,
  brgDark:   COLOR_BLACK,
  brgLight:  COLOR_DARK_GREY,

  primaryAlt: BRAND_BASIC,
  primaryPro: BRAND_PRO,
  // The Pro red — alfa's COLOR_PRO reads it from here.
  pro:       BRAND_PRO,
  proLight:  '#F7CE8C',
  proDark:   '#82683F',
  guards:    '#D00000',
  tangerine: '#FA7921',
  green:     '#85C27D',
  success:   '#2FA84F',

  // The page is the global background, cards and controls dark grey.
  cream:     COLOR_GLOBAL_BG,
  bg:        COLOR_GLOBAL_BG,
  segment:   COLOR_DARK_GREY,
  secondary: COLOR_DARK_GREY,
  card:      COLOR_DARK_GREY,
  fg:        COLOR_LIGHT_GREY,
  muted:     TINT.muted,
  border:    TINT.faint,
  borderStrong: TINT.faint,
  inputBg:   COLOR_BLACK,
  inputBorder: TINT.faint,

  grey:      COLOR_LIGHT_GREY,
  greyDark:  TINT.muted,
  greyLight: COLOR_LIGHT_GREY,

  red:       '#EC4632',
  /** Waiting on you: count bubbles, unread dots, LIVE. alfa's COLOR_ALERT. */
  alert:     BRAND_BASIC,
  gold:      '#C1911B',
  teal:      '#01777A',
  blue:      '#2F3A4C',
  blueLight: BRAND_BASIC,
} as const;

export type ThemeColors = { [K in keyof typeof colors]: string };

/** The same names on the light theme: grounds, cards, type and lines change; brand and status don't. */
export const lightColors: ThemeColors = {
  ...colors,
  brg:       PALETTES.light.card,
  brgDark:   PALETTES.light.sunk,
  brgLight:  PALETTES.light.card,
  cream:     PALETTES.light.page,
  bg:        PALETTES.light.page,
  segment:   PALETTES.light.card,
  secondary: PALETTES.light.sunk,
  card:      PALETTES.light.card,
  fg:        PALETTES.light.inkSoft,
  muted:     PALETTES.light.muted,
  border:    PALETTES.light.faint,
  borderStrong: PALETTES.light.edge,
  inputBg:   PALETTES.light.card,
  inputBorder: PALETTES.light.fieldEdge,
  grey:      '#5C5852',
  greyDark:  PALETTES.light.muted,
  greyLight: '#5C5852',
};

/**
 * A palette colour at a given alpha. Gradients have to fade to a transparent
 * version of the destination colour, not plain `transparent`, or they pass
 * through grey on the way.
 */
export function withAlpha(hex: string, alpha: number): string {
  const m = hex.match(/^#([0-9a-f]{6})$/i);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Perceived brightness (0–255) of a `#rrggbb` colour. */
export function perceivedBrightness(color: string): number {
  const hex = color.replace('#', '');
  const full = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return 0;
  return (r * 299 + g * 587 + b * 114) / 1000;
}

/** Readable text for something sitting on `bg`: black on gold, white on dark. */
export function contrastText(bg: string): string {
  return perceivedBrightness(bg) < 140 ? COLOR_WHITE : '#000000';
}
