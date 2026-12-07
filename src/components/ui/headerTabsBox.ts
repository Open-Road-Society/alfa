import { useSyncExternalStore } from 'react';

/**
 * Where the header's main tabs sit when they're in the button row (a tablet
 * on its side): their left edge and width, in the window. Screens line rows
 * up under them — the section options, Photography's search — so everything
 * below the tabs reads as one column. Null when the tabs have their own row.
 */
export type HeaderTabsBox = { x: number; width: number };

let box: HeaderTabsBox | null = null;
const listeners = new Set<() => void>();

export function setHeaderTabsBox(next: HeaderTabsBox | null) {
  if (box === next || (box && next && Math.abs(box.x - next.x) < 1 && Math.abs(box.width - next.width) < 1)) return;
  box = next;
  listeners.forEach((fn) => fn());
}

export function useHeaderTabsBox(): HeaderTabsBox | null {
  return useSyncExternalStore(
    (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
    () => box,
  );
}

/**
 * A row's style to line up under the header's tabs: their left edge and
 * width on a tablet on its side; nothing otherwise (the row keeps its own).
 */
export function useUnderTabsStyle() {
  const b = useHeaderTabsBox();
  return b ? { paddingHorizontal: 0, marginLeft: b.x, width: b.width } : null;
}
