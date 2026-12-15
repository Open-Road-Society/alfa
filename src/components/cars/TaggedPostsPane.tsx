import React, { useState, useEffect, useCallback } from 'react';
import { Button as GButton } from 'gandini';
import { View, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Text } from '../../theme/Text';
import { PostCard } from '../social/PostStrip';
import { TAGGED_LOOK } from './TaggedPostsRow';
import MasonryGrid from '../ui/MasonryGrid';
import EmptyState from '../ui/EmptyState';
import Spinner from '../ui/Spinner';
import { useGetCarTaggedPostsQuery } from '../../api/apiService';
import { useColors } from '../../hooks/useColors';
import { usePalette } from 'gandini';
import type { Post } from '../../types/api';
import { FONT_INTER } from '../../constants/fonts';

const PAGE_SIZE = 12;

/**
 * The full run of posts that tagged this car, newest first.
 *
 * Paged by a button rather than by scroll position: this lives inside the
 * section pane's own scroller, and a nested list that loads on reaching the
 * end would be fighting it for the gesture.
 */
export default function TaggedPostsPane({
  carId,
  onPostPress,
}: {
  carId: string;
  onPostPress: (post: Post) => void;
}) {
  const colors = useColors();
  const p = usePalette();
  const [page, setPage] = useState(0);
  const [all, setAll] = useState<Post[]>([]);

  const { data, isFetching, isLoading } = useGetCarTaggedPostsQuery({ carId, page, limit: PAGE_SIZE });

  useEffect(() => {
    if (!data?.entries) return;
    if (page === 0) setAll(data.entries);
    // Guarded on id: a post tagged twice, or a page boundary that shifts
    // because someone posted mid-scroll, would otherwise repeat a card.
    else setAll((prev) => {
      const seen = new Set(prev.map((p) => p.internal_id));
      return [...prev, ...data.entries.filter((p) => !seen.has(p.internal_id))];
    });
  }, [data, page]);

  const total = data?.total ?? 0;
  const hasMore = all.length < total;
  const loadMore = useCallback(() => {
    if (!isFetching && hasMore) setPage((p) => p + 1);
  }, [isFetching, hasMore]);

  if (isLoading && all.length === 0) return <Spinner />;
  if (all.length === 0) return <EmptyState title="No posts tag this car yet" />;

  return (
    <View style={styles.wrap}>
      {/* The shelf's cards, as a two-column mosaic — see TaggedPostsRow. */}
      <MasonryGrid
        style={styles.grid}
        items={all}
        keyOf={(p) => p.internal_id}
        renderItem={(post, width) => (
          <PostCard post={post} width={width} onPress={() => onPostPress(post)} naturalRatio {...TAGGED_LOOK} cardBackground={p.card} />
        )}
      />

      {hasMore && (
        <View style={styles.more}><GButton variant="outlined" label={`Load more (${total - all.length})`} busy={isFetching} onPress={loadMore} /></View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingTop: 8, gap: 10 },
  grid: { paddingHorizontal: 12 },
  more: { alignItems: 'center', marginTop: 6 },
});
