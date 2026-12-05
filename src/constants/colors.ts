import { COLOR_COUNT_BADGE, BADGE_SAND, BADGE_CLAY, BADGE_LILAC, BADGE_SAGE, BADGE_SKY, COLOR_BLACK, COLOR_CREAM, COLOR_GOLD, COLOR_GRAY_102, COLOR_LIGHT_GREY, COLOR_GRAY_170, COLOR_GRAY_240, COLOR_GRAY_60, COLOR_GRAY_64, COLOR_GRAY_96, COLOR_GREEN, COLOR_GUARDS_RED, BRAND_BASIC, COLOR_PRIMARY, COLOR_PRO, COLOR_PRO_DARK, COLOR_RED, COLOR_SECONDARY, COLOR_SLATE, COLOR_TANGERINE, COLOR_TEAL, COLOR_WHITE, SURFACE_BLACK, COLOR_DARK_GREY } from './config';
// Static color constants mirroring tailwind.config.js
// Use these in StyleSheet.create() where NativeWind classes can't be used
// (e.g., navigator tabBarStyle, react-native-maps styles)

export const colors = {
  // Brand
  brg:       COLOR_DARK_GREY,
  brgDark:   SURFACE_BLACK,
  brgLight:  COLOR_DARK_GREY,

  // Accent
  // Hex, not `rgb()`. A dozen places tint these by appending an alpha pair —
  // `primaryAlt + '22'` — which is valid on a hex string and nonsense on an
  // `rgb(...)` one, so every one of those tints was silently rendering as a
  // solid fill. Same colours, in the notation the rest of the app assumes.
  primaryAlt: COLOR_PRIMARY,
  primaryPro: COLOR_PRO_DARK,
  pro:       COLOR_PRO,
  guards:    COLOR_GUARDS_RED,
  tangerine: COLOR_TANGERINE,
  green:     COLOR_GREEN,

  // Semantic
  cream:     COLOR_CREAM,
  bg:        COLOR_CREAM,
  bgDark:    COLOR_DARK_GREY,
  fg:        SURFACE_BLACK,
  fgDark:    COLOR_LIGHT_GREY,
  border:    COLOR_GRAY_170,
  borderDark:COLOR_GRAY_60,
  muted:     COLOR_GRAY_64,
  secondary: COLOR_SECONDARY,
  inputBg:   COLOR_WHITE,
  inputBgDark: SURFACE_BLACK,
  inputBorder: COLOR_GRAY_96,
  // A field's placeholder — see useColors' dark value.
  placeholder: COLOR_LIGHT_GREY,
  segment:   COLOR_GRAY_240,
  segmentDark: COLOR_DARK_GREY,

  // Surfaces
  card:      COLOR_WHITE,
  // Grays
  grey:      COLOR_LIGHT_GREY,
  greyDark:  COLOR_GRAY_102,
  greyLight: COLOR_LIGHT_GREY,

  // Status
  red:       COLOR_RED,
  // Count bubbles and unread dots — see COLOR_COUNT_BADGE.
  countBadge: COLOR_COUNT_BADGE,
  gold:      COLOR_GOLD,
  teal:      COLOR_TEAL,
  blue:      COLOR_SLATE,
  // The blue that reads as a link on a dark ground — `blue` above is a slate
  // used as a surface, not as text.
  blueLight: BRAND_BASIC,

  // Badges
  badgeListing: BADGE_SAGE,
  badgeWant:    BADGE_CLAY,
  badgeGarage:  BADGE_CLAY,
  badgeEvent:   BADGE_SAND,
  badgeGroup:   BADGE_LILAC,
  badgeRecord:  BADGE_SKY,
  badgeDefault: BADGE_SAND,
  badgeSpot:    BADGE_CLAY,
  badgeUpdate:  BADGE_SKY,
  badgeUpdateFg: COLOR_WHITE,
  badgeFg:      COLOR_BLACK,
} as const;

export type ColorKey = keyof typeof colors;



// Post type and category badge colours live in gandini (tokens/postTypes).
export { BADGE_COLORS, CATEGORY_BADGE_COLORS } from 'gandini/tokens';

/**
 * A palette colour at a given alpha.
 *
 * Gradients have to fade to a *transparent version of the destination colour*,
 * not to plain `transparent` — that interpolates through transparent black and
 * leaves a grey cast partway down the ramp.
 */
export function withAlpha(hex: string, alpha: number): string {
  const m = hex.match(/^#([0-9a-f]{6})$/i);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
