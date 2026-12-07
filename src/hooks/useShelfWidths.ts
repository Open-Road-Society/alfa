import { useLayout } from 'gandini';
import { useCardWidth } from './useCardWidth';

/**
 * A profile shelf's two card widths: `card`, a share of the column so the
 * next one peeks in, and `single`, a lone card filling the column less the
 * row's inset on both sides. Live, like useCardWidth.
 *
 *   const { card, single } = useShelfWidths(0.8, ROW_PAD_LEFT);
 */
export function useShelfWidths(fraction: number, rowPad: number, max?: number): { card: number; single: number } {
  const { column } = useLayout();
  const card = useCardWidth(fraction, max);
  return { card, single: column - rowPad * 2 };
}
