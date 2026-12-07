import { useLayout } from 'gandini';

/** How much of the screen's width a panel or menu takes. */
export const PANEL_RATIO = 0.9;

/**
 * A panel's width: nine tenths of the window, never past gandini's drawer
 * width (480). Live — it follows rotation, split view and window resizing.
 * On a phone (under 534pt) the cap never bites, so it's 0.9 × width as before.
 */
export function usePanelWidth(): number {
  const { width, drawer } = useLayout();
  return Math.min(width * PANEL_RATIO, drawer);
}
