import React from 'react';
import { SectionHeader } from 'gandini';
import {
  View, ScrollView, TouchableOpacity, StyleSheet,
} from 'react-native';
import { Text } from '../../theme/Text';
import { ChevronRight } from 'lucide-react-native';
import RowEndSpacer from '../ui/RowEndSpacer';
import ListingCard from './ListingCard';
import { useGetListingsQuery } from '../../api/apiService';
import { useColors } from '../../hooks/useColors';
import { useCardWidth } from '../../hooks/useCardWidth';
import type { Listing, ListingKind } from '../../types/api';
import { FONT_INTER } from '../../constants/fonts'
import { PAGE_EDGE } from '../ui/headerMetrics';

/** As many as fit before "View all" is the better answer — as PostStrip has it. */
export const LISTING_STRIP_PREVIEW_COUNT = 6;

const CARD_GAP = 12;
/** The row's and title's inset: the page's one left edge (PAGE_EDGE), as PostStrip's. */
const ROW_PAD_LEFT = PAGE_EDGE;

/**
 * What a member has on the marketplace, as a shelf on their profile.
 *
 * The same shape the Posts and Routes shelves take, for the same reason: a
 * count on a tile says far less than six of the things themselves. Renders
 * nothing at all when there are none — an empty shelf reads as something
 * failing to load rather than as an answer.
 *
 * Three of these make the profile's marketplace section: what they're selling,
 * what they're looking for, and what they've sold. Sold is public by decision —
 * a seller's history is the closest thing a marketplace has to a reputation.
 *
 * It fetches its own page, so a host only has to say whose and which. The pane
 * behind "View all" asks for a longer page off the same endpoint, which RTK
 * caches separately — the shelf isn't refetched when the pane opens.
 */
export default function MemberListingsShelf({
  userId,
  title,
  kind,
  sold,
  onViewAll,
  onListingPress,
}: {
  userId: string;
  title: string;
  /** Omit for both halves of the market; 'sale' or 'want' to pick one. */
  kind?: ListingKind;
  /** True asks for sold items only; the browse excludes them otherwise. */
  sold?: boolean;
  onViewAll: () => void;
  onListingPress: (listing: Listing) => void;
}) {
  const colors = useColors();
  // Wide enough for the seller and the actions; narrow enough that the next one peeks out.
  const cardWidth = useCardWidth(0.66, 260);

  const { data } = useGetListingsQuery(
    {
      user_id: userId,
      kind,
      ...(sold ? { sold: 'true' as const } : {}),
      // Newest first: on a profile "what have they got" is a chronology, not a
      // match — nothing here is being matched against the viewer's garage.
      sort: 'recent',
      limit: LISTING_STRIP_PREVIEW_COUNT,
    },
    { skip: !userId },
  );

  const listings = data?.entries ?? [];
  if (listings.length === 0) return null;

  const total = data?.total ?? listings.length;
  const hasMore = total > listings.length;

  return (
    <View style={styles.wrap}>
      {/* gandini's section heading: the title, how many, and View all when there's more. */}
      <SectionHeader title={title} count={total} onViewAll={hasMore ? onViewAll : undefined} pad={{ x: 'lg', b: 'sm' }} />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        snapToInterval={cardWidth + CARD_GAP}
        snapToAlignment="start"
        decelerationRate="fast"
      >
        {listings.map((listing) => (
          // gandini's ListingCard, as the marketplace draws one.
          <View key={listing.internal_id} style={{ width: cardWidth }}>
            <ListingCard listing={listing} fill onPress={() => onListingPress(listing)} />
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
  heading:     { fontSize: 17, fontFamily: FONT_INTER.bold },
  viewAll:     { flexDirection: 'row', alignItems: 'center', gap: 2 },
  viewAllText: { fontSize: 13, fontFamily: FONT_INTER.bold },

  row:  { paddingLeft: ROW_PAD_LEFT, gap: CARD_GAP },
  // The row stretches every card to the tallest.

});
