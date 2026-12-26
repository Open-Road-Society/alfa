import React, { useState, useCallback, useRef, useEffect, useMemo, useSyncExternalStore } from 'react';
import { useScrollWindow, WindowGate, type ScrollWindow } from '../ui/ScrollWindow';
import { FeedCardInsetContext } from './feedInset';
import { useLayout } from 'gandini';
import { likeStates } from '../../hooks/useLikeState';
import { FlatList, RefreshControl, ActivityIndicator, View, Text, StyleSheet, Platform, useWindowDimensions } from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent, ViewToken } from 'react-native';
import { GUTTER, FEED_CARD_GAP } from '../../constants/config';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import {
  apiService,
  useGetPostsQuery, useGetBatchLikesMutation, useGetFollowingGarageQuery,
  useGetRoutesQuery, useGetFollowedCarActivityQuery, useGetGroupActivityQuery, useGetFollowingProVideosQuery,
} from '../../api/apiService';
import FeedItemCard from '../cards/FeedItemCard';
import { GandiniGarageCarCard } from '../gandini/feedCards';
import CarActivityCard from './CarActivityCard';
import GroupActivityCard from './GroupActivityCard';
import GroupActivitySummaryModal, { GROUP_SECTION_SCREEN } from '../groups/GroupActivitySummaryModal';
import type { SummaryOrigin } from '../ui/SummaryModal';
import RouteCard from '../cards/RouteCard';
import { GandiniPhotoSpotCard } from '../gandini/photoSpotCards';
import { orsApi, useGetPhotoSpotsQuery } from '../../api/orsApi';
import type { PhotoSpot } from '../../types/ors';
import { useNavigation } from '@react-navigation/native';
import EmptyState from '../ui/EmptyState';
import { colors } from '../../constants/colors';
import { useColors } from '../../hooks/useColors';
import { useAppDispatch, useAppSelector } from '../../store/store';
import type { Post, GarageCar, DrivingRoute, CarActivityItem, GroupActivityItem } from '../../types/api';
import type { ProVideo } from '../../types/proVideos';
import ProVideoTile from '../videos/ProVideoTile';
import { useIsPro } from '../../hooks/useBrandColor';
import { SkeletonList } from '../ui/Skeleton';
import SpotGridBlock from './SpotGridBlock';
import PostSummaryModal from '../social/PostSummaryModal';
import { useFeedPreferences } from '../../hooks/useFeedPreferences';
import { PAGE_EDGE } from '../ui/headerMetrics';

interface FeedListProps {
  filter?: string;
  userId?: string;
  carId?: string;
  type?: string;
  excludeTypes?: string[];
  /**
   * Mix in cars that people you follow have added to their garages, interleaved
   * with the posts by date. Home feed only — scoped lists stay posts-only.
   */
  includeGarageAdditions?: boolean;
  onPostPress?: (post: Post) => void;
  ListHeaderComponent?: React.ComponentType | React.ReactElement | null;
  /** Extra top padding, so the list can scroll under a floating header. */
  paddingTop?: number;
  /** Scroll handler, e.g. the auto-hiding header's. */
  onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /** The underlying FlatList, for a screen that needs to scroll it (e.g. back-to-top). */
  listRef?: React.Ref<FlatList<any>>;
  /**
   * Bumped to refresh the list as a pull would — the header logo, tapped on
   * the feed that's already showing. Starts at 0, which does nothing.
   */
  refreshSignal?: number;
  /** A search over the posts (Car Spotting). */
  search?: string;
  /** Where to look — a useLocationFilter's params (Car Spotting). */
  where?: { near?: 'me'; near_lat?: number; near_lng?: number; radius?: number; state?: string; region?: string };
  /** Near me was asked and the server doesn't know where you are. */
  onNearUnavailable?: () => void;
  /**
   * Posts as a two-across grid of photo cards (SpotTile) rather than feed
   * cards; a tap opens the whole post in its summary panel. Car Spotting.
   */
  grid?: boolean;
}

const PAGE_SIZE = 12;
/**
 * The home feed goes back a month and stops: older posts aren't shown, and
 * once a whole page comes back older than that, no more pages are fetched.
 * Keeps a long scroll from growing without end. Other feeds (a profile, a
 * group, a car) page all the way back.
 */
const HOME_FEED_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
/** In a ranked feed, one garage/route/group row after every this many posts. */
const RANKED_EXTRA_EVERY = 3;
/** How far back the garage additions reach — they interleave, so a chunk is plenty. */
const GARAGE_ADDITIONS_LIMIT = 20;
/** Same idea for mods/galleries on cars you follow. */
const CAR_ACTIVITY_LIMIT = 20;
/** Same order as the car activity above — enough to interleave, not to flood. */
const GROUP_ACTIVITY_LIMIT = 20;

/**
 * Which group screen each kind of post lives on.
 *
 * The item's own id opens nothing — these screens take a group and show its
 * section — so "view more" lands you in the right list rather than on the
 * item itself. Mirrors the same mapping in utils/notificationTarget, which
 * routes a group notification to the same place.
 */

type FeedRow =
  | { kind: 'post'; post: Post; time: number }
  | { kind: 'car'; car: GarageCar; time: number }
  | { kind: 'carActivity'; item: CarActivityItem; time: number }
  | { kind: 'groupActivity'; item: GroupActivityItem; time: number }
  | { kind: 'route'; route: DrivingRoute; time: number }
  | { kind: 'proVideo'; video: ProVideo; time: number }
  | { kind: 'spot'; spot: PhotoSpot; time: number }
  // Grid mode: a run of posts laid out together (SpotGridBlock).
  | { kind: 'block'; posts: Post[]; complete: boolean; time: number }
  // A tablet: the whole feed as side-by-side lanes, one item (see `lanes`).
  | { kind: 'lanes'; rows: FeedRow[]; time: number };

