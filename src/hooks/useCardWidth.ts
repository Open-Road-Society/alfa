import { useLayout } from 'gandini';

/**
 * A shelf card's width: a share of the content column, never past `max`.
 * Live — it follows rotation, split view and window resizing — and the same
 * as before on a phone, where the column is the whole screen. On a tablet the
 * column is capped (gandini's CONTENT_WIDTH.column), so cards don't balloon.
 *
 *   const cardW = useCardWidth(0.8);        // 80% of the column
 *   const cardW = useCardWidth(0.86, 360);  // 86%, at most 360
 */
export function useCardWidth(fraction: number, max = Infinity): number {
  const { column } = useLayout();
  return Math.round(Math.min(column * fraction, max));
}
