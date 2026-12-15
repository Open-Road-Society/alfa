import React from 'react';
import { SectionHeader, usePalette } from 'gandini';
import {
  View, ScrollView, TouchableOpacity, StyleSheet,
} from 'react-native';
import { Text } from '../../theme/Text';
import { ChevronRight } from 'lucide-react-native';
import RouteCard from '../cards/RouteCard';
import RowEndSpacer from '../ui/RowEndSpacer';
import { useColors } from '../../hooks/useColors';
import { useShelfWidths } from '../../hooks/useShelfWidths';
import type { DrivingRoute } from '../../types/api';
import { COMMON_RADIUS } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts'
import { PAGE_EDGE } from '../ui/headerMetrics';

/** As many as fit before "View all" is the better answer — same as PostStrip. */
export const ROUTE_STRIP_PREVIEW_COUNT = 6;

const CARD_GAP = 12;
/** The row's and title's inset: the page's one left edge (PAGE_EDGE), as PostStrip's. */
const ROW_PAD_LEFT = PAGE_EDGE;

/**
 * A shelf of recorded drives — a handful of them, sideways, with the rest
 * behind a button.
 *
 * The same shape PostStrip gives a page's posts, for the same reason: a count
 * on a tile is a poor substitute for seeing the drives themselves. The cards
 * are RouteCard in `compact` — the feed card minus its action bar, which has
 * no business inside a row that swipes the same way its buttons sit.
 *
 * Purely presentational: the host owns the fetching and what "View all" opens,
 * because a profile and a car page answer those differently.
 */
export default function RouteStrip({
  title,
  routes,
  total,
  onRoutePress,
  onViewAll,
}: {
  title: string;
  routes: DrivingRoute[];
  /** How many exist in total — "View all" only appears when there are more. */
  total?: number;
  /** Overrides opening the route, for hosts that must close a sheet first. */
  onRoutePress?: (route: DrivingRoute) => void;
  onViewAll: () => void;
}) {
  const colors = useColors();
  const p = usePalette();
  // Wide enough for the trace plus a readable column of words beside it, short
  // of full width so the next card peeks out and says the row scrolls — the
  // same bargain the garage carousel strikes. One route alone: the page width,
  // less the same inset on both sides.
  const { card: shelfCardWidth, single: singleWidth } = useShelfWidths(0.86, ROW_PAD_LEFT, 360);

  // Nothing to show is nothing to say — an empty shelf reads as something
  // failing to load.
  if (routes.length === 0) return null;
  const hasMore = (total ?? routes.length) > routes.length;
  const single = routes.length === 1;

  return (
    <View style={styles.wrap}>
      {/* gandini's section heading: the title, how many, and View all when there's more. */}
      <SectionHeader title={title} count={total} onViewAll={hasMore ? onViewAll : undefined} pad={{ x: 'lg', b: 'sm' }} />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        scrollEnabled={!single}
        // Card-by-card rather than page-by-page, so the peek stays put.
        snapToInterval={shelfCardWidth + CARD_GAP}
        snapToAlignment="start"
        decelerationRate="fast"
      >
        {routes.map((route) => (
          // A lone route takes the full width: there's nothing to peek at, and
          // at 86% it looked like a row that failed to load its second card.
          <View key={route.internal_id} style={{ width: single ? singleWidth : shelfCardWidth }}>
            {/* The feed card takes whatever width it's given; here it's given
                the shelf's, plus a border and corners so a card reads as a
                card rather than as a slab of the page. */}
            <RouteCard
              route={route}
              compact
              style={[styles.card, { backgroundColor: p.card, borderColor: colors.borderDark }]}
              onPress={onRoutePress ? () => onRoutePress(route) : undefined}
            />
          </View>
        ))}
        <RowEndSpacer width={ROW_PAD_LEFT} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingTop: 20 },
  head: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: PAGE_EDGE, paddingBottom: 10,
  },
  title:       { fontSize: 17, fontFamily: FONT_INTER.bold },
  viewAll:     { flexDirection: 'row', alignItems: 'center', gap: 2 },
  viewAllText: { fontSize: 13, fontFamily: FONT_INTER.bold },

  row:  { paddingLeft: ROW_PAD_LEFT, gap: CARD_GAP },
  // Drops the feed card's vertical margins — the row supplies the rhythm here.
  card: {
    marginVertical: 0, paddingBottom: 12,
    // The darker card shade the car page and profile shelves share (p.card, applied inline).
    borderRadius
: COMMON_RADIUS, borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
});
