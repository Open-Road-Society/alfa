import { useMemo } from 'react';
import { PALETTES, useThemeName, type ThemeName } from 'gandini';
import { colors } from '../constants/colors';
import { useAppSelector } from '../store/store';
import {
  COLOR_GRAY_160,
  COLOR_GRAY_180,
  COLOR_GRAY_40,
  COLOR_GRAY_74,
} from '../constants/config';

const D = PALETTES.dark;
const L = PALETTES.light;

/**
 * The palette by name, for the theme in effect. Grounds, cards, type and lines
 * follow it; brand, status and badge colours are the same on both.
 */
export const DarkColors = {
  ...colors,
  // The three surfaces: the app's ground, the cards on it, and what's sunk below.
  cream:    D.page,
  bg:       D.page,
  bgDark:   D.card,
  brg:      D.card,
  brgLight: D.card,
  brgDark:  D.sunk,
  segment:  D.card,
  segmentDark: D.card,
  secondary:COLOR_GRAY_40,
  inputBg:  D.sunk,
  inputBgDark: D.sunk,
  card:     D.card,
  // Text
  fg:       D.inkSoft,
  fgDark:   D.inkSoft,
  muted:    COLOR_GRAY_160,
  // Lines
  border:   D.line,
  borderDark: D.fieldEdge,
  // A field's edge and its placeholder, the same in every input in the app.
  inputBorder: COLOR_GRAY_74,
  placeholder: COLOR_GRAY_160,
  grey:     COLOR_GRAY_180,
  greyLight: D.inkSoft,
} as const;

export const LightColors: Record<keyof typeof DarkColors, string> = {
  ...DarkColors,
  cream:    L.page,
  bg:       L.page,
  bgDark:   L.card,
  brg:      L.card,
  brgLight: L.card,
  brgDark:  L.sunk,
  segment:  L.card,
  segmentDark: L.card,
  secondary: L.sunk,
  inputBg:  L.card,
  inputBgDark: L.card,
  card:     L.card,
  fg:       L.inkSoft,
  fgDark:   L.inkSoft,
  muted:    '#6E6A64',
  border:   L.line,
  borderDark: L.fieldEdge,
  inputBorder: L.fieldEdge,
  placeholder: '#8C8780',
  grey:     '#5C5852',
  greyDark: '#6E6A64',
  greyLight: L.inkSoft,
};

export type ThemeColors = typeof colors;

const BY_THEME: Record<ThemeName, ThemeColors> = {
  dark: DarkColors as unknown as ThemeColors,
  light: LightColors as unknown as ThemeColors,
};

/**
 * The colours for the theme in effect and this account. For pro/admin members
 * `primaryAlt` is remapped to the Pro colour, so every screen written against
 * it picks up the brand without asking.
 */
export function useColors(): ThemeColors {
  const theme = useThemeName();
  const accountType = useAppSelector((s) => s.auth.userInfo?.accountType);
  const isPro = accountType === 'pro' || accountType === 'admin';
  return useMemo(() => {
    const base = BY_THEME[theme];
    return isPro ? { ...base, primaryAlt: colors.pro as unknown as typeof colors.primaryAlt } : base;
  }, [theme, isPro]);
}
