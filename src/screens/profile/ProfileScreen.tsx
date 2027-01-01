import React, { useState, useRef, useEffect, useMemo } from 'react';
import { PAGE_EDGE } from '../../components/ui/headerMetrics';
import { useHeaderScroll } from '../../hooks/useHeaderScroll';
import { withAlpha } from '../../theme/colors';
import {
  View, StyleSheet, FlatList, TouchableOpacity, ScrollView, Alert, Modal, Animated, Easing, Pressable, ActivityIndicator, PanResponder, Share, Platform,
} from 'react-native';
import { Text } from '../../theme/Text';
import { Image } from '../../components/ui/AppImage';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView, useSafeAreaInsets, type Edge } from 'react-native-safe-area-context';
import { Settings, Warehouse, Plus, X, Camera } from 'lucide-react-native';
import { useNavigation, useRoute, useIsFocused } from '@react-navigation/native';
import { setActiveHomeTab, clearActiveHomeTab } from '../../navigation/activeHomeTab';
import { Grain, Avatar as GAvatar, Button as GButton, Tabs, SectionHeader, formatLabel, TextField, ActionRail, useLayout, usePalette, signInPhotoAt } from 'gandini';
import FollowsSummaryModal, { type FollowsTab } from '../../components/members/FollowsSummaryModal';
import { toPerson } from '../../utils/person';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  useGetLoggedInUserQuery,
  useGetPublicUserByIdQuery,
  useGetPostsQuery,
  useGetCarsQuery,
  useGetRoutesQuery,
  useGetListsQuery,
  useGetUserFollowersQuery,
  useGetUserFollowingQuery,
  useBlockUserMutation,
  useUnblockUserMutation,
  useCreateReportMutation,
  useGetListingsQuery,
  useGetFollowStatusQuery,
  useFollowUserMutation,
  useUnfollowUserMutation,
  useGetMyEventsQuery,
} from '../../api/apiService';
import AttendedEventsShelf from '../../components/society/AttendedEventsShelf';
import EventSummaryModal from '../../components/society/EventSummaryModal';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addBlockedUser, removeBlockedUser } from '../../store/moderationSlice';
import ImageLightbox from '../../components/ui/ImageLightbox';
import UserByline from '../../components/members/UserByline';
import { useHomeTabs } from '../../navigation/homeTabs';
import AppHeader, { useHeaderPad } from '../../components/ui/AppHeader';
import { useSectionTabs } from '../../hooks/useSectionTabs';
import { useScrollTopOnBack } from '../../hooks/useScrollTopOnBack';
import GarageCarCard from '../../components/cars/GarageCarCard';
import FollowButton from '../../components/social/FollowButton';
import ProfileHelpCard from '../../components/members/ProfileHelpCard';
import AskForPhotosButton from '../../components/cars/AskForPhotosButton';
import PhotoSpotShelf, { PHOTO_SPOT_SHELF_COUNT } from '../../components/photography/PhotoSpotShelf';
import { PhotoSpotSummaryModal, PhotoSpotRow } from '../../photography';
import { useGetPhotoSpotsQuery } from '../../api/orsApi';
import type { PhotoSpot } from '../../types/ors';
import GaragePanel from '../../components/cars/GaragePanel';
import GarageThumbs from '../../components/cars/GarageThumbs';
import SettingsPanel from '../../components/profile/SettingsPanel';
import { regionForCityState } from '../../constants/regions';
import { BannerSheet } from '../../components/members/ProfileSetupSheets';
import ListCard from '../../components/lists/ListCard';
import MemberRow from '../../components/members/MemberRow';
import ListShelf, { LIST_SHELF_PREVIEW_COUNT } from '../../components/lists/ListShelf';
import ListSummaryModal from '../../components/lists/ListSummaryModal';
import { ProUpsellModal } from '../../components/pro/ProUpsell';
import {
  LIST_UPSELL,
  COMMON_RADIUS,
  PILL_RADIUS,
  COLOR_BLACK,
  COLOR_WHITE,
  COLOR_BORDER,
  COLOR_PRO,
  GUTTER,
  PANE_OPEN_MS,
  PANE_OPEN_OVERSHOOT,
  PANE_SCRIM,
  SHEET_RADIUS,
  COLOR_DARK_GREY,
  garageFull, showProGarageFull, GARAGE_UPSELL,
} from '../../constants/config';
import { Skeleton, SkeletonLine, SkeletonCard } from '../../components/ui/Skeleton';
import EmptyState from '../../components/ui/EmptyState';
import { colors } from '../../constants/colors';
import RegionTile from '../../components/members/RegionTile';
import ProfileLinks from '../../components/members/ProfileLinks';
import ProfileSocials from '../../components/members/ProfileSocials';
import ProfileProVideos from '../../components/videos/ProfileProVideos';
import RouteStrip, { ROUTE_STRIP_PREVIEW_COUNT } from '../../components/routes/RouteStrip';
import PollShelf, { POLL_SHELF_PREVIEW_COUNT } from '../../components/social/PollShelf';
import FeedItemCard from '../../components/cards/FeedItemCard';
import RoutesPane from '../../components/routes/RoutesPane';
import MemberListingsShelf from '../../components/marketplace/MemberListingsShelf';
import ListingCard, { LISTING_GRID_ROW } from '../../components/marketplace/ListingCard';
import ListingSummaryModal from '../../components/marketplace/ListingSummaryModal';
import type { SummaryOrigin } from '../../components/ui/SummaryModal';
import { useColors } from '../../hooks/useColors';
import { useCardWidth } from '../../hooks/useCardWidth';
import { useBrandColor } from '../../hooks/useBrandColor';
import { imageUrl } from '../../utils/image';
import { useViewableIds } from '../../hooks/useViewableIds';
import { stripHtml } from '../../utils/text';
import type { AppStackParamList } from '../../navigation/types';
import type { GarageCar, Listing, Post, RouteListParams, User } from '../../types/api';
import { ss } from '../../styles/shared';
import RowEndSpacer from '../../components/ui/RowEndSpacer';
import { useRefreshControl } from '../../hooks/useRefreshControl';
import GroupAttribution from '../../components/groups/GroupAttribution';
import { FONT_INTER } from '../../constants/fonts'

type NavProp = NativeStackNavigationProp<AppStackParamList>;
// Cars and routes live on the page itself (see the garage section and the
// routes shelf), so they get no tile — but their "View all" opens a pane keyed
// the same way a tile's is.
// The marketplace sections are shelves too — see the three at the bottom of
// the page — so like routes they get a pane key without a tile.
// Polls are a shelf as well — their posts are in the Posts count too, but the
// shelf shows them with their choices, which the Posts cards don't.
type Tab = 'posts' | 'followers' | 'following' | 'lists' | 'routes'
  | 'forSale' | 'wants' | 'polls' | 'photoSpots';

/** The page's sections, in order — each a sub tab that scrolls to it. */
type SectionKey = 'info' | 'activity' | 'proVideos' | 'garage' | 'polls' | 'routes' | 'lists' | 'photoSpots' | 'events' | 'listings';
const PAGE_SECTIONS: { key: SectionKey; label: string; pro?: boolean }[] = [
  // The bio, links, followers and the map — first, right under the photo.
  { key: 'info',       label: 'Info' },
  { key: 'activity',   label: 'Activity' },
  // Pro red with the wheel.
  { key: 'proVideos',  label: 'Pro videos', pro: true },
  { key: 'garage',     label: 'Garage' },
  { key: 'polls',      label: 'Polls' },
  { key: 'routes',     label: 'Routes' },
  { key: 'lists',      label: 'Lists' },
  { key: 'photoSpots', label: 'Photo spots' },
  { key: 'events',     label: 'Events' },
  { key: 'listings',   label: 'Listings' },
];

/**
 * What the pane's header calls each section — every one there is, so a pane opened from a shelf
 * isn't left with a blank title.
 */
const SECTION_LABELS: Record<Tab, string> = {
  posts:     'Posts',
  followers: 'Followers',
  following: 'Following',
  lists:     'Lists',
  routes:    'Routes',
  polls:     'Polls',
  forSale:      'For sale',
  wants:        'Want ads',
  photoSpots:   'Photo spots',
};

// Garage carousel — cards stop short of full width so the next one peeks out.
/**
 * Every card in the garage carousel takes this one shape, whatever its photo.
 * Each taking its photo's own (3:2 or 2:3) left a wide car's card short beside
 * a tall one, over a gap. Square: shorter, and neither shape loses much.
 */
/**
 * Membership badge colours, read from the raw palette rather than useColors():
 * that hook remaps `primaryAlt` to gold for a pro *viewer*, which would put a
 * gold badge on every member a pro browses. Gold is the pro mark, blue is
 * everyone else — and inside the component `colors` is the hook's, not this.
 */
const BADGE_PRO = colors.pro;
const BADGE_MEMBER = colors.primaryAlt;


/** The room over each section — and so all an empty one measures (see useSectionTabs). */
const SECTION_GAP = 12;

/** How many posts the "View all" pane pulls per page. */
const POSTS_PAGE_SIZE = 12;

/** The Posts pane's media shape — one for every card, whatever the photo. */
const POST_CARD_RATIO = 16 / 10;

/** The profile photo. The banner overlap, the ring and the badges all follow from it. */
/** gandini's page avatar — the photo's overlap of the banner, and its skeleton. */
const AVATAR_SIZE = 112;

/** The Pro ring's thickness around the photo. */
const PRO_RING = 3.5;
/**
 * How far the wheel and member-number badges hang past the photo's corners —
 * enough that they read as pinned to it rather than printed on it.
 */
const BADGE_OFFSET = -5;
/** Under the wheel and the member number, so they sit on the photo rather than in it. */
const BADGE_SHADOW = '0px 3px 8px rgba(0, 0, 0, 0.55)';
/** The same shadow under the photo, spread wider to suit its size. */
const AVATAR_SHADOW = '0px 4px 18px 3px rgba(0, 0, 0, 0.35)';
/** The banner's rounded foot. */
const BANNER_RADIUS = 28;

