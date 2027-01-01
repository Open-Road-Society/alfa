import React, { useState, useRef, useCallback } from 'react';
import {
  View, StyleSheet, FlatList, ScrollView, TouchableOpacity, ActivityIndicator, Modal, Linking, Animated, useWindowDimensions,
} from 'react-native';
import { Text } from '../../theme/Text';
import { RESOURCE_CATEGORIES, DISCUSSION_CATEGORIES } from '../../constants/groupCategories';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from '../../components/ui/AppImage';
import { WebView } from 'react-native-webview';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft, ChevronDown, ChevronUp, X, Plus } from 'lucide-react-native';
import { formatDistanceToNow, format } from 'date-fns';
import {
  useGetGroupQuery,
  useGetGroupMembersQuery,
  useGetGroupDiscussionQuery,
  useGetGroupNewsQuery,
  useGetGroupResourcesQuery,
  useGetEventsQuery,
  useGetRallysQuery,
  useGetGroupCarsQuery,
  useGetRoutesQuery,
  useGetUserGarageQuery,
  useUpdateCarGroupMutation,
  useGetPostsQuery,
} from '../../api/apiService';
import MarketplaceBrowse from '../../components/marketplace/MarketplaceBrowse';
import { useAppSelector } from '../../store/store';
import UserByline from '../../components/members/UserByline';
import EmptyState from '../../components/ui/EmptyState';
import GroupItemDetailModal from '../../components/groups/GroupItemDetailModal';
import { useColors } from '../../hooks/useColors';
import { contrastText } from '../../hooks/useBrandColor';
import { CATEGORY_LABELS } from '../../components/ui/Badge';
import { categoryColor, pillTextColor } from '../../utils/categoryColor';
import GroupSettingsSheet from '../../components/groups/GroupSettingsSheet';
import GroupCreateSheet, { type CreateKind } from '../../components/groups/GroupCreateSheet';
import RecordRow from '../../components/social/RecordRow';
import GroupThread from '../../components/groups/GroupThread';
import { withAlpha } from '../../constants/colors';
import FollowButton from '../../components/social/FollowButton';
import { firstGalleryUrl, imageUrl, carHeroUrl } from '../../utils/image';
import { postThumb } from '../../utils/postMedia';
import { useRefetchOnFocus } from '../../hooks/useRefetchOnFocus';
import type { AppStackParamList } from '../../navigation/types';
import { stripHtml } from '../../utils/text';
import { Grain, RouteTrace, TextField, usePalette } from 'gandini';
import { formatDistance, curvinessLabel } from '../../utils/routeGeometry';
import { ss } from '../../styles/shared';
import { calendarDate } from '../../utils/calendarDate';
import { rallyDateRange, RALLY_DATE_TBA } from '../../utils/rally';
import { useRefreshControl } from '../../hooks/useRefreshControl';
import CarSummaryModal from '../../components/cars/CarSummaryModal';
import UserSummaryModal from '../../components/members/UserSummaryModal';
import GroupInviteModal from '../../components/groups/GroupInviteModal';
import { SummaryTouchable, type SummaryOrigin } from '../../components/ui/SummaryModal';
import { COMMON_RADIUS, PILL_RADIUS, COLOR_BLACK, COLOR_WHITE, GUTTER } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts'
import { isProGroup } from '../../components/groups/GroupCard';
import { useIsPro } from '../../hooks/useBrandColor';
import { useGridColumns } from '../../hooks/useGridColumns';

type AppNav = NativeStackNavigationProp<AppStackParamList>;
type ActiveTab = 'posts' | 'discussion' | 'news' | 'members' | 'cars' | 'events' | 'routes' | 'market' | 'resources';

const TABS: { key: ActiveTab; label: string }[] = [
  { key: 'posts',     label: 'Posts' },
  { key: 'discussion',     label: 'Discussion' },
  { key: 'news',      label: 'News' },
  { key: 'members',   label: 'Members' },
  { key: 'cars',      label: 'Cars' },
  { key: 'events',    label: 'Events' },
  { key: 'routes',    label: 'Routes' },
  { key: 'market',    label: 'Marketplace' },
  { key: 'resources', label: 'Resources' },
];

const TABBAR_SENTINEL = { _t: 'tabbar' } as const;

const RESOURCE_CAT_LABEL: Record<string, string> = RESOURCE_CATEGORIES.reduce(
  (acc, cat) => { acc[cat.key] = cat.label; return acc; }, {} as Record<string, string>
);

const NEWS_CATEGORIES: { key: string; label: string }[] = [
  { key: 'general',       label: 'General' },
  { key: 'meets',         label: 'Meets' },
  { key: 'announcements', label: 'Announcements' },
];

// Categorised tabs share one filter bar + sort-by-category behaviour.
// Posts carry the app-wide content categories rather than a group-specific set.
// The bar filters this down to what's actually present, so listing them all is
// safe — a category nobody used simply never appears.
const POST_CATEGORIES = Object.entries(CATEGORY_LABELS).map(([key, label]) => ({ key, label }));

const CATEGORY_LISTS: Record<string, { key: string; label: string }[]> = {
  posts: POST_CATEGORIES,
  discussion: DISCUSSION_CATEGORIES,
  news: NEWS_CATEGORIES,
  resources: RESOURCE_CATEGORIES,
};
const CATEGORIZED_TABS = ['posts', 'discussion', 'news', 'resources'];
/** Tabs whose rows are collected into a collapsible card per category. */
const GROUPED_TABS = ['discussion', 'resources'];
/** How far a category card is held off the screen edges, and its corner radius. */
const GROUP_INSET = 12;
const GROUP_RADIUS = 14;
/** Leading pad of the tab row — subtracted so a scrolled-to pill sits flush. */
const TAB_ROW_PAD = 12;
/**
 * Collapsing header metrics.
 *
 * The banner is a sibling *above* the list rather than its header row — the tab
 * bar has to stay stuck to the top, and a scrolled-away banner would take the
 * back button with it. So it collapses in place instead: the cover shrinks to a
 * band and the two lines of type fade out, leaving the back circle where it
 * already was. `HEADER_RATIO` is the `aspectRatio: 2 / .9` the full banner used,
 * as a plain multiplier on the screen width.
 */
const HEADER_RATIO = 0.45;
/** Height of the collapsed band, below the status bar: back circle + its pad. */
const HEADER_COMPACT = 56;
/** How far you scroll to take the header all the way down. */
const HEADER_COLLAPSE_DISTANCE = 130;
/**
 * Height of the two lines of type, so they can be animated to nothing without
 * being measured first. Both are `numberOfLines={1}` with an explicit
 * lineHeight, so this is exact rather than a guess: 6 of lead-in, 17 for the
 * group name, the 6 between them, and 32 for the section title.
 */
const HEADER_TITLES_H = 61;
/**
 * Extra slack left to the active pill's left, so the tail of the previous tab
 * stays visible — otherwise the row reads as if it starts at the active tab.
 */
