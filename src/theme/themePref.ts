import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { asThemePref, type ThemePref } from 'gandini/tokens';

/**
 * The member's theme preference (dark, light or system), held on the phone as
 * well as on their account.
 *
 * The account (horacio's `theme`) is the record, so a choice follows them to
 * the web and to a new phone. The copy here is what the first frame draws
 * with: it's read synchronously at startup, before the profile has loaded, so
 * a light-mode member doesn't see the app flash dark first. ThemeRoot keeps
 * the two in step.
 */
const KEY = 'ors.themePref';

function readStored(): ThemePref | null {
  try {
    return asThemePref(SecureStore.getItem(KEY));
  } catch {
    return null;
  }
}

let current: ThemePref | null = readStored();
const listeners = new Set<() => void>();

/**
 * The native side — alerts, date pickers, the keyboard — follows the app's
 * theme rather than the phone's. 'unspecified' hands it back to the phone,
 * which is also what lets useColorScheme report the phone's own setting.
 */
function applyNative(pref: ThemePref | null) {
  try {
    Appearance.setColorScheme(pref === 'light' || pref === 'dark' ? pref : pref === 'system' ? 'unspecified' : 'dark');
  } catch {
    // Older OSes without an override: the app still draws in its theme.
  }
}
applyNative(current);

export function getThemePref(): ThemePref | null {
  return current;
}

/** Sets the preference on this phone. Saving it to the account is useSetTheme's job. */
export function setLocalThemePref(pref: ThemePref | null) {
  if (pref === current) return;
  current = pref;
  applyNative(pref);
  try {
    if (pref) SecureStore.setItem(KEY, pref);
    else SecureStore.deleteItemAsync(KEY).catch(() => {});
  } catch {
    // Not saved locally: the account's copy restores it on the next launch.
  }
  listeners.forEach((fn) => fn());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** The preference on this phone; null when the member has never picked one. */
export function useThemePref(): ThemePref | null {
  return useSyncExternalStore(subscribe, getThemePref);
}