/**
 * A card's height before it's drawn, for choosing its lane: about a photo
 * card's. Only new cards use it — cards already drawn count at their height.
 */
const LANE_ROW_ESTIMATE = 480;

/** A tablet's columns: the room between them and round the outside, and added between cards. */
const LANE_GAP = 16;
/** A tablet's lanes' inset from the screen's sides — rows over the feed (Daily Games) line up with it. */
export const FEED_LANE_INSET = LANE_GAP * 2;
const LANE_CARD_GAP = 10;

/** How many posts share a run of the grid. */
const GRID_BLOCK = 12;

const timeOf = (iso?: string) => (iso ? new Date(iso).getTime() : 0);

const rowKey = (row: FeedRow): string =>
  row.kind === 'post' ? `post-${row.post.internal_id}`
    : row.kind === 'car' ? `car-${row.car.internal_id}`
    : row.kind === 'carActivity' ? `${row.item.kind}-${row.item.internal_id}`
    : row.kind === 'groupActivity' ? `group-${row.item.kind}-${row.item.internal_id}`
    : row.kind === 'spot' ? `spot-${row.spot.internal_id}`
    : row.kind === 'block' ? `block-${row.posts[0]?.internal_id ?? 'empty'}`
    : row.kind === 'lanes' ? 'lanes'
    : row.kind === 'proVideo' ? `provideo-${row.video.internal_id}`
    : `route-${row.route.internal_id}`;

/**
 * Which posts are on screen in a tablet's lanes, held outside React state.
 *
 * The lanes are one list item holding every loaded card, so a state change
 * there re-rendered all of them — several times a second while scrolling,
 * which is what made a tablet stutter. Each card subscribes to its own
 * answer instead, and only the cards whose answer changed re-render.
 */
type VisibleStore = {
  has: (id: string) => boolean;
  set: (ids: string[]) => void;
  subscribe: (fn: () => void) => () => void;
};
function createVisibleStore(): VisibleStore {
  let ids = new Set<string>();
  const listeners = new Set<() => void>();
  return {
    has: (id) => ids.has(id),
    set(next) {
      if (next.length === ids.size && next.every((id) => ids.has(id))) return;
      ids = new Set(next);
      listeners.forEach((fn) => fn());
    },
    subscribe(fn) { listeners.add(fn); return () => { listeners.delete(fn); }; },
  };
}

/** What a row draws, for telling whether a lane cell needs to re-render. */
const rowData = (row: FeedRow): unknown =>
  row.kind === 'post' ? row.post
    : row.kind === 'car' ? row.car
    : row.kind === 'carActivity' || row.kind === 'groupActivity' ? row.item
    : row.kind === 'spot' ? row.spot
    : row.kind === 'route' ? row.route
    : row.kind === 'proVideo' ? row.video
    : row;

/**
 * The rows, memoised on what they draw. The list re-renders whenever which
 * posts are on screen changes — several times a second while scrolling — and
 * without these every mounted card re-rendered with it, photos and all. Now
 * only a card whose own props changed does.
 */
const PostRow = React.memo(function PostRow({ post, isLiked, visible, onOpen, inset = true }: {
  post: Post;
  /** The page's side inset round the card — off in a tablet's lanes, which have their own. */
  inset?: boolean;
  isLiked?: boolean;
  visible: boolean;
  onOpen: (post: Post) => void;
}) {
  const onPress = useCallback(() => onOpen(post), [onOpen, post]);
  return (
    // In from the edges by the page's one left edge (PAGE_EDGE), so a post
    // lines up with the header's logo and the Daily Games above it — it ran
    // full-bleed before. The comment bubble opens the card's own
    // likes-and-comments panel, on Comments.
    <View style={inset ? styles.postGutter : undefined}>
      {/* The row's inset is the card's only one: a record would add its own again. */}
      <FeedCardInsetContext.Provider value={0}>
        <FeedItemCard post={post} isLiked={isLiked} onPress={onPress} visible={visible} />
      </FeedCardInsetContext.Provider>
    </View>
  );
});

/** A post in a tablet's lanes: whether it's on screen comes from the store, so only it re-renders. */
const LanePostRow = React.memo(function LanePostRow({ post, isLiked, store, onOpen }: {
  post: Post;
  isLiked?: boolean;
  store: VisibleStore;
  onOpen: (post: Post) => void;
}) {
  const id = post.internal_id;
  const visible = useSyncExternalStore(store.subscribe, () => store.has(id));
  return <PostRow post={post} isLiked={isLiked} visible={visible} onOpen={onOpen} inset={false} />;
});

/**
 * One card in a tablet's lanes, in its WindowGate. Memoised on what it draws,
 * so a new page of posts re-renders only the new cards, not every one above.
 */
const LaneCell = React.memo(function LaneCell({ row, window, renderRow, onFrame }: {
  row: FeedRow;
  window: ScrollWindow;
  renderRow: (row: FeedRow) => React.ReactElement | null;
  onFrame: (id: string, f: { y: number; h: number }) => void;
}) {
  const id = row.kind === 'post' ? row.post.internal_id : null;
  const frame = useCallback((f: { y: number; h: number }) => { if (id) onFrame(id, f); }, [id, onFrame]);
  return (
    <WindowGate window={window} onFrame={id ? frame : undefined}>
      {renderRow(row)}
    </WindowGate>
  );
}, (a, b) => a.window === b.window && a.renderRow === b.renderRow && a.onFrame === b.onFrame
  && a.row.kind === b.row.kind && rowData(a.row) === rowData(b.row));

