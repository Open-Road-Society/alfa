import { useLayout } from 'gandini';

/**
 * A screen's search-and-filter row on a tablet: a third of the window on its
 * side, half upright, to the right — a full-width search across an iPad is a
 * long empty bar. Nothing on a phone (the row keeps its full width).
 */
export function useToolsWidth() {
  const { isPhone, landscape, width } = useLayout();
  if (isPhone) return undefined;
  return { alignSelf: 'flex-end' as const, width: Math.round(width * (landscape ? 1 / 3 : 1 / 2)), maxWidth: '100%' as const };
}
