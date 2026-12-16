import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View, StyleSheet, ScrollView, TouchableOpacity, FlatList, Alert, Animated, Easing,
  ActivityIndicator, type NativeScrollEvent, type NativeSyntheticEvent, Platform } from 'react-native';
import { Text } from '../../theme/Text';
import { Image } from '../../components/ui/AppImage';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation, useRoute, useIsFocused } from '@react-navigation/native';
import { useIsAppActive } from '../../hooks/useIsAppActive';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { FileText,
  ChevronLeft, ChevronRight, MessageSquare, MessageCircle, Newspaper,
  Car, Calendar, ShoppingBag, BookOpen, Plus, Check, X, UserPlus,
  Route as RouteIcon, Users, Pencil, LogOut,
} from 'lucide-react-native';
import { format } from 'date-fns';
import {
  useGetGroupQuery,
  useGetGroupMembersQuery,
  useLeaveGroupMutation,
  useGetUserGarageQuery,
  useUpdateCarGroupMutation,
  useGetGroupDiscussionFeedInfiniteQuery,
  useGetGroupNewsFeedInfiniteQuery,
  useGetGroupResourcesFeedInfiniteQuery,
  useGetGroupResourcesQuery,
  useGetGroupResourceCategoriesQuery,
  useGetGroupPostsFeedInfiniteQuery,
  useGetGroupCarsFeedInfiniteQuery,
  useGetGroupEventsFeedInfiniteQuery,
  useGetGroupRoutesFeedInfiniteQuery,
  useGetRallysQuery,
} from '../../api/apiService';
import type { GarageCar } from '../../types/api';
import GroupSettingsSheet from '../../components/groups/GroupSettingsSheet';
import FollowButton from '../../components/social/FollowButton';
import { useAppSelector } from '../../store/store';
import UserByline from '../../components/members/UserByline';
import { Tabs, SearchBar, TitleActions, useLayout, usePalette } from 'gandini';
import GroupBuildSheets from '../../buildSheets/GroupBuildSheets';
import AppHeader, { useHeaderPad, APP_HEADER_HEIGHT } from '../../components/ui/AppHeader';
import { headerOffset, hideHeader, holdHeader, useHeaderScroll } from '../../hooks/useHeaderScroll';
import CarGridItem from '../../components/cars/CarGridItem';
import { useScrollTopOnBack } from '../../hooks/useScrollTopOnBack';
import Spinner from '../../components/ui/Spinner';
import { useCreateRoute } from '../../hooks/useCreateRoute';
import MemberRow from '../../components/members/MemberRow';
import GroupThread from '../../components/groups/GroupThread';
import { COMPACT_FILTER_HEIGHT } from '../../components/ui/FilterSummaryRow';
import EmptyState from '../../components/ui/EmptyState';
import FeedItemCard from '../../components/cards/FeedItemCard';
import { RouteTrace, Button as GButton } from 'gandini';
import MarketplaceBrowse from '../../components/marketplace/MarketplaceBrowse';
import ListingSummaryModal from '../../components/marketplace/ListingSummaryModal';
import GroupItemDetailModal from '../../components/groups/GroupItemDetailModal';
import GroupCreateSheet, { type CreateKind } from '../../components/groups/GroupCreateSheet';
import ActionSheet from '../../components/ui/ActionSheet';
import SlideSheet from '../../components/ui/SlideSheet';
import { withAlpha } from '../../constants/colors';
import { useColors } from '../../hooks/useColors';
import { useBrandColor } from '../../hooks/useBrandColor';
import { useRefetchOnFocus } from '../../hooks/useRefetchOnFocus';
import { firstGalleryUrl, imageUrl, carHeroUrl } from '../../utils/image';
import type { AppStackParamList } from '../../navigation/types';
import { stripHtml } from '../../utils/text';
import { calendarDate } from '../../utils/calendarDate';
import { rallyDateRange, RALLY_DATE_TBA } from '../../utils/rally';
import { formatDistance, curvinessLabel } from '../../utils/routeGeometry';
import { ss } from '../../styles/shared';
import { useRefreshControl } from '../../hooks/useRefreshControl';
import { useStackedUserSummary } from '../../components/members/useStackedUserSummary';
import CarSummaryModal from '../../components/cars/CarSummaryModal';
import GroupManageMembersModal from '../../components/groups/GroupManageMembersModal';
import GroupInviteModal from '../../components/groups/GroupInviteModal';
import JoinRequestsPanel from '../../components/groups/JoinRequests';
import SummaryModal, { SummaryTouchable, type SummaryOrigin } from '../../components/ui/SummaryModal';
import { DISCUSSION_CATEGORIES, RESOURCE_CATEGORIES } from '../../constants/groupCategories';
import {
  COMMON_RADIUS,
  COLOR_BLACK,
  COLOR_GRAY_102,
  COLOR_COUNT_BADGE,
  COLOR_WHITE,
  SHEET_RADIUS,
  COLOR_ON_ALERT,
} from '../../constants/config';
import { useGroupSummary } from '../../providers/GroupSummaryProvider';
import { FONT_INTER } from '../../constants/fonts'
import { useCountBadge } from '../../hooks/useCountBadge';
import { isProGroup } from '../../components/groups/GroupCard';
import { useIsPro } from '../../hooks/useBrandColor';
import { usePageBannerHeight } from '../../components/cars/PageBanner';

type AppNav = NativeStackNavigationProp<AppStackParamList>;

/**
 * The header band's own surface — a shade under the app's card colour.
 *
 * The banner, the title card and the members strip read as one masthead rather
 * than as three stacked cards, and dropping them below `card` (COLOR_DARK_GREY) sets
 * that whole block back from the content beneath it. The banner's bottom fade
 * has to land on exactly this value or the seam it exists to hide comes back.
 *
 * The app's own ground (the theme's page), so the banner fades into the same
 * colour as every other screen rather than the group pages' lighter grey.
 * Set in the component as `heroSurface`; the controls sitting on the banner
 * are one step up, the theme's card (`heroControl`), so they read as raised.
 */
/**
 * Border for the back and options buttons on the banner. A translucent white
 * rather than a fixed grey: the buttons sit on a photo, and a dark rule
 * disappeared against the darker ones.
 */
const HERO_BTN_BORDER = 'rgba(255,255,255,0.28)';
const GUTTER = 12;
/** Rows added each time the roster list reaches its end. */
const MEMBER_PAGE_SIZE = 25;
/** How many of a section's most recent items the tab shows before "view all". */
const RECENT_LIMIT = 5;
/** The tabs shown as searchable, paged feeds — search, + New, and all of it as you scroll. */
const FEED_TAB_KEYS: ReadonlySet<string> = new Set(['discussion', 'posts', 'news', 'resources', 'events', 'routes']);
/** How long a tab switch's glide up to the docked tab row takes. */
const TAB_GLIDE_MS = 560;
/** The group's name over the docked tab row. */
const DOCK_TITLE_H = 22;
/** The back and cog squares on the banner. */
const HEADER_BTN = 34;

type TabKey = 'discussion' | 'posts' | 'news' | 'cars' | 'events' | 'routes' | 'market' | 'resources' | 'buildsheets' | 'members';

const TABS: {
  key: TabKey;
  label: string;
  /** One line under the tab row saying what the section is for. */
  blurb: string;
  Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
}[] = [
  { key: 'discussion', label: 'Discussion',  Icon: MessageCircle, blurb: 'Questions, debates, help, & more' },
  { key: 'posts',      label: 'Posts',       Icon: MessageSquare, blurb: 'Photos, videos and updates shared into this group.' },
  { key: 'news',       label: 'News',        Icon: Newspaper,     blurb: "Announcements and updates from the group's admins." },
  { key: 'cars',       label: 'Cars',        Icon: Car,           blurb: 'The cars members have added to this group.' },
  { key: 'events',     label: 'Events',      Icon: Calendar,      blurb: 'Meets, drives and gatherings the group is running.' },
  // Drives members shared into the group — GroupSectionScreen's routes tab.
  { key: 'routes',     label: 'Routes',      Icon: RouteIcon,     blurb: 'Drives members have shared with the group.' },
  // The group's own marketplace — GroupSectionScreen's market tab. Keyed to match.
  { key: 'market',     label: 'Marketplace', Icon: ShoppingBag,   blurb: 'Parts and cars members are selling.' },
  { key: 'resources',  label: 'Resources',   Icon: BookOpen,      blurb: 'Guides, links and references the group has collected.' },
  { key: 'buildsheets', label: 'Build Sheets', Icon: FileText,     blurb: 'Build sheets members have shared with the group.' },
  { key: 'members',    label: 'Members',     Icon: Users,         blurb: "Who's in the group, its admins first." },
];

