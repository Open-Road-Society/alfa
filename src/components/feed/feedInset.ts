import { createContext, useContext } from 'react';
import { PAGE_EDGE } from '../ui/headerMetrics';

/**
 * How far the feed's side cards — a car added to a garage, a mod, a gallery,
 * a record — sit in from the edge. On a phone, the page's one left edge
 * (PAGE_EDGE), the same as the posts, so every card in the feed is one width;
 * in a tablet's columns (FeedList's lanes) every card is the column's width,
 * so they line up — 0. A post's row sets it to 0 for what's inside, having
 * inset the card already, so a record isn't inset twice.
 */
export const FeedCardInsetContext = createContext<number>(PAGE_EDGE);

export function useFeedCardInset(): number {
  return useContext(FeedCardInsetContext);
}
