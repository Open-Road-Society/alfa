import { useSyncExternalStore } from 'react';

/**
 * What's on screen, for the bottom bar (CreateFab) to light its item: the
 * home page's section — 'pro', 'feed'… — set by FeedScreen, or 'profile',
 * set by your own profile; null for anything else.
 */
let current: string | null = null;
const listeners = new Set<() => void>();

export function setActiveHomeTab(tab: string | null) {
  if (tab === current) return;
  current = tab;
  listeners.forEach((fn) => fn());
}

/**
 * Clear it, if it's still `tab` — a screen losing focus clears only its own
 * value, never the one the screen gaining focus has just set.
 */
export function clearActiveHomeTab(tab: string) {
  if (current === tab) setActiveHomeTab(null);
}

export function useActiveHomeTab(): string | null {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
    () => current,
  );
}
