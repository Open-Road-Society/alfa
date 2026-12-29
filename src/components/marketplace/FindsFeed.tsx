import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  StyleSheet, FlatList, ActivityIndicator, Alert,
  type NativeScrollEvent, type NativeSyntheticEvent, type StyleProp, type ViewStyle,
} from 'react-native';
import EmptyState from '../ui/EmptyState';
import ActionSheet, { type ActionSheetOption } from '../ui/ActionSheet';
import { HeartOff } from 'lucide-react-native';
import { SkeletonGrid } from '../ui/Skeleton';
import { useColors } from '../../hooks/useColors';
import { useRefreshControl } from '../../hooks/useRefreshControl';
import { useGetMarketplaceFindsInfiniteQuery, useDeleteMarketplaceFindMutation, useGetLoggedInUserQuery, useToggleFindBookmarkMutation } from '../../api/apiService';
import { ListingCard, Tap, MenuDots, shortTimeAgo, usePalette } from 'gandini';
import { toPerson } from '../../utils/person';
import { imageUrl, originalImageUrl } from '../../utils/image';
import MasonryGrid from '../ui/MasonryGrid';
import FindPane, { findPrice, useFindBookmarks, useFindLike } from './FindPane';
import { useBrandColor } from '../../hooks/useBrandColor';
import { GUTTER } from '../../constants/config';
import type { MarketplaceFind, MarketplaceFindParams } from '../../types/finds';

/** The list's one item — the whole masonry grid (see MarketplaceBrowse's mosaic). */
const GRID = ['grid'];

/**
 * PRO › Finds — Facebook Marketplace and Craigslist listings shared in from a
 * phone or a script (see horacio's controllers/marketplaceFindController).
 *
 * Not ORS listings: there's no message thread. A card opens the find's pane
 * (FindPane) — its photos, specs, likes and comments, and "View listing" on to
 * Facebook or Craigslist — and says who sent it and when, since a find is only
 * as fresh as its share. What we read is a snapshot; the listing may have sold
 * since. Its likes, comments and bookmarks sit at the photo's foot.
 *
 * Admins take one down with a long press.
 *
 * Two columns of variable height — each card its photo's shape and as tall
 * as its words — alternating left and right (MasonryGrid).
 */
export default function FindsFeed({ header, params, onNearUnavailable, onScroll, contentContainerStyle, refreshOffset, ground }: {
  /** The search and where to look — see FindsScreen. */
  params?: MarketplaceFindParams;
  /** Near me was asked and the server doesn't know where you are. */
  onNearUnavailable?: () => void;
  /** Above the cards, scrolling away with them — who presents them. */
  header?: React.ReactNode;
  onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  contentContainerStyle?: StyleProp<ViewStyle>;
  /** Where the pull-to-refresh spinner sits, under a floating header. */
  refreshOffset?: number;
  /** The list's ground — the theme's page unless the host's shows through (PRO's photos). */
  ground?: string;
}) {
  const colors = useColors();
  const p = usePalette();
  const { data: me } = useGetLoggedInUserQuery();
  const list = useGetMarketplaceFindsInfiniteQuery(params ?? {}, { refetchOnMountOrArgChange: 60 });
  const nearUnavailable = !!list.data?.pages?.[0]?.near_unavailable;
  useEffect(() => { if (nearUnavailable) onNearUnavailable?.(); }, [nearUnavailable, onNearUnavailable]);
  const [deleteFind] = useDeleteMarketplaceFindMutation();
  const refreshControl = useRefreshControl(() => list.refetch(), refreshOffset);

  const finds = useMemo(() => {
    const seen = new Set<string>();
    const out: MarketplaceFind[] = [];
    for (const page of list.data?.pages ?? []) {
      for (const f of page.entries ?? []) {
        if (seen.has(f.internal_id)) continue;
        seen.add(f.internal_id);
        out.push(f);
      }
    }
    return out;
  }, [list.data]);

  /** The find whose pane is open. */
  const [opened, setOpened] = useState<MarketplaceFind | null>(null);
  const open = useCallback((f: MarketplaceFind) => setOpened(f), []);

  const confirmDelete = useCallback((f: MarketplaceFind) => {
    Alert.alert('Remove this find?', f.title ?? f.url, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => { deleteFind(f.internal_id).unwrap().catch(() => Alert.alert('Couldn’t remove it')); },
      },
    ]);
  }, [deleteFind]);

  const loadMore = useCallback(() => {
    if (list.hasNextPage && !list.isFetchingNextPage) list.fetchNextPage();
  }, [list]);

  return (
    <>
    <FlatList
      style={[styles.fill, { backgroundColor: ground ?? p.page }]}
      data={finds.length ? GRID : []}
      keyExtractor={(k) => k}
      renderItem={() => (
        <MasonryGrid
          items={finds}
          keyOf={(f) => f.internal_id}
          gap={10}
          style={styles.grid}
          renderItem={(item) => (
            <FindCard
              find={item}
              onPress={() => open(item)}
              // Only your own find can be removed, from its ⋯.
              onRemove={item.found_by?.user_id && item.found_by.user_id === me?.user_id ? () => confirmDelete(item) : undefined}
            />
          )}
        />
      )}
      onScroll={onScroll}
      scrollEventThrottle={16}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={contentContainerStyle}
      ListHeaderComponent={header ? <>{header}</> : null}
      ListEmptyComponent={
        list.isLoading
          ? <SkeletonGrid count={6} ratio={1} style={{ paddingHorizontal: GUTTER, paddingTop: 8 }} />
          : <EmptyState title={params?.q ? 'No finds match that' : 'Nothing here yet'} />
      }
      ListFooterComponent={
        list.isFetchingNextPage ? <ActivityIndicator size="small" color={colors.grey} style={{ padding: 20 }} /> : null
      }
      refreshControl={refreshControl}
      onEndReached={loadMore}
      onEndReachedThreshold={0.3}
    />
    <FindPane find={opened} onClose={() => setOpened(null)} />
    </>
  );
}


