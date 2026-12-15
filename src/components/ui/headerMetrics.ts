import { Dimensions } from 'react-native';
import { isTabletScreen } from 'gandini';
import { GUTTER } from '../../constants/config';

/**
 * The app header's scale: a tablet's is a step larger all round — more room
 * round the row, a bigger logo and garage, bigger glyphs on the right with
 * more space between them. Fixed for the life of the app, since it's about
 * the device (an iPad is a tablet even in a narrow split-view window), and
 * the header's height is a constant much of the app is laid out against.
 */
export const HEADER_TABLET = (() => {
  const { width, height } = Dimensions.get('screen');
  return isTabletScreen(width, height);
})();

/** The header row's side padding. */
export const BAR_PAD_H = HEADER_TABLET ? 18 : GUTTER;
/**
 * The page's one left edge: where the header's logo starts (the bar's padding
 * and a touch more), and so where the main tabs' first pill, a page's cards
 * and its shelves' headings and rows start too — one line down the screen.
 */
export const PAGE_EDGE = BAR_PAD_H + 4;

/** The header's glyphs (bell, bookmark, search, menu), scaled for a tablet. */
export const headerIcon = (size: number) => (HEADER_TABLET ? Math.round(size * 1.2) : size);