/** How much of a bio shows before "… more". */
const BIO_LINES = 3;
/** Characters taken off the last kept line to make room for "… more". */
const BIO_MORE_ROOM = 14;

/** The garage row's inset and the gap between its cards: the page's one left edge. */
const GARAGE_GUTTER = PAGE_EDGE;

/**
 * A tablet on its side: the person (cover, name, bio) in a left column this
 * wide, their things in the rest. A share of the window, held between these.
 */
const SPLIT_LEFT_MIN = 360;
const SPLIT_LEFT_MAX = 420;
const SPLIT_LEFT_SHARE = 0.36;
/** The split page's side gutter, and the room between its two columns. */
const SPLIT_EDGE = 24;
const SPLIT_GAP = 36;
/** Room above the member's column, under the header. */
const SPLIT_LEFT_TOP = 20;
/**
 * The split page's sections, garage first — the order they stand in the right
 * column. useSectionTabs lights the last section scrolled past in list order,
 * so the list has to match the page.
 */
const SPLIT_SECTIONS = [
  PAGE_SECTIONS.find((sec) => sec.key === 'garage')!,
  // No Info: split, it's the left column's, under the photo, not a section.
  ...PAGE_SECTIONS.filter((sec) => sec.key !== 'garage' && sec.key !== 'info'),
];
/** Activity's posts on a phone: three at first, three more per "Load more" (a tablet's grid: two rows at a time). */
const ACTIVITY_STEP = 3;


