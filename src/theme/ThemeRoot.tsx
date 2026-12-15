import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, useColorScheme } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { vars } from 'nativewind';
import { ThemeProvider, PALETTES, themeCssVars, resolveTheme, type ThemeName } from 'gandini';
import { asThemePref, type ThemePref } from 'gandini/tokens';
import { useGetLoggedInUserQuery, useUpdateThemeMutation } from '../api/orsApi';
import { useAppSelector } from '../store/store';
import { getThemePref, setLocalThemePref, useThemePref } from './themePref';

/** NativeWind's copy of the palette (`bg-g-t-page`…), one per theme. */
/** The longest the splash waits on the profile for a theme, when the phone has none. */
const THEME_WAIT_MS = 1500;

const CSS_VARS: Record<ThemeName, ReturnType<typeof vars>> = {
  dark: vars(themeCssVars('dark')),
  light: vars(themeCssVars('light')),
};

/**
 * Picks the theme and hands it to everything below: gandini's components and
 * usePalette / makeStyles (context), NativeWind's themed classes (vars), and
 * the status bar.
 *
 * Also keeps this phone's copy of the preference in step with the account's:
 * the account's wins when the profile loads (a choice made on the web, or on
 * another phone), and a choice made here before signing in is saved to the
 * account that signs in, if it has none of its own.
 *
 * And it lifts the splash screen, once the theme is known — so the first
 * thing drawn is in the right one. Usually that's at once (the phone's copy,
 * read before anything draws). Signed in with no copy on the phone (a new
 * phone, or the first launch since themes) it waits for the profile, up to
 * THEME_WAIT_MS, rather than drawing dark and then switching.
 */
export function ThemeRoot({ children }: { children: React.ReactNode }) {
  const pref = useThemePref();
  const system = useColorScheme();
  const isLoggedIn = useAppSelector((s) => s.auth.isLoggedIn);
  const restoring = useAppSelector((s) => s.auth.restoring);
  // Signing in hands back the profile, theme and all, before the full fetch.
  const signedInTheme = useAppSelector((s) => asThemePref(s.auth.userInfo?.theme));
  const { data: me } = useGetLoggedInUserQuery(undefined, { skip: !isLoggedIn });
  const [saveTheme] = useUpdateThemeMutation();
  const loaded = !!me;
  const accountPref = asThemePref(me?.theme);
  // Nothing on the phone: the account's, from the first frame it's known.
  const name = resolveTheme(pref ?? accountPref ?? signedInTheme, system);

  const [waitedOut, setWaitedOut] = useState(false);
  const waiting = !pref && !waitedOut && (restoring || (isLoggedIn && !loaded && !signedInTheme));
  useEffect(() => {
    const t = setTimeout(() => setWaitedOut(true), THEME_WAIT_MS);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!waiting) SplashScreen.hideAsync().catch(() => {});
  }, [waiting]);
  /**
   * What the account said last time we looked. Only a change there — a pick
   * made on the web or another phone — is adopted. Reading the same old value
   * again (a refetch before a save lands, or after one failed) must not undo
   * what was just picked here.
   */
  const seen = useRef<ThemePref | null | undefined>(undefined);

  useEffect(() => {
    if (!loaded) return;
    const first = seen.current === undefined;
    const changed = accountPref !== seen.current;
    seen.current = accountPref;
    if (accountPref) {
      if ((first || changed) && accountPref !== getThemePref()) setLocalThemePref(accountPref);
    } else if (first) {
      // An account with no theme of its own takes the one picked on this phone.
      const local = getThemePref();
      if (local) saveTheme({ theme: local }).catch(() => {});
    }
  }, [loaded, accountPref, saveTheme]);

  return (
    <ThemeProvider theme={name}>
      <StatusBar style={PALETTES[name].bars} />
      <View style={[{ flex: 1, backgroundColor: PALETTES[name].page }, CSS_VARS[name]]}>{children}</View>
    </ThemeProvider>
  );
}

/**
 * Changes the theme: at once on this phone, and on the account when signed in
 * (so the web and other phones follow).
 */
export function useSetTheme(): (pref: ThemePref) => void {
  const isLoggedIn = useAppSelector((s) => s.auth.isLoggedIn);
  const [saveTheme] = useUpdateThemeMutation();
  return useCallback(
    (pref: ThemePref) => {
      setLocalThemePref(pref);
      if (isLoggedIn) saveTheme({ theme: pref }).catch(() => {});
    },
    [isLoggedIn, saveTheme],
  );
}