const TAB_PEEK = 26;
/** Between a tablet's columns — the home feed's. */
const TABLET_GAP = 16;
/** `items` in runs of `n`, a run to a list row. */
const chunk = <T,>(items: T[], n: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / n) }, (_, i) => items.slice(i * n, (i + 1) * n));
const catList = (tab: string) => CATEGORY_LISTS[tab] ?? [];
const catLabel = (tab: string, key?: string) =>
  catList(tab).find((cat) => cat.key === (key ?? 'general'))?.label ?? key;
const catOrder = (tab: string, key?: string) => {
  const i = catList(tab).findIndex((cat) => cat.key === (key ?? 'general'));
  return i === -1 ? 999 : i;
};

// Extract a YouTube video id from common URL forms (watch, youtu.be, embed, shorts).
function youtubeId(url?: string): string | null {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

export default function GroupSectionScreen() {
  const route = useRoute<{ key: string; name: string; params: { groupId: string; groupTitle: string; initialTab: string } }>();
  const { groupId, groupTitle, initialTab } = route.params;
  const navigation = useNavigation<AppNav>();
  const c = useColors();
  const pal = usePalette();
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const { userInfo } = useAppSelector((s) => s.auth);
  /**
   * A tablet lays every tab out as a grid — 3 across upright, 4 on its side —
   * a list row to each run of cards, so the list still virtualises. A phone
   * keeps its one-per-row list, and its cars two to a row.
   */
  const cols = useGridColumns(1);
  const carCols = useGridColumns(2);
  const tablet = cols > 1;

  const [tab, setTab] = useState<ActiveTab>((initialTab as ActiveTab) ?? 'posts');
  /**
   * Every tab opened so far. Each keeps its list subscribed once it's been
   * seen, so going back to it is the cached list straight away — skipped the
   * moment you left, RTK dropped it and switching back meant a spinner and a
   * fetch again.
   */
  const [seen, setSeen] = useState<Set<string>>(() => new Set([(initialTab as string) ?? 'posts']));
  const unseen = (key: string) => !seen.has(key);
  const [search, setSearch] = useState('');
  const [showCarModal, setShowCarModal] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  // Which category a new item starts in — set when the plus is tapped on a
  // category header, left null for the banner's plus.
  const [createCategory, setCreateCategory] = useState<string | null>(null);
  // Empty means every category is open; collapsing is a per-visit choice.
  const [collapsedCats, setCollapsedCats] = useState<Record<string, boolean>>({});
  const [detailItem, setDetailItem] = useState<any>(null);
  const [catFilter, setCatFilter] = useState<string | null>(null);
  const listRef = useRef<FlatList>(null);

  // Drives the collapsing banner. Height is a layout property, so this one
  // can't ride the native driver — it's a single interpolation per frame on a
  // list that is already doing its own scrolling natively.
  const scrollY = useRef(new Animated.Value(0)).current;
  const onScroll = useRef(
    Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false }),
  ).current;
  // A car opens as a summary rather than a page push — see CarSummaryModal.
  const [carSummary, setCarSummary] = useState<{ carId: string; origin: SummaryOrigin | null } | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [userSummary, setUserSummary] = useState<{ userId: string; origin: SummaryOrigin | null } | null>(null);

  const { data: group } = useGetGroupQuery(groupId);
  const banner = firstGalleryUrl(group?.banners) ?? firstGalleryUrl(group?.gallery);
  const { data: members = [], refetch: refetchMembers } = useGetGroupMembersQuery(groupId);
  // The Members tab is read straight off this list, so it has to catch up with
  // anything settled elsewhere — an approved join request, say.
  useRefetchOnFocus(refetchMembers);
  const { data: garageData }   = useGetUserGarageQuery(undefined, { skip: !showCarModal });
  const [updateCarGroup, { isLoading: updatingCarGroup }] = useUpdateCarGroupMutation();

  const isMember = members.some((m) => m.user_id === userInfo?.user_id && m.status === 'active');
  // Active admins only. Without the status check an invited-but-not-joined
  // admin would see Settings before actually being in the group.
  const isAdmin  = members.some((m) => m.user_id === userInfo?.user_id && m.member_type === 'admin' && m.status === 'active');
  // In Pro Drivers any Pro member can post news (the server allows it too).
  const isProViewer = useIsPro();
  const canPostNews = isAdmin || (!!group && isProGroup(group) && isProViewer);

  // Lazy per-tab fetches
  const { data: postsData,     isFetching: postsFetching,     refetch: refetchPosts }     = useGetPostsQuery({ group_id: groupId, limit: 30 }, { skip: unseen('posts') });
  const { data: discussionData,     isFetching: discussionFetching,     refetch: refetchDiscussion }     = useGetGroupDiscussionQuery({ groupId }, { skip: unseen('discussion') });
  const { data: newsData,      isFetching: newsFetching,      refetch: refetchNews }      = useGetGroupNewsQuery({ groupId }, { skip: unseen('news') });
  const { data: resourcesData, isFetching: resourcesFetching, refetch: refetchResources } = useGetGroupResourcesQuery({ groupId }, { skip: unseen('resources') });
  const { data: eventsData,    isFetching: eventsFetching,    refetch: refetchEvents }    = useGetEventsQuery({ limit: 20, group_id: groupId }, { skip: unseen('events') });
  // The club rallys attached to this group lead its events.
  const { data: rallysData,    isFetching: rallysFetching,    refetch: refetchRallys }    = useGetRallysQuery({ group_id: groupId, limit: 20 }, { skip: unseen('events') });
  const { data: carsData,      isFetching: carsFetching,      refetch: refetchCars }      = useGetGroupCarsQuery(groupId, { skip: unseen('cars') });
  // Routes shared into this group — `group_ids` on the route, as on a post, plus
  // the earliest routes that were attached by a group tag. The API reads both.
  const { data: routesData,    isFetching: routesFetching,    refetch: refetchRoutes }    = useGetRoutesQuery({ group_id: groupId, sort: 'votes', limit: 30 }, { skip: unseen('routes') });
  // Market has no query here: the tab is MarketplaceBrowse, which reads the
  // listing collection (`/api/marketplace?group_id=…`) and owns its own
  // fetching, paging and pull-to-refresh.

  // Only the visible tab's query is running — refetching a skipped one throws,
  // so the pull refreshes the tab you're looking at and the members list the
  // header and Members tab both read.
  const refetchTab: Record<string, (() => unknown) | undefined> = {
    posts: refetchPosts, discussion: refetchDiscussion, news: refetchNews,
    resources: refetchResources, events: () => Promise.all([refetchEvents(), refetchRallys()]), cars: refetchCars,
    routes: refetchRoutes,
  };
  const refreshControl = useRefreshControl(() =>
    Promise.all([refetchMembers(), refetchTab[tab]?.()].filter(Boolean)));

  /**
   * Brings the active pill to the left edge of the tab row.
   *
   * Offsets come from each pill's own onLayout rather than being computed from
   * label widths — the pills size to their text, so measuring is the only way
   * to know. `layout.x` is relative to the content container, which is the
   * coordinate space scrollTo wants.
   */
  const tabScrollRef = useRef<ScrollView>(null);
  const tabOffsets = useRef<Record<string, number>>({});
  /**
   * Which tab the row was last laid out for.
   *
   * Two things lay the row out: the first paint, and crossing into or out of
   * the market tab, which swaps the body and takes the row with it. Both come
   * back scrolled to zero, so both need the active pill brought back — and an
   * ordinary switch, which doesn't re-lay-out, is handled by switchTab.
   */
  const laidOutFor = useRef<string | null>(null);

  const scrollTabIntoView = (key: string, animated = true) => {
    const x = tabOffsets.current[key];
    if (x == null) return;
    tabScrollRef.current?.scrollTo({ x: Math.max(0, x - TAB_ROW_PAD - TAB_PEEK), animated });
  };

  const onTabLayout = (key: string, x: number) => {
    tabOffsets.current[key] = x;
    // The tab a screen opens on can be anywhere in the row; bring it into view
    // once its position is known, without an animation on first paint.
    if (key === tab && laidOutFor.current !== tab) {
      laidOutFor.current = tab;
      scrollTabIntoView(key, false);
    }
  };

  const openCreateIn = (category: string | null) => {
    setCreateCategory(category);
    setCreateOpen(true);
  };

  const switchTab = (newTab: ActiveTab) => {
    setSeen((prev) => (prev.has(newTab) ? prev : new Set(prev).add(newTab)));
    setTab(newTab);
    scrollTabIntoView(newTab);
    setSearch('');
    setCatFilter(null);
    listRef.current?.scrollToIndex({ index: 0, animated: false });
  };

  const visibleTabs = [...TABS, ...(isAdmin ? [{ key: 'settings', label: 'Settings' }] : [])];

  // Market is absent on purpose — MarketplaceBrowse carries its own search box,
  // which searches the listing collection rather than the rows already loaded.
  const SEARCHABLE_TABS: ActiveTab[] = ['posts', 'discussion', 'members', 'cars', 'resources'];
  const showSearch = SEARCHABLE_TABS.includes(tab);

  /**
   * Which "new" the banner's plus offers, or null when the tab has none.
   *
   * News is admin-only — the server rejects it from anyone else, so offering
   * the form would just be a trip to an error.
   */
  const createKind: CreateKind | null =
    tab === 'posts' ? 'posts'
    : tab === 'discussion' ? 'discussion'
    : tab === 'resources' ? 'resources'
    : tab === 'news' && canPostNews ? 'news'
    : null;

  // ── Banner header ────────────────────────────────────────────────────────────
  // Mirrors the group home: the cover behind, the group named small, and the
  // section you're in as the page title.
  const sectionLabel = visibleTabs.find((t) => t.key === tab)?.label ?? '';

  // Full cover height, the collapsed band, and the things that move between
  // them. The band keeps the status bar clear so the back circle doesn't end
  // up under the clock.
  const headerFull = screenW * HEADER_RATIO;
  const headerMin = Math.min(insets.top + HEADER_COMPACT, headerFull);
  const collapse = (from: number, to: number, distance = HEADER_COLLAPSE_DISTANCE) =>
    scrollY.interpolate({ inputRange: [0, distance], outputRange: [from, to], extrapolate: 'clamp' });

  const headerHeight  = collapse(headerFull, headerMin);
  const titlesHeight  = collapse(HEADER_TITLES_H, 0);
  // Gone before the band has finished closing — type still fading while it is
  // being clipped reads as a glitch rather than a collapse.
  const titlesOpacity = collapse(1, 0, HEADER_COLLAPSE_DISTANCE * 0.6);

  const compactHeader = (
    <Animated.View style={[styles.headerWrap, { height: headerHeight }]}>
      {banner
        ? <Image source={{ uri: banner }} style={StyleSheet.absoluteFill} contentFit="cover" />
        : <View style={[StyleSheet.absoluteFill, { backgroundColor: c.primaryAlt }]} />}
      {/* Wash + fade to the card colour the tab bar sits on, so the image
          resolves into the chrome instead of stopping at a hard edge. */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(c.card, 0.22) }]} pointerEvents="none" />
      <Grain />
      {/* Darkens under the status bar so the clock and indicators stay legible
          over a bright cover. */}
      <LinearGradient
        // White on the light theme, as the other banners.
        colors={pal.name === 'light' ? ['rgba(255,255,255,0.5)', 'rgba(255,255,255,0)'] : ['rgba(0,0,0,0.5)', 'rgba(0,0,0,0)']}
        style={styles.headerTopScrim}
        pointerEvents="none"
      />
      <LinearGradient
        colors={[withAlpha(c.card, 0), withAlpha(c.card, 0.8), c.card]}
        locations={[0, 0.55, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={styles.headerContent}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={[styles.backCircle, { backgroundColor: withAlpha(c.card, 0.6), borderColor: c.borderDark }]}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Back to group home"
        >
          <ChevronLeft size={22} color={c.fg} />
        </TouchableOpacity>
        {/* The back circle stays put; the name and the section close up. */}
        <Animated.View style={[styles.headerTitles, { height: titlesHeight, opacity: titlesOpacity }]}>
          <Text style={[styles.groupName, { color: c.grey }]} numberOfLines={1}>{groupTitle}</Text>
          <Text style={[styles.sectionTitle, { color: c.fg }]} numberOfLines={1}>{sectionLabel}</Text>
        </Animated.View>
      </View>

      {/* Creates whatever section you're in. Hidden on the tabs that have no
          "new" of their own — members, cars, events and routes are all
          composed elsewhere. Market has one, but it isn't a group post: it
          opens the listing form with this group already picked. */}
      {(createKind || tab === 'market') && (
        <TouchableOpacity
          style={[styles.bannerAddBtn, { backgroundColor: c.pro }]}
          onPress={() => (tab === 'market'
            ? (navigation as any).navigate('ListingCreate', { groupId })
            : openCreateIn(null))}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={tab === 'market' ? `New listing in ${groupTitle}` : `New ${sectionLabel}`}
        >
          <Plus size={22} color={COLOR_BLACK} strokeWidth={3} />
        </TouchableOpacity>
      )}
    </Animated.View>
  );

  let rawItems: any[] = [];
  switch (tab) {
    case 'posts':     rawItems = postsData?.entries ?? [];     break;
    case 'discussion':     rawItems = discussionData?.entries ?? [];     break;
    case 'news':      rawItems = newsData?.entries ?? [];      break;
    case 'resources': rawItems = resourcesData?.entries ?? []; break;
    // Rallys first, marked so the renderer knows them from the group's own events.
    case 'events':    rawItems = [
      ...(rallysData?.entries ?? []).map((r) => ({ ...r, _rally: true })),
      ...(eventsData?.entries ?? []),
    ]; break;
    case 'cars':      rawItems = carsData?.entries ?? [];      break;
    case 'routes':    rawItems = routesData?.entries ?? [];    break;
    // 'market' has no rows here — MarketplaceBrowse renders that tab whole.
    // Admins lead; everyone else keeps the order the server sent. Matches the
    // roster pane on the group home.
    case 'members':
      rawItems = members
        .filter((m) => m.status === 'active')
        .sort((a, b) => (a.member_type === 'admin' ? 0 : 1) - (b.member_type === 'admin' ? 0 : 1));
      break;
  }

  // Computed up here rather than beside the list: the category bar lives inside
  // the tab bar now, so its inputs have to exist before that element is built.
  const showCatFilters = CATEGORIZED_TABS.includes(tab) && (rawItems.length > 0 || !!catFilter);
  const presentCats = new Set(rawItems.map((r: any) => r.category ?? 'general'));

  // ── Tab bar ──────────────────────────────────────────────────────────────────
  const tabBar = (
    <View style={{ backgroundColor: c.card, borderBottomWidth: 1, borderBottomColor: c.border }}>
      <ScrollView
        ref={tabScrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabRow}
      >
        {visibleTabs.map((t) => {
          if (t.key === 'settings') {
            return (
              <TouchableOpacity
                key="settings"
                style={[styles.tabPill, { borderColor: c.borderDark }]}
                onPress={() => setSettingsOpen(true)}
                onLayout={(e) => onTabLayout('settings', e.nativeEvent.layout.x)}
              >
                <Text style={[styles.tabPillText, { color: c.grey }]}>Settings</Text>
              </TouchableOpacity>
            );
          }
          const isActive = tab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              style={[
                styles.tabPill,
                { borderColor: c.borderDark },
                isActive && { backgroundColor: c.primaryAlt, borderColor: c.primaryAlt },
              ]}
              onPress={() => switchTab(t.key as ActiveTab)}
              onLayout={(e) => onTabLayout(t.key, e.nativeEvent.layout.x)}
            >
              <Text style={[styles.tabPillText, { color: isActive ? contrastText(c.primaryAlt) : c.grey }]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Category filter — under the tabs, above the search, so the narrowing
          reads top-down: section → category → text. */}
      {showCatFilters && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={[styles.filterBar, { borderTopColor: c.borderDark }]}
          contentContainerStyle={styles.filterRow}
        >
          <TouchableOpacity
            style={[
              styles.filterChip,
              { borderColor: c.borderDark, backgroundColor: c.secondary },
              !catFilter && { backgroundColor: c.primaryAlt, borderColor: c.primaryAlt },
            ]}
            onPress={() => setCatFilter(null)}
          >
            <Text style={[styles.filterChipText, { color: !catFilter ? contrastText(c.primaryAlt) : c.fg }]}>All</Text>
          </TouchableOpacity>
          {catList(tab).filter((cat) => presentCats.has(cat.key) || catFilter === cat.key).map((cat) => {
            const active = catFilter === cat.key;
            const tint = categoryColor(cat.key);
            return (
              <TouchableOpacity
                key={cat.key}
                style={[
                  styles.filterChip,
                  { borderColor: c.borderDark, backgroundColor: c.secondary },
                  active && { backgroundColor: tint, borderColor: tint },
                ]}
                onPress={() => setCatFilter(cat.key)}
              >
                <Text style={[styles.filterChipText, { color: active ? pillTextColor(tint) : c.fg }]}>
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {showSearch && (
        <View style={[styles.searchWrap, { borderTopColor: c.border }]}>
          <TextField
            icon="search"
            value={search}
            onChange={setSearch}
            a11yLabel={`Search ${tab}`}
            placeholder={`Search ${tab}…`}
            keyboard="search"
            clearable
            autoCapitalize="none"
            autoCorrect={false}
            returnKey="search"
          />
        </View>
      )}
    </View>
  );

  // ── Render items ─────────────────────────────────────────────────────────────
  // `cell`: drawn as one card of a tablet's grid row rather than a full-width row.
  const renderRow = (item: any, cell = false): React.ReactElement | null => {
    if (item._t === 'tabbar') return tabBar;
    // A tablet's run of cards: each in an equal-width cell, the short last
    // run padded with empty ones so its cards stay the width of the rest.
    // In a category's card the run sits on the card's ground, as a phone's
    // rows do, and the last run rounds off its bottom.
    if (item.row) return (
      <View style={[
        styles.gridRow,
        item.grouped && [styles.groupedGridRow, { backgroundColor: c.secondary }],
        item.grouped && item.isLast && styles.groupedRowLast,
      ]}>
        {(item.row as any[]).map((d, i) => (
          <View key={d.internal_id ?? d.user_id ?? i} style={styles.gridCell}>
            {renderRow({ _tab: item._tab, data: d }, true)}
          </View>
        ))}
        {Array.from({ length: cols - item.row.length }, (_, i) => <View key={`fill-${i}`} style={styles.gridCell} />)}
      </View>
    );
    if (item._t === 'catHeader') return (
      <View style={[
        styles.catHeader,
        tablet && styles.catHeaderTablet,
        { backgroundColor: c.secondary },
        // Collapsed, no rows follow to close the card off.
        item.collapsed && styles.catHeaderClosed,
      ]}>
        <Text style={[styles.catHeaderText, { color: c.fg }]}>{catLabel(item.tab, item.category)}</Text>
        <View style={[styles.catCount, { backgroundColor: c.borderDark }]}>
          <Text style={[styles.catCountText, { color: c.fg }]}>{item.count}</Text>
        </View>
        <View style={ss.fill} />
        <TouchableOpacity
          onPress={() => openCreateIn(item.category)}
          hitSlop={10}
          style={[styles.catAdd, { borderColor: c.pro }]}
          accessibilityRole="button"
          accessibilityLabel={`New post in ${catLabel(item.tab, item.category)}`}
        >
          <Plus size={14} color={c.pro} strokeWidth={3} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setCollapsedCats((prev) => ({ ...prev, [item.category]: !prev[item.category] }))}
          hitSlop={10}
          style={styles.catCaret}
          accessibilityRole="button"
          accessibilityLabel={`${item.collapsed ? 'Expand' : 'Collapse'} ${catLabel(item.tab, item.category)}`}
        >
          {/* Two icons rather than one rotated by a transform — a transformed
              SVG reserves its space but draws nothing. */}
          {item.collapsed
            ? <ChevronDown size={16} color={c.grey} />
            : <ChevronUp size={16} color={c.grey} />}
        </TouchableOpacity>
      </View>
    );
    if (item._t === 'carsCta') return (
      <TouchableOpacity style={[styles.carsCta, { backgroundColor: c.card, borderColor: c.primaryAlt }]} onPress={() => setShowCarModal(true)} activeOpacity={0.8}>
        <Text style={[styles.carsCtaText, { color: c.primaryAlt }]}>Add your car(s) to this group</Text>
      </TouchableOpacity>
    );
    if (item._t === 'membersCta') return (
      <TouchableOpacity
        style={[styles.carsCta, { backgroundColor: c.card, borderColor: c.primaryAlt }]}
        onPress={() => setInviteOpen(true)}
        activeOpacity={0.8}
      >
        <Text style={[styles.carsCtaText, { color: c.primaryAlt }]}>Invite someone to this group</Text>
      </TouchableOpacity>
    );
    if (item._tab === 'loading') return <ActivityIndicator size="large" color={c.primaryAlt} style={styles.loader} />;
    if (item._tab === 'empty')   return <EmptyState title={`No ${tab} yet`} />;

    const d = item.data;

    if (item._tab === 'posts') {
      // Photo or video poster — a video post otherwise drew as text only.
      const hero = postThumb(d);
      const user = d.user ?? d.user_objectid;
      const timeAgo = d.created_at ? formatDistanceToNow(new Date(d.created_at), { addSuffix: true }) : '';
      return (
        // The same row a car's Records pane uses. The author rides in the meta
        // line, since who posted matters more here than on your own car.
        // In a grid cell, a card of its own: the row's rule becomes its outline.
        <View style={[{ backgroundColor: c.card }, cell && [styles.cellCard, { borderColor: c.borderDark, borderBottomColor: c.borderDark }]]}>
          <RecordRow
            title={d.title ?? (d.body ? stripHtml(d.body) : null)}
            imageUri={hero.url}
            isVideo={hero.isVideo}
            meta={[user?.username ? `@${user.username}` : null, timeAgo].filter(Boolean).join(' · ')}
            avatarUser={user ?? null}
            category={d.category}
            border={cell ? 'transparent' : undefined}
            onPress={() => (navigation as any).navigate('PostDetailModal', { postId: d.internal_id })}
          />
        </View>
      );
    }

    // Discussion, news and resources: gandini's ThreadRow (GroupThread) —
    // thumbnail, title and two lines, who and when, and the like / comment
    // rail. Discussion and resources sit in their category's card (the header
    // above names it); news, ungrouped, says its category on the row.
    if (item._tab === 'discussion' || item._tab === 'news' || item._tab === 'resources') {
      const kind = item._tab === 'resources' ? 'resource' : item._tab;
      const grouped = item._tab !== 'news';
      // ThreadRow is a card already; in a grid cell the row around it (and
      // the category card's ground) is the grid row's job.
      if (cell) return (
        <GroupThread
          kind={kind}
          item={d}
          badge={grouped || !d.category ? null : { label: catLabel('news', d.category) ?? d.category, bg: COLOR_BLACK, fg: COLOR_WHITE }}
          onPress={() => setDetailItem({ _kind: kind, data: d })}
        />
      );
      return (
        <View
          style={[
            grouped ? styles.groupedThread : styles.newsThread,
            grouped && { backgroundColor: c.secondary },
            grouped && item.isLast && styles.groupedRowLast,
          ]}
        >
          <GroupThread
            kind={kind}
            item={d}
            badge={grouped || !d.category ? null : { label: catLabel('news', d.category) ?? d.category, bg: COLOR_BLACK, fg: COLOR_WHITE }}
            onPress={() => setDetailItem({ _kind: kind, data: d })}
          />
        </View>
      );
    }

    if (item._tab === 'routes') {
      const stats = d.stats;
      return (
        <TouchableOpacity
          style={[ss.listRow, { backgroundColor: c.card, borderBottomColor: c.border }, cell && [styles.cellCard, { borderColor: c.borderDark, borderBottomColor: c.borderDark }]]}
          onPress={() => (navigation as any).navigate('RouteDetailModal', { routeId: d.internal_id })}
          activeOpacity={0.8}
        >
          <View style={[styles.rowThumb, styles.rowThumbTrace]}><RouteTrace polyline={d.polyline} speeds={d.speed_profile} color={c.primaryAlt} size={52} /></View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, { color: c.fg }]} numberOfLines={2}>{d.title || 'Untitled route'}</Text>
            {stats && (
              <Text style={[styles.metaText, { color: c.grey }]}>
                {formatDistance(stats.distance_meters)} · {curvinessLabel(stats.curviness)} · score {d.vote_count ?? 0}
                {d.like_count ? ` · ${d.like_count} ${d.like_count === 1 ? 'like' : 'likes'}` : ''}
                {d.comment_count ? ` · ${d.comment_count} ${d.comment_count === 1 ? 'comment' : 'comments'}` : ''}
              </Text>
            )}
          </View>
        </TouchableOpacity>
      );
    }

    if (item._tab === 'events' && d._rally) {
      const hero = d.hero_image ? imageUrl(d.hero_image) : firstGalleryUrl(d.gallery);
      return (
        <TouchableOpacity
          style={[ss.listRow, { backgroundColor: c.card, borderBottomColor: c.border }, cell && [styles.cellCard, { borderColor: c.borderDark, borderBottomColor: c.borderDark }]]}
          onPress={() => (navigation as any).navigate('RallyDetailModal', { rallyId: d.internal_id })}
          activeOpacity={0.8}
        >
          {hero
            ? <Image source={{ uri: hero }} style={styles.rowThumb} contentFit="cover" />
            : <View style={[styles.rowThumb, { backgroundColor: c.segment }]} />}
          <View style={{ flex: 1 }}>
            <Text style={[styles.rallyTag, { color: c.primaryAlt }]}>ORS RALLY</Text>
            <Text style={[styles.rowTitle, { color: c.fg }]} numberOfLines={2}>{d.title}</Text>
            <Text style={[styles.metaText, { color: c.grey }]}>{rallyDateRange(d) ?? RALLY_DATE_TBA}</Text>
          </View>
        </TouchableOpacity>
      );
    }

    if (item._tab === 'events') {
      const hero = firstGalleryUrl(d.gallery);
      const eventDay = calendarDate(d.event_date);
      const date = eventDay ? format(eventDay, 'MMM d, yyyy') : null;
      return (
        <TouchableOpacity style={[ss.listRow, { backgroundColor: c.card, borderBottomColor: c.border }, cell && [styles.cellCard, { borderColor: c.borderDark, borderBottomColor: c.borderDark }]]} onPress={() => (navigation as any).navigate('EventDetailModal', { eventId: d.internal_id })} activeOpacity={0.8}>
          {hero ? <Image source={{ uri: hero }} style={styles.rowThumb} contentFit="cover" /> : <View style={[styles.rowThumb, { backgroundColor: c.segment }]} />}
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, { color: c.fg }]} numberOfLines={2}>{d.title}</Text>
            {date && <Text style={[styles.metaText, { color: c.grey }]}>{date}</Text>}
          </View>
        </TouchableOpacity>
      );
    }

    // Cars come through paired — a grid rather than a list, because a car is
    // mostly its photo and a 72px thumbnail is not a photo. A tablet's runs
    // are its column count, on the tablet grid's gap and edges.
    if (item._tab === 'cars') {
      return (
        <View style={[styles.carGridRow, tablet && styles.carGridRowTablet]}>
          {(item.pair as any[]).map((car) => {
            const hero = carHeroUrl(car);
            return (
              <SummaryTouchable
                key={car.internal_id}
                style={[styles.carGridCard, { backgroundColor: c.card, borderColor: c.borderDark }]}
                onPress={(origin) => setCarSummary({ carId: car.internal_id, origin })}
              >
                {hero
                  ? <Image source={{ uri: hero }} style={styles.carGridImage} contentFit="cover" />
                  : <View style={[styles.carGridImage, { backgroundColor: c.segment }]} />}
                <View style={styles.carGridInfo}>
                  <Text style={[styles.rowTitle, { color: c.fg }]} numberOfLines={1}>
                    {car.title || [car.year, car.make, car.model].filter(Boolean).join(' ')}
                  </Text>
                  {car.user && (
                    <Text style={[styles.metaText, { color: c.grey }]} numberOfLines={1}>
                      @{car.user.username}
                    </Text>
                  )}
                </View>
              </SummaryTouchable>
            );
          })}
          {/* Keeps a short last run at the others' width instead of letting it stretch. */}
          {Array.from({ length: carCols - item.pair.length }, (_, i) => <View key={`fill-${i}`} style={styles.carGridSpacer} />)}
        </View>
      );
    }

    if (item._tab === 'members') {
      const isMe = d.user_id === userInfo?.user_id;
      return (
        // The row opens the member's summary; the follow button stays as an
        // inline shortcut. Matches the roster pane on the group home.
        <UserByline
          user={d.user}
          size={42}
          gap={12}
          fallback=""
          fill
          nameStyle={styles.rowTitle}
          sub={d.member_type === 'admin' ? (
            <View style={[styles.adminBadge, styles.memberBadge, { backgroundColor: c.primaryAlt }]}>
              <Text style={styles.adminText}>Admin</Text>
            </View>
          ) : null}
          style={[styles.itemCard, cell && styles.itemCardCell, { backgroundColor: c.card, borderColor: c.borderDark }]}
          onPress={(origin) => setUserSummary({ userId: d.user_id, origin })}
        >
          {!isMe && d.user?.username ? <FollowButton username={d.user.username} /> : null}
        </UserByline>
      );
    }

    return null;
  };
  // `userInfo` matters now that member rows hide the follow button for you.
  // The column counts, because a turn of a tablet re-deals the rows.
  const renderItem = useCallback(({ item }: { item: any }) => renderRow(item),
    [tab, c, navigation, groupId, isMember, showCarModal, userInfo?.user_id, cols, carCols]);

  // ── Build flat list data ─────────────────────────────────────────────────────
  const isFetchingTab = (
    (tab === 'posts' && postsFetching) ||
    (tab === 'discussion' && discussionFetching) ||
    (tab === 'news' && newsFetching) ||
    (tab === 'resources' && resourcesFetching) ||
    (tab === 'events' && (eventsFetching || rallysFetching)) ||
    (tab === 'cars' && carsFetching) ||
    (tab === 'routes' && routesFetching)
  );

  const q = search.trim().toLowerCase();
  const filteredItems = q ? rawItems.filter((item) => {
    const user = item.user ?? item.user_objectid;
    switch (tab) {
      case 'posts': return item.title?.toLowerCase().includes(q) || item.body?.toLowerCase().includes(q) || user?.username?.toLowerCase().includes(q);
      case 'discussion': return item.title?.toLowerCase().includes(q) || item.body?.toLowerCase().includes(q) || item.user?.username?.toLowerCase().includes(q);
      case 'members': return item.user?.username?.toLowerCase().includes(q);
      case 'cars': return item.make?.toLowerCase().includes(q) || item.model?.toLowerCase().includes(q) || String(item.year ?? '').includes(q) || item.user?.username?.toLowerCase().includes(q);
      case 'resources': return item.title?.toLowerCase().includes(q) || item.body?.toLowerCase().includes(q);
      default: return true;
    }
  }) : rawItems;

  // Discussion / News / Resources: filter by category, then sort by category order (newest first within).
  let processedItems = filteredItems;
  if (CATEGORIZED_TABS.includes(tab)) {
    if (catFilter) {
      processedItems = processedItems.filter((r) => (r.category ?? 'general') === catFilter);
    }
    /**
     * Category order only where the rows are drawn as a card per category —
     * discussion and resources — because there the cards have to come out in
     * the order the filter bar lists them. Posts and news are one plain list,
     * and sorting that by category first made it read as shuffled: last week's
     * "show" post sat above this morning's "misc" one. A plain list is a
     * timeline, newest first; the category bar still filters it.
     */
    const byCategoryFirst = GROUPED_TABS.includes(tab);
    processedItems = [...processedItems].sort((a, b) => {
      if (byCategoryFirst) {
        const ao = catOrder(tab, a.category);
        const bo = catOrder(tab, b.category);
        if (ao !== bo) return ao - bo;
      }
      return new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime();
    });
  }

  /**
   * Discussion rows, grouped into a card per category — the same shape a car's
   * to-do list uses: a header that caps the group, its rows beneath, and the
   * last one rounding off the bottom.
   *
   * A Map keyed by category preserves the sort order established above, so the
   * cards come out in the order the filter bar lists them.
   */
  const taggedItems = GROUPED_TABS.includes(tab)
    ? (() => {
        const byCat = new Map<string, any[]>();
        processedItems.forEach((item) => {
          const cat = item.category ?? 'general';
          byCat.set(cat, [...(byCat.get(cat) ?? []), item]);
        });
        const rows: any[] = [];
        byCat.forEach((items, cat) => {
          const collapsed = !!collapsedCats[cat];
          rows.push({ _t: 'catHeader', tab, category: cat, count: items.length, collapsed });
          if (collapsed) return;
          // A tablet: the category's items in runs across its card.
          if (tablet) {
            const runs = chunk(items, cols);
            runs.forEach((run, i) => rows.push({ _tab: tab, row: run, grouped: true, isLast: i === runs.length - 1 }));
            return;
          }
          items.forEach((item, i) => rows.push({ _tab: tab, data: item, isLast: i === items.length - 1 }));
        });
        return rows;
      })()
    : tab === 'cars'
      ? chunk(processedItems, carCols).map((pair) => ({ _tab: 'cars', pair }))
      : tablet
        ? chunk(processedItems, cols).map((row) => ({ _tab: tab, row }))
        : processedItems.map((item) => ({ _tab: tab, data: item }));

  /**
   * The open detail, read back off the list rather than the row that was tapped.
   *
   * The row is a snapshot, so an edit or a vote made in the detail would
   * otherwise not show there until it was closed and reopened — the list
   * refetches on invalidation, and this picks that up.
   */
  const detailTab = detailItem?._kind === 'resource' ? 'resources' : detailItem?._kind;
  const detailData = detailItem
    ? rawItems.find((r: any) => r.internal_id === detailItem.data?.internal_id) ?? detailItem.data
    : null;

  // The spinner only while there's nothing yet — a seen tab refetching in the
  // background keeps its rows rather than blanking to a spinner.
  const contentItems: any[] = taggedItems.length > 0 ? taggedItems : isFetchingTab ? [{ _tab: 'loading' }] : [{ _tab: 'empty' }];
  const carsCta = (tab === 'cars' && isMember) ? [{ _t: 'carsCta' }] : [];
  // Admins can approve people who ask; this is how they ask someone.
  const membersCta = (tab === 'members' && (isMember || isAdmin)) ? [{ _t: 'membersCta' }] : [];
  const flatData: any[] = [TABBAR_SENTINEL, ...carsCta, ...membersCta, ...contentItems];

  const keyExtractor = (item: any, i: number) => {
    if (item._t === 'tabbar') return '__tabbar';
    if (item._t === 'catHeader') return `__cat-${item.category}`;
    if (item._t === 'resourceFilters') return '__resourceFilters';
    if (item._t === 'carsCta') return '__carsCta';
    if (item._t === 'membersCta') return '__membersCta';
    if (item._tab === 'loading') return '__loading';
    if (item._tab === 'empty') return '__empty';
    if (item.pair) return `pair-${item.pair[0]?.internal_id ?? i}`;
    if (item.row) return `row-${item.row[0]?.internal_id ?? item.row[0]?.user_id ?? i}`;
    return item.data?.internal_id ?? item.data?.user_id ?? String(i);
  };

  // Content is gated to active members — pending/non-members see a prompt.
  if (!isMember) {
    return (
      <SafeAreaView style={ss.fill} edges={['top', 'bottom']}>
        {compactHeader}
        <View style={styles.gate}>
          <EmptyState
            title="Members only"
            message={isAdmin ? undefined : 'Join this group and get approved to see its content.'}
          />
        </View>
      </SafeAreaView>
    );
  }

  // Bottom edge only — the banner runs under the status bar, and the header
  // content pads itself past the top inset.
  return (
    <SafeAreaView style={ss.fill} edges={['bottom']}>
      {compactHeader}
      {/* The market tab is the marketplace itself, scoped to this group — the
          same component the Marketplace tab renders, so the two can't drift.
          It brings its own list, so the tab bar is drawn above it rather than
          as the sticky first row; sticking immediately, that looks the same. */}
      {tab === 'market' ? (
        <View style={ss.fill}>
          {tabBar}
          <MarketplaceBrowse
            groupId={groupId}
            onScroll={onScroll}
            // The group page's own ground, not the marketplace tab's.
            ground={pal.page}
            cardBackground={pal.card}
            style={ss.fill}
            contentContainerStyle={styles.list}
          />
        </View>
      ) : (
        <Animated.FlatList
          keyboardShouldPersistTaps="handled"
          refreshControl={refreshControl}
          ref={listRef}
          data={flatData}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          stickyHeaderIndices={[0]}
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          // Without a flex the list sizes to its content and overflows the
          // banner-plus-list column, so the tail is clipped rather than scrollable.
          style={ss.fill}
          contentContainerStyle={styles.list}
          onScrollToIndexFailed={() => {}}
        />
      )}

      {/* Add cars to group modal */}
      <Modal visible={showCarModal} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowCarModal(false)}>
        <SafeAreaView style={[ss.fill, { backgroundColor: pal.page }]} edges={['top', 'bottom']}>
          <View style={[styles.modalHeader, { borderBottomColor: c.border }]}>
            <Text style={[styles.modalTitle, { color: c.fg }]}>Your Cars</Text>
            <TouchableOpacity onPress={() => setShowCarModal(false)} hitSlop={10}>
              <Text style={[styles.modalDone, { color: c.primaryAlt }]}>Done</Text>
            </TouchableOpacity>
          </View>
          <Text style={[styles.modalSub, { color: c.grey }]}>Toggle a car to add or remove it from this group.</Text>
          <FlatList
            keyboardShouldPersistTaps="handled"
            data={garageData?.entries ?? []}
            keyExtractor={(item) => item.internal_id}
            contentContainerStyle={{ paddingBottom: 40 }}
            ListEmptyComponent={<EmptyState title="No cars in your garage" message="Add a car first." />}
            renderItem={({ item: car }) => {
              const inGroup = car.group_id === groupId;
              const hero = carHeroUrl(car);
              return (
                <TouchableOpacity style={[ss.listRow, { backgroundColor: c.card, borderBottomColor: c.border }]} onPress={async () => { await updateCarGroup({ carId: car.internal_id, groupId: inGroup ? null : groupId }); }} disabled={updatingCarGroup} activeOpacity={0.8}>
                  {hero ? <Image source={{ uri: hero }} style={styles.rowThumb} contentFit="cover" /> : <View style={[styles.rowThumb, { backgroundColor: c.segment }]} />}
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowTitle, { color: c.fg }]} numberOfLines={1}>{car.title || [car.year, car.make, car.model].filter(Boolean).join(' ')}</Text>
                  </View>
                  <View style={[styles.toggleDot, { borderColor: c.border }, inGroup && { backgroundColor: c.primaryAlt }]}>
                    {inGroup && <View style={styles.toggleCheck} />}
                  </View>
                </TouchableOpacity>
              );
            }}
          />
        </SafeAreaView>
      </Modal>

      {/* ── Discussion / News / Resource detail ── */}
      <GroupItemDetailModal
        visible={!!detailItem}
        item={detailData}
        kind={detailItem?._kind ?? null}
        categoryLabel={detailItem ? catLabel(detailTab, detailData?.category) : null}
        categories={detailItem ? catList(detailTab) : []}
        groupTitle={group?.title ?? groupTitle}
        onClose={() => setDetailItem(null)}
      />

      <GroupSettingsSheet
        groupId={groupId}
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        // Every screen in this stack is a view of the group that just stopped
        // existing, so popping one would only land on another of them.
        onDeleted={() => navigation.popToTop()}
      />

      {createKind && (
        <GroupCreateSheet
          kind={createKind}
          groupId={groupId}
          groupTitle={groupTitle}
          categories={catList(createKind)}
          initialCategory={createCategory ?? undefined}
          visible={createOpen}
          onClose={() => setCreateOpen(false)}
        />
      )}

      <CarSummaryModal
        carId={carSummary?.carId ?? null}
        origin={carSummary?.origin}
        onClose={() => setCarSummary(null)}
      />

      <UserSummaryModal
        userId={userSummary?.userId ?? null}
        origin={userSummary?.origin}
        onClose={() => setUserSummary(null)}
      />

      <GroupInviteModal
        groupId={groupId}
        groupTitle={group?.title ?? groupTitle}
        visible={inviteOpen}
        onClose={() => setInviteOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // flexGrow so an empty or short section still fills the screen rather than
  // leaving the page background showing under it.
  list:           { flexGrow: 1, paddingBottom: 40 },
  gate:           { flex: 1, alignItems: 'center', justifyContent: 'center' },

  // Shorter than the group home's cover — this is a section header, and the
  // tab row has to stay reachable without scrolling.
  // Taller than the visible band suggests: it starts under the status bar now,
  // so the inset eats the top of it.
  // Height is set inline and animated — see `headerHeight`. Clipped, because
  // the type inside is taller than the collapsed band.
  headerWrap:     { width: '100%', justifyContent: 'flex-end', overflow: 'hidden' },
  headerTopScrim: { position: 'absolute', top: 0, left: 0, right: 0, height: '40%' },
  bannerAddBtn:   {
    position: 'absolute', right: 16, bottom: 12,
    width: 44, height: 44, borderRadius: COMMON_RADIUS,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: COLOR_BLACK, shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35, shadowRadius: 6, elevation: 6,
  },
  headerContent:  { paddingHorizontal: 16, paddingBottom: 12, alignItems: 'flex-start' },
  // The lead-in pad lives inside the animated box so it closes up with it,
  // rather than as a row gap that would survive the collapse.
  headerTitles:   { alignSelf: 'stretch', paddingTop: 6, gap: 6, overflow: 'hidden' },
  backCircle:     {
    width: 36, height: 36, borderRadius: 18, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 2,
  },
  // Explicit lineHeights: HEADER_TITLES_H is derived from them, so a font that
  // measured differently would leave the box short or slack.
  groupName:      { fontSize: 13, lineHeight: 17, fontFamily: FONT_INTER.bold, letterSpacing: 0.3 },
  sectionTitle:   { fontSize: 26, lineHeight: 32, fontFamily: FONT_INTER.bold, letterSpacing: -0.4 },

  tabRow:         { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
  tabPill:        { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  tabPillText:    { fontSize: 13, fontFamily: FONT_INTER.bold },

  // Under the name, at its own width rather than the column's.
  memberBadge:    { alignSelf: 'flex-start', marginTop: 3 },

  // A card per category, the same shape a car's to-do list uses: lighter cap,
  // rows beneath, inset from both edges so the group reads as one object.
  catHeader:      {
    flexDirection: 'row', alignItems: 'center', gap: 9,
    paddingHorizontal: 14, paddingVertical: 10,
    marginTop: 16, marginHorizontal: GROUP_INSET,
    borderTopLeftRadius: GROUP_RADIUS, borderTopRightRadius: GROUP_RADIUS,
  },
  // A tablet's category card spans the grid, so it sits on the screen's gutter.
  catHeaderTablet:{ marginHorizontal: GUTTER },
  catHeaderClosed:{ borderBottomLeftRadius: GROUP_RADIUS, borderBottomRightRadius: GROUP_RADIUS },
  catHeaderText:  { fontSize: 15, fontFamily: FONT_INTER.semibold, letterSpacing: 0.1 },
  catCount:       {
    minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 5,
    alignItems: 'center', justifyContent: 'center',
  },
  catCountText:   { fontSize: 11, fontFamily: FONT_INTER.extrabold },
  catAdd:         {
    width: 22, height: 22, borderRadius: COMMON_RADIUS, borderWidth: 1.5,
    alignItems: 'center', justifyContent: 'center',
  },
  catCaret:       { padding: 2 },

  groupedRow:     { paddingHorizontal: 14, paddingVertical: 12, gap: 5, marginHorizontal: GROUP_INSET },
  // A ThreadRow inside its category's card: the card's ground round it.
  groupedThread:  { marginHorizontal: GROUP_INSET, paddingHorizontal: 8, paddingBottom: 8 },
  newsThread:     { marginHorizontal: 12, marginTop: 12 },
  groupedRowLast: { borderBottomLeftRadius: GROUP_RADIUS, borderBottomRightRadius: GROUP_RADIUS },

  // A tablet's grid: a run of equal cells across the screen's gutter.
  gridRow:        { flexDirection: 'row', gap: TABLET_GAP, paddingHorizontal: GUTTER, marginTop: TABLET_GAP },
  gridCell:       { flex: 1, minWidth: 0 },
  // A run inside a category's card: on its ground, the card's edges rather
  // than the screen's, and no space above — the header or the run before closes it.
  groupedGridRow: { marginTop: 0, marginHorizontal: GUTTER, paddingHorizontal: TABLET_GAP, paddingBottom: TABLET_GAP },
  // A full-width list row as one card of the grid: outlined and rounded, and
  // as tall as the tallest in its run.
  cellCard:       {
    flexGrow: 1, overflow: 'hidden', borderRadius: COMMON_RADIUS,
    borderWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth,
  },


  searchWrap:     { paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },

  loader:         { marginVertical: 40 },

  rowTitle:       { fontSize: 15, fontFamily: FONT_INTER.bold, marginBottom: 3 },
  rowMeta:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  metaText:       { fontSize: 12, fontFamily: FONT_INTER.regular },
  rallyTag:       { fontSize: 10, fontFamily: FONT_INTER.extrabold, letterSpacing: 0.6, marginBottom: 2 },
  rowThumbTrace: { alignItems: 'center', justifyContent: 'center' },
  rowThumb:       { width: 72, height: 52, borderRadius: 8 },

  /**
   * Members and marketplace rows, as their own objects.
   *
   * They were full-bleed bands separated by hairlines, which read as one long
   * surface with lines drawn across it — discussion and news already sat as cards,
   * so the same list felt like two different lists depending on the tab.
   */
  itemCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    marginHorizontal: 12, marginTop: 10,
    paddingHorizontal: 12, paddingVertical: 12,
    borderRadius: COMMON_RADIUS, borderWidth: StyleSheet.hairlineWidth,
  },
  // In a grid cell the run carries the spacing; the card fills its cell.
  itemCardCell: { marginHorizontal: 0, marginTop: 0, flexGrow: 1 },

  // Two to a row: a car is mostly its photo, so it gets one.
  carGridRow:    { flexDirection: 'row', gap: 10, marginHorizontal: 12, marginTop: 10 },
  carGridCard:   { flex: 1, borderRadius: COMMON_RADIUS, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  carGridImage:  { width: '100%', aspectRatio: 4 / 3 },
  carGridInfo:   { padding: 10, gap: 2 },
  carGridSpacer: { flex: 1 },
  carGridRowTablet: { gap: TABLET_GAP, marginHorizontal: GUTTER, marginTop: TABLET_GAP },



  // Sits inside the tab bar now, so it's ruled off from the pills above it
  // rather than from the search below.
  filterBar:      { flexGrow: 0, borderTopWidth: StyleSheet.hairlineWidth },
  filterRow:      { paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
  filterChip:     { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, borderWidth: 1 },
  filterChipText: { fontSize: 12, fontFamily: FONT_INTER.bold },

  ytWrap:         { width: '100%', aspectRatio: 16 / 9, backgroundColor: COLOR_BLACK },
  ytPlayer:       { flex: 1, backgroundColor: COLOR_BLACK },
  linkBtn:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 16, paddingVertical: 13, borderRadius: COMMON_RADIUS },
  linkBtnText:    { color: COLOR_WHITE, fontSize: 15, fontFamily: FONT_INTER.bold },
  adminBadge:     { borderRadius: PILL_RADIUS, paddingHorizontal: 8, paddingVertical: 3 },
  adminText:      { fontSize: 11, fontFamily: FONT_INTER.bold, color: COLOR_WHITE },

  carsCta:        { margin: 12, marginBottom: 0, padding: 14, borderRadius: COMMON_RADIUS, borderWidth: 1.5, alignItems: 'center' },
  carsCtaText:    { fontSize: 14, fontFamily: FONT_INTER.bold },

  modalHeader:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1 },
  modalTitle:     { fontSize: 17, fontFamily: FONT_INTER.bold },
  modalDone:      { fontSize: 15, fontFamily: FONT_INTER.semibold },
  modalSub:       { fontSize: 13, paddingHorizontal: 16, paddingVertical: 10 },

  toggleDot:      { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  toggleCheck:    { width: 10, height: 10, borderRadius: 5, backgroundColor: COLOR_WHITE },

  detailHeader:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  detailKind:     { fontSize: 13, fontFamily: FONT_INTER.bold },
  detailScroll:   { paddingBottom: 60 },
  detailHero:     { width: '100%', aspectRatio: 16 / 9 },
  detailBody:     { padding: 16 },
  detailTitle:    { fontSize: 20, fontFamily: FONT_INTER.bold, lineHeight: 26, marginBottom: 12 },
  detailMeta:     { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16, flexWrap: 'wrap' },
  detailText:     { fontSize: 15, lineHeight: 24 },
});