export default function ProfileScreen() {
  const route = useRoute<any>();
  const paramUserId = route.params?.userId as string | undefined;
  const paramInitialTab = route.params?.initialTab as Tab | undefined;
  // The header's back button lands here at the top — see useScrollTopOnBack.
  const scrollRef = useRef<ScrollView>(null);
  useScrollTopOnBack(scrollRef);
  const { width: windowWidth, height: windowHeight, isPhone, landscape } = useLayout();
  // A tablet splits the page in two, either way up — upright, the member's
  // column takes 30% of the width; a phone keeps the single column as it was.
  const split = !isPhone;
  const splitLeft = landscape
    ? Math.round(Math.min(SPLIT_LEFT_MAX, Math.max(SPLIT_LEFT_MIN, windowWidth * SPLIT_LEFT_SHARE)))
    : Math.round(windowWidth * 0.3);
  /** How wide the cover, name and bio run: the window, or the split's left column. */
  const headWidth = split ? splitLeft : windowWidth;
  const garageCardWidth = useCardWidth(0.9) - GARAGE_GUTTER;
  // In the split's right column a car is about 60% of the column, the next
  // peeking in — big enough to read as the car, the same shape as ever.
  const splitGarageCardWidth = Math.round((windowWidth - splitLeft - SPLIT_EDGE * 2 - SPLIT_GAP - GARAGE_GUTTER) * 0.62);
  // The Activity shelf's cards: 80% of the screen, so the next one peeks in.
  const activityCardWidth = useCardWidth(0.8);

  const navigation = useNavigation<NavProp>();
  const colors = useColors();
  const pal = usePalette();
  const { userInfo } = useAppSelector((s) => s.auth);
  // The *viewer's* standing. It decides one thing on this page — whether "New
  // list" opens the form or the Pro pitch — and nothing about what they may see.
  const isPro = userInfo?.accountType === 'pro' || userInfo?.accountType === 'admin';
  const [activeSection, setActiveSection] = useState<Tab | null>(paramInitialTab ?? null);
  // The followers / following summary, opened from the rail by the name.
  const [follows, setFollows] = useState<{ tab: FollowsTab; origin: SummaryOrigin | null } | null>(null);
  // How many "pages" of Activity are out: a page is three posts on a phone,
  // two rows of the grid on a tablet.
  const [activityPages, setActivityPages] = useState(1);
  /** The garage's Pro pitch, for a basic member at their car limit. */
  const [garageUpsell, setGarageUpsell] = useState(false);
  // Kept mounted through the slide-out so content doesn't vanish mid-animation.
  const [renderedSection, setRenderedSection] = useState<Tab | null>(paramInitialTab ?? null);
  const [userSearch, setUserSearch] = useState('');
  const [bioExpanded, setBioExpanded] = useState(false);
  /** The cover-photo sheet, opened from the camera button on an empty banner. */
  const [bannerSheet, setBannerSheet] = useState(false);
  /** The banner's garage and settings panels, and the buttons they grow from. */
  const garageBtnRef = useRef<View>(null);
  const [garageOpen, setGarageOpen] = useState(false);
  const [garageOrigin, setGarageOrigin] = useState<SummaryOrigin | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  /** Measures the pressed button first, so the panel grows out of it. */
  const openFrom = (
    ref: React.RefObject<View | null>,
    setOrigin: (o: SummaryOrigin | null) => void,
    setOpen: (v: boolean) => void,
  ) => {
    const node = ref.current;
    if (!node) { setOrigin(null); setOpen(true); return; }
    node.measureInWindow((x, y, w, h) => {
      setOrigin({ x, y, w, h });
      setOpen(true);
    });
  };
  /**
   * The listing panel, and the card it grows out of.
   *
   * Opened from a shelf directly, or from a pane — in which case the pane
   * closes first and this is set on the way out, because neither platform will
   * present a panel over a modal that is still up.
   */
  const [listingSummary, setListingSummary] =
    useState<{ id: string; origin: SummaryOrigin | null } | null>(null);
  /** The list panel — the same arrangement, for the same reason. */
  /** The photo spot whose summary is open, from the shelf or its pane. */
  const [spotSummaryId, setSpotSummaryId] = useState<string | null>(null);
  const [listSummary, setListSummary] =
    useState<{ id: string; origin: SummaryOrigin | null } | null>(null);
  /** "New list", pressed by a basic member: the pitch rather than a form the server will refuse. */
  const [listUpsell, setListUpsell] = useState(false);
  /** The bio's lines as laid out unclamped — measured once, then used to cut it. */
  const [bioLines, setBioLines] = useState<string[] | null>(null);
  // Which cards in the Posts pane are on screen, so a video stops when its
  // card scrolls out of the pane.
  const { listProps: postViewability, isVisible: isPostVisible } =
    useViewableIds<Post>((p) => p.internal_id);
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  const [blockProfileUser] = useBlockUserMutation();
  const [reportProfileUser] = useCreateReportMutation();
  // A screen's height down, so the 85% sheet starts wholly below the edge.
  const sheetOffscreen = windowHeight;
  const sheetY = useRef(new Animated.Value(sheetOffscreen)).current;
  // Dragged down by its grabber, it closes — far enough or fast enough — as
  // SharedModal's panes do; short of that it settles back.
  const sheetPan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 4 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => { if (g.dy > 0) sheetY.setValue(g.dy); },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 90 || g.vy > 0.8) setActiveSection(null);
        else Animated.spring(sheetY, { toValue: 0, tension: 60, friction: 12, useNativeDriver: true }).start();
      },
    }),
  ).current;
  const overlayOpacity = useRef(new Animated.Value(0)).current;
  const sheetMounted = useRef(false);

  useEffect(() => {
    if (activeSection) {
      setRenderedSection(activeSection);
      if (activeSection === 'posts') { setPostsPage(0); setAllPosts([]); }
      setUserSearch('');
      sheetMounted.current = true;
      sheetY.setValue(sheetOffscreen);
      overlayOpacity.setValue(0);
      Animated.parallel([
        // Out, with a slight overshoot — the way every pane arrives (SlideSheet).
        Animated.timing(sheetY, { toValue: 0, duration: PANE_OPEN_MS, easing: Easing.out(Easing.back(PANE_OPEN_OVERSHOOT)), useNativeDriver: true }),
        Animated.timing(overlayOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();
    } else if (sheetMounted.current) {
      Animated.parallel([
        Animated.timing(sheetY, { toValue: sheetOffscreen, duration: 220, easing: Easing.bezier(0, 0, 0.58, 1), useNativeDriver: true }),
        Animated.timing(overlayOpacity, { toValue: 0, duration: 180, useNativeDriver: true }),
      ]).start(() => {
        sheetMounted.current = false;
        setRenderedSection(null);
      });
    }
  }, [activeSection]); // eslint-disable-line react-hooks/exhaustive-deps

  // `initialTab` arriving on a screen that's already mounted — the dashboard's
  // "My lists" row, when this profile is the one underneath it. The useState
  // initialisers above only ever see the first value.
  useEffect(() => {
    if (paramInitialTab) setActiveSection(paramInitialTab);
  }, [paramInitialTab]);

  /**
   * Something to do once the pane has actually gone.
   *
   * The pane is a Modal that stays mounted through its 220ms slide-out, and a
   * second Modal presented in that window is presented *from* the first — a
   * view controller iOS is about to dismiss, which can take whatever it's
   * presenting down with it. Waiting for `renderedSection` to clear is waiting
   * for the unmount itself rather than guessing at its duration.
   */
  const afterPane = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (renderedSection !== null) return;
    const run = afterPane.current;
    afterPane.current = null;
    run?.();
  }, [renderedSection]);
  const closePaneThen = (fn: () => void) => { afterPane.current = fn; setActiveSection(null); };

  const isOwnProfile = !paramUserId || paramUserId === userInfo?.user_id;
  // Your own profile lights the bottom bar's Profile (CreateFab).
  const profileFocused = useIsFocused();
  useEffect(() => {
    if (!profileFocused || !isOwnProfile) return undefined;
    setActiveHomeTab('profile');
    return () => clearActiveHomeTab('profile');
  }, [profileFocused, isOwnProfile]);

  const { data: loggedInUser, isLoading: loadingOwn, refetch: refetchOwn } = useGetLoggedInUserQuery(undefined, { skip: !isOwnProfile });
  const { data: publicUser, isLoading: loadingOther, refetch: refetchOther } = useGetPublicUserByIdQuery(paramUserId!, { skip: isOwnProfile || !paramUserId });

  const user = isOwnProfile ? loggedInUser : publicUser;
  // The *viewed* profile's standing, not the viewer's — `isPro` above gates
  // what you're allowed to see, this is a badge on someone else.
  const viewedIsPro = (user as any)?.accountType === 'pro' || (user as any)?.accountType === 'admin';
  const isLoading = isOwnProfile ? loadingOwn : loadingOther;
  const userId = user?.user_id ?? '';
  // The profile photo, full size, for the lightbox its tap opens.
  const [avatarOpen, setAvatarOpen] = useState(false);
  const avatarFullUrl = signInPhotoAt(imageUrl(user?.gallery?.[0]?.filename ?? (user as any)?.profilePicture, 'full'), 1024);

  // All sections fetched up front so the tiles can show counts and content is
  // ready the moment a tile opens its modal.
  const { data: postsData, isLoading: postsLoading, refetch: refetchPosts } = useGetPostsQuery({ user_id: userId, limit: 30 }, { skip: !userId });
  // Activity narrowed to one kind of post (Updates, Records, Spotted…) — the
  // web profile's filter. The kinds come from their latest posts.
  const [activityType, setActivityType] = useState<string | null>(null);
  const { data: typedPostsData, isFetching: typedFetching } = useGetPostsQuery(
    { user_id: userId, limit: 30, type: activityType ?? undefined },
    { skip: !userId || !activityType },
  );

  /**
   * The posts of theirs that carry a poll — the Polls shelf, and its pane.
   *
   * `has_poll` is what makes the server resolve the viewer on this list (a
   * plain `user_id` list is cached without one), so `my_option_id` is right
   * here and a poll you've voted in shows its results rather than asking
   * again. One query at a generous limit for both the shelf and the pane: a
   * member's polls are a handful, not a feed.
   */
  const { data: pollsData, refetch: refetchPolls } = useGetPostsQuery(
    { user_id: userId, has_poll: true, limit: 50 },
    { skip: !userId },
  );

  // The Posts pane pages rather than stopping at whatever the strip's query
  // happened to fetch. Its own query so the strip and the counts aren't
  // refetched every time someone scrolls the pane.
  // The events you've been to — your own profile only: who's going where is
  // yours to see, and the server only answers it for the signed-in member.
  // One entry per date attended, latest first (the server's order for past ones).
  const { data: myEventsData } = useGetMyEventsQuery(undefined, { skip: !isOwnProfile || !userInfo });
  const attendedEvents = useMemo(
    () => (myEventsData?.entries ?? []).filter((e) => !e.next_occurrence),
    [myEventsData],
  );
  const [eventSummaryId, setEventSummaryId] = useState<string | null>(null);

  const [postsPage, setPostsPage] = useState(0);
  const [allPosts, setAllPosts] = useState<Post[]>([]);
  const { data: postsPageData, isFetching: postsFetching } = useGetPostsQuery(
    { user_id: userId, page: postsPage, limit: POSTS_PAGE_SIZE },
    { skip: !userId || renderedSection !== 'posts' },
  );

  useEffect(() => {
    if (!postsPageData?.entries) return;
    if (postsPage === 0) setAllPosts(postsPageData.entries);
    // Guarded on id: a post added while someone is paging would otherwise
    // shift the boundary and repeat a row.
    else setAllPosts((prev) => {
      const seen = new Set(prev.map((x) => x.internal_id));
      return [...prev, ...postsPageData.entries.filter((x) => !seen.has(x.internal_id))];
    });
  }, [postsPageData, postsPage]);
  const { data: carsData, isLoading: carsLoading, refetch: refetchCars }  = useGetCarsQuery({ user_id: userId, limit: 24 }, { skip: !userId });
  // Their photography pins, newest first: the shelf's few (with the real
  // total — horacio counts when the page is full), and the whole set only
  // once the section's opened. It used to fetch up to 300 on every profile.
  const { data: spotsShelf } = useGetPhotoSpotsQuery({ user_id: userId, limit: PHOTO_SPOT_SHELF_COUNT }, { skip: !userId });
  const { data: spotsAll } = useGetPhotoSpotsQuery({ user_id: userId, limit: 300 }, { skip: !userId || renderedSection !== 'photoSpots' });
  const spotsData = spotsAll ?? spotsShelf;

  /**
   * The routes this person recorded.
   *
   * On your own profile the list is asked for with `scope=protected`, which is
   * the only way the API will part with a route you marked private or shared
   * into groups alone — your own page is the one place those belong, and
   * without them a drive you saved would simply be missing from your profile
   * with nothing to say why. The card marks each one Private so it's never
   * mistaken for something other people can see. Anyone else's profile gets
   * the plain list, which the server has already reduced to what reaches the
   * public — a private or group-only route is not in it to be filtered.
   *
   * One params object, shared with the pane, so the shelf and the full list
   * can't disagree about whose routes these are.
   */
  const routeParams: RouteListParams = isOwnProfile
    ? { scope: 'protected' }
    : { user_id: userId };
  const { data: routesData, refetch: refetchRoutes } = useGetRoutesQuery(
    { ...routeParams, limit: ROUTE_STRIP_PREVIEW_COUNT },
    { skip: !userId },
  );

  /**
   * What this member has on the marketplace.
   *
   * Three queries rather than one filtered three ways, because the browse
   * endpoint decides what "sold" means: it leaves sold listings out unless
   * asked for them by name. Each one only runs while its own pane is open —
   * the shelves on the page fetch their own six-item preview (see
   * MemberListingsShelf), and RTK caches the two separately.
   *
   * Sold listings aren't shown — the profile is what's on offer now.
   */
  const listingPaneParams = { user_id: userId, sort: 'recent' as const, limit: 24 };
  const { data: forSalePane } = useGetListingsQuery(
    { ...listingPaneParams, kind: 'sale' },
    { skip: !userId || renderedSection !== 'forSale' },
  );
  const { data: wantsPane } = useGetListingsQuery(
    { ...listingPaneParams, kind: 'want' },
    { skip: !userId || renderedSection !== 'wants' },
  );

  // The profile is the person plus their posts, garage and routes — the things
  // the page actually shows. The rest are counts behind tiles and come back
  // with the tags these invalidate.
  const refreshControl = useRefreshControl(() => Promise.all([
    isOwnProfile ? refetchOwn() : refetchOther(),
    refetchPosts(),
    refetchPolls(),
    refetchCars(),
    refetchRoutes(),
  ]));
  /**
   * Their lists — for anyone looking.
   *
   * This used to be skipped unless the *viewer* was Pro, which got the gate
   * backwards: making lists is the Pro feature, so the people who could never
   * see a Pro member's lists were exactly the basic members they were made to
   * be shown to. Reading is open; only "New list" asks about membership.
   *
   * `car_id: 'none'` leaves out the lists attached to a car. Those belong to
   * the car's page — "5 mods I want to do next year" beside "Top 5 designers"
   * here would be the garage leaking into the profile.
   */
  const { data: listsData }     = useGetListsQuery({ user_id: userId, car_id: 'none', limit: 50 }, { skip: !userId });
  // The pills need only the totals: one each (`total` comes with any page).
  // The lists themselves load when their pane opens.
  const { data: followersCount } = useGetUserFollowersQuery({ userId, limit: 1 }, { skip: !userId });
  const { data: followingCount, isLoading: followingCountLoading } = useGetUserFollowingQuery({ userId, limit: 1 }, { skip: !userId });
  const { data: followersList } = useGetUserFollowersQuery({ userId, limit: 50 }, { skip: !userId || renderedSection !== 'followers' });
  const { data: followingList } = useGetUserFollowingQuery({ userId, limit: 50 }, { skip: !userId || renderedSection !== 'following' });
  const followersData = followersList ?? followersCount;
  const followingData = followingList ?? followingCount;

  // ── Section sub tabs — see useSectionTabs ──────────────────────────────
  // Above the loading return: a hook called after it ran on the loaded render
  // only, and React threw "Rendered more hooks than during the previous render".
  // A tablet's header carries the home page's tabs, a tap going home to that section.
  const homeTabs = useHomeTabs();
  const headerPad = useHeaderPad({ tabs: !isPhone });
  const onHeaderScroll = useHeaderScroll(headerPad);
  /**
   * The cover's height, and whether the page has scrolled past it: the
   * header's fading ground (AppHeader's `ground`) only from there — at rest
   * the cover runs up behind the header, and the ground would hide its top.
   */
  const [coverH, setCoverH] = useState(0);
  const [pastCover, setPastCover] = useState(false);
  // A tab only for a section with something in it — not one showing a
  // skeleton, "No cars yet" or your own empty Lists invitation. The shelves
  // that fetch for themselves (Pro videos, Listings) render nothing when
  // empty, which leaves their wrapper's padding: `emptyHeight`.
  const sectionTabs = useSectionTabs({
    sections: split ? SPLIT_SECTIONS : PAGE_SECTIONS,
    scrollRef,
    headerPad,
    has: {
      activity: !!postsData?.entries?.length,
      // Only a Pro member's page draws the shelf; undefined leaves theirs to its height.
      proVideos: viewedIsPro ? undefined : false,
      garage: !!carsData?.entries?.length,
      polls: !!pollsData?.entries?.length,
      routes: !!routesData?.entries?.length,
      lists: !!listsData?.entries?.length,
      events: attendedEvents.length > 0,
    },
    emptyHeight: SECTION_GAP,
  });

  // The page's shape in grey while the person loads — the banner, the photo,
  // the name, the pills, a card — rather than a spinner in a void. Your own
  // profile also waits on the counts the setup card reads (cars, following):
  // before they land they read as 0, and the card flashed "Add a car" and
  // "Follow some members" at people who'd done both.
  const setupCountsLoading = isOwnProfile && (carsLoading || followingCountLoading);
  if (isLoading || !user || setupCountsLoading) {
    return (
      <SafeAreaView style={[ss.fill, { backgroundColor: pal.page }]} edges={[]}>
        <AppHeader />
        <Skeleton style={styles.bannerContainer} radius={0} />
        <View style={styles.skelHead}>
          <Skeleton width={AVATAR_SIZE} height={AVATAR_SIZE} radius={AVATAR_SIZE / 2} />
          <View style={styles.skelName}>
            <SkeletonLine width="60%" height={18} />
            <SkeletonLine width="35%" height={12} />
          </View>
        </View>
        <SkeletonCard ratio={1.25} style={styles.skelCard} />
      </SafeAreaView>
    );
  }

  const handleProfileMenu = () => {
    Alert.alert(`@${user.username}`, undefined, [
      {
        text: 'Block user',
        style: 'destructive',
        onPress: () => Alert.alert(
          'Block user',
          `Block @${user.username}? You won't see each other's content, messages, or notifications.`,
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Block',
              style: 'destructive',
              onPress: async () => {
                try {
                  await blockProfileUser({ blocked_id: user.user_id }).unwrap();
                  dispatch(addBlockedUser(user.user_id));                                        // hide their content instantly
                  reportProfileUser({ content_type: 'user', content_id: user.user_id }).catch(() => {}); // notify moderation
                  Alert.alert('Blocked', `@${user.username} has been blocked. You won't see their content anymore.`);
                  navigation.goBack();
                } catch {
                  Alert.alert('Error', 'Could not block user. Please try again.');
                }
              },
            },
          ]
        ),
      },
      {
        text: 'Report user',
        style: 'destructive',
        onPress: () => Alert.alert(
          'Report user',
          `Report @${user.username} as inappropriate?`,
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Report',
              style: 'destructive',
              onPress: async () => {
                try {
                  await reportProfileUser({ content_type: 'user', content_id: user.user_id }).unwrap();
                  Alert.alert('Reported', 'Thanks — our team will review this user.');
                } catch (err: any) {
                  if (err?.status === 409) Alert.alert('Already reported', "You've already reported this user.");
                  else Alert.alert('Error', 'Could not report user. Please try again.');
                }
              },
            },
          ]
        ),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const bannerUri = user.banners?.[0]?.filename ? imageUrl(user.banners[0].filename) : null;
  const posts     = postsData?.entries ?? [];
  // Stories are retired: no pill for them.
  const activityTypes = Array.from(new Set(posts.map((p) => p.type).filter((t): t is string => !!t && t !== 'story')));
  const activityData = activityType ? typedPostsData : postsData;
  const activityPosts = activityData?.entries ?? [];
  const polls     = pollsData?.entries ?? [];
  const cars      = carsData?.entries ?? [];
  const photoSpots = spotsData?.entries ?? [];
  const routes    = routesData?.entries ?? [];
  const lists     = listsData?.entries ?? [];
  const followers = followersData?.entries ?? [];
  const following = followingData?.entries ?? [];

  // Every profile uses the floating header over the cover image, so the screen
  // claims no top inset.
  const safeEdges: Edge[] = [];
  // Clear the floating tab bar. Computed rather than read via
  // useBottomTabBarHeight, which throws when this renders outside the tabs.
  const tabBarClearance = 88 + insets.bottom;

  const countFor = (key: Tab): number => {
    switch (key) {
      case 'posts':     return postsData?.total ?? posts.length;
      case 'followers': return followersCount?.total ?? followers.length;
      case 'following': return followingCount?.total ?? following.length;
      case 'lists':     return listsData?.total ?? lists.length;
      // No tile of its own — the shelf below is the routes section — but the
      // switch answers for every section so it can't fall through.
      case 'routes':    return routesData?.total ?? routes.length;
      case 'polls':     return pollsData?.total ?? polls.length;
      // Shelves too, and their counts live on the shelf's own query rather
      // than here — nothing on this page asks for these.
      case 'forSale':      return forSalePane?.total ?? 0;
      case 'wants':        return wantsPane?.total ?? 0;
      case 'photoSpots':   return spotsShelf?.total ?? photoSpots.length;
    }
  };

  /** The form for a Pro member, the pitch for everyone else. Never both. */
  const startNewList = () => {
    if (isPro) (navigation as any).navigate('CreateList');
    else setListUpsell(true);
  };

  // ── Top chrome ─────────────────────────────────────────────────────────────
  // Identical chrome whether it's your profile or someone else's — the back
  // chevron is replaced by the header's own navigation (plus swipe-back).
  // The header collapses on scroll and darkens the page away under it, as on
  // every other screen (useHeaderScroll; `ground` with no tab row) — once
  // the cover has scrolled away under it.
  const topBar = isPhone ? <AppHeader ground={pastCover} /> : <AppHeader tabs={homeTabs.tabs} onTabPress={homeTabs.onTabPress} />;

  // ── Garage — lives on the page rather than behind a tile ──────────────────
  // A featured car (if any) leads at full width; the rest sit two-up beneath it.
  const featuredCar = cars.find((c) => c.featured);
  const restCars = featuredCar ? cars.filter((c) => c.internal_id !== featuredCar.internal_id) : cars;

  // Straight to the car's page: on a profile you've already picked the person.
  const openGarageCar = (car: GarageCar) => (navigation as any).navigate('CarDetail', { carId: car.internal_id });
  const garageCarousel = (list: GarageCar[], cardWidth: number) => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      // In the split's right column, out past the column's right padding to
      // the screen's edge, so the cards run off it rather than being cut short.
      style={split ? { marginRight: -SPLIT_EDGE } : undefined}
      contentContainerStyle={styles.garageCarousel}
      // Snaps card-by-card rather than page-by-page, so the peek stays put.
      snapToInterval={cardWidth + GARAGE_GUTTER}
      snapToAlignment="start"
      decelerationRate="fast"
    >
      {list.map((car: GarageCar) => (
        <View key={car.internal_id} style={{ width: cardWidth }}>
          {/* Wide (near the screen's width on a phone), so it takes the full
              plate and just drops its margins — `compact` scales the name down
              for half-width grids, which these aren't. */}
          <GarageCarCard car={car} onPress={() => openGarageCar(car)} style={styles.garageCarouselCard} />
        </View>
      ))}
      <RowEndSpacer width={GARAGE_GUTTER} />
    </ScrollView>
  );

  const garageEl = (
    <View style={[styles.garageSection, split && styles.garageSectionSplit]}>
      {/* gandini's section heading: the title, how many, and your Add new. */}
      <SectionHeader
        title="Garage"
        count={carsLoading ? null : carsData?.total ?? cars.length}
        // On the page's one left edge, as every section's heading.
        pad={{ x: { px: PAGE_EDGE } }}
      />

      {/* A card's shape in grey until the cars land — not "No cars yet" for a
          garage that simply hasn't loaded. */}
      {carsLoading ? (
        <SkeletonCard ratio={1} style={styles.skelCard} />
      ) : cars.length === 0 ? (
        <EmptyState title="No cars yet" />
      ) : split ? (
        // Every car in the one row, the featured one leading — the column is
        // too wide for a full-width card, and too short for a stack of them.
        garageCarousel(featuredCar ? [featuredCar, ...restCars] : cars, splitGarageCardWidth)
      ) : (
        <>
          {/* On the page's edge, a clear step under the heading. */}
          {featuredCar && <View style={styles.garageLead}><GarageCarCard car={featuredCar} onPress={() => openGarageCar(featuredCar)} /></View>}
          {/* A lone card gets the full width. In the carousel it stopped short
              to hint at a next card that doesn't exist, and the row it sat in
              had nowhere to scroll to. Covers a featured car plus one other,
              too — that carousel would hold the same single card. */}
          {restCars.length === 1 && <View style={[styles.garageLead, featuredCar && styles.garageNext]}><GarageCarCard car={restCars[0]} onPress={() => openGarageCar(restCars[0])} /></View>}
          {restCars.length > 1 && garageCarousel(restCars, garageCardWidth)}
        </>
      )}
    </View>
  );

  // ── Info — the profile's first section: the bio, their links, who follows
  // whom, and their part of the map. On a phone it's under the section tabs
  // (Info leads them); split, it stays in the left column under the photo.
  const infoEl = (
    <>
        <View style={styles.info}>
          {user.bio ? (
            <View style={styles.bioWrap}>
              {/* "… more" sits at the end of the third line, not on a line of its
                  own. RN's own ellipsis can't be followed by anything, so the
                  clamp is done by hand: laid out once in full to learn where the
                  lines break, then the first three are kept, with the last one
                  shortened to leave room for the link. */}
              <Text
                style={[styles.bio, { color: pal.ink }]}
                onTextLayout={bioLines == null ? (e) => setBioLines(e.nativeEvent.lines.map((l) => l.text)) : undefined}
              >
                {bioLines && bioLines.length > BIO_LINES && !bioExpanded ? (
                  <>
                    {bioLines.slice(0, BIO_LINES - 1).join('')}
                    {bioLines[BIO_LINES - 1].trimEnd().slice(0, -BIO_MORE_ROOM).trimEnd()}
                    {'… '}
                    <Text style={styles.moreLink} onPress={() => setBioExpanded(true)}>see more</Text>
                  </>
                ) : (
                  <>
                    {stripHtml(user.bio)}
                    {bioLines && bioLines.length > BIO_LINES ? (
                      <>
                        {' '}
                        <Text style={styles.moreLink} onPress={() => setBioExpanded(false)}>see less</Text>
                      </>
                    ) : null}
                  </>
                )}
              </Text>
            </View>
          ) : null}

          {/* Their socials and website, then their own links, under the bio. */}
          <ProfileSocials socials={user.socials} />
          <ProfileLinks links={user.links} />

          {/* Yours: what's still missing — a photo, a bio, a car, anyone to
              follow — each finished without leaving the page. Nothing once done. */}
          {isOwnProfile && (
            <ProfileHelpCard carCount={carsData?.total ?? cars.length} followingCount={countFor('following')} />
          )}
          {/* Someone else's, with no photo: ask them for one. */}
          {!isOwnProfile && !!userInfo && !user.gallery?.length && !(user as any).profilePicture && (
            <AskForPhotosButton kind="profile" userId={user.user_id} ownerName={user.username} />
          )}
        </View>

        {/* Renders nothing until the server has one for them. A picture, not a
            button — no onPress, so no chevron and nothing to tap. The country
            tile beside it is lit in their colour, like their member badge. */}
        <RegionTile
          filename={(user as any)?.regionMap?.filename}
          cityState={(user as any)?.cityState}
          region={regionForCityState((user as any)?.cityState)?.key}
          regionColor={viewedIsPro ? BADGE_PRO : BADGE_MEMBER}
          pageWidth={split ? splitLeft : undefined}
        />
    </>
  );

  // ── Profile header ────────────────────────────────────────────────────────
  const profileHeader = (
    <View>
      {/* Shorter without a cover photo: the tall banner exists to show a
          photograph, and given over to the stand-in it was a large grey slab
          above every profile that hasn't set one. */}
      <View onLayout={(e) => setCoverH(e.nativeEvent.layout.height)} style={[styles.bannerContainer, split && styles.bannerSplit, !bannerUri && [styles.bannerContainerBare, { height: headWidth * 0.4 + 100 }]]}>
        {/* No cover of their own: the profile's stand-in — a car on an open
            road — dimmed under bannerDim. */}
        <Image
          source={bannerUri ? { uri: bannerUri } : require('../../../assets/profile-banner-placeholder.jpg')}
          style={styles.banner}
          contentFit="cover"
          // The stand-in blurred, so it reads as a backdrop, not someone's car.
          blurRadius={bannerUri ? 0 : 7}
        />
        {/* The stand-in, dimmed — it's a placeholder, and shouldn't be the
            brightest thing on a profile that hasn't chosen a cover. */}
        {!bannerUri && <View style={styles.bannerDim} pointerEvents="none" />}
        <Grain />
        {/* Darkens the top of the cover so the floating header reads over it. */}
        <LinearGradient
          colors={['rgba(0,0,0,0.6)', 'rgba(0,0,0,0)']}
          style={styles.bannerScrim}
          pointerEvents="none"
        />

        {/* Shortcuts on the cover rather than in a row of their own — the
            avatar overlaps only the bottom-left of the banner, so this corner
            is free. The garage is anyone's to look in; the camera and the cog
            are yours alone. Both panels open in place. */}
        {(isOwnProfile || cars.length > 0) && (
          <View style={styles.bannerActions}>
            {/* The header's garage door, here too: their cars' photos beside
                the icon, and a tap opens the garage summary in place rather
                than leaving the profile. */}
            <View ref={garageBtnRef} collapsable={false}>
              <TouchableOpacity
                style={[styles.bannerIconBtn, cars.length > 0 && styles.bannerGarageBtn]}
                onPress={() => openFrom(garageBtnRef, setGarageOrigin, setGarageOpen)}
                accessibilityRole="button"
                accessibilityLabel={isOwnProfile ? 'Your garage' : `@${user.username}'s garage`}
              >
                <Warehouse size={19} color={COLOR_WHITE} />
                <GarageThumbs cars={cars} />
              </TouchableOpacity>
            </View>
            {/* Only while there's nothing there — once a cover is set, the
                photo is the thing, and changing it lives in Settings. */}
            {isOwnProfile && !bannerUri && (
              <TouchableOpacity
                style={styles.bannerIconBtn}
                onPress={() => setBannerSheet(true)}
                accessibilityRole="button"
                accessibilityLabel="Add a cover photo"
              >
                <Camera size={19} color={COLOR_WHITE} />
              </TouchableOpacity>
            )}
            {isOwnProfile && (
              // Your settings — the profile's way to edit itself, in a slide-up pane.
              <TouchableOpacity
                style={styles.bannerIconBtn}
                onPress={() => setSettingsOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Settings"
              >
                <Settings size={19} color={COLOR_WHITE} />
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
      <View style={styles.avatarRow}>
        {/* The ring and the badge ride on a box outside the avatar: the avatar
            itself clips to a circle, so a badge inside it would be cut in half.
            Same gold ring and wheel a pro member gets in the member list. */}
        <View style={styles.avatarBox}>
          {/* gandini's avatar at its page size (112): the Pro ring, the wheel and the member number are its own. Tap for the full photo. */}
          <TouchableOpacity
            activeOpacity={0.85}
            disabled={!avatarFullUrl}
            onPress={() => setAvatarOpen(true)}
            accessibilityRole="imagebutton"
            accessibilityLabel="View profile photo"
          >
            {/* A sign-in photo (no upload) asked for at the page's size, not the 96px Google sends. */}
            <GAvatar person={(() => { const p = toPerson(user); return p ? { ...p, avatarUri: signInPhotoAt(p.avatarUri, 400) } : p; })()} size="page" number={user.memberNumber} />
          </TouchableOpacity>
          {avatarFullUrl ? (
            <ImageLightbox images={[avatarFullUrl]} visible={avatarOpen} onClose={() => setAvatarOpen(false)} />
          ) : null}
        </View>

        {/* Beside the photo rather than under it — the two are one
            introduction, and the name had been sitting a block away from the
            face it belongs to. */}
        <View style={[styles.identity, !viewedIsPro && styles.identityBasic]}>
          <Text style={[styles.name, styles.nameGrow, { color: colors.fg }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {user.username}
          </Text>
          {/* A small rail at the name's end: who follows them (a summary with
              followers and following, in place of the two pills that sat
              under the map) and sharing their page. */}
          <ActionRail actions={[
            { key: 'follows', icon: 'users', label: 'Followers and following', onPress: (o) => setFollows({ tab: 'followers', origin: (o as SummaryOrigin | null) ?? null }) },
            { key: 'share', icon: 'share', label: 'Share profile', onPress: () => {
              // The website's page, not a deep link — for people without the app.
              const url = `https://openroadsociety.co/users/${encodeURIComponent(user.username)}`;
              const title = `@${user.username} on Open Road Society`;
              Share.share(Platform.OS === 'ios' ? { url, title } : { message: url, title }).catch(() => {});
            } },
          ]} />
        </View>
      </View>

      {/* Their own row: with the name taking the space beside the avatar,
          Follow / Message / ⋮ no longer fit alongside it. */}
      {!isOwnProfile && (
        <View style={styles.actionsRow}>
          <View style={styles.followRow}>
            {/* A pill: following is the one thing here you do to the person,
                set apart from Message and the ⋮ beside it. */}
            {/* Darker than the app's usual grey, in step with the tiles below.
                Wrapped so it can take half the row: Button has no style prop,
                and a column child stretches to its parent's width. */}
            <FollowButton username={user.username} grow />
            <GButton
              variant="outlined"
              size="sm"
              icon="message"
              label="Message"
              grow
              onPress={() => navigation.navigate('ComposeMessage', { userId: user.user_id, username: user.username })}
            />
            {/* gandini's outlined button, icon only — the same height, border and
                corners as Message beside it. */}
            <GButton variant="outlined" size="sm" icon="moreVertical" iconOnly label="More options" onPress={handleProfileMenu} />
          </View>
        </View>
      )}

    </View>
  );

  // ── Navigate helpers that also dismiss the modal ──────────────────────────
  const openAndClose = (fn: () => void) => { setActiveSection(null); fn(); };

  // ── Modal content per section ─────────────────────────────────────────────
  const renderSectionContent = () => {
    switch (renderedSection) {
      case 'posts': {
        const total = postsPageData?.total ?? postsData?.total ?? 0;
        // Falls back to the strip's own list until the first page lands, so
        // opening the pane doesn't flash empty.
        const shown = allPosts.length > 0 ? allPosts : posts;
        return (
          <FlatList
            keyboardShouldPersistTaps="handled"
            data={shown}
            keyExtractor={(p: Post) => p.internal_id}
            contentContainerStyle={styles.modalList}
            showsVerticalScrollIndicator={false}
            {...postViewability}
            // The home feed's card, in the feed's GUTTER. The post and its
            // comments are a native-stack modal, which iOS won't present over
            // this pane, so it closes on the way.
            renderItem={({ item }) => (
              <View style={styles.postsPaneCard}>
                <FeedItemCard
                  post={item}
                  visible={isPostVisible(item.internal_id)}
                  onPress={() => openAndClose(() => (navigation as any).navigate('PostDetailModal', { postId: item.internal_id }))}
                  onCommentPress={() => openAndClose(() => (navigation as any).navigate('PostDetailModal', { postId: item.internal_id }))}
                />
              </View>
            )}
            onEndReachedThreshold={0.4}
            onEndReached={() => {
              if (!postsFetching && shown.length < total) setPostsPage((p) => p + 1);
            }}
            ListFooterComponent={
              postsFetching && shown.length > 0
                ? <ActivityIndicator style={styles.listFooter} color={colors.primaryAlt} />
                : null
            }
            ListEmptyComponent={<EmptyState title="No posts yet" />}
          />
        );
      }
      case 'routes':
        // Its own scroller, unlike the FlatList panes either side of it —
        // RoutesPane pages by a button and leaves scrolling to its host.
        return (
          <ScrollView contentContainerStyle={styles.modalList} showsVerticalScrollIndicator={false}>
            <RoutesPane
              params={routeParams}
              emptyTitle="No routes yet"
              // The detail is a native-stack modal and this pane is an RN
              // <Modal>; iOS won't present one over the other, so the pane
              // closes on the way out.
              onRoutePress={(r) => openAndClose(() => (navigation as any).navigate('RouteDetailModal', { routeId: r.internal_id }))}
            />
          </ScrollView>
        );
      case 'photoSpots':
        // The map's own rows. A spot's summary is its own modal, so the pane
        // closes on the way — see 'routes'.
        return (
          <FlatList
            keyboardShouldPersistTaps="handled"
            data={photoSpots}
            keyExtractor={(s: PhotoSpot) => s.internal_id}
            contentContainerStyle={styles.modalList}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <PhotoSpotRow spot={item} onPress={(s) => openAndClose(() => setSpotSummaryId(s.internal_id))} />
            )}
            ListEmptyComponent={<EmptyState title="No photo spots yet" />}
          />
        );
      case 'polls':
        // The feed's own cards, full width, so every poll can be answered
        // from the list. Opening one closes the pane first — see 'posts'.
        return (
          <FlatList
            keyboardShouldPersistTaps="handled"
            data={polls}
            keyExtractor={(p: Post) => p.internal_id}
            contentContainerStyle={styles.modalList}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              // Inset to the gutter the Posts pane's cards keep, so the two
              // panes line up; the card brings its own corners.
              <View style={styles.pollRow}>
                <FeedItemCard
                  post={item}
                  onPress={() => openAndClose(() => (navigation as any).navigate('PostDetailModal', { postId: item.internal_id }))}
                  onCommentPress={() => openAndClose(() => (navigation as any).navigate('PostDetailModal', { postId: item.internal_id }))}
                />
              </View>
            )}
            ListEmptyComponent={<EmptyState title="No polls yet" />}
          />
        );
      case 'forSale':
      case 'wants': {
        const source = renderedSection === 'forSale' ? forSalePane : wantsPane;
        return (
          <FlatList
            keyboardShouldPersistTaps="handled"
            data={source?.entries ?? []}
            keyExtractor={(l: Listing) => l.internal_id}
            contentContainerStyle={styles.modalList}
            showsVerticalScrollIndicator={false}
            numColumns={2}
            columnWrapperStyle={LISTING_GRID_ROW}
            renderItem={({ item }) => (
              // The browse screen's own card and grid, so a listing looks the
              // same wherever it's met. The panel it opens can't be presented over
              // this pane, so the pane closes first and the panel opens after.
              <ListingCard
                listing={item}
                onPress={(origin) => openAndClose(() => setListingSummary({ id: item.internal_id, origin }))}
              />
            )}
            ListEmptyComponent={
              <EmptyState title={renderedSection === 'forSale' ? 'Nothing for sale' : 'No want ads'} />
            }
          />
        );
      }
      case 'followers':
      case 'following': {
        const source = renderedSection === 'followers' ? followers : following;
        const q = userSearch.trim().toLowerCase();
        const data = q ? source.filter((u) => (u.username ?? '').toLowerCase().includes(q)) : source;
        return (
          <FlatList
            data={data}
            keyExtractor={(u: User) => u.user_id}
            contentContainerStyle={styles.modalList}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            ListHeaderComponent={
              <View style={styles.userSearchBar}>
                <TextField
                  icon="search"
                  value={userSearch}
                  onChange={setUserSearch}
                  a11yLabel="Search by username"
                  placeholder="Search by username..."
                  keyboard="search"
                  autoCapitalize="none"
                  clearable
                />
              </View>
            }
            renderItem={({ item }) => (
              // gandini's member row, without where they are or their counts.
              <View style={styles.followsItem}>
                <MemberRow
                  user={item}
                  compact
                  onPress={() => openAndClose(() => (navigation as any).navigate('UserDetail', { userId: item.user_id, username: item.username }))}
                />
              </View>
            )}
            ListEmptyComponent={
              <EmptyState title={q ? 'No users match' : (renderedSection === 'followers' ? 'No followers yet' : 'Not following anyone yet')} />
            }
          />
        );
      }
      case 'lists':
        return (
          <FlatList
            keyboardShouldPersistTaps="handled"
            data={lists}
            keyExtractor={(l: any) => l.internal_id}
            contentContainerStyle={styles.modalList}
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={
              isOwnProfile ? (
                <TouchableOpacity
                  style={[styles.newListBtn, { backgroundColor: colors.primaryAlt }]}
                  onPress={() => closePaneThen(startNewList)}
                >
                  <Plus size={16} color={COLOR_WHITE} />
                  <Text style={styles.newListBtnText}>New List</Text>
                </TouchableOpacity>
              ) : null
            }
            renderItem={({ item }) => (
              // The panel can't be presented over this pane, so the pane goes
              // first and the panel opens once it has — see closePaneThen.
              <ListCard
                list={item}
                onPress={(l, origin) => closePaneThen(() => setListSummary({ id: l.internal_id, origin }))}
              />
            )}
            ListEmptyComponent={<EmptyState title="No lists yet" />}
          />
        );
      default:
        return null;
    }
  };

  // ── The page's sections — one column on a phone, the right of two when split ──
  // Activity's grid: one column on a phone, two on a tablet held upright, three on its side.
  const activityCols = isPhone ? 1 : landscape ? 3 : 2;
  const activityShown = activityPages * (activityCols === 1 ? ACTIVITY_STEP : activityCols * 2);
  const activityCard = (post: any) => (
    <FeedItemCard
      key={post.internal_id}
      post={post}
      noInset={activityCols > 1}
      onPress={() => (navigation as any).navigate('PostDetailModal', { postId: post.internal_id })}
      onCommentPress={() => (navigation as any).navigate('PostDetailModal', { postId: post.internal_id })}
    />
  );
  const activityBlock = (
    <>
      {/* Their posts, ahead of the garage — what they've been saying
          first. "View all" opens the same pane the Posts tile does. */}
      <View style={styles.sectionGap} onLayout={sectionTabs.measure('activity')}>
      {/* Their posts' shapes in grey until they land. */}
      {postsLoading ? (
        <View style={styles.skelStrip}>
          <SkeletonLine width={90} height={16} />
          <View style={styles.skelStripRow}>
            <Skeleton width={activityCardWidth} height={Math.round(activityCardWidth * 0.75) + 40} />
            <Skeleton width={activityCardWidth} height={Math.round(activityCardWidth * 0.75) + 40} />
          </View>
        </View>
      ) : (
      posts.length ? (
        // One column of the feed's post cards: three, then more on demand.
        <View style={styles.activityCol}>
          <SectionHeader
            title="Activity"
            count={postsData?.total ?? posts.length}
          />
          {/* gandini's filter: one pill per kind of post they've made. */}
          {activityTypes.length > 1 ? (
            <View style={styles.activityFilter}>
              <Tabs
                variant="filter"
                items={[{ key: 'all', label: 'All' }, ...activityTypes.map((t) => ({ key: t, label: formatLabel(t) ?? t }))]}
                value={activityType ?? 'all'}
                onChange={(k) => { setActivityType(k === 'all' ? null : k); setActivityPages(1); }}
              />
            </View>
          ) : null}
          {activityType && typedFetching && !activityPosts.length ? <ActivityIndicator color={colors.primaryAlt} /> : null}
          {activityCols === 1 ? activityPosts.slice(0, activityShown).map(activityCard) : (
            // A tablet: a grid, two across upright and three on its side,
            // each column top-aligned so a card keeps its own height.
            <View style={styles.activityGrid}>
              {Array.from({ length: activityCols }, (_, col) => (
                <View key={col} style={styles.activityGridCol}>
                  {activityPosts.slice(0, activityShown).filter((_, i) => i % activityCols === col).map(activityCard)}
                </View>
              ))}
            </View>
          )}
          {activityShown < activityPosts.length || (!activityType && (postsData?.total ?? 0) > posts.length) ? (
            <View style={styles.activityMore}>
              <GButton
                label="Load more"
                variant="outlined"
                size="sm"
                onPress={() => {
                  if (activityShown < activityPosts.length) setActivityPages((n) => n + 1);
                  else setActiveSection('posts');
                }}
              />
            </View>
          ) : null}
        </View>
      ) : null
      )}
      </View>
    </>
  );
  const proVideosBlock = (
    <>
      {/* A Pro member's videos, and ones they're tagged in — their own tab, as
          gandini's Pro video cards. Locked for a viewer who isn't Pro. */}
      <View style={styles.sectionGap} onLayout={sectionTabs.measure('proVideos')}>
        {userId && viewedIsPro ? <ProfileProVideos userId={userId} /> : null}
      </View>
    </>
  );
  const garageBlock = <View style={styles.sectionGap} onLayout={sectionTabs.measure('garage')}>{garageEl}</View>;
  const restBlocks = (
    <>
      {/* The questions they've asked, drawn as the feed draws them so the
          choices show and can be picked. Nothing at all when there are
          none — see PollShelf. */}
      <View style={styles.sectionGap} onLayout={sectionTabs.measure('polls')}>
      <PollShelf
        title="Polls"
        posts={polls.slice(0, POLL_SHELF_PREVIEW_COUNT)}
        total={pollsData?.total ?? polls.length}
        onPostPress={(post) => (navigation as any).navigate('PostDetailModal', { postId: post.internal_id })}
        onViewAll={() => setActiveSection('polls')}
      />
      </View>
      {/* The drives they've recorded, the same shape as the posts shelf
          above it. Renders nothing at all when there are none — see
          RouteStrip. */}
      <View style={styles.sectionGap} onLayout={sectionTabs.measure('routes')}>
      <RouteStrip
        title="Routes"
        routes={routes}
        total={routesData?.total ?? routes.length}
        onViewAll={() => setActiveSection('routes')}
      />
      </View>
      {/* What they've ranked and collected. Nothing at all when there are
          none — except on your own profile as a Pro member, where the empty
          shelf is the invitation. A basic member's way in is the Lists tile,
          which leads to the pitch; a standing "New list" here that only ever
          opened an advert would be the app nagging them on their own page. */}
      <View style={styles.sectionGap} onLayout={sectionTabs.measure('lists')}>
      <ListShelf
        title="Lists"
        lists={lists.slice(0, LIST_SHELF_PREVIEW_COUNT)}
        total={listsData?.total ?? lists.length}
        onListPress={(l, origin) => setListSummary({ id: l.internal_id, origin })}
        onViewAll={() => setActiveSection('lists')}
        emptyHint="Your top five anything — designers, roads, the cars you'd own tomorrow."
      />
      </View>
      {/* The places they've pinned for photographs. Nothing when there are
          none — see PhotoSpotShelf. */}
      <View style={styles.sectionGap} onLayout={sectionTabs.measure('photoSpots')}>
      <PhotoSpotShelf
        spots={photoSpots}
        total={spotsShelf?.total ?? photoSpots.length}
        onSpotPress={(s) => setSpotSummaryId(s.internal_id)}
        onViewAll={() => setActiveSection('photoSpots')}
      />
      </View>
      {/* The events you've been to. Nothing when there are none, and only
          on your own profile — see AttendedEventsShelf. */}
      <View style={styles.sectionGap} onLayout={sectionTabs.measure('events')}>
      <AttendedEventsShelf
        events={attendedEvents}
        onEventPress={(e) => setEventSummaryId(e.internal_id)}
      />
      </View>
      {/* Their marketplace, in the two piles it splits into. Each shelf
          renders nothing when it's empty, so a member with nothing listed
          gets no marketplace section at all rather than two headings over
          two blanks. Sold listings aren't shown. */}
      <View style={styles.sectionGap} onLayout={sectionTabs.measure('listings')}>
      <MemberListingsShelf
        userId={userId}
        title="For sale"
        kind="sale"
        onViewAll={() => setActiveSection('forSale')}
        onListingPress={(l) => setListingSummary({ id: l.internal_id, origin: null })}
      />
      <MemberListingsShelf
        userId={userId}
        title="Want ads"
        kind="want"
        onViewAll={() => setActiveSection('wants')}
        onListingPress={(l) => setListingSummary({ id: l.internal_id, origin: null })}
      />
      </View>
    </>
  );

  const activeLabel = renderedSection ? SECTION_LABELS[renderedSection] : '';

  return (
    <SafeAreaView style={[ss.fill, { backgroundColor: pal.page }]} edges={safeEdges}>
      {topBar}
      <ScrollView
        ref={scrollRef}
        onScroll={(e) => {
          onHeaderScroll(e);
          sectionTabs.onScroll(e);
          const past = coverH > 0 && e.nativeEvent.contentOffset.y > coverH - headerPad;
          if (past !== pastCover) setPastCover(past);
        }}
        scrollEventThrottle={16}
        refreshControl={refreshControl}
        contentContainerStyle={[styles.list, { paddingBottom: tabBarClearance + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        {split ? (
          // One scroller, two columns side by side: the left scrolls away with
          // the right rather than standing still, so the pull-to-refresh, the
          // back-to-top, the header's hide and the sub tabs all keep the one
          // ScrollView they were built on.
          // The member's card stands still on the left (drawn beside the
          // scroller, below); the page scrolls past it on the right.
          <View style={[styles.split, { paddingLeft: SPLIT_EDGE + splitLeft + SPLIT_GAP, paddingRight: SPLIT_EDGE }]}>
            {/* Starts at the page's top, so the sections' measured offsets are
                the page's too — the sub tabs scroll to them. Clear of the
                floating header, which the banner on the left sits under. */}
            <View style={[styles.splitRight, { paddingTop: headerPad }]}>
              {sectionTabs.row}
              {garageBlock}
              {activityBlock}
              {proVideosBlock}
              {restBlocks}
            </View>
          </View>
        ) : (
          <>
            {profileHeader}
            {/* Room between the photo and name and the tabs — a spacer, not a
                wrapper: the row measures its own place on the page to pin. */}
            <View style={styles.tabsGap} />
            {/* The sections, as sub tabs: a tap scrolls to one, and the row pins
                under the header once scrolled up to it. Info leads them. */}
            {sectionTabs.row}
            <View onLayout={sectionTabs.measure('info')}>{infoEl}</View>
            {activityBlock}
            {proVideosBlock}
            {garageBlock}
            {restBlocks}
          </>
        )}
      </ScrollView>
      {split ? (
        // The member's card, fixed in place under the header, level with the
        // sub tabs on the right. Scrolls on its own only if it's taller than
        // the screen.
        <View style={[styles.splitLeftFixed, { top: headerPad + SPLIT_LEFT_TOP, left: SPLIT_EDGE, width: splitLeft }]}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: tabBarClearance + 24 }}>
            {profileHeader}
            {infoEl}
          </ScrollView>
        </View>
      ) : null}
      {/* The sub tabs, pinned under the header once the row scrolls up to it —
          over the right column only when the page is split. */}
      {split ? (
        <View style={[styles.splitPinned, { left: SPLIT_EDGE + splitLeft + SPLIT_GAP, right: SPLIT_EDGE }]} pointerEvents="box-none">
          {sectionTabs.pinned}
        </View>
      ) : sectionTabs.pinned}

      <Modal
        visible={!!renderedSection}
        transparent
        animationType="none"
        onRequestClose={() => setActiveSection(null)}
      >
        <View style={styles.modalBackdrop}>
          {/* Fixed overlay — fades in/out, never slides */}
          <Animated.View
            style={[StyleSheet.absoluteFill, { backgroundColor: PANE_SCRIM, opacity: overlayOpacity }]}
            pointerEvents="none"
          />
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setActiveSection(null)} />
          {/* The sheet's colour under its foot, shown only while the opening
              overshoots — so the screen doesn't show through below it. */}
          <Animated.View
            pointerEvents="none"
            style={[styles.sheetOvershootFill, { backgroundColor: pal.page, opacity: sheetY.interpolate({ inputRange: [-1, 0, 1], outputRange: [1, 1, 0], extrapolate: 'clamp' }) }]}
          />
          {/* Sheet — slides up, a touch past its place and back */}
          <Animated.View style={[styles.sheet, { backgroundColor: pal.page, transform: [{ translateY: sheetY }] }]}>
            {/* The panes' grabber (SharedModal's), large and light enough to find. */}
            <View style={styles.sheetHandleHit} {...sheetPan.panHandlers}>
              <View style={[styles.sheetHandle, { backgroundColor: withAlpha(pal.ink, 0.5) }]} />
            </View>
            {/* The posts pane has no header: the cards say what it is, and the
                grabber and the backdrop close it. */}
            {renderedSection === 'posts' ? null : (
              <View style={styles.sheetHeader}>
                <Text style={[styles.sheetTitle, { color: colors.fg }]}>{activeLabel}</Text>
                <TouchableOpacity onPress={() => setActiveSection(null)} hitSlop={8}>
                  <X size={22} color={colors.grey} />
                </TouchableOpacity>
              </View>
            )}
            <View style={ss.fill}>{renderSectionContent()}</View>
          </Animated.View>
        </View>
      </Modal>

      {/* The listing panel, shared with the marketplace — including its
          "message the seller" button, which is the marketplace's own
          conversation and not this app's inbox. */}
      <FollowsSummaryModal
        userId={user.user_id}
        tab={follows?.tab ?? null}
        origin={follows?.origin}
        onClose={() => setFollows(null)}
      />
      <ListingSummaryModal
        listingId={listingSummary?.id ?? null}
        origin={listingSummary?.origin}
        onClose={() => setListingSummary(null)}
      />

      {/* A list, read in place — open to every viewer. Its Edit button only
          appears for the author, whatever their membership is now. */}
      <ListSummaryModal
        listId={listSummary?.id ?? null}
        origin={listSummary?.origin}
        onClose={() => setListSummary(null)}
      />

      {/* The same summary a pin on the map opens; the pinner gets its Edit. */}
      <PhotoSpotSummaryModal
        spotId={spotSummaryId}
        onClose={() => setSpotSummaryId(null)}
        onEdit={(id) => (navigation as any).navigate('PhotoSpotCreate', { spotId: id })}
      />

      <EventSummaryModal eventId={eventSummaryId} onClose={() => setEventSummaryId(null)} />

      <ProUpsellModal
        visible={garageUpsell}
        onClose={() => setGarageUpsell(false)}
        title={GARAGE_UPSELL.title}
        message={GARAGE_UPSELL.message}
      />

      <ProUpsellModal
        visible={listUpsell}
        onClose={() => setListUpsell(false)}
        title={LIST_UPSELL.title}
        message={LIST_UPSELL.message}
      />

      {/* Saving invalidates the profile, so the banner fills and goes back to
          full height on its own — nothing here has to refresh it by hand. */}
      <BannerSheet visible={bannerSheet} onClose={() => setBannerSheet(false)} />
      <GaragePanel
        visible={garageOpen}
        origin={garageOrigin}
        onClose={() => setGarageOpen(false)}
        owner={{ user_id: user.user_id, username: user.username }}
      />
      {isOwnProfile && (
        <SettingsPanel visible={settingsOpen} onClose={() => setSettingsOpen(false)} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  list:            { paddingBottom: 24 },
  // Taller than a classic cover strip because the floating header sits over its
  // top portion — this keeps a usable amount of image visible beneath it.
  // 10/9 is the old 5/3 with 50% more height.
  // Rounded along its foot, so the cover ends as a card rather than a cut.
  bannerContainer: { width: '100%', aspectRatio: 10 / 8, borderBottomLeftRadius: BANNER_RADIUS, borderBottomRightRadius: BANNER_RADIUS, overflow: 'hidden' },
  // Still deep enough for the floating header to sit over, and for the avatar
  // to overlap by half its height — just not a photo's worth of height. The old
  // 10/4 plus 100: at 10/4 the stand-in read as a strip, not a cover.
  bannerContainerBare: { aspectRatio: undefined },
  // The split's: a card in its column, rounded all round.
  bannerSplit: { borderRadius: BANNER_RADIUS },
  // A tablet on its side: the person's column, then their things filling the rest.
  split:       { flexDirection: 'row', alignItems: 'flex-start' },
  splitRight:  { flex: 1, minWidth: 0 },
  // The pinned sub tabs' box, inset past the left column; the bar sits in it as it would the screen.
  splitLeftFixed: { position: 'absolute', bottom: 0, zIndex: 5 },
  splitPinned: { position: 'absolute', top: 0, right: 0, bottom: 0, zIndex: 15 },
  banner:          { width: '100%', height: '100%' },
  // Written out: RN 0.86 removed `StyleSheet.absoluteFillObject`, and spreading
  // it yields {} — the dim would have no size and silently not show.
  bannerDim:       { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.8)' },
  // Neutral, not brand-colored — at this height a solid accent block dominates
  // the screen for anyone without a cover image.
  bannerScrim: { position: 'absolute', top: 0, left: 0, right: 0, height: '60%' },
  // In a little further than the page's edge, clear of the banner's rounded corner.
  // Everything on the page's one left edge (PAGE_EDGE) — the header's logo, the shelves.
  avatarRow:       { flexDirection: 'row', alignItems: 'flex-end', gap: 12, paddingHorizontal: PAGE_EDGE, marginTop: -AVATAR_SIZE / 2 },
  // Sits on the avatar's baseline, with a little lift so it reads level with
  // the photo rather than hanging off its bottom edge.
  // Sits up from the row's foot, nearer the middle of the photo beside it.
  identity:        { flex: 1, minWidth: 0, paddingBottom: 21, paddingLeft: 3, flexDirection: 'row', alignItems: 'center', gap: 8 },
  // Takes what the rail leaves, shrinking to fit before the rail does.
  nameGrow:        { flex: 1, minWidth: 0 },
  // Without the Pro ring the photo is shorter, so the name sits a little lower to stay level with it.
  identityBasic:   { paddingBottom: 15 },
  // Clear of the name and the photo's foot above.
  actionsRow:      { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: PAGE_EDGE, paddingTop: 20 },
  // Clear of the avatar, which overlaps the banner's bottom-left by half its height.
  bannerActions:   { position: 'absolute', right: 12, bottom: 12, flexDirection: 'row', gap: 8 },
  bannerIconBtn:   {
    width: 38, height: 38, borderRadius: COMMON_RADIUS,
    // Near-solid: at half black the buttons went muddy over a bright cover.
    backgroundColor: 'rgba(0,0,0,0.75)',
    borderWidth: StyleSheet.hairlineWidth, borderColor: COLOR_BORDER,
    alignItems: 'center', justifyContent: 'center',
  },
  // Widens to hold the car photos beside the door, as the header's does.
  bannerGarageBtn: { width: undefined, flexDirection: 'row', gap: 6, paddingHorizontal: 9 },
  avatarBox:       { position: 'relative' },
  // Pads out to hold the ring clear of the photo, so the avatar reads at the
  // same AVATAR_SIZE either way.
  proRing:         { padding: PRO_RING, borderRadius: AVATAR_SIZE / 2 + PRO_RING },
  proWheel: {
    position: 'absolute', bottom: BADGE_OFFSET, right: BADGE_OFFSET,
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: colors.pro,
    alignItems: 'center', justifyContent: 'center',
    boxShadow: BADGE_SHADOW,
  },
  avatarWrap:      {
    width: AVATAR_SIZE, height: AVATAR_SIZE, borderRadius: AVATAR_SIZE / 2,
    overflow: 'hidden',
    backgroundColor: colors.primaryAlt,
  },
  // The wheel's and member number's shadow, under the whole photo (ring included).
  avatarShadow:    { borderRadius: AVATAR_SIZE / 2, boxShadow: AVATAR_SHADOW },
  avatarShadowPro: { borderRadius: AVATAR_SIZE / 2 + PRO_RING },
  headerActions: { flexDirection: 'row', gap: 8 },
  iconBtn:       {
    width: 36, height: 36, borderRadius: COMMON_RADIUS, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  // Follow and Message split the width between them; the ⋮ keeps its size.
  followRow:  { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  actionGrow: { flex: 1 },
  msgBtn:     { borderWidth: 1.5, borderRadius: COMMON_RADIUS, paddingHorizontal: 14, paddingVertical: 6, alignItems: 'center' },
  msgBtnText: { fontSize: 14, fontFamily: FONT_INTER.semibold },
  tabsGap:    { height: 16 },
  // More room above each section's heading on the profile.
  sectionGap: { paddingTop: SECTION_GAP },
  info:       { paddingHorizontal: PAGE_EDGE, paddingTop: 10, paddingBottom: 3 },
  name:       { fontSize: 19, fontFamily: FONT_INTER.semibold },
  // Bottom-left of the photo — the pro wheel owns the bottom-right. A true
  // circle: fixed on both axes rather than stretched by its padding, so a
  // three-digit number and a one-digit number are the same shape. Long numbers
  // scale their text down instead of pulling it into an oval.
  memberBadge: {
    position: 'absolute', bottom: BADGE_OFFSET, left: BADGE_OFFSET,
    width: 32, height: 32, borderRadius: PILL_RADIUS,
    alignItems: 'center', justifyContent: 'center',
    boxShadow: BADGE_SHADOW,
  },
  memberBadgeWide: { width: 'auto', minWidth: 32, paddingHorizontal: 8 },
  memberBadgeText: {
    fontSize: 15, fontFamily: FONT_INTER.extrabold,
    textAlign: 'center', paddingHorizontal: 1,
  },
  username:   { fontSize: 14, marginTop: 2 },
  bioWrap:    { marginTop: 8, marginBottom: 14 },
  bio:        { fontSize: 14, lineHeight: 20 },
  // Inherits the bio's colour, size and weight — only the underline marks it.
  moreLink:   { fontFamily: FONT_INTER.bold, textDecorationLine: 'underline' },
  location:   { fontSize: 13, marginTop: 4 },
  // Across the screen, the pills sharing it — and up toward the header.
  activityCol:   { paddingHorizontal: PAGE_EDGE, paddingTop: 16 },
  activityTitle: { fontSize: 20, fontWeight: '700', marginBottom: 4 },
  // A clear step down from the last card.
  activityMore:  { alignItems: 'center', paddingTop: 20 },
  activityGrid:    { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingTop: 8 },
  activityGridCol: { flex: 1, minWidth: 0, gap: 12 },
  followsItem:   { marginBottom: 10 },
  activityFilter: { paddingTop: 8, paddingBottom: 4 },
  // The loading page's pieces — see the early return.
  skelHead:     { flexDirection: 'row', alignItems: 'flex-end', gap: 12, paddingHorizontal: PAGE_EDGE, marginTop: -AVATAR_SIZE / 2, marginBottom: 16 },
  skelName:     { flex: 1, gap: 8, paddingBottom: 18 },
  skelCard:     { marginHorizontal: PAGE_EDGE, marginTop: 16 },
  skelStrip:    { paddingTop: 20, paddingHorizontal: PAGE_EDGE, gap: 10 },
  skelStripRow: { flexDirection: 'row', gap: 10, overflow: 'hidden' },
  // A pill: the count and the word side by side, on the tiles' darker grey.
  tile:       {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5,
    height: 32, paddingHorizontal: 10, borderRadius: PILL_RADIUS, borderWidth: 1,
    backgroundColor: COLOR_DARK_GREY,
  },
  tileCount:  { fontSize: 13, fontFamily: FONT_INTER.bold },
  tileLabel:  { fontSize: 13, fontFamily: FONT_INTER.semibold },

  modalBackdrop: { flex: 1, justifyContent: 'flex-end' },
  sheetOvershootFill: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 80 },
  sheet:         { height: '85%', borderTopLeftRadius: SHEET_RADIUS, borderTopRightRadius: SHEET_RADIUS, overflow: 'hidden' },
  // A band the width of the sheet to take the drag, not just the bar.
  sheetHandleHit: { alignItems: 'center', paddingTop: 10, paddingBottom: 10 },
  sheetHandle:   { width: 44, height: 5, borderRadius: 2.5 },
  postsPaneCard: { paddingHorizontal: GUTTER },
  sheetHeader:   {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
  },
  sheetTitle:    { fontSize: 17, fontFamily: FONT_INTER.bold },
  listFooter:    { paddingVertical: 18 },
  modalList:     { paddingBottom: 32 },
  // Straight under the header — its own padding is the gap.
  userSearchBar: { marginHorizontal: 12, marginBottom: 12 },

  pollRow:  { marginHorizontal: 12 },

  // Clear of the Activity row above it.
  garageSection: { marginTop: 32 },
  // A lone or featured car's card: on the page's edge, well clear of the heading.
  garageLead:    { paddingHorizontal: PAGE_EDGE, marginTop: 14 },
  // Another under the featured one: the cards' own spacing, not the heading's.
  garageNext:    { marginTop: 0 },
  // First in the split's right column, straight under the sub tabs.
  garageSectionSplit: { marginTop: 16 },
  // The shelves' heading (PostStrip's), so Garage and Activity read as one set.
  garageHeader:  {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: PAGE_EDGE, marginBottom: 10,
  },
  garageTitle:   { fontSize: 17, fontFamily: FONT_INTER.semibold },
  garageCountBadge: {
    minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  garageCount:   { fontSize: 12, fontFamily: FONT_INTER.bold },
  garageCarousel: {
    // Vertical padding so the glow under each card has somewhere to fall —
    // without it the ScrollView clips its content bounds and the shadow stops
    // dead at the bottom edge of the card.
    gap: GARAGE_GUTTER, paddingLeft: GARAGE_GUTTER,
    paddingTop: 10, paddingBottom: 16,
  },
  garageCarouselCard: { marginHorizontal: 0, marginVertical: 0 },
  newListBtn:    {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    alignSelf: 'flex-start', marginHorizontal: 12, marginBottom: 12, marginTop: 12,
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: COMMON_RADIUS,
  },
  newListBtnText:  { color: COLOR_WHITE, fontSize: 14, fontFamily: FONT_INTER.semibold },
  userRowText:     { flex: 1 },
  userRowName:     { fontSize: 15, fontFamily: FONT_INTER.semibold },
  userRowUsername: { fontSize: 13, marginTop: 1 },
  moreBtn:         { padding: 4, marginLeft: -6 },
  // No rule between rows, and less room in each.
  userRow:         { borderBottomWidth: 0, paddingVertical: 7 },
  followOutline:   { paddingHorizontal: 12, paddingVertical: 5, borderRadius: COMMON_RADIUS, borderWidth: 1.5 },
  followOutlineText: { fontSize: 13, fontFamily: FONT_INTER.bold },
  blockedPill:     { paddingHorizontal: 10, paddingVertical: 4, borderRadius: PILL_RADIUS },
  blockedPillText: { fontSize: 12, fontFamily: FONT_INTER.bold },
  unblockBtn:      { paddingHorizontal: 12, paddingVertical: 6, borderRadius: COMMON_RADIUS, borderWidth: 1, marginLeft: 8 },
  unblockBtnText:  { fontSize: 13, fontFamily: FONT_INTER.bold },
});
