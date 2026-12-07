import { useLayout } from 'gandini';

/**
 * A grid's columns: what it has on a phone, and on a tablet the feed's —
 * 3 held upright, 4 on its side (gandini's useLayout).
 */
export function useGridColumns(phone: number): number {
  const { isPhone, columns } = useLayout();
  return isPhone ? phone : columns;
}

/**
 * A FlatList grid's items, its short last row padded out with nulls — draw a
 * null as an empty cell, so the row's cards keep the width of the rest.
 */
export function padGrid<T>(items: T[], cols: number): (T | null)[] {
  const short = cols > 1 ? (cols - (items.length % cols)) % cols : 0;
  return short ? [...items, ...Array<null>(short).fill(null)] : items;
}
