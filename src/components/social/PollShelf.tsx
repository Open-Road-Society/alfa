import React from 'react';
import { SectionHeader } from 'gandini';
import {
  View, ScrollView, TouchableOpacity, StyleSheet,
} from 'react-native';
import { Text } from '../../theme/Text';
import { ChevronRight } from 'lucide-react-native';
import FeedItemCard from '../cards/FeedItemCard';
import RowEndSpacer from '../ui/RowEndSpacer';
import { useColors } from '../../hooks/useColors';
import { useCardWidth } from '../../hooks/useCardWidth';
import type { Post } from '../../types/api';
import { FONT_INTER } from '../../constants/fonts'
import { PAGE_EDGE } from '../ui/headerMetrics';

/** As many as fit before "View all" is the better answer — same as PostStrip. */
export const POLL_SHELF_PREVIEW_COUNT = 6;

const CARD_GAP = 12;
/** The row's and title's inset: the page's one left edge (PAGE_EDGE), as PostStrip's. */
const ROW_PAD_LEFT = PAGE_EDGE;

/**
 * A shelf of a member's polls — the posts of theirs that ask a question.
 *
 * Not PostStrip. Its cards are a photo and a caption, and a poll's whole
 * point is the choices under it; a thumbnail with "Which colour?" on it would
 * be a shelf of questions you can't answer. These are the feed's own cards,
 * poll block and all, so a vote can be cast from the profile as it can from
 * the feed. Wide like the routes shelf, for the same reason: the options
 * need a readable line each.
 *
 * Purely presentational — the host fetches and decides what "View all" opens.
 */
export default function PollShelf({
  title,
  posts,
  total,
  onPostPress,
  onViewAll,
}: {
  title: string;
  posts: Post[];
  /** How many exist in total — "View all" only appears when there are more. */
  total?: number;
  onPostPress: (post: Post) => void;
  onViewAll: () => void;
}) {
  const colors = useColors();
  // The route shelf's width: room for the question and its options, with the next card peeking.
  const cardWidth = useCardWidth(0.86, 360);

  // Nothing to show is nothing to say — a member without polls gets no
  // section, not an empty one.
  if (posts.length === 0) return null;
  const hasMore = (total ?? posts.length) > posts.length;

  return (
    <View style={styles.wrap}>
      {/* gandini's section heading: the title, how many, and View all when there's more. */}
      <SectionHeader title={title} count={total} onViewAll={hasMore ? onViewAll : undefined} pad={{ x: 'lg', b: 'sm' }} />

      {/* One poll takes the width — a carousel of one only hinted at a next
          card that isn't there. */}
      {posts.length === 1 ? (
        <View style={styles.single}>
          <FeedItemCard
            post={posts[0]}
            onPress={() => onPostPress(posts[0])}
            onCommentPress={() => onPostPress(posts[0])}
          />
        </View>
      ) : (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        snapToInterval={cardWidth + CARD_GAP}
        snapToAlignment="start"
        decelerationRate="fast"
      >
        {posts.map((post) => (
          /* The feed card takes whatever width it's given; here it's given
             the shelf's. It brings its own ground and corners — the same
             ones it has in the feed — so nothing is drawn around it. */
          <View key={post.internal_id} style={{ width: cardWidth }}>
            <FeedItemCard
              post={post}
              onPress={() => onPostPress(post)}
              onCommentPress={() => onPostPress(post)}
            />
          </View>
        ))}
        <RowEndSpacer width={ROW_PAD_LEFT} />
      </ScrollView>
      )}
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
  // The row's own inset on both sides.
  single: { paddingHorizontal: ROW_PAD_LEFT },
});