const GroupRow = React.memo(function GroupRow({ item, onOpen, inset = true }: {
  item: GroupActivityItem;
  onOpen: (item: GroupActivityItem, origin: SummaryOrigin | null) => void;
  /** The page's side inset round the card, as a post has — off in a tablet's lanes. */
  inset?: boolean;
}) {
  const onPress = useCallback((origin: SummaryOrigin | null) => onOpen(item, origin), [onOpen, item]);
  return (
    <View style={inset ? styles.postGutter : undefined}>
      <GroupActivityCard item={item} onPress={onPress} />
    </View>
  );
});

/**
 * Extra room between one feed card and the next, over what each card keeps
 * below itself — the cards breathe more. The phone's single column only; a
 * tablet's lanes and the photo grid space their own.
 */
const ROW_GAP = 12;
const RowGap = () => <View style={{ height: ROW_GAP }} />;

const MemoGarageCarCard = React.memo(GandiniGarageCarCard);
const MemoCarActivityCard = React.memo(CarActivityCard);
const MemoRouteCard = React.memo(RouteCard);
const MemoPhotoSpotCard = React.memo(GandiniPhotoSpotCard);

/**
 * How much of a post has to be on screen to count as being watched.
 *
 * 60% rather than a token sliver: a video half off the top of the screen is
 * something you've scrolled past, not something you're watching. `minimumView
 * Time` keeps a fast flick through the feed from starting and stopping players
 * on every row it passes.
 */
const VIEWABILITY = { itemVisiblePercentThreshold: 60, minimumViewTime: 150 };