/** The photo's own shape, within these — a panorama isn't a letter slot, nor a tall one a column. */
/**
 * One find, as gandini's ListingCard: the photo in its own shape with the
 * price on it (beside the place, on a phone), the title, where it is, the note, and who found it and when.
 * The finder's face on the photo, the price a pill at its foot, and a small
 * row of like, comment and bookmark under where it is; opens its pane. The ⋮
 * is where a like is taken back (Unlike) and your own find removed — the heart
 * only likes, so a stray tap on a liked find can't unlike it.
 */
export function FindCard({ find, onPress, onRemove }: {
  find: MarketplaceFind;
  onPress: () => void;
  onRemove?: () => void;
}) {
  const photo = imageUrl(find.image, 'small');
  const brand = useBrandColor();
  const canBookmark = useFindBookmarks();
  const like = useFindLike(find);
  const [toggleBookmark] = useToggleFindBookmarkMutation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuOptions: ActionSheetOption[] = [
    ...(like.liked && !like.mine ? [{ label: 'Unlike', Icon: HeartOff, onPress: () => { if (like.liked) like.toggle(); } }] : []),
    ...(onRemove ? [{ label: 'Remove find', destructive: true, onPress: onRemove }] : []),
  ];
  const finder = find.found_by?.username ? find.found_by : null;
  const place = [find.location, find.distance_miles != null ? `${Math.round(find.distance_miles)} mi` : null].filter(Boolean).join(' · ');
  return (
    <ListingCard
      title={find.title ?? (find.source === 'craigslist' ? 'Craigslist listing' : 'Facebook Marketplace listing')}
      photoUri={photo ?? null}
      // The original, if the CDN's resize fails — a grid of finds at once can make it.
      photoAlts={find.image ? [originalImageUrl(find.image)!] : undefined}
      photoShape
      price={findPrice(find) ?? undefined}
      byOnPhoto
      distance={place || undefined}
      note={find.note ?? undefined}
      seller={finder ? toPerson(finder as any) : null}
      time={find.shared_at ? shortTimeAgo(find.shared_at) : undefined}
      hideActions
      // Under where it is: like (your own find's heart, or one you've liked,
      // opens it, to see who — unliking is the ⋮'s), comment (opens it, the
      // thread at its foot) and bookmark.
      footActions={[
        { key: 'like', icon: 'heart', count: like.count, on: like.liked, label: like.liked ? 'Liked' : 'Like', onPress: () => (like.mine || like.liked ? onPress() : like.toggle()) },
        { key: 'comment', icon: 'comment', count: find.comment_count ?? 0, label: 'Comments', onPress: () => onPress() },
        ...(!canBookmark ? [] : [{ key: 'bookmark', icon: 'bookmark' as const, count: find.bookmark_count ?? 0, on: !!find.bookmarked, tint: brand, label: find.bookmarked ? 'Remove bookmark' : 'Bookmark', onPress: () => { toggleBookmark(find.internal_id); } }]),
      ]}
      menu={menuOptions.length ? (
        <>
          <Tap onPress={() => setMenuOpen(true)} label="Find options" pad="xs">
            <MenuDots />
          </Tap>
          <ActionSheet visible={menuOpen} onClose={() => setMenuOpen(false)} options={menuOptions} />
        </>
      ) : undefined}
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  grid: { paddingHorizontal: GUTTER },
});
