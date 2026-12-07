import { useLayout } from 'gandini';

/** The share of a tablet's width the games' content runs in, centred. */
const GAME_COLUMN_SHARE = 0.6;

/**
 * Extra room each side of a game screen's content on a tablet, so it runs
 * down the middle 60% rather than across the whole iPad — add it to the
 * content's (and a pinned footer's) own side padding. Nothing on a phone.
 */
export function useGameSide(): number {
  const { isPhone, width } = useLayout();
  return isPhone ? 0 : Math.round((width * (1 - GAME_COLUMN_SHARE)) / 2);
}