export default function FeedList({
  filter,
  userId,
  carId,
  type,
  excludeTypes,
  includeGarageAdditions = false,
  onPostPress,
  ListHeaderComponent,
  paddingTop = 0,
  onScroll,
  listRef,
  refreshSignal = 0,
  search,
  where,
  onNearUnavailable,
  grid = false,
}: FeedListProps) {
  const colors = useColors();
  const tabBarHeight = useBottomTabBarHeight();
  const contentFilterEnabled = useAppSelector((s) => (s as any).moderation?.contentFilterEnabled ?? false);
  const [page, setPage] = useState(0);
  const [allPosts, setAllPosts] = useState<Post[]>([]);
  /**
   * Whether the first page has been taken into `allPosts`. Until then the list
   * shows the grey stand-ins — not `isLoading`, which goes false a render
   * before the effect below copies the page in, and flashed "No posts yet".
   */
  const [firstPageIn, setFirstPageIn] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const navigation = useNavigation<any>();
  /** Which group post is open in its summary, if any. */
  const [groupItem, setGroupItem] = useState<{ item: GroupActivityItem; origin: SummaryOrigin | null } | null>(null);
  const [likedMap, setLikedMap] = useState<Record<string, boolean>>({});
  const refreshingRef = useRef(false);
  const [getBatchLikes] = useGetBatchLikesMutation();
  const dispatch = useAppDispatch();

  const activeFilter = filter ?? (contentFilterEnabled ? 'safe' : undefined);

  /**
   * How the member asked for the home feed to be built — its order, and which
   * kinds of row it carries (the banner above the first card; see
   * FeedPrefsBanner). Home feed only: a profile's or a car's list ignores it.
   */
  const home = includeGarageAdditions;
  /** Posts before this aren't shown in the home feed (HOME_FEED_DAYS). Taken once, so it holds still while you scroll. */
  const [cutoff] = useState(() => Date.now() - HOME_FEED_DAYS * DAY_MS);
  /** The home feed has paged back past its month: no more pages. */
  const [pastCutoff, setPastCutoff] = useState(false);
  const { feedSort, feedContent } = useFeedPreferences();
  const sort = home ? feedSort : 'auto';
  // "All recent" and "Most popular" are about everyone, so the side rows widen
  // past the people and cars you follow. "Auto" and "Following" keep them yours.
  const sideScope = sort === 'recent' || sort === 'popular' ? { scope: 'all' as const } : {};
  /**
   * Routes and photo spots are everyone's newest, except where the feed is
   * only people you follow — then they are too. On "Auto" the server decides,
   * by the same test it gives the posts (horacio's helpers/homeFeedRank).
   */
  const discoveryScope = sort === 'auto' || sort === 'following' ? { feed_scope: sort } as const : {};
  const showPosts = !home || feedContent.posts;

  const { data: garageAdditions } = useGetFollowingGarageQuery(
    { limit: GARAGE_ADDITIONS_LIMIT, ...sideScope },
    { skip: !home || !feedContent.cars },
  );
  // Memoized so the merged row list below keeps a stable identity between renders.
  const garageCars = useMemo(() => garageAdditions?.entries ?? [], [garageAdditions]);

  // Routes ride the same feed. Unlike garage additions — which are scoped to
  // people you follow — these can be anyone's newest public routes, because
  // routes are a discovery feature: the point is finding roads you haven't
  // driven. Not in a feed that's only who you follow (discoveryScope).
  const { data: routeData } = useGetRoutesQuery(
    { sort: 'recent', limit: 20, ...discoveryScope },
    { skip: !home || !feedContent.routes },
  );
  const newRoutes = useMemo(() => routeData?.entries ?? [], [routeData]);

  // Pro videos from people you follow, as cards of their own — for Pro
  // members only: watching is Pro's, and a locked card in the feed would
  // only be an ad. Asked for only when you're Pro (the route is proOnly).
  const isPro = useIsPro();
  const { data: proVideoData } = useGetFollowingProVideosQuery(
    { limit: 12 },
    { skip: !home || !isPro },
  );
  const proVideos = useMemo(() => (isPro ? proVideoData?.entries ?? [] : []), [isPro, proVideoData]);

  // Photo spots ride it the same way, for the same reason: the newest public
  // pins, a discovery row — a place to shoot you haven't been.
  const { data: spotData } = useGetPhotoSpotsQuery(
    // With counts: the cards carry a like and comment rail.
    { limit: 20, counts: 1, ...discoveryScope },
    { skip: !home || !feedContent.spots },
  );
  const newSpots = useMemo(() => spotData?.entries ?? [], [spotData]);

  // Mods and photos added to cars you follow. Scoped like the garage additions
  // — this is your list of cars, not a discovery feed.
  const { data: carActivityData } = useGetFollowedCarActivityQuery(
    { limit: CAR_ACTIVITY_LIMIT, ...sideScope },
    { skip: !home || (!feedContent.mods && !feedContent.galleries) },
  );
  // One request carries both kinds; each has its own switch.
  const carActivity = useMemo(
    () => (carActivityData?.entries ?? []).filter((e) => (e.kind === 'mod' ? feedContent.mods : feedContent.galleries)),
    [carActivityData, feedContent.mods, feedContent.galleries],
  );

  // Discussions, news and resources from the groups you're in. Same scoping
  // argument as the two above: your groups, not a discovery feed.
  const { data: groupActivityData } = useGetGroupActivityQuery(
    { limit: GROUP_ACTIVITY_LIMIT },
    { skip: !home || !feedContent.groups },
  );
  const groupActivity = useMemo(() => groupActivityData?.entries ?? [], [groupActivityData]);

  const { data, currentData, isFetching, isError, refetch } = useGetPostsQuery({
    page,
    limit: PAGE_SIZE,
    filter: activeFilter,
    user_id: userId,
    car_id: carId,
    type,
    ...(search ? { search } : {}),
    ...(where ?? {}),
    // Listings and want ads shared only to your groups belong in your home
    // feed too — otherwise they're only seen by whoever opens the group. The
    // card's context row already names the group they came from.
    // …and it's the home feed, which the server ranks for someone who
    // follows only a few people.
    ...(includeGarageAdditions ? { include_groups: true, feed: 'home' as const } : {}),
    // Only sent when it changes something, so an 'auto' feed's cache key is
    // the one it always was.
    ...(home && sort !== 'auto' ? { feed_sort: sort } : {}),
  }, { skip: !showPosts });
  useEffect(() => {
    if ((data as any)?.near_unavailable) onNearUnavailable?.();
  }, [data, onNearUnavailable]);

  /**
   * A new order is a new list: back to the first page, with the stand-ins up
   * until it lands, rather than the old order's pages with the new one's
   * appended under them. Not on mount — the list starts there anyway.
   */
  const shapeKey = `${sort}|${showPosts}|${search ?? ''}|${JSON.stringify(where ?? null)}`;
  const lastShape = useRef(shapeKey);
  useEffect(() => {
    if (lastShape.current === shapeKey) return;
    lastShape.current = shapeKey;
    setPage(0);
    setAllPosts([]);
    setFirstPageIn(!showPosts);
  }, [shapeKey, showPosts]);

  // `currentData`, not `data`: after the order changes, `data` is still the
  // old order's page until the new one arrives, and would be copied in as if
  // it were the new one's.
  useEffect(() => {
    if (currentData?.entries) {
      const data = currentData;
      const entries = excludeTypes?.length
        ? data.entries.filter((p) => !excludeTypes.includes(p.type ?? ''))
        : data.entries;
      // A whole page older than the month: the home feed ends here.
      if (home) {
        const allOld = entries.length > 0 && entries.every((p) => timeOf(p.created_at) < cutoff);
        setPastCutoff(page === 0 ? allOld : (prev) => prev || allOld);
      }
      if (page === 0) {
        setAllPosts(entries);
        setFirstPageIn(true);
        if (refreshingRef.current) {
          refreshingRef.current = false;
          setRefreshing(false);
        }
      } else {
        setAllPosts((prev) => {
          const ids = new Set(prev.map((p) => p.internal_id));
          const newOnes = entries.filter((p) => !ids.has(p.internal_id));
          return [...prev, ...newOnes];
        });
      }
      // Fetch liked state for any posts that don't have isLiked already
      const unknownIds = data.entries
        .filter((p) => p.isLiked === undefined || p.isLiked === null)
        .map((p) => p.internal_id);
      if (unknownIds.length > 0) {
        getBatchLikes(unknownIds).then((res) => {
          if ('data' in res && res.data) {
            setLikedMap((prev) => {
              const next = { ...prev };
              Object.entries(res.data!).forEach(([id, info]) => {
                next[id] = info.hasLiked ?? false;
              });
              return next;
            });
          }
        });
      }
    }
  }, [currentData, page]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRefresh = useCallback(async () => {
    refreshingRef.current = true;
    setRefreshing(true);
    // A fresh feed carries fresh like counts — others' likes since your own
    // taps included — so the session's record stops overriding them.
    likeStates.clear();
    setPage(0);
    // The home feed's header rows ride the same pull — the "played today"
    // row most of all, which changes all day, and the live-auction banner.
    if (includeGarageAdditions) dispatch(apiService.util.invalidateTags(['SpotFeed', { type: 'SponsoredAuction', id: 'LIVE' }]));
    // Posts switched off: there's no post query to refetch (RTK throws on a
    // skipped one), so the rows that *are* showing are what refresh.
    if (!showPosts) {
      dispatch(apiService.util.invalidateTags(['Cars', 'CarFollow', 'Mods', 'CarGallery', 'Route', 'Group']));
      dispatch(orsApi.util.invalidateTags(['PhotoSpot']));
      refreshingRef.current = false;
      setRefreshing(false);
      return;
    }
    // If page is already 0, RTK Query won't re-fetch automatically — force it
    if (page === 0) {
      await refetch();
      refreshingRef.current = false;
      setRefreshing(false);
    }
    // Otherwise, setting page=0 triggers a new query; the useEffect clears refreshing
  }, [page, refetch, includeGarageAdditions, dispatch, showPosts]);

  /**
   * A refresh asked for by the logo rather than by a pull. iOS only draws the
   * RefreshControl's spinner when the list has been pulled down to show it,
   * so a refresh started from elsewhere ran with nothing on screen to say so.
   * This is that spinner, drawn by hand under the header — and held for a
   * beat, so a quick answer doesn't make it a flicker.
   */
  const [signalLoading, setSignalLoading] = useState(false);
  const signalStartedAt = useRef(0);

  // Only a change is a refresh: a list built again (Android's tabs are, each
  // visit) finds the signal where an earlier one left it.
  const seenSignal = useRef(refreshSignal);
  useEffect(() => {
    if (seenSignal.current === refreshSignal) return;
    seenSignal.current = refreshSignal;
    signalStartedAt.current = Date.now();
    // Android draws its own spinner for a refresh however it started.
    if (Platform.OS === 'ios') setSignalLoading(true);
    handleRefresh();
  }, [refreshSignal]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!signalLoading || refreshing) return;
    const wait = Math.max(0, SIGNAL_MIN_MS - (Date.now() - signalStartedAt.current));
    const t = setTimeout(() => setSignalLoading(false), wait);
    return () => clearTimeout(t);
  }, [signalLoading, refreshing]);

  const handleLoadMore = useCallback(() => {
    if (showPosts && !isFetching && data && allPosts.length < data.total && !pastCutoff) {
      setPage((p) => p + 1);
    }
  }, [showPosts, isFetching, data, allPosts.length, pastCutoff]);

  const hasMorePosts = showPosts && !!data && allPosts.length < data.total && !pastCutoff;
  /** The home feed stopped at its month, rather than running out of posts. */
  const endedAtCutoff = home && pastCutoff && firstPageIn;
  /** The server ranked this feed (see apiService's `feed`), so its order is kept. */
  const ranked = showPosts && !!data?.ranked;

  // Merge garage additions into the post stream by date. Cars older than the
  // oldest loaded post are held back until the posts around them arrive —
  // otherwise they'd sit at the bottom and jump on the next page.
  /**
   * Which posts are on screen, so a video that scrolls away stops playing.
   *
   * Playback is tap-to-play, so this only ever pauses something the viewer
   * started — but a video that keeps going after it leaves the screen is
   * audible from nowhere, and holds a decoder open while you scroll.
   *
   * The handler is held in a ref because RN treats `onViewableItemsChanged` as
   * fixed for the life of the list and throws if its identity changes.
   */
  const [visibleIds, setVisibleIds] = useState<ReadonlySet<string>>(() => new Set());
  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    // The lanes are one item, always "in view": what's on screen there is
    // worked out from the cards' own places instead (see laneVisible).
    if (viewableItems.some((v) => (v.item as FeedRow)?.kind === 'lanes')) return;
    const ids = viewableItems
      .map((v) => (v.item as FeedRow))
      .filter((row): row is Extract<FeedRow, { kind: 'post' }> => row?.kind === 'post')
      .map((row) => row.post.internal_id);
    // Only a real change re-renders: the same posts in view is the same set.
    setVisibleIds((prev) => (prev.size === ids.length && ids.every((id) => prev.has(id)) ? prev : new Set(ids)));
  });

  // Stable, so the memoised rows above aren't re-rendered by a new function.
  const onPostPressRef = useRef(onPostPress);
  onPostPressRef.current = onPostPress;
  const openPost = useCallback((post: Post) => onPostPressRef.current?.(post), []);
  /** Grid mode: the post open in its summary panel, and where its tile was. */
  const [tilePost, setTilePost] = useState<{ post: Post; origin: SummaryOrigin | null } | null>(null);
  const openTile = useCallback((post: Post, origin: SummaryOrigin | null) => setTilePost({ post, origin }), []);
  const { width: screenWidth } = useWindowDimensions();
  /** Two columns and the gap between them across the screen, inside the gutters. */
  const tileWidth = (screenWidth - GUTTER * 2 - GRID_GAP) / 2;
  const openGroupItem = useCallback(
    (item: GroupActivityItem, origin: SummaryOrigin | null) => setGroupItem({ item, origin }),
    [],
  );

  /**
   * Ranked feed: which side row sits in each slot, by key, in slot order.
   *
   * The slots are refilled from the side rows every time the rows are built,
   * so a side list refetching underneath — one new car added, one activity
   * gone — moved every side row after it along a slot, including the ones
   * above where you're reading, and the cards there jumped. Rows that already
   * have a slot keep it; new ones take the slots after them. Belongs to the
   * list it was made for: a refresh or a new order starts it again.
   */
  const placed = useRef<{ forFirst: string | null; keys: string[] }>({ forFirst: null, keys: [] });

  const rows = useMemo<FeedRow[]>(() => {
    // The home feed shows its month only (HOME_FEED_DAYS), side rows included.
    const recent = (created?: string) => !home || timeOf(created) >= cutoff;
    const postRows: FeedRow[] = allPosts
      .filter((post) => recent(post.created_at))
      .map((post) => ({ kind: 'post', post, time: timeOf(post.created_at) }));
    if (!includeGarageAdditions
      || (garageCars.length === 0 && newRoutes.length === 0 && newSpots.length === 0
          && carActivity.length === 0 && groupActivity.length === 0 && proVideos.length === 0)) return postRows;

    const oldestPost = postRows.length ? Math.min(...postRows.map((r) => r.time)) : 0;
    const inWindow = (created?: string) => recent(created) && (!hasMorePosts || timeOf(created) >= oldestPost);
    // Routes and photo spots are discovery rows, and new ones are rare, so the month would often leave none: they skip
    // it, keeping only the hold-back behind the loaded posts.
    const inDiscovery = (created?: string) => !hasMorePosts || timeOf(created) >= oldestPost;

    const carRows: FeedRow[] = garageCars
      .filter((car) => inWindow(car.created_at))
      .map((car) => ({ kind: 'car', car, time: timeOf(car.created_at) }));

    const routeRows: FeedRow[] = newRoutes
      .filter((route) => inDiscovery(route.created_at))
      .map((route) => ({ kind: 'route', route, time: timeOf(route.created_at) }));

    const spotRows: FeedRow[] = newSpots
      .filter((spot) => inDiscovery(spot.created_at))
      .map((spot) => ({ kind: 'spot', spot, time: timeOf(spot.created_at) }));

    const activityRows: FeedRow[] = carActivity
      .filter((item) => inWindow(item.created_at))
      .map((item) => ({ kind: 'carActivity', item, time: timeOf(item.created_at) }));

    const groupRows: FeedRow[] = groupActivity
      .filter((item) => inWindow(item.created_at))
      .map((item) => ({ kind: 'groupActivity', item, time: timeOf(item.created_at) }));

    // Followed people's, like their cars: in the month, behind the loaded posts.
    const proVideoRows: FeedRow[] = proVideos
      .filter((video) => inWindow(video.ready_at ?? video.created_at))
      .map((video) => ({ kind: 'proVideo', video, time: timeOf(video.ready_at ?? video.created_at) }));

    const extras = [...carRows, ...routeRows, ...spotRows, ...activityRows, ...groupRows, ...proVideoRows];
    if (!ranked) return [...postRows, ...extras].sort((a, b) => b.time - a.time);

    // A ranked feed keeps the server's order: sorting it by date would undo
    // the ranking. The other rows, newest first, are spaced out between the
    // posts instead.
    // Already-placed rows first, in their slots' order; new ones after.
    const firstId = allPosts[0]?.internal_id ?? null;
    if (placed.current.forFirst !== firstId) placed.current = { forFirst: firstId, keys: [] };
    const byKey = new Map(extras.map((r) => [rowKey(r), r]));
    const kept = placed.current.keys.filter((k) => byKey.has(k));
    const keptSet = new Set(kept);
    const fresh = extras.filter((r) => !keptSet.has(rowKey(r))).sort((a, b) => b.time - a.time);
    const queue = [...kept.map((k) => byKey.get(k)!), ...fresh];
    const out: FeedRow[] = [];
    const slotted: string[] = [];
    postRows.forEach((row, i) => {
      out.push(row);
      if ((i + 1) % RANKED_EXTRA_EVERY === 0 && queue.length) {
        const extra = queue.shift()!;
        out.push(extra);
        slotted.push(rowKey(extra));
      }
    });
    placed.current.keys = slotted;
    // Whatever's left goes at the end once there are no more posts to come.
    return hasMorePosts ? out : [...out, ...queue];
  }, [allPosts, garageCars, newRoutes, newSpots, carActivity, groupActivity, proVideos, includeGarageAdditions, hasMorePosts, ranked, home, cutoff]);

  /**
   * A tablet (gandini's layout: 3 columns upright, 4 on its side): the feed as
   * side-by-side lanes, like murray's masonry grid. Each card goes in the
   * lane that's shortest when it arrives — by the lanes' drawn heights, plus
   * an estimate for cards not drawn yet — and stays there, so nothing jumps
   * and no lane runs far ahead of the others.
   *
   * One list item holding every lane, so the lanes run unbroken; cards well
   * off screen are let go by WindowGate (keeping their height), which does
   * the list's virtualising, and their places say which posts are in view.
   */
  const { columns } = useLayout();
  const lanes = !grid && columns > 1 ? columns : 0;
  /** Car Spotting on a tablet: one unbroken masonry, each photo its own shape. */
  const masonry = grid && columns > 1;
  const laneOf = useRef<{ lanes: number; first: string | null; map: Map<string, number> }>({ lanes: 0, first: null, map: new Map() });
  const laneHeights = useRef<number[]>([]);
  const dealt = useMemo<FeedRow[][]>(() => {
    if (!lanes) return [];
    const st = laneOf.current;
    const first = rows[0] ? rowKey(rows[0]) : null;
    // A new lane count or a fresh feed (refreshed, re-sorted): deal again.
    if (st.lanes !== lanes || st.first !== first) {
      st.lanes = lanes; st.first = first; st.map = new Map(); laneHeights.current = [];
    }
    const height = Array.from({ length: lanes }, (_, l) => laneHeights.current[l] ?? 0);
    const out: FeedRow[][] = Array.from({ length: lanes }, () => []);
    for (const r of rows) {
      const k = rowKey(r);
      let l = st.map.get(k);
      if (l == null) {
        l = height.indexOf(Math.min(...height));
        st.map.set(k, l);
        height[l] += LANE_ROW_ESTIMATE;
      }
      out[l].push(r);
    }
    return out;
  }, [lanes, rows]);
  const laneData = useMemo<FeedRow[]>(() => (lanes ? [{ kind: 'lanes', rows, time: 0 }] : []), [lanes, rows]);

  /** Where each post's card sits in the lanes, for which are in view. */
  const { scrollWindow, onScroll: onWindowScroll } = useScrollWindow();
  const laneFrames = useRef(new Map<string, { y: number; h: number }>());
  const laneVisibleStore = useMemo(createVisibleStore, []);
  const setLaneFrame = useCallback((id: string, f: { y: number; h: number }) => { laneFrames.current.set(id, f); }, []);
  const laneVisible = useCallback(() => {
    const top = scrollWindow.top;
    const bottom = top + scrollWindow.height;
    const ids: string[] = [];
    laneFrames.current.forEach((f, id) => { if (f.y + f.h > top && f.y < bottom) ids.push(id); });
    laneVisibleStore.set(ids);
  }, [scrollWindow, laneVisibleStore]);
  useEffect(() => (lanes ? scrollWindow.subscribe(laneVisible) : undefined), [lanes, scrollWindow, laneVisible]);
  const handleScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    onScroll?.(e);
    if (lanes || masonry) onWindowScroll(e);
  }, [onScroll, lanes, masonry, onWindowScroll]);

  /** Grid mode: the posts in runs of GRID_BLOCK, each laid out as one. */
  const gridRows = useMemo<FeedRow[]>(() => {
    if (!grid) return [];
    const posts = rows.flatMap((r) => (r.kind === 'post' ? [r.post] : []));
    // A tablet's columns run unbroken, Pinterest-style: one block, never
    // levelled (levelling stretched photos out of shape). Cards off screen are
    // let go by WindowGate, keeping their height.
    if (masonry) return posts.length ? [{ kind: 'block', posts, complete: false, time: 0 }] : [];
    const out: FeedRow[] = [];
    for (let i = 0; i < posts.length; i += GRID_BLOCK) {
      const run = posts.slice(i, i + GRID_BLOCK);
      out.push({ kind: 'block', posts: run, complete: run.length === GRID_BLOCK || !hasMorePosts, time: 0 });
    }
    return out;
  }, [grid, masonry, rows, hasMorePosts]);

  const renderRow = useCallback((row: FeedRow): React.ReactElement | null => (
    row.kind === 'lanes' ? null
    : row.kind === 'block' ? (
      <View style={styles.gridBlock}>
        <SpotGridBlock posts={row.posts} tileWidth={tileWidth} gap={GRID_GAP} complete={row.complete} onOpen={openTile} window={masonry ? scrollWindow : undefined} />
      </View>
    ) : row.kind === 'car' ? (
      <MemoGarageCarCard car={row.car} />
    ) : row.kind === 'carActivity' ? (
      <MemoCarActivityCard item={row.item} />
    ) : row.kind === 'groupActivity' ? (
      <GroupRow item={row.item} onOpen={openGroupItem} inset={!lanes} />
    ) : row.kind === 'route' ? (
      <View style={lanes ? styles.laneCard : styles.feedCardGutter}>
        <MemoRouteCard route={row.route} />
      </View>
    ) : row.kind === 'proVideo' ? (
      // gandini's Pro video card, the feed's width; a tap plays it.
      <View style={lanes ? styles.laneCard : styles.feedCardGutter}>
        <ProVideoTile
          video={row.video}
          wide
          onPress={() => navigation.navigate('ProVideo', { videoId: row.video.internal_id })}
        />
      </View>
    ) : row.kind === 'spot' ? (
      <MemoPhotoSpotCard spot={row.spot} style={lanes ? styles.laneCard : styles.feedCardGutter} />
    ) : lanes ? (
      <LanePostRow
        post={row.post}
        isLiked={row.post.isLiked ?? likedMap[row.post.internal_id]}
        store={laneVisibleStore}
        onOpen={openPost}
      />
    ) : (
      <PostRow
        post={row.post}
        isLiked={row.post.isLiked ?? likedMap[row.post.internal_id]}
        visible={visibleIds.has(row.post.internal_id)}
        onOpen={openPost}
      />
    )
  // A tablet's lanes read visibility from their store, so scrolling doesn't change this.
  ), [likedMap, lanes ? null : visibleIds, openPost, openGroupItem, grid, tileWidth, openTile, lanes, laneVisibleStore, navigation]);

  const renderItem = useCallback(({ item: row }: { item: FeedRow }) => {
    if (row.kind !== 'lanes') return renderRow(row);
    return (
      // Every card the column's width: the side cards drop the inset they take on a phone.
      <FeedCardInsetContext.Provider value={0}>
      <View style={styles.lanes}>
        {dealt.map((items, lane) => (
          <View key={lane} style={styles.lane} onLayout={(e) => { laneHeights.current[lane] = e.nativeEvent.layout.height; }}>
            {items.map((r) => (
              <LaneCell key={rowKey(r)} row={r} window={scrollWindow} renderRow={renderRow} onFrame={setLaneFrame} />
            ))}
          </View>
        ))}
      </View>
      </FeedCardInsetContext.Provider>
    );
  }, [renderRow, dealt, scrollWindow, setLaneFrame]);

  return (
    <>
      <FlatList
        keyboardShouldPersistTaps="handled"
        ref={listRef}
        // Grid mode is its own list: runs of photos rather than cards.
        key={grid ? 'grid' : lanes ? `lanes-${lanes}` : 'list'}
        // Nothing but the stand-ins until the posts are in: the garage and
        // group rows can land first, and would otherwise show alone, then be
        // shuffled down by the posts arriving around them.
        data={firstPageIn || isError || !showPosts ? (grid ? gridRows : lanes ? laneData : rows) : []}
        // About two screens of cards either side of the one in view, rather
        // than the default ten. Each card is a photo or a carousel of them,
        // and at the default the feed kept ~470 images decoded (~370 MB) —
        // enough for the OS to close the app after a few minutes of scrolling.
        windowSize={5}
        initialNumToRender={4}
        maxToRenderPerBatch={3}
        // Android only: detaches off-screen cards' native views too. On iOS it
        // has a history of blanking rows, and the window above does the work.
        removeClippedSubviews={Platform.OS === 'android'}
        viewabilityConfig={VIEWABILITY}
        onViewableItemsChanged={onViewableItemsChanged.current}
        keyExtractor={rowKey}
        renderItem={renderItem}
        ItemSeparatorComponent={grid || lanes ? undefined : RowGap}
        ListHeaderComponent={ListHeaderComponent}
        // The shape of the feed, in grey, until the first page lands — inside
        // the list, under its header, so the header's rows (the live auction
        // among them) don't wait on the posts.
        ListEmptyComponent={!showPosts ? (
          // Every kind switched off, or nothing new in the ones left on.
          <EmptyState title="Nothing to show" message="Turn more kinds of content on from Feed settings above." />
        ) : firstPageIn || isError ? (
          <EmptyState title="No posts yet" message="Be the first to share something!" />
        ) : (
          // A tablet's 3 or 4 lanes of them, as the feed will be.
          <View style={lanes || masonry ? styles.skeletonLanes : styles.gutter}>
            <SkeletonList count={3} ratio={1.25} columns={lanes || (masonry ? columns : 1)} gap={LANE_GAP} />
          </View>
        )}
        ListFooterComponent={
          isFetching && page > 0 ? (
            <View style={styles.footer}>
              <ActivityIndicator size="small" color={colors.grey} />
            </View>
          ) : endedAtCutoff ? (
            // The end of the home feed's month.
            <View style={styles.footer}>
              <Text style={styles.endNote}>You’re all caught up — that’s the last month.</Text>
            </View>
          ) : null
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primaryAlt}
            colors={[colors.primaryAlt]}
            // Below the floating header, which is near-opaque: at the scroll
            // view's own top the spinner turned behind the header, unseen.
            progressViewOffset={paddingTop}
          />
        }
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.3}
        showsVerticalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[styles.list, { paddingTop, paddingBottom: tabBarHeight }]}
      />
      {grid ? (
        <PostSummaryModal post={tilePost?.post ?? null} origin={tilePost?.origin} onClose={() => setTilePost(null)} />
      ) : null}
      {signalLoading ? (
        <View style={[styles.signalLoader, { top: paddingTop + 8 }]} pointerEvents="none">
          <ActivityIndicator size="small" color={colors.primaryAlt} />
        </View>
      ) : null}
      {/* A group post opens as a summary, not a screen: it's a detour from the
          feed, and most of them are answered by reading the first paragraph.
          "View in group" is there for the ones that aren't. */}
      <GroupActivitySummaryModal
        item={groupItem?.item ?? null}
        origin={groupItem?.origin}
        onClose={() => setGroupItem(null)}
        onViewInGroup={(item) => {
          const screen = GROUP_SECTION_SCREEN[item.kind];
          if (screen && item.group_id) {
            navigation.navigate(screen as never, { groupId: item.group_id } as never);
          }
        }}
      />

    </>
  );
}

