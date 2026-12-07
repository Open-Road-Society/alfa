import { Dimensions } from 'react-native';
import { isTabletScreen } from 'gandini';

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

/** The header's glyphs (bell, bookmark, search, menu), scaled for a tablet. */
export const headerIcon = (size: number) => (HEADER_TABLET ? Math.round(size * 1.2) : size);