const NEWS_CATEGORIES: { key: string; label: string }[] = [
  { key: 'general',       label: 'General' },
  { key: 'meets',         label: 'Meets' },
  { key: 'announcements', label: 'Announcements' },
];
const CATEGORY_LISTS: Record<string, { key: string; label: string }[]> = {
  discussion: DISCUSSION_CATEGORIES,
  news: NEWS_CATEGORIES,
  resource: RESOURCE_CATEGORIES,
};
const catLabel = (kind: string, key?: string) =>
  CATEGORY_LISTS[kind]?.find((cat) => cat.key === (key ?? 'general'))?.label ?? key;


type DetailKind = 'news' | 'discussion' | 'resource';

export default function GroupDetailScreen() {
  const badge = useCountBadge();
  // For the list's least height — see `tabsTop`.
  // isPhone: the cars tab's compact cards — see renderCars.
  const { height: screenHeight, isPhone } = useLayout();
  // The header's back button lands here at the top — see useScrollTopOnBack.
  const listRef = useRef<FlatList>(null);
  useScrollTopOnBack(listRef);
  const route = useRoute<{ key: string; name: string; params: { groupId: string } }>();
  const { groupId } = route.params;
  const navigation = useNavigation<AppNav>();
  const c = useColors();
  const pal = usePalette();
  const heroSurface = pal.page;
  const heroControl = pal.card;
  const brand = useBrandColor();
  const { userInfo } = useAppSelector((s) => s.auth);
  // Up here with the other hooks, never below the loading return further
  // down: called after it, the first render (still loading) ran one hook
  // fewer than the next, and React threw "Rendered more hooks than during the
  // previous render" opening any group — Pro Drivers first, since that's
  // where the news check reads it.
  const isProViewer = useIsPro();

  const [carModalOpen, setCarModalOpen] = useState(false);
  // A car opens as a summary rather than a page push — see CarSummaryModal.
  const [carSummary, setCarSummary] = useState<{ carId: string; origin: SummaryOrigin | null } | null>(null);
  const [listingSummary, setListingSummary] = useState<{ listingId: string; origin: SummaryOrigin | null } | null>(null);
  const [rosterOrigin, setRosterOrigin] = useState<SummaryOrigin | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  // Non-undefined while the admin's join-request panel is open, and the rect
  // it grows out of.
  const [requestsOrigin, setRequestsOrigin] = useState<SummaryOrigin | null | undefined>(undefined);
  const [membersOpen, setMembersOpen] = useState(false);
  // The settings panel, and the cog it grows out of.
  const [settingsOrigin, setSettingsOrigin] = useState<SummaryOrigin | null | undefined>(undefined);
  const settingsOpen = settingsOrigin !== undefined;
  // A member's summary opens over the roster rather than after it closes: a
  // second modal presented while the first is still fading out froze iOS.
  const { openUser: openRosterUser, stacked: rosterStackedUser } = useStackedUserSummary(membersOpen);
  // The Members tab's: a member's summary over the page.
  const { openUser: openTabUser, stacked: tabStackedUser } = useStackedUserSummary(true);
  // The roster arrives in one response, so paging is done here: render a page
  // at a time and grow as you reach the end, rather than mounting hundreds of
  // rows at once.
  const [memberPage, setMemberPage] = useState(1);
  const [tab, setTab] = useState<TabKey>('discussion');
  /** The search on a feed tab (see FEED_TABS) — cleared on every switch. */
  const [feedQuery, setFeedQuery] = useState('');
  // "Post to group": the menu of what to post, then the sheet for the kind chosen.
  const [postMenuOpen, setPostMenuOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [createKind, setCreateKind] = useState<Extract<CreateKind, 'discussion' | 'resources' | 'news'> | null>(null);
  const [detailItem, setDetailItem] = useState<{ kind: DetailKind; data: any } | null>(null);

  const headerPad = useHeaderPad();
  const insets = useSafeAreaInsets();
  // The app header slides away as you read down and back as you come up,
  // the way it does on a car's page.
  const onHeaderScroll = useHeaderScroll(headerPad);

  /**
   * Sticky tabs, done by hand.
   *
   * The list's own sticky headers pin to the top of the viewport, which here
   * is the top of the screen — under the status bar and the floating app
   * header. So the tab row scrolls with everything else, and a second copy
   * sits fixed under the app header, shown once the first has passed under
   * it. Each row reports its height so the tab row's place in the content is
   * known; the app header's own offset says where "under it" is right now.
   */
  const rowH = useRef<Record<string, number>>({});
  const rowOrder = useRef<string[]>([]);
  const headerHidden = useRef(false);
  const [tabsStuck, setTabsStuck] = useState(false);
  useEffect(() => {
    const id = headerOffset.addListener(({ value }) => {
      headerHidden.current = value <= -APP_HEADER_HEIGHT + 1;
    });
    return () => headerOffset.removeListener(id);
  }, []);
  /** Where the page's tab row starts in the content: the rows above it, summed. */
  const tabsTopNow = () => {
    let tabsY = 0;
    for (const key of rowOrder.current) {
      if (key === 'tabs') break;
      tabsY += rowH.current[key] ?? 0;
    }
    return tabsY;
  };
  /** The scroll offset at which the page's tab row meets the fixed copy. */
  const dockOffset = useCallback(
    () => tabsTopNow() - (headerHidden.current ? insets.top : headerPad) - DOCK_TITLE_H,
    [insets.top, headerPad],
  );
  /**
   * The tab row's place in the content, as state — for the content's least
   * height (see the list), which has to follow it as the rows above it lay out.
   */
  const [tabsTop, setTabsTop] = useState(0);
  const noteRowHeight = (key: string, h: number) => {
    rowH.current[key] = h;
    const top = tabsTopNow();
    setTabsTop((was) => (was === top ? was : top));
  };
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollYNow.current = e.nativeEvent.contentOffset.y;
    onHeaderScroll(e);
    const stuck = e.nativeEvent.contentOffset.y >= dockOffset();
    setTabsStuck((was) => (was === stuck ? was : stuck));
  }, [onHeaderScroll, dockOffset]);
  // The fixed copy rides the app header: under its buttons while they're up,
  // and up to the status bar once they've gone.
  const overlayLift = useRef(headerOffset.interpolate({
    inputRange: [-APP_HEADER_HEIGHT, 0], outputRange: [-APP_HEADER_HEIGHT, 0], extrapolate: 'clamp',
  })).current;

  const { data: group, isLoading, refetch: refetchGroup } = useGetGroupQuery(groupId);
  // Always fetched fresh on arrival: the roster decides whether you may see the
  // page, and a cached one from before an approval would turn a new member away.
  const mountedAt = useRef(Date.now()).current;
  const {
    data: members = [], fulfilledTimeStamp: membersFetchedAt, refetch: refetchMembers,
  } = useGetGroupMembersQuery(groupId, { refetchOnMountOrArgChange: true });
  const membersLoaded = (membersFetchedAt ?? 0) >= mountedAt;
  // Coming back from elsewhere — the notifications list, most often, where a
  // join request gets approved — the roster here has to reflect that decision.
  useRefetchOnFocus(refetchMembers);
  useRefetchOnFocus(refetchGroup);
  const { data: garageData }       = useGetUserGarageQuery(undefined, { skip: !carModalOpen });
  const [leave] = useLeaveGroupMutation();
  const [updateCarGroup] = useUpdateCarGroupMutation();

  // One section's items at a time — the tab you're on. Lazy, like the section
  // screen: the others are skipped until you switch to them.
  /**
   * The feed tabs — Discussion, Posts, News, Resources: all of each, a page
   * at a time as you scroll (see the list's onEndReached), and refreshed every
   * 30 seconds while the tab is open, so new items arrive without a pull. The
   * search runs on the server, a moment after you stop typing. Only the open
   * tab's feed runs.
   */
  const [feedSearch, setFeedSearch] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setFeedSearch(feedQuery.trim()), 300);
    return () => clearTimeout(t);
  }, [feedQuery]);
  const feedArg = { groupId, ...(feedSearch ? { q: feedSearch } : {}) };
  // Polled only while you can see it: each poll refetches every page loaded
  // so far, and it ran on under a screen opened from the group and with the
  // app in the background. It picks up again, on its 30s, once you're back.
  const appActive = useIsAppActive();
  const focused = useIsFocused();
  const feedOpts = (key: TabKey) => ({ skip: tab !== key, pollingInterval: appActive && focused ? 30_000 : 0 });
  const discussionFeed = useGetGroupDiscussionFeedInfiniteQuery(feedArg, feedOpts('discussion'));
  const postsFeed = useGetGroupPostsFeedInfiniteQuery(feedArg, feedOpts('posts'));
  const newsFeed = useGetGroupNewsFeedInfiniteQuery(feedArg, feedOpts('news'));
  // Resources narrowed to a category — '' for all. Only the categories something is filed under are offered.
  const [resourceCategory, setResourceCategory] = useState('');
  const resourcesFeed = useGetGroupResourcesFeedInfiniteQuery({ ...feedArg, ...(resourceCategory ? { category: resourceCategory } : {}) }, feedOpts('resources'));
  // The categories in use, from horacio in one small answer. Before that
  // endpoint is live (an older server), up to 500 whole resources to work it
  // out from, as it always did.
  const { data: catData, isError: catsUnavailable } = useGetGroupResourceCategoriesQuery(groupId, { skip: tab !== 'resources' || !groupId });
  const { data: allResources } = useGetGroupResourcesQuery({ groupId, limit: 500 }, { skip: tab !== 'resources' || !groupId || !catsUnavailable });
  const resourceCats = useMemo(() => {
    const used = new Set(catData?.categories ?? (allResources?.entries ?? []).map((r: any) => r.category || 'general'));
    return RESOURCE_CATEGORIES.filter((cat) => used.has(cat.key));
  }, [catData, allResources]);
  const eventsFeed = useGetGroupEventsFeedInfiniteQuery(feedArg, feedOpts('events'));
  const routesFeed = useGetGroupRoutesFeedInfiniteQuery(feedArg, feedOpts('routes'));
  // Cars page the same way, without a search.
  const carsFeed = useGetGroupCarsFeedInfiniteQuery({ groupId }, feedOpts('cars'));
  const feeds: Partial<Record<TabKey, {
    data?: { pages: { entries?: any[] }[] };
    isLoading: boolean; isFetchingNextPage: boolean; hasNextPage: boolean;
    fetchNextPage: () => unknown; refetch: () => unknown;
  }>> = { discussion: discussionFeed, posts: postsFeed, news: newsFeed, resources: resourcesFeed, cars: carsFeed,
    events: eventsFeed, routes: routesFeed,
  };
  const feed = feeds[tab];
  // Offset paging: an item posted between two page loads shifts the rest down
  // one, so the next page can repeat the last one seen.
  const feedEntries = useMemo(() => {
    const seen = new Set<string>();
    return (feed?.data?.pages ?? []).flatMap((p) => p.entries ?? []).filter((d: any) => {
      if (seen.has(d.internal_id)) return false;
      seen.add(d.internal_id);
      return true;
    });
  }, [feed?.data]);
  const loadMoreFeed = () => {
    if (feed?.hasNextPage && !feed.isFetchingNextPage) void feed.fetchNextPage();
  };
  // The club rallys attached to this group lead its events — a few, upcoming,
  // above the paged events (see eventsFeed).
  const { data: rallysData, isFetching: rallysFetching, refetch: refetchRallys } =
    useGetRallysQuery({ group_id: groupId, time_filter: 'upcoming', limit: RECENT_LIMIT }, { skip: tab !== 'events' });
  // Making a route: record or plot, Pro only — the same as the Routes screen's.
  const { create: createRoute, upsell: routeUpsell } = useCreateRoute();

  // Only the visible tab's query is running — refetching a skipped one throws.
  const refetchTab: Record<TabKey, () => unknown> = {
    discussion: discussionFeed.refetch, posts: postsFeed.refetch, news: newsFeed.refetch, resources: resourcesFeed.refetch,
    events: () => Promise.all([eventsFeed.refetch(), refetchRallys()]),
    // The market's browse refreshes itself.
    routes: routesFeed.refetch, market: () => undefined, cars: carsFeed.refetch,
    // The roster is refetched with the members below.
    members: () => undefined,
    // The build sheets' list refetches on its own tag.
    buildsheets: () => undefined,
  };
  const refreshControl = useRefreshControl(() =>
    Promise.all([refetchGroup(), refetchMembers(), refetchTab[tab]()]));

  /**
   * This page is for members.
   *
   * In-app links already go through GroupSummaryProvider, which only sends
   * members here. What still arrives directly is a route — a tapped
   * notification, a push, a home banner — and those can't know. So the page
   * checks once, when the roster first loads: anyone who isn't an active member
   * is taken back and shown the group's summary, with Join in it, instead.
   *
   * Once, not continuously: leaving the group from settings makes you a
   * non-member too, and that has its own way out.
   */
  const { openGroup } = useGroupSummary();
  const accessChecked = useRef(false);
  const [redirecting, setRedirecting] = useState(false);
  useEffect(() => {
    if (accessChecked.current || !membersLoaded || !userInfo?.user_id) return;
    accessChecked.current = true;
    const mine = members.find((m) => m.user_id === userInfo.user_id);
    if (mine?.status === 'active') return;

    setRedirecting(true);
    if (navigation.canGoBack()) navigation.goBack();
    else (navigation as any).navigate('Groups');
    // After the screen has animated away — the summary is a modal, and iOS won't
    // present one while a transition is still running.
    setTimeout(() => openGroup(groupId), 400);
  }, [membersLoaded, members, userInfo?.user_id, navigation, openGroup, groupId]);

  const myCars = garageData?.entries ?? [];

  // ── Tab row ─────────────────────────────────────────────────────────────
  /**
   * Switching tabs brings the tab row up to dock at the top, with the new
   * section under it — as one easy movement rather than a jump.
   *
   * The old section fades out first, the header slides away, and the page
   * glides up to the row on an ease-in-out curve while the section swaps
   * unseen; then the new one fades up into place. Stepped by hand, a frame at
   * a time, rather than `animated: true`: the native scroll ran short and fast,
   * and racing the header's slide it shook. The header is held through the
   * glide so it doesn't read it as a swipe and come back.
   */
  const contentFade = useRef(new Animated.Value(1)).current;
  const contentRise = useRef(contentFade.interpolate({ inputRange: [0, 1], outputRange: [12, 0] })).current;
  const switching = useRef(false);
  const scrollYNow = useRef(0);
  const glide = useRef<number | null>(null);
  const stopGlide = () => {
    if (glide.current != null) cancelAnimationFrame(glide.current);
    glide.current = null;
  };
  const glideTo = (to: number, duration = TAB_GLIDE_MS) => {
    stopGlide();
    const from = scrollYNow.current;
    if (Math.abs(to - from) < 1) return;
    const start = Date.now();
    // Ease in and out: it leaves gently and settles gently.
    const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const step = () => {
      const t = Math.min(1, (Date.now() - start) / duration);
      listRef.current?.scrollToOffset({ offset: from + (to - from) * ease(t), animated: false });
      glide.current = t < 1 ? requestAnimationFrame(step) : null;
    };
    glide.current = requestAnimationFrame(step);
  };
  /** Where the page rests with the row docked: under the status bar, the group's name over it. */
  const dockedOffset = () => Math.max(0, tabsTopNow() - insets.top - DOCK_TITLE_H);
  const switchTab = (key: TabKey) => {
    hideHeader(headerPad);
    holdHeader(TAB_GLIDE_MS + 300);
    // A beat after the fade starts, so the movement leads from it.
    setTimeout(() => glideTo(dockedOffset()), 60);
    if (key === tab) return;
    // A search belongs to the tab it was typed on.
    setFeedQuery('');
    setFeedSearch('');
    switching.current = true;
    Animated.timing(contentFade, {
      toValue: 0, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true,
    }).start(() => setTab(key));
  };
  // The new section, once drawn: up from a little below, as it fades in.
  useEffect(() => {
    if (!switching.current) return;
    switching.current = false;
    requestAnimationFrame(() => {
      Animated.timing(contentFade, {
        toValue: 1, duration: 360, easing: Easing.out(Easing.cubic), useNativeDriver: true,
      }).start();
    });
  }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => stopGlide, []);


  // The roster decides whether you can see this page at all, so nothing renders
  // before it has answered.
  const bannerH = usePageBannerHeight();
  /** How much of the photo's foot the page covers. */
  const bannerLift = Math.round(bannerH * 0.18);
  if (isLoading || !group || !membersLoaded || redirecting) return <Spinner fullScreen />;

  // An admin's chosen banner first, else the group's own, else its first photo.
  const overrideRaw = (group as { banner_override?: string | { filename?: string } | null }).banner_override;
  const overrideFile = typeof overrideRaw === 'string' ? overrideRaw : overrideRaw?.filename;
  const banner   = (overrideFile ? imageUrl(overrideFile) : null) ?? firstGalleryUrl(group.banners) ?? firstGalleryUrl(group.gallery);
  /**
   * Only people who have actually joined.
   *
   * `getGroupMembers` returns every row — active, pending and invited — when no
   * status is passed, so counting the raw list here reported a group as bigger
   * than it is, and disagreed with both the group card (which counts active
   * server-side) and the Members tab (which filters the same way).
   */
  const activeMembers = members.filter((m) => m.status === 'active');
  const isMember = members.some((m) => m.user_id === userInfo?.user_id && m.status === 'active');
  // Active admins only. Without the status check an invited-but-not-joined
  // admin would see Settings before actually being in the group.
  const isAdmin  = members.some((m) => m.user_id === userInfo?.user_id && m.member_type === 'admin' && m.status === 'active');
  // In Pro Drivers any Pro member can post news (the server allows it too).
  const canPostNews = isAdmin || (!!group && isProGroup(group) && isProViewer);
  // Oldest first — whoever has waited longest is answered first.
  const pendingRequests = members
    .filter((m) => m.status === 'pending')
    .sort((a, b) => new Date(a.created_at ?? 0).getTime() - new Date(b.created_at ?? 0).getTime());
  const canManageCars = isMember || isAdmin;

  const goToSection = (initialTab: string) => {
    (navigation as any).navigate('GroupSection', { groupId, groupTitle: group.title, initialTab });
  };

  // Whoever runs the group, for "Message admin" — every active admin gets the
  // message. Not offered to an admin, who'd be writing to themselves.
  const groupAdmins = members.filter((m) => m.member_type === 'admin' && m.status === 'active' && m.user_id);
  const canMessageAdmin = groupAdmins.length > 0 && !isAdmin;

  // Admins lead the roster; everyone else keeps the order the server sent.
  const roster = [...activeMembers].sort(
    (a, b) => (a.member_type === 'admin' ? 0 : 1) - (b.member_type === 'admin' ? 0 : 1),
  );

  const messageAdmin = () => {
    if (!groupAdmins.length) return;
    setSettingsOrigin(undefined);
    // After the panel has gone — a screen can't be presented over a modal
    // that's still dismissing.
    setTimeout(() => (navigation as any).navigate('ComposeMessage', {
      ...(groupAdmins.length === 1
        ? { userId: groupAdmins[0].user_id, username: groupAdmins[0].user?.username }
        : {
            recipients: groupAdmins.map((a) => ({ userId: a.user_id, username: a.user?.username ?? '' })),
            toLabel: `${group.title} admins`,
          }),
    }), 250);
  };

  const leaveGroup = () => {
    Alert.alert('Leave this group?', `You'll lose access to ${group.title}.`, [
      { text: 'Cancel', style: 'cancel' },
      // Out of the page as well as the group — it's members-only.
      {
        text: 'Leave',
        style: 'destructive',
        onPress: () => leave(groupId).unwrap().then(() => {
          setSettingsOrigin(undefined);
          setTimeout(() => navigation.goBack(), 250);
        }).catch(() => {
          Alert.alert("Couldn't leave the group", 'Please try again.');
        }),
      },
    ]);
  };

  // ── Banner ──────────────────────────────────────────────────────────────
  // The first row of the page, scrolling away with the rest of it.
  const bannerRow = (
    // The photo at the model page's height (capped at 60% of the window), its
    // foot cut off under the page: the title and the rows after it ride
    // further up over the picture.
    <View style={[styles.bannerWrap, { height: bannerH - bannerLift }]}>
      {banner
        ? <Image source={{ uri: banner }} style={[styles.banner, { height: bannerH }]} contentFit="cover" />
        : <View style={[styles.banner, { height: bannerH, backgroundColor: c.primaryAlt }]} />}
      {/* A flat black shade over the whole image, so the photo sits back
          and anything laid over it reads however bright it is. Black rather
          than the page's grey: the grey hazed a photo without darkening it. */}
      <View
        // White on the light theme, as the car page's banner.
        style={[StyleSheet.absoluteFill, { backgroundColor: pal.name === 'light' ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.38)' }]}
        pointerEvents="none"
      />
      {/* Darkens the top so the floating app header reads over the image —
          lightens it, in white, on the light theme. */}
      <LinearGradient
        colors={pal.name === 'light' ? ['rgba(255,255,255,0.62)', 'rgba(255,255,255,0)'] : ['rgba(0,0,0,0.62)', 'rgba(0,0,0,0)']}
        style={styles.bannerTopScrim}
        pointerEvents="none"
      />
      {/* Fades the bottom into the page so the banner has no hard edge. Lands
          on the hero surface: whatever sits directly under it — the requests
          bar, the members strip, the description — shares that surface. Three
          stops rather than two, since a straight linear ramp reads as a band
          starting mid-image where an eased one doesn't. */}
      <LinearGradient
        colors={[withAlpha(heroSurface, 0), withAlpha(heroSurface, 0.72), heroSurface]}
        locations={[0, 0.55, 1]}
        style={styles.bannerFade}
        pointerEvents="none"
      />

      {/* Title sits on the banner itself, in the faded band at its foot: the
          back control, the name and the tagline down the left, and the
          group's actions — settings over "Post to group" — stacked on the
          right, both columns resting on the same baseline. */}
      <View style={styles.bannerTitleWrap}>
        <View style={styles.bannerLead}>
          <TouchableOpacity
            style={[styles.headerBtn, { borderColor: HERO_BTN_BORDER }]}
            onPress={() => navigation.goBack()}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <ChevronLeft size={22} color={c.fg} />
          </TouchableOpacity>
          <Text style={[styles.groupTitle, { color: c.fg }]} numberOfLines={2}>{group.title}</Text>
        </View>
        <View style={styles.bannerActions}>
          {/* gandini's title actions: Post to group and Invite for members, then ⋯ for the group's options. */}
          <TitleActions
            actions={isMember || isAdmin ? [
              { key: 'post', icon: 'plus', label: 'Add', onPress: () => setPostMenuOpen(true) },
            ] : []}
            onMore={() => setOptionsOpen(true)}
            moreLabel="Group options"
          />
        </View>
      </View>
    </View>
  );

  // ── Tab bar ─────────────────────────────────────────────────────────────
  // The main tabs every other screen has (MainTabs), dressed as the home
  // header's: the black track, the lit tab on the card grey with white
  // lettering, the rest grey. The thumb slides to the picked tab and keeps it in view.
  // Two of them — the one in the page and the docked copy — on the same value.
  const tabBar = (
    <View style={[styles.tabBar, { backgroundColor: heroSurface }]}>
      {/* gandini's main tabs. Marketplace is every member's, so not Pro red. */}
      <Tabs
        items={TABS.map(({ key, label }) => ({ key, label }))}
        value={tab}
        onChange={(k) => switchTab(k as TabKey)}
      />
    </View>
  );

  // ── Tab content ─────────────────────────────────────────────────────────
  const activeTab = TABS.find((t) => t.key === tab)!;
  /** A tab that's a searchable, paged feed — see FEED_TAB_KEYS. */
  const isFeed = FEED_TAB_KEYS.has(tab);
  const fetching =
    !!feed?.isLoading ||
    (tab === 'events' && rallysFetching && !rallysData);

  let items: any[] = [];
  switch (tab) {
    // Every thread loaded so far, newest first — the server's order.
    // The feed tabs: everything loaded so far, newest first — the server's order.
    case 'discussion':
    case 'posts':
    case 'news':
    case 'resources':  items = feedEntries; break;
    // Rallys first, marked so the renderer knows them from the group's own events.
    case 'events': {
      // The rallys first, narrowed by the search here (there are only a few),
      // then the events, searched on the server.
      const q = feedSearch.toLowerCase();
      const rallys = (rallysData?.entries ?? []).filter((r: any) => !q || String(r.title ?? '').toLowerCase().includes(q));
      items = [...rallys.map((r) => ({ ...r, _rally: true })), ...feedEntries];
      break;
    }
    case 'routes':     items = feedEntries; break;
    // All of them, not a recent few: this is where the group's cars live now.
    // All of them, a page at a time — see carsFeed.
    case 'cars':       items = feedEntries; break;
  }

  // Discussion, news and resources share one card: the heading, two lines of
  // body, then who posted it and how long ago — face, name, "2d" —
  // bottom-left, and the like and comment bottom-right. Those are their own
  // touchables inside the card's, so a like doesn't also open the item.
  // gandini's ThreadRow, the same as the group's own Discussion and Resources screens.
  const itemCard = (d: any, kind: DetailKind) => (
    <View key={d.internal_id} style={styles.feedCard}>
      <GroupThread kind={kind} item={d} onPress={() => setDetailItem({ kind, data: d })} />
    </View>
  );

  // Every item its own object — inset, rounded and edged — so the section
  // reads as a handful of things rather than one surface with lines across it.
  const renderTabItem = (d: any) => {
    switch (tab) {
      case 'discussion': return itemCard(d, 'discussion');
      case 'news':       return itemCard(d, 'news');
      case 'resources':  return itemCard(d, 'resource');
      case 'posts':
        // The home feed's own card, so a post looks the same here as there.
        // Inset to the same gutter the cards around it keep.
        return (
          <View key={d.internal_id} style={styles.feedCard}>
            <FeedItemCard
              post={d}
              isLiked={d.isLiked}
              omitGroupId={groupId}
              // The page's ground is the feed card's own, so the card steps up
              // to stand off it — as far as the listing cards do.
              background={pal.card}
              onPress={() => (navigation as any).navigate('PostDetailModal', { postId: d.internal_id })}
            />
          </View>
        );
      case 'events': {
        if (d._rally) {
          const hero = d.hero_image ? imageUrl(d.hero_image) : firstGalleryUrl(d.gallery);
          return (
            <TouchableOpacity
              key={`rally-${d.internal_id}`}
              style={[styles.card, styles.mediaRow, { backgroundColor: c.card, borderColor: c.borderDark }]}
              onPress={() => (navigation as any).navigate('RallyDetailModal', { rallyId: d.internal_id })}
              activeOpacity={0.8}
            >
              {hero
                ? <Image source={{ uri: hero }} style={styles.rowThumb} contentFit="cover" />
                : <View style={[styles.rowThumb, { backgroundColor: c.segment }]} />}
              <View style={ss.fill}>
                <Text style={[styles.rallyTag, { color: c.primaryAlt }]}>ORS RALLY</Text>
                <Text style={[styles.rowTitle, { color: c.fg }]} numberOfLines={2}>{d.title}</Text>
                <Text style={[styles.metaText, { color: c.grey }]}>{rallyDateRange(d) ?? RALLY_DATE_TBA}</Text>
              </View>
            </TouchableOpacity>
          );
        }
        const hero = firstGalleryUrl(d.gallery);
        const eventDay = calendarDate(d.event_date);
        const date = eventDay ? format(eventDay, 'MMM d, yyyy') : null;
        return (
          <TouchableOpacity
            key={d.internal_id}
            style={[styles.card, styles.mediaRow, { backgroundColor: c.card, borderColor: c.borderDark }]}
            onPress={() => (navigation as any).navigate('EventDetailModal', { eventId: d.internal_id })}
            activeOpacity={0.8}
          >
            {hero
              ? <Image source={{ uri: hero }} style={styles.rowThumb} contentFit="cover" />
              : <View style={[styles.rowThumb, { backgroundColor: c.segment }]} />}
            <View style={ss.fill}>
              <Text style={[styles.rowTitle, { color: c.fg }]} numberOfLines={2}>{d.title}</Text>
              {date && <Text style={[styles.metaText, { color: c.grey }]}>{date}</Text>}
            </View>
          </TouchableOpacity>
        );
      }
      case 'routes': {
        const stats = d.stats;
        return (
          <TouchableOpacity
            key={d.internal_id}
            style={[styles.card, styles.mediaRow, { backgroundColor: c.card, borderColor: c.borderDark }]}
            onPress={() => (navigation as any).navigate('RouteDetailModal', { routeId: d.internal_id })}
            activeOpacity={0.8}
          >
            <View style={[styles.rowThumb, styles.rowThumbTrace]}><RouteTrace polyline={d.polyline} speeds={d.speed_profile} color={c.primaryAlt} size={52} /></View>
            <View style={ss.fill}>
              <Text style={[styles.rowTitle, { color: c.fg }]} numberOfLines={2}>{d.title || 'Untitled route'}</Text>
              {stats && (
                <Text style={[styles.metaText, { color: c.grey }]}>
                  {formatDistance(stats.distance_meters)} · {curvinessLabel(stats.curviness)} · score {d.vote_count ?? 0}
                </Text>
              )}
            </View>
          </TouchableOpacity>
        );
      }
      default: return null;
    }
  };



  // Cars as the Cars screen lays them out: two columns, each card shaped by
  // its photo, the name and owner over its foot — the same component, so a
  // car looks the same here as it does there.
  const renderCars = () => (
    <View style={styles.mosaic}>
      {[0, 1].map((col) => (
        <View key={col} style={styles.column}>
          {(items as GarageCar[]).filter((_, i) => i % 2 === col).map((car) => (
            <CarGridItem
              key={car.internal_id}
              item={car}
              // As a make's page has them on a phone: the car's name, small,
              // and its owner's photo. An iPad keeps the full cards.
              compact={isPhone}
              onPress={(origin) => setCarSummary({ carId: car.internal_id, origin })}
            />
          ))}
        </View>
      ))}
    </View>
  );

  // What "+ New" does on this tab, or nothing when the tab has no "new".
  const createNew: (() => void) | null =
    tab === 'discussion' ? () => setCreateKind('discussion')
    : tab === 'resources' ? () => setCreateKind('resources')
    : tab === 'news' && canPostNews ? () => setCreateKind('news')
    : tab === 'posts' ? () => (navigation as any).navigate('Create', { groupId })
    : tab === 'cars' && canManageCars ? () => setCarModalOpen(true)
    : tab === 'market' ? () => (navigation as any).navigate('ListingCreate', { groupId })
    : tab === 'events' ? () => (navigation as any).navigate('SocietyEventCreate')
    : tab === 'routes' ? createRoute
    : null;

  const tabContent = (
    // No minimum height: a section with two items in it shouldn't scroll, and
    // the header only collapses as far as the content gives it reason to.
    // Fades and rises on a tab switch — see switchTab.
    <Animated.View style={{ opacity: contentFade, transform: [{ translateY: contentRise }] }}>
      {/* What the section is, and the way to all of it — the way a feed
          introduces itself. Always shown, so an empty section still says what
          would go in it. */}
      {/* Cars and Market have no head: Cars is just the cars, and the
          market brings its own rows (For sale / Want ads, Add listing, the search). */}
      {tab === 'cars' || tab === 'market' || tab === 'members' || tab === 'buildsheets' ? <View style={styles.carsTop} /> : (
      <View style={styles.tabIntro}>
        {/* A feed tab: a search in place of the blurb — the events and
            marketplace row, with + New where their filter sits. */}
        {isFeed ? (
          // gandini's search bar, with the section's New.
          <View style={styles.tabSearch}>
            <SearchBar
              value={feedQuery}
              onChange={setFeedQuery}
              placeholder={`Search ${activeTab.label.toLowerCase()}…`}
              onNew={createNew ? () => createNew() : undefined}
            />
          </View>
        ) : (
          <Text style={[styles.tabBlurb, { color: c.grey }]}>{activeTab.blurb}</Text>
        )}
        {/* A new one of whatever the tab holds. Events and routes have no
            "new" of their own here — both are made elsewhere — and news is
            the admins' to write. */}
        {createNew && !isFeed && (
          <TouchableOpacity
            style={isFeed ? [styles.newBtnOutline, { borderColor: pal.ink }] : [styles.newBtn, { backgroundColor: c.primaryAlt }]}
            onPress={createNew}
            activeOpacity={0.85}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`New ${activeTab.label.toLowerCase()}`}
          >
            <Plus size={13} color={isFeed ? pal.ink : COLOR_BLACK} strokeWidth={3} />
            <Text style={[styles.newBtnText, isFeed && [styles.newBtnOutlineText, { color: pal.ink }]]}>New</Text>
          </TouchableOpacity>
        )}
        {/* The whole section — not on a feed tab, which is the whole of it already. */}
        {!isFeed && (
        <TouchableOpacity
          style={[styles.viewAll, { borderColor: c.primaryAlt }]}
          onPress={() => goToSection(tab)}
          activeOpacity={0.75}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`View all ${activeTab.label.toLowerCase()}`}
        >
          <Text style={[styles.viewAllText, { color: c.primaryAlt }]}>All</Text>
          <ChevronRight size={13} color={c.primaryAlt} strokeWidth={2.6} />
        </TouchableOpacity>
        )}
      </View>
      )}
      {/* Resources' categories, under the search. */}
      {tab === 'resources' && resourceCats.length > 0 ? (
        <View style={styles.categoryTabs}>
          <Tabs
            variant="filter"
            items={[{ key: '', label: 'All' }, ...resourceCats]}
            value={resourceCategory}
            onChange={setResourceCategory}
          />
        </View>
      ) : null}
      {tabStackedUser}
      {tab === 'buildsheets' ? (
        // Its own list — the sheets shared here, each opening in a pane.
        <GroupBuildSheets groupId={groupId} isMember={isMember} />
      ) : tab === 'members' ? (
        // gandini member rows, admins first with an Admin pill.
        <>
          <View style={styles.memberSearch}>
            <SearchBar value={feedQuery} onChange={setFeedQuery} placeholder="Search members…" />
          </View>
          {roster
            .filter((m) => m.user && (!feedQuery.trim() || String(m.user.username ?? '').toLowerCase().includes(feedQuery.trim().toLowerCase())))
            .map((m) => m.user ? (
          <MemberRow
            key={m.user_id}
            user={m.user}
            admin={m.member_type === 'admin'}
            // Their place, but not their car and post counts: in a group's list
            // they're members, not profiles to size up.
            showStats={false}
            onPress={(origin?: SummaryOrigin | null) => openTabUser(m.user_id, origin ?? null)}
          />
        ) : null)}
        </>
      ) : tab === 'market' ? (
        // The main marketplace's browse — for sale or wanted, categories,
        // search, filter and the mosaic — narrowed to this group. It fetches
        // for itself.
        <MarketplaceBrowse groupId={groupId} embedded ground="transparent" cardBackground={pal.card} />
      ) : fetching ? (
        <ActivityIndicator size="large" color={c.primaryAlt} style={styles.loader} />
      ) : items.length === 0 ? (
        <EmptyState title={isFeed && feedQuery.trim() ? 'Nothing matches that search' : `No ${activeTab.label.toLowerCase()} yet`} />
      ) : tab === 'cars' ? renderCars() : items.map(renderTabItem)}
      {feed?.isFetchingNextPage ? (
        <ActivityIndicator size="small" color={c.grey} style={styles.moreLoader} />
      ) : null}
    </Animated.View>
  );

  // ── Page rows ───────────────────────────────────────────────────────────
  // A list rather than a scroll view, for the sticky tab bar: everything above
  // it scrolls away under the collapsed header, and it stays.
  const rows: { key: string; node: React.ReactNode }[] = [{ key: 'banner', node: bannerRow }];

  // Join requests — admins only, and only while someone is waiting. At the
  // top of the page rather than inside Settings: a request is a person
  // waiting on an answer, and the only other place it surfaced was a
  // notification, which is easy to clear without acting on.
  if (isAdmin && pendingRequests.length > 0) rows.push({ key: 'requests', node: (
    <SummaryTouchable
      style={[styles.requestsBar, { backgroundColor: heroSurface, borderBottomColor: c.borderDark }]}
      onPress={(origin) => setRequestsOrigin(origin)}
      activeOpacity={0.8}
      accessibilityLabel={`Review ${pendingRequests.length} join request${pendingRequests.length === 1 ? '' : 's'}`}
    >
      <View style={[styles.requestsCount, { backgroundColor: badge.bg }]}>
        <Text style={[styles.requestsCountText, { color: badge.fg }]}>{pendingRequests.length}</Text>
      </View>
      <Text style={[styles.requestsText, { color: c.fg }]}>
        {pendingRequests.length === 1 ? 'Join request waiting' : 'Join requests waiting'}
      </Text>
      <Text style={[styles.requestsAction, { color: c.primaryAlt }]}>Review</Text>
    </SummaryTouchable>
  ) });

  // Description — on the hero surface the banner fades to, so it runs
  // seamlessly out of the masthead rather than starting a new card.
  if (group.body || group.subtitle) rows.push({ key: 'body', node: (
    <View style={[styles.bodyBlock, { backgroundColor: heroSurface }]}>
      {/* The tagline leads the description rather than sitting on the banner. */}
      {group.subtitle ? (
        <View style={[styles.taglinePill, { backgroundColor: heroControl, borderColor: c.borderDark }]}>
          <Text style={[styles.taglineText, { color: c.fg }]} numberOfLines={1}>{group.subtitle}</Text>
        </View>
      ) : null}
      {group.body ? <Text style={[styles.bodyText, { color: c.fg }]}>{stripHtml(group.body)}</Text> : null}
    </View>
  ) });

  // Members strip — opens the full roster. Under the description, right
  // over the tabs.

  if (isMember || isAdmin) {
    rows.push({ key: 'tabs', node: tabBar });
    rows.push({ key: 'content', node: tabContent });
  }
  rowOrder.current = rows.map((r) => r.key);

  return (
    <SafeAreaView style={ss.fill} edges={[]}>
      {/* The header floats so the banner starts at the very top of the
          viewport, the way the profile screen's cover does. */}
      <AppHeader />
      <FlatList
        keyboardShouldPersistTaps="handled"
        ref={listRef}
        refreshControl={refreshControl}
        data={rows}
        keyExtractor={(r) => r.key}
        renderItem={({ item }) => (
          <View onLayout={(e) => noteRowHeight(item.key, e.nativeEvent.layout.height)}>
            {item.node}
          </View>
        )}
        style={ss.fill}
        // At least a screen past the tab row, so any section — a short one
        // included — can be scrolled up under the docked tabs.
        contentContainerStyle={[styles.scroll, tabsTop ? { minHeight: tabsTop - insets.top + screenHeight } : null]}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        // The discussion tab's next page, as you near its end.
        onEndReached={loadMoreFeed}
        // A finger on the page takes over from a glide in progress.
        onScrollBeginDrag={stopGlide}
        onEndReachedThreshold={0.6}
      />

      {/* The fixed tab row — see `tabsStuck`. Under the app header's own
          layer, so its buttons stay on top and take their taps. */}
      {tabsStuck && (
        <Animated.View
          style={[styles.tabsOverlay, { paddingTop: headerPad, backgroundColor: heroSurface, transform: [{ translateY: overlayLift }] }]}
          pointerEvents="box-none"
        >
          <Text style={[styles.dockTitle, { color: c.fg }]} numberOfLines={1}>{group.title}</Text>
          {tabBar}
        </Animated.View>
      )}

      {/* The Pro pitch, for + New on Routes from a basic account. */}
      {routeUpsell}

      {/* Add car modal. Slides up over the panes' fading wash, as every
          pane does (SlideSheet). */}
      <SlideSheet visible={carModalOpen} onClose={() => setCarModalOpen(false)} sheetStyle={[styles.sheet, { backgroundColor: pal.page }]}>
        <View style={[styles.sheetHeader, { borderBottomColor: c.border }]}>
          <Text style={[styles.sheetTitle, { color: c.fg }]}>Add car</Text>
          <TouchableOpacity onPress={() => setCarModalOpen(false)} hitSlop={8}>
            <X size={22} color={c.grey} />
          </TouchableOpacity>
        </View>
        <Text style={[styles.sheetHint, { color: c.grey }]}>Tap a car to add or remove it from this group.</Text>
        <FlatList
          keyboardShouldPersistTaps="handled"
          data={myCars}
          keyExtractor={(car: GarageCar) => car.internal_id}
          contentContainerStyle={{ paddingBottom: 32 }}
          renderItem={({ item }) => {
            const associated = item.group_id === groupId;
            const img = carHeroUrl(item);
            return (
              <TouchableOpacity
                style={[styles.carPickRow, { borderBottomColor: c.border }]}
                onPress={() => updateCarGroup({ carId: item.internal_id, groupId: associated ? null : groupId })}
                activeOpacity={0.7}
              >
                {img
                  ? <Image source={{ uri: img }} style={styles.carPickThumb} contentFit="cover" />
                  : <View style={[styles.carPickThumb, { backgroundColor: c.segment }]} />}
                <Text style={[styles.carPickTitle, { color: c.fg }]} numberOfLines={1}>
                  {[item.year, item.make, item.model].filter(Boolean).join(' ') || item.title || 'Car'}
                </Text>
                <View style={[styles.carCheck, { borderColor: associated ? c.primaryAlt : c.border }, associated && { backgroundColor: c.primaryAlt }]}>
                  {associated && <Check size={14} color={COLOR_BLACK} strokeWidth={3} />}
                </View>
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={
            <Text style={[styles.carsEmpty, { color: c.grey }]}>You have no cars in your garage yet.</Text>
          }
        />
      </SlideSheet>

      {/* ── Members roster ──
          A summary of the group's people, in the same panel the cars and the
          members themselves use, rather than a slide-up sheet of its own. The
          rows are mapped rather than listed: SummaryModal brings its own
          scroller, and a FlatList inside one is a scroller inside a scroller. */}
      <SummaryModal
        visible={membersOpen}
        onClose={() => setMembersOpen(false)}
        origin={rosterOrigin}
        actionLabel="View All Members"
        onAction={() => (navigation as any).navigate('GroupMembers', { groupId })}
        stacked={rosterStackedUser}
      >
        <View style={styles.panelHead}>
          <Text style={[styles.panelTitle, { color: c.fg }]}>
            {activeMembers.length} member{activeMembers.length !== 1 ? 's' : ''}
          </Text>
          {/* Anyone in the group can ask someone in — a club grows by its
              members knowing people, not by its admins doing the asking. The
              roster is itself a modal, and the invite sheet is another, so
              this closes first and opens that once it has gone. */}
          {(isMember || isAdmin) && (
            <TouchableOpacity
              style={[styles.stripInvite, { backgroundColor: c.primaryAlt }]}
              onPress={() => {
                setMembersOpen(false);
                setTimeout(() => setInviteOpen(true), 250);
              }}
              activeOpacity={0.85}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Invite someone to this group"
            >
              <UserPlus size={14} color={COLOR_BLACK} strokeWidth={2.6} />
              <Text style={styles.stripInviteText}>Invite</Text>
            </TouchableOpacity>
          )}
        </View>

        {roster.slice(0, memberPage * MEMBER_PAGE_SIZE).map((item) => {
            const isMe = item.user_id === userInfo?.user_id;
            return (
              // The row opens the member's summary; the follow button stays as
              // an inline shortcut.
              <UserByline
                key={item.user_id}
                user={item.user}
                size={40}
                gap={10}
                fill
                nameStyle={styles.memberName}
                sub={item.member_type === 'admin' ? (
                  <View style={[styles.adminPill, { backgroundColor: c.secondary }]}>
                    <Text style={[styles.adminPillText, { color: c.fg }]}>Admin</Text>
                  </View>
                ) : null}
                style={[styles.memberRow, { borderBottomColor: c.borderDark }]}
                onPress={(origin) => openRosterUser(item.user_id, origin)}
              >
                {/* No point offering to follow yourself. */}
                {!isMe && item.user?.username ? (
                  <FollowButton username={item.user.username} />
                ) : null}
              </UserByline>
            );
        })}

        {/* A page at a time, on request. Without a list underneath there's
            nothing to reach the end of. */}
        {memberPage * MEMBER_PAGE_SIZE < roster.length && (
          <View style={styles.rosterMore}><GButton variant="outlined" label={'Show more'} busy={false} onPress={() => setMemberPage((p) => p + 1)} /></View>
        )}
      </SummaryModal>

      {/* ── Settings ──
          The edit group form, slid up from the foot (GroupSettingsSheet) — a
          form wants the room a pane gives, not a panel grown out of the cog. */}
      <GroupSettingsSheet
        groupId={groupId}
        visible={settingsOpen}
        onClose={() => setSettingsOrigin(undefined)}
        // Every screen in this stack is a view of the group that just stopped
        // existing, so popping one would only land on another of them. After
        // the sheet has gone, since it's a modal.
        onDeleted={() => setTimeout(() => navigation.popToTop(), 250)}
      />

      {/* The menu closes before its choice runs, but the fade is still going
          — iOS won't present the next modal over one that's dismissing, and
          the Create screen is a modal too. */}
      {/* The ⋯: the group's options, as murray's dialog has them. Each waits for the sheet to go (iOS won't stack modals mid-fade). */}
      <ActionSheet
        visible={optionsOpen}
        onClose={() => setOptionsOpen(false)}
        title="Group options"
        message={group.title}
        options={[
          ...(isMember || isAdmin ? [{ label: 'Invite', Icon: UserPlus, onPress: () => setTimeout(() => setInviteOpen(true), 300) }] : []),
          ...(isAdmin ? [
            { label: 'Edit group', Icon: Pencil, onPress: () => setTimeout(() => setSettingsOrigin(null), 300) },
            { label: 'Manage members', Icon: Users, onPress: () => setTimeout(() => setManageOpen(true), 300) },
          ] : []),
          ...(canMessageAdmin ? [{ label: groupAdmins.length > 1 ? 'Message admins' : 'Message admin', Icon: MessageCircle, onPress: messageAdmin }] : []),
          ...(isMember ? [{ label: 'Leave group', Icon: LogOut, destructive: true, onPress: leaveGroup }] : []),
        ]}
      />

      <ActionSheet
        visible={postMenuOpen}
        onClose={() => setPostMenuOpen(false)}
        title="Post to group"
        message={group.title}
        options={[
          { label: 'Discussion', onPress: () => setTimeout(() => setCreateKind('discussion'), 300) },
          { label: 'Resource',   onPress: () => setTimeout(() => setCreateKind('resources'), 300) },
          // The full post form, with this group ticked and nothing else.
          { label: 'Post', onPress: () => setTimeout(() => (navigation as any).navigate('Create', { groupId }), 300) },
        ]}
      />

      {createKind && (
        <GroupCreateSheet
          kind={createKind}
          groupId={groupId}
          groupTitle={group.title}
          categories={createKind === 'discussion' ? DISCUSSION_CATEGORIES : createKind === 'news' ? NEWS_CATEGORIES : RESOURCE_CATEGORIES}
          visible
          onClose={() => setCreateKind(null)}
        />
      )}

      <GroupItemDetailModal
        visible={!!detailItem}
        item={detailItem?.data ?? null}
        kind={detailItem?.kind ?? null}
        categoryLabel={detailItem ? catLabel(detailItem.kind, detailItem.data?.category) : null}
        categories={detailItem ? CATEGORY_LISTS[detailItem.kind] : []}
        groupTitle={group.title}
        onClose={() => setDetailItem(null)}
      />

      <CarSummaryModal
        carId={carSummary?.carId ?? null}
        origin={carSummary?.origin}
        onClose={() => setCarSummary(null)}
      />

      <ListingSummaryModal
        listingId={listingSummary?.listingId ?? null}
        origin={listingSummary?.origin}
        omitGroupId={groupId}
        onClose={() => setListingSummary(null)}
      />

      <JoinRequestsPanel
        groupId={groupId}
        pending={pendingRequests}
        visible={requestsOrigin !== undefined}
        origin={requestsOrigin}
        onClose={() => setRequestsOrigin(undefined)}
      />

      {/* Manage members (admins): Invite's shape — a search, then the member
          rows of who's in, each ⋯ with Make / Remove admin and Remove. */}
      <GroupManageMembersModal
        groupId={groupId}
        visible={manageOpen}
        onClose={() => setManageOpen(false)}
      />

      <GroupInviteModal
        groupId={groupId}
        groupTitle={group.title}
        visible={inviteOpen}
        onClose={() => setInviteOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll:       { paddingBottom: 120 },

  panelHead:    {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingLeft: 16, paddingTop: 18, paddingBottom: 10,
    // Clear of the panel's floating close button (38pt, inset 12).
    paddingRight: 62,
  },
  panelTitle:   { fontSize: 19, fontFamily: FONT_INTER.bold },
  rosterMore:    { paddingVertical: 16, alignItems: 'center' },

  bannerWrap:     { position: 'relative', overflow: 'hidden' },
  // The model page's banner height (PageBanner), so a group's top reads as
  // the same kind of page.
  banner:         { width: '100%' },
  bannerTopScrim: { position: 'absolute', top: 0, left: 0, right: 0, height: '38%' },
  // Over half the banner: the eased ramp needs the distance, and it's what
  // keeps the fade from reading as a band across the photo.
  bannerFade:     { position: 'absolute', bottom: 0, left: 0, right: 0, height: '58%' },
  bannerTitleWrap: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    paddingHorizontal: 16, paddingBottom: 14,
    flexDirection: 'row', alignItems: 'flex-end', gap: 12,
  },
  // The name takes what the actions leave it.
  bannerLead:     { flex: 1, minWidth: 0, alignItems: 'flex-start', gap: 8 },
  bannerActions:  { alignItems: 'flex-end', gap: 8 },
  headerBtn:      {
    width: HEADER_BTN, height: HEADER_BTN, borderRadius: COMMON_RADIUS, borderWidth: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center', justifyContent: 'center',
  },
  groupTitle:     { fontSize: 26, lineHeight: 31, fontFamily: FONT_INTER.bold, letterSpacing: -0.4 },
  taglinePill:    {
    alignSelf: 'flex-start', borderWidth: 1,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999,
  },
  taglineText:    { fontSize: 12, fontFamily: FONT_INTER.semibold },

  requestsBar: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1,
  },
  // The same red bubble unread counts wear — this is the same kind of "waiting
  // on you".
  requestsCount: {
    minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6,
    alignItems: 'center', justifyContent: 'center', backgroundColor: COLOR_COUNT_BADGE,
  },
  requestsCountText: { fontSize: 12, fontFamily: FONT_INTER.extrabold, color: COLOR_ON_ALERT },
  requestsText:   { flex: 1, fontSize: 14, fontFamily: FONT_INTER.bold },
  requestsAction: { fontSize: 13, fontFamily: FONT_INTER.extrabold },

  // Close to the tabs under it, as the description used to be.
  // Room above and below the faces, so the row stands apart from the description and the tabs.
  membersStrip: { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 18 },
  avatarRow:    { flexDirection: 'row', alignItems: 'center', flexWrap: 'nowrap' },
  stripInvite:  {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999,
  },
  stripInviteText: { fontSize: 12, fontFamily: FONT_INTER.extrabold, color: COLOR_BLACK },

  memberRow:    {
    paddingHorizontal: 16, paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  memberName:   { fontSize: 15, fontFamily: FONT_INTER.semibold },
  // Under the name, at its own width rather than the column's.
  adminPill:    { alignSelf: 'flex-start', marginTop: 3, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  adminPillText:{ fontSize: 10, fontFamily: FONT_INTER.extrabold },

  // No rule under it: the tabs follow straight on.
  bodyBlock:    { padding: 16, paddingTop: 0, paddingBottom: 12, gap: 10, alignItems: 'flex-start' },
  // Beside the back and cog squares, at their height.
  postToBtn:    {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    height: HEADER_BTN, paddingHorizontal: 12, borderRadius: COMMON_RADIUS,
  },
  postToText:   { fontSize: 13, fontFamily: FONT_INTER.bold, color: COLOR_BLACK },
  bodyText:     { fontSize: 13, lineHeight: 19, width: '80%' },

  carsEmpty:     { paddingHorizontal: GUTTER, fontSize: 13, paddingVertical: 4 },

  // The app header's tab row, brought into the page. Opaque, since it sticks
  // over whatever scrolls under it.
  memberSearch: { paddingHorizontal: GUTTER, paddingBottom: 12 },
  categoryTabs: { paddingHorizontal: GUTTER, paddingBottom: 12 },
  tabBar:       { paddingTop: 4, paddingBottom: 10, paddingHorizontal: GUTTER },
  // Between the page and the app header (zIndex 20), so the header's
  // buttons stay on top of it.
  // The group's name over the docked tabs, so you know whose they are.
  dockTitle:    { height: DOCK_TITLE_H, lineHeight: DOCK_TITLE_H, paddingHorizontal: GUTTER + 2, fontSize: 13, fontFamily: FONT_INTER.bold },
  tabsOverlay:  { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 15, elevation: 15 },
  // The header's measures: its pill gap, the gutter at the start.
  // The header's pill: 1pt edge, as its buttons'.
  // The unlit tabs a weight lighter, so the lit one leads.

  loader:       { marginVertical: 40 },
  rowTitle:     { fontSize: 15, fontFamily: FONT_INTER.bold, marginBottom: 3 },
  rowBody:      { fontSize: 13, lineHeight: 18, marginBottom: 3 },
  metaText:     { fontSize: 12 },
  rallyTag:     { fontSize: 10, fontFamily: FONT_INTER.extrabold, letterSpacing: 0.6, marginBottom: 2 },
  rowThumbTrace: { alignItems: 'center', justifyContent: 'center' },
  rowThumb:     { width: 72, height: 52, borderRadius: 8 },
  // Room under it before the first item, so the search row reads as the
  // section's head rather than the top of its list.
  tabIntro:     {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: GUTTER, paddingTop: 10, paddingBottom: 12,
  },
  tabBlurb:     { flex: 1, fontSize: 13, lineHeight: 18 },
  tabSearch:    { flex: 1 },
  // Beside the search: a white outline, the search's height and roundness.
  newBtnOutline: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    height: COMPACT_FILTER_HEIGHT, paddingLeft: 12, paddingRight: 14,
    borderRadius: COMPACT_FILTER_HEIGHT / 2, borderWidth: 1.5,
  },
  newBtnOutlineText: { fontSize: 13 },
  moreLoader:   { paddingVertical: 18 },
  // Where the head would be on the other tabs: a little room above the cars.
  carsTop:      { height: 12 },
  viewAll:      {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    paddingLeft: 10, paddingRight: 7, paddingVertical: 5,
    borderRadius: COMMON_RADIUS, borderWidth: 1,
  },
  viewAllText:  { fontSize: 12, fontFamily: FONT_INTER.bold },
  // Solid where "All" is outlined: making is the louder of the two.
  newBtn:       {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    paddingLeft: 8, paddingRight: 10, paddingVertical: 6,
    borderRadius: COMMON_RADIUS,
  },
  newBtnText:   { fontSize: 12, fontFamily: FONT_INTER.bold, color: COLOR_BLACK },
  // One shape for every item, whatever it holds.
  card:         {
    marginHorizontal: GUTTER, marginTop: 10,
    borderRadius: COMMON_RADIUS, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden',
  },
  textCard:     { paddingHorizontal: 14, paddingVertical: 12, gap: 5 },
  cardBody:     { width: '90%', fontSize: 12, lineHeight: 17 },
  feedCard:     { paddingHorizontal: GUTTER, marginTop: 10 },
  // Room on the right for the avatar in the corner.
  cardTitle:    { marginBottom: 0 },
  // A step back from the name: darker and lighter-weight, so it reads as a note.
  cardWhen:     { color: COLOR_GRAY_102, fontFamily: FONT_INTER.regular },
  cardAuthor:   { flexShrink: 1 },
  cardAuthorName: { fontSize: 12, fontFamily: FONT_INTER.semibold },
  cardFoot:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 2 },
  mediaRow:     { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 12 },
  // The Cars screen's mosaic: two columns, each card its photo's shape.
  mosaic:       { flexDirection: 'row', gap: 8, paddingHorizontal: 8, paddingTop: 10 },
  column:       { flex: 1 },

  sheet:         { maxHeight: '80%', borderTopLeftRadius: SHEET_RADIUS, borderTopRightRadius: SHEET_RADIUS, overflow: 'hidden' },
  sheetHeader:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1 },
  sheetTitle:    { fontSize: 17, fontFamily: FONT_INTER.bold },
  sheetHint:     { fontSize: 13, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4 },
  carPickRow:    { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  carPickThumb:  { width: 54, height: 40, borderRadius: 6 },
  carPickTitle:  { flex: 1, fontSize: 14, fontFamily: FONT_INTER.semibold },
  carCheck:      { width: 24, height: 24, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