/** The space between grid tiles, across and down. */
const GRID_GAP = 10;

/** The least time the logo's refresh spinner shows for. */
const SIGNAL_MIN_MS = 700;

const styles = StyleSheet.create({
  loadingCenter: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 60 },
  list:          { paddingTop: 0, paddingBottom: 8, flexGrow: 1 },
  footer:        { padding: 20, alignItems: 'center' },
  endNote:       { color: colors.grey, fontSize: 13, textAlign: 'center' },
  signalLoader:  { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  gutter:        { paddingHorizontal: GUTTER },
  postGutter:    { paddingHorizontal: PAGE_EDGE },
  skeletonLanes: { paddingHorizontal: FEED_LANE_INSET },
  gridBlock:     { paddingHorizontal: GUTTER, marginBottom: GRID_GAP },
  // Side by side on a wide window, a gutter at each edge and between.
  lanes:         { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: FEED_LANE_INSET, gap: LANE_GAP },
  lane:          { flex: 1, minWidth: 0, gap: LANE_CARD_GAP },
  // A route or spot in a column: its width, like the posts beside it.
  laneCard:      { marginTop: -4, marginBottom: FEED_CARD_GAP - 6 },
  // The non-post cards' wider inset; posts are full-bleed.
  // Net of the route card's own 6 above and below: the same gap under it as
  // the other cards, and a little less room above.
  feedCardGutter: { paddingHorizontal: PAGE_EDGE, marginTop: -4, marginBottom: FEED_CARD_GAP - 6 },
});
