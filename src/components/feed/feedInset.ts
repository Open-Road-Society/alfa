import { createContext, useContext } from 'react';
import { FEED_CARD_GUTTER } from '../../constants/config';

/**
 * How far the feed's side cards — a car added to a garage, a mod, a gallery,
 * a record — sit in from the edge. On a phone they're inset from the posts
 * (FEED_CARD_GUTTER), set apart from them; in a tablet's columns (FeedList's
 * lanes) every card is the column's width, so they line up — 0.
 */
export const FeedCardInsetContext = createContext<number>(FEED_CARD_GUTTER);

export function useFeedCardInset(): number {
  return useContext(FeedCardInsetContext);
}
