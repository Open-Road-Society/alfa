import { Platform } from 'react-native';
import {
  Inter_300Light,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  Inter_900Black,
} from '@expo-google-fonts/inter';
import { Barlow_500Medium, Barlow_600SemiBold } from '@expo-google-fonts/barlow';

import { FONT_INTER, FONT_HEADING } from '../theme/fonts';

/**
 * The app's face — Inter; Barlow in gandini's headings, tabs and fields.
 * The names live in theme/fonts, so the shared components and the screens
 * agree on them; the font files are loaded here. See the note there on why
 * each weight is its own family.
 */
export { FONT_INTER, FONT_HEADING };

/**
 * Monospace — for the What's New button and panel only, where it reads as
 * release notes rather than as the app talking. Everywhere else is Inter. The
 * platforms' own mono, so there's no file to load; unlike Inter, `fontWeight`
 * works with it as usual.
 */
export const FONT_MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });

/**
 * Android's `monospace` comes in one weight and draws thin, so there every
 * mono style is set bold (the platform synthesises it) — the headings and the
 * body alike. iOS's Menlo keeps the weight the style asks for.
 */
export const monoWeight = (w: '400' | '600' | '700' | '800' = '400') =>
  (Platform.OS === 'android' ? 'bold' : w);

/** What App.tsx loads before the first screen draws — keyed by the names above. */
export const FONT_FILES = {
  [FONT_INTER.light]: Inter_300Light,
  [FONT_INTER.regular]: Inter_400Regular,
  [FONT_INTER.medium]: Inter_500Medium,
  [FONT_INTER.semibold]: Inter_600SemiBold,
  [FONT_INTER.bold]: Inter_700Bold,
  [FONT_INTER.extrabold]: Inter_800ExtraBold,
  [FONT_INTER.black]: Inter_900Black,
  [FONT_HEADING.medium]: Barlow_500Medium,
  [FONT_HEADING.semibold]: Barlow_600SemiBold,
};
