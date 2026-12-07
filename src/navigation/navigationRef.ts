import { createNavigationContainerRef } from '@react-navigation/native';
import type { AppStackParamList } from './types';

/**
 * A navigation handle for code that runs outside the React tree.
 *
 * Push-notification listeners are registered on the module, not on a screen, so
 * they have no `useNavigation` to reach for — this is how a tapped push gets to
 * navigate. Everything inside a component should keep using `useNavigation`.
 */
export const navigationRef = createNavigationContainerRef<AppStackParamList>();

/**
 * Navigates once the container is ready; a no-op before then.
 *
 * The cast is the standard escape hatch for the typed ref's `navigate`
 * overloads, which can't express "some route name with some params" when the
 * pair is only known at runtime — here it comes from a push payload.
 */
export function navigateFromOutside(name: keyof AppStackParamList, params?: object) {
  if (!navigationRef.isReady()) return false;
  (navigationRef.navigate as (n: string, p?: object) => void)(name, params);
  return true;
}

/** A push tapped before the signed-in app was on screen — see navigateWhenReady. */
let pending: { name: keyof AppStackParamList; params?: object } | null = null;

/** The container is ready and holds the signed-in app (not the sign-in screens or a spinner). */
const appReady = () => navigationRef.isReady()
  && !!navigationRef.getRootState()?.routeNames?.includes('MainTabs' as never);

/**
 * Like navigateFromOutside, but kept for later when the app isn't there yet.
 *
 * A push that *launches* the app is answered while the container is still
 * restoring and the session is being checked — navigateFromOutside would drop
 * it. This holds on to it (the latest one wins) until flushPendingNavigation,
 * which AuthGate calls once the signed-in app has mounted.
 */
export function navigateWhenReady(name: keyof AppStackParamList, params?: object) {
  if (appReady()) {
    pending = null;
    (navigationRef.navigate as (n: string, p?: object) => void)(name, params);
    return true;
  }
  pending = { name, params };
  return false;
}

/** Runs a held navigateWhenReady, if there is one and the app is there now. */
export function flushPendingNavigation() {
  if (!pending || !appReady()) return false;
  const { name, params } = pending;
  pending = null;
  (navigationRef.navigate as (n: string, p?: object) => void)(name, params);
  return true;
}
