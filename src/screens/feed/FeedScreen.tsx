import React, { useEffect, useState, useRef, useMemo, useCallback, useDeferredValue } from 'react';
import { View, StyleSheet, Animated, Easing, ScrollView, Platform, type FlatList } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp, useIsFocused } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import FeedList from '../../components/feed/FeedList';
import SpotTodayRow from '../../components/feed/SpotTodayRow';
import LiveAuctionBanner from '../../components/feed/LiveAuctionBanner';
import AppUpdateBanner from '../../components/feed/AppUpdateBanner';
import { onPostUploadEvent } from '../../utils/postUpload';
import StoriesRow from '../../components/stories/StoriesRow';
import SuggestedMembersRow from '../../components/feed/SuggestedMembersRow';
import SuggestedCarsRow from '../../components/feed/SuggestedCarsRow';
import FeedPrefsBanner from '../../components/feed/FeedPrefsBanner';
import HideSuggestionsDialog from '../../components/feed/HideSuggestionsDialog';
import { useFeedPreferences, type SuggestionRow } from '../../hooks/useFeedPreferences';
import AppHeader, { useHeaderPad, TABS_STUCK_RISE, type HeaderTab } from '../../components/ui/AppHeader';
import { useHomeMessageInset, homeMessageCollapse, HOME_MESSAGE_INSET } from '../../components/homeMessages/HomeMessageBanner';
import { FAB_BOTTOM, FAB_RIGHT } from '../../components/ui/CreateFab';
import { useScrollTopOnBack } from '../../hooks/useScrollTopOnBack';
import { useHeaderScroll, showHeader, headerBottom } from '../../hooks/useHeaderScroll';
import EventsSection, { type EventsViewKey } from '../../components/sections/events/EventsSection';
import EventsRalliesScreen from '../../components/sections/events/EventsRalliesScreen';
import MarketplaceBrowse from '../../components/marketplace/MarketplaceBrowse';
import { GroupsView } from '../groups/GroupsScreen';
import { CarsView } from '../cars/CarsScreen';
import { MembersView } from '../society/MembersScreen';
import { Home, Calendar, Users, Camera, Car, User, Eye } from 'lucide-react-native';
import { SpottingView } from '../spotting/SpottingView';
import { PhotographyScreen } from '../../photography';
import MySpotsScreen from '../../components/sections/more/MySpotsScreen';
import { useGetPhotoSpotQuery } from '../../api/orsApi';
import SpotActions from '../../components/photography/SpotActions';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import type { Listing } from '../../types/api';
import { useGetBlockedUsersQuery } from '../../api/apiService';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { setBlockedUsers } from '../../store/moderationSlice';
import { useColors } from '../../hooks/useColors';
import { useIsPro } from '../../hooks/useBrandColor';
import { useWarmProHome } from '../../hooks/useWarmProHome';
import SteeringWheel from '../../components/ui/SteeringWheel';
import ProPage from '../../components/pro/ProPage';
import ProHomeScreen from '../../components/sections/pro/ProHomeScreen';
import ProBackdrop from '../../components/pro/ProBackdrop';
import { freeProOpen, FREE_PRO_TAB } from '../../components/games/openDailyGames';
import { useFeedTabs, FINDS_TAB } from '../../navigation/homeTabs';
import FindsTeaser from '../../components/marketplace/FindsTeaser';
import FindPane from '../../components/marketplace/FindPane';
import { setActiveHomeTab, clearActiveHomeTab } from '../../navigation/activeHomeTab';
import { Text } from '../../theme/Text';
import { FONT_INTER } from '../../constants/fonts';
import { resumeProVideoUploads } from '../../utils/proVideoUpload';
import { colors } from '../../constants/colors';
import type { AppStackParamList, FeedStackParamList } from '../../navigation/types';
import { ss } from '../../styles/shared';
import { GUTTER, COLOR_BLACK, COLOR_WHITE } from '../../constants/config';
import { usePalette } from 'gandini';
import { recordFeedTab } from '../../utils/screenViews';
import { SECTION_SUBS, type SectionSub } from '../../components/sections';
import FindDetailModal from '../../components/marketplace/FindDetailModal';
import FindDigestModal from '../../components/marketplace/FindDigestModal';

type NavProp = NativeStackNavigationProp<AppStackParamList>;

/**
 * Sections that show no options row under the main tabs. PRO has one only
 * for Pro members (Home, Videos, Games, Marketplace) — see `subTabs`.
 */
// Groups and Members open straight onto their lists, with no row of options.
// Photography too: its Map / List switch is on the page. Events likewise —
// List · Map · Calendar by its heading (EventsSection) — and ORS Rallys, once
// one of its options, is a main tab with none of its own.
const NO_SUB_TABS: ReadonlySet<FeedTab> = new Set<FeedTab>(['groups', 'members', 'spotting', 'photography', 'events', 'rallies', 'finds']);
/** The sub-tab key for a section's own landing pane. */
const LANDING = '__landing';
/** What each section's landing is called in its row of options. */
const SECTION_LANDING_LABEL: Record<Exclude<FeedTab, 'feed'>, string> = {
  pro: 'Home',
  freepro: 'Home',
  events: 'Upcoming',
  market: 'Browse',
  groups: 'All Groups',
  photography: 'Map',
  cars: 'Browse',
  members: 'Everyone',
  spotting: 'Spotted',
  rallies: 'ORS Rallys',
  finds: 'Marketplace Finds',
};

type FeedTab = 'feed' | 'pro' | 'freepro' | 'events' | 'market' | 'groups' | 'photography' | 'cars' | 'members' | 'spotting' | 'rallies' | 'finds';

/**
 * A home tab and option kept from an older build, or asked for by an older
 * link: Events › ORS Rallys is the ORS Rallys tab now, and Events' other old
 * options (Calendar, Map) are views on its page, so they open Events itself.
 */
function migrateHomeTab(tab: string, sub: string | null | undefined): { tab: string; sub: string | null } {
  if (tab !== 'events') return { tab, sub: sub ?? null };
  return sub === 'rallies' ? { tab: 'rallies', sub: null } : { tab, sub: null };
}
/**
 * How many tabs' panes Android keeps alive: the one showing and the last two
 * before it. All of them, as iOS keeps, came to eight full screens — five
 * thousand views and some 780 MB — on phones that haven't got it. Only the
 * one showing halved that, but built a whole screen again on every tap, which
 * cost several times the work of showing a kept one. A tab let go opens
 * again from the cache, at its top, as any tab does.
 *
 * iOS keeps them all: it has the room (see paneAnim).
 */
const ANDROID = Platform.OS === 'android';
const PANES_KEPT = 3;

/** Whether a tab is PRO's — PRO itself, or December's FREE PRO. */
const isProTab = (t: string) => t === 'pro' || t === FREE_PRO_TAB;

/** How far below its place an arriving tab's content starts, in points. */
const TAB_ENTER_RISE = 16;

/**
 * Added to the header's clearance on the Feed tab. It used to be taken off, to
 * tuck the first item up under the tabs — but the tab row is tighter now, and
 * tucked, the first card touched them.
 */
const FEED_TOP_GAP = 8;

/**
 * The panes, memoised: a tab switch re-renders this screen, and without
 * this it re-rendered every mounted pane with it — seven lists, a map —
 * for a change that only concerns which one is showing. Their props are
 * kept stable below for the same reason.
 */
const MemoFeedList = React.memo(FeedList);
const MemoEventsSection = React.memo(EventsSection);
const MemoFindsTeaser = React.memo(FindsTeaser);
const MemoRallies = React.memo(EventsRalliesScreen);
const MemoMarketplaceBrowse = React.memo(MarketplaceBrowse);
const MemoGroupsView = React.memo(GroupsView);
const MemoCarsView = React.memo(CarsView);
const MemoMembersView = React.memo(MembersView);
const MemoPhotography = React.memo(PhotographyScreen);
// Car Spotter results live in the "Played Today" row at the top now (see
// SpotTodayRow), today's only — not as cards down the feed.
const FEED_EXCLUDE_TYPES = ['story', 'spot_result'];

/**
 * Memoised, and it matters: FlatList draws a component-type header as a new
 * `<FeedHeader />` on every one of its own renders, and the list re-renders
 * several times a second while scrolling (each change to the window of cells
 * it keeps, each change to which posts are visible). Unmemoised, every one of
 * those rebuilt everything above the first post — the Daily Games row and all
 * its cards, both suggestion rows, the auction banner — on Android enough to
 * drag the feed down to a stutter, and more so as the games row filled up.
 * It takes no props, so now it only re-renders for its own data and state.
 */
const FeedHeader = React.memo(function FeedHeader() {
  const colors = useColors();
  const isPro = useIsPro();
  const { isRowHidden, hideRow } = useFeedPreferences();
  // One dialog, told which row's ✕ opened it — closing a row closes that row
  // and leaves the other where it is.
  const [hiding, setHiding] = useState<SuggestionRow | null>(null);

  return (
    // The bottom pad parts the suggestion cards from the first post.
    <View style={styles.feedHeader}>
      {/* The society's own auction while it's live — gone when it ends. */}
      <LiveAuctionBanner />
      {/* The store has a newer build than this one — dismissable for 30 days. */}
      <AppUpdateBanner />
      <SpotTodayRow />
      {/* {isPro && <StoriesRow />} */}
      {!isRowHidden('members') && <SuggestedMembersRow onRequestHide={() => setHiding('members')} />}
      {!isRowHidden('cars') && <SuggestedCarsRow onRequestHide={() => setHiding('cars')} />}
      {/* Last, so it sits right on the first card it governs. */}
      <FeedPrefsBanner />
      <HideSuggestionsDialog
        visible={hiding !== null}
        rowTitle={hiding === 'cars' ? 'Suggested Cars' : 'Suggested Members'}
        onClose={() => setHiding(null)}
        onChoose={(mode) => hiding && hideRow(hiding, mode)}
      />
    </View>
  );
});

export default function FeedScreen() {
  // The header's back button lands here at the top — see useScrollTopOnBack.
  const scrollRef = useRef<FlatList<any>>(null);
  useScrollTopOnBack(scrollRef);
  // PRO's header fade: black, or white on the light theme.
  const lightTheme = usePalette().name === 'light';
  const navigation = useNavigation<NavProp>();
  const headerPad = useHeaderPad({ tabs: true });
  /** A section's panes sit lower: its options open in a row under the tabs. */
  const sectionPad = useHeaderPad({ tabs: true, subTabs: true });
  /** PRO's panes: its options are the main row there (see proRow), with no row beneath. */
  const proPad = headerPad;
  /**
   * The home message banner's room, when there's one to show: between the
   * header's buttons and its tabs, on the feed only, and only at its top —
   * the feed starts that much lower, and as it scrolls the banner collapses
   * (homeMessageCollapse) and the tabs close up under the buttons.
   */
  const messageInset = useHomeMessageInset();
  // One per pane: each tracks its own last position, so switching tabs doesn't
  // read the jump between two lists' offsets as a scroll.
  const onScroll = useHeaderScroll(headerPad);
  // Events has no options row now (NO_SUB_TABS): its panes sit where the feed's do.
  const onEventsScroll = useHeaderScroll(headerPad);
  const onRalliesScroll = useHeaderScroll(headerPad);
  const onFindsScroll = useHeaderScroll(headerPad);
  const onMarketScroll = useHeaderScroll(sectionPad);
  // Groups has no options row (see NO_SUB_TABS), so its pane sits where the feed's does.
  const onGroupsScroll = useHeaderScroll(headerPad);
  const onCarsScroll = useHeaderScroll(sectionPad);
  // No options row (NO_SUB_TABS), so it sits where the feed's does, as Groups.
  const onMembersScroll = useHeaderScroll(headerPad);
  const onSpottingScroll = useHeaderScroll(headerPad);
  const onProScroll = useHeaderScroll(proPad);
  const onFreeProScroll = useHeaderScroll(proPad);
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  /** Pro members' PRO tab is Home with its options row (Videos, Games, Marketplace); everyone else's is the sign-up. */
  const isPro = useIsPro();
  // PRO › Home's rows, fetched ahead so the tab opens with them.
  // Not on Android, where opening the app is enough to be getting on with.
  useWarmProHome(isPro && !ANDROID);
  const myId = useAppSelector((s) => s.auth.userInfo?.user_id);
  // Pro video uploads left part-sent when the app was last closed carry on
  // from here — the home screen is the first thing mounted once signed in.
  useEffect(() => { if (isPro && myId) resumeProVideoUploads(myId); }, [isPro, myId]);

  /**
   * Which tab's content is showing. The tabs swap what's under the header
   * rather than navigating — Events, Marketplace and Groups here are those sections'
   * own views, not pushes to other screens.
   *
   * A pane is mounted the first time its tab is picked and then kept, hidden,
   * so going back to one finds it where you left it rather than reloaded at
   * the top — but a tap on a tab takes it back to its top (see selectTab).
   */
  // FREE PRO only for members without Pro, and only through December — and
  // in its place PRO: its sign-up page is at the foot of FREE PRO's Home.
  const showFreePro = !isPro && freeProOpen();
  // PRO isn't in the header's row: it's in the bottom bar (BottomBar).
  const feedTabs = useFeedTabs();
  // Always opens on the feed — not where you were last time.
  const [tab, setTab] = useState<FeedTab>('feed');
  // The section on screen, for the bottom bar's PRO — none while another screen is in front.
  const homeFocused = useIsFocused();
  useEffect(() => {
    if (!homeFocused) return undefined;
    setActiveHomeTab(tab);
    return () => clearActiveHomeTab(tab);
  }, [homeFocused, tab]);
  /** Bumped by the logo on the feed tab — FeedList refreshes on each change. */
  const [feedRefresh, setFeedRefresh] = useState(0);
  const [kept, setMounted] = useState<ReadonlySet<FeedTab>>(() => new Set<FeedTab>(['feed', tab]));
  // A beat behind the tap, so the tab lights at once and its pane is built
  // after, without holding the screen up while it is.
  const lateTab = useDeferredValue(tab);
  const paneTab = ANDROID ? lateTab : tab;
  /** Android: the panes kept, latest first (PANES_KEPT). */
  const recent = useRef<FeedTab[]>([tab]);
  /**
   * The pane arriving on a switch starts invisible and TAB_ENTER_RISE points
   * low, then fades up and rises into place. Only the incoming pane moves —
   * the outgoing one is simply hidden, so the two never overlap mid-change.
   *
   * One value per pane, bound to its view for good rather than attached on
   * arrival: a native animation started before its view is connected skips
   * the start and shows the pane already in place. For the same reason the
   * run starts after the switch has rendered, not in the tap handler.
   */
  const enter = useRef<Record<FeedTab, Animated.Value>>({
    feed: new Animated.Value(1),
    pro: new Animated.Value(1),
    freepro: new Animated.Value(1),
    events: new Animated.Value(1),
    market: new Animated.Value(1),
    groups: new Animated.Value(1),
    photography: new Animated.Value(1),
    cars: new Animated.Value(1),
    members: new Animated.Value(1),
    spotting: new Animated.Value(1),
    rallies: new Animated.Value(1),
    finds: new Animated.Value(1),
  }).current;
  /**
   * Each pane's entry animation, built once. A hidden pane is kept in the
   * native tree at opacity 0 — not `display: 'none'`, which on iOS tears
   * down every native view in the pane (every cell, every image, the whole
   * map) and rebuilds them all on the next tap. That rebuild was the two
   * seconds between a tap on a tab and anything changing.
   */
  const paneAnim = useRef(
    (Object.keys(enter) as FeedTab[]).reduce((acc, pane) => {
      acc[pane] = {
        opacity: enter[pane],
        transform: [{ translateY: enter[pane].interpolate({ inputRange: [0, 1], outputRange: [TAB_ENTER_RISE, 0] }) }],
      };
      return acc;
    }, {} as Record<FeedTab, { opacity: Animated.Value; transform: { translateY: Animated.AnimatedInterpolation<number> }[] }>),
  ).current;
  /** The showing pane's wrapper, and a hidden one's. */
  const paneShown = styles.pane;
  const paneHidden = useMemo(() => [styles.pane, styles.hidden], []);
  /**
   * Inside a section, which of its sub-screens is showing (SECTION_SUBS) —
   * null for the section's own landing pane. Always null on the feed.
   */
  const [sub, setSub] = useState<string | null>(null);
  /** Sub-screens opened so far, as "section:key" — mounted on first pick and kept, as the panes are. */
  const [mountedSubs, setMountedSubs] = useState<ReadonlySet<string>>(() => new Set<string>(sub ? [`${tab}:${sub}`] : []));
  const mounted = useMemo<ReadonlySet<FeedTab>>(() => {
    if (!ANDROID) return kept;
    // PRO goes when it's left: its shelves of cars and videos are the most
    // photos of any screen, and held behind Home they took its room to draw.
    recent.current = [paneTab, ...recent.current.filter((t) => t !== paneTab && !isProTab(t))].slice(0, PANES_KEPT);
    return new Set<FeedTab>(recent.current);
  }, [paneTab, kept]);
  // A section let go takes its sub-screens with it.
  useEffect(() => {
    if (!ANDROID) return;
    setMountedSubs((m) => {
      const left = [...m].filter((id) => mounted.has(id.split(':')[0] as FeedTab));
      return left.length === m.size ? m : new Set(left);
    });
  }, [mounted]);
  const subRef = useRef(sub);
  subRef.current = sub;
  /** Whether a section's own landing pane is the one showing. */
  const landing = (pane: FeedTab) => tab === pane && sub === null;
  /** Which tab is showing, readable from a handler without re-creating it. */
  const tabRef = useRef(tab);
  tabRef.current = tab;
  const switched = useRef(false);
  useEffect(() => {
    // `paneTab`: once its pane is there to fade up.
    if (!switched.current || paneTab !== tab) return;
    // Now it's showing: a hidden list can ignore a scroll on Android.
    scrollToTop(tab);
    Animated.timing(enter[tab], {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [tab, paneTab, enter]);
  /**
   * The panes a tap is likeliest to ask for, mounted while nothing else is
   * going on. A pane's first visit used to mount the whole thing on the tap
   * — the events, the groups list — and the fade couldn't start until
   * that was done, so the first tap on each tab was the slow one.
   */
  useEffect(() => {
    // Android builds a tab when it's asked for: what's kept is counted (PANES_KEPT).
    if (ANDROID) return undefined;
    // After launch has settled, then when JS is next idle (requestIdleCallback
    // — InteractionManager is deprecated).
    let idle: number | null = null;
    const timer = setTimeout(() => {
      idle = requestIdleCallback(() => {
        setMounted((m) => {
          if (m.has('events') && m.has('groups')) return m;
          return new Set([...m, 'events', 'groups']);
        });
      });
    }, 1500);
    return () => { clearTimeout(timer); if (idle != null) cancelIdleCallback(idle); };
  }, []);
  /** A pane back to its first item. One that's never been opened has no list yet — it'll start there anyway. */
  const scrollToTop = (pane: FeedTab) => {
    if (pane === 'events') eventsScrollRef.current?.scrollTo({ y: 0, animated: false });
    else if (pane === 'market') marketScrollRef.current?.scrollToOffset({ offset: 0, animated: false });
    else if (pane === 'groups') groupsScrollRef.current?.scrollToOffset({ offset: 0, animated: false });
    else if (pane === 'cars') carsScrollRef.current?.scrollToOffset({ offset: 0, animated: false });
    else if (pane === 'members') membersScrollRef.current?.scrollToOffset({ offset: 0, animated: false });
    else if (pane === 'spotting') spottingScrollRef.current?.scrollToOffset({ offset: 0, animated: false });
    else if (pane === 'finds') findsScrollRef.current?.scrollTo({ y: 0, animated: false });
    else if (pane === 'pro') proScrollRef.current?.scrollTo({ y: 0, animated: false });
    else if (pane === 'freepro') freeProScrollRef.current?.scrollTo({ y: 0, animated: false });
    // The photography map doesn't scroll — nothing to reset. ORS Rallys'
    // list keeps no ref here; it opens at its top the first time anyway.
    else if (pane === 'photography' || pane === 'rallies') return;
    else scrollRef.current?.scrollToOffset({ offset: 0, animated: false });
  };

  /**
   * Picking a tab starts it fresh: at its top, with the header back in view —
   * a tab is a new place, not a continuation of wherever the last one was
   * scrolled. Picking the tab you're already on does the same, the usual
   * tap-to-top.
   */
  const selectTab = (key: string) => {
    const next = key as FeedTab;
    // Slid back, not snapped — it's coming from wherever the last tab left it.
    showHeader();
    // A section is always entered at its landing, never part-way into it.
    if (sub !== null) {
      setSub(null);
      if (next === tab) {
        // Back to the landing from one of its sub-screens: it fades up as a
        // tab arriving does (see the effect on `sub`).
        enter[next].setValue(0);
        subSwitched.current = true;
        return;
      }
    }
    if (next === tab) {
      scrollToTop(next);
      return;
    }
    // Parked at the start while still hidden, so it's there when it shows.
    enter[next].setValue(0);
    switched.current = true;
    // Built afresh, it starts at its top: the home message banner opens with it.
    if (ANDROID && next === 'feed') feedY.current = 0;
    if (!mounted.has(next)) setMounted((m) => new Set(m).add(next));
    setTab(next);
    recordFeedTab(next);
  };

  /** A sub-screen of the section you're in. Picking the one showing does nothing new — its own pane keeps its place. */
  const selectSub = (key: string) => {
    showHeader();
    if (key === sub) return;
    const id = `${tab}:${key}`;
    if (!mountedSubs.has(id)) setMountedSubs((m) => new Set(m).add(id));
    setSub(key);
    recordFeedTab(id);
  };
  // The landing fading back up after a sub-screen — run once it's rendered,
  // for the same reason the tab switch's is.
  const subSwitched = useRef(false);
  useEffect(() => {
    if (!subSwitched.current || sub !== null) return;
    subSwitched.current = false;
    scrollToTop(tab);
    Animated.timing(enter[tab], {
      toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sub]);

  /**
   * The header's rows. The main row is every section, always, and stays put.
   * Inside a section its options open in a smaller row beneath: its landing
   * first, then its sub-screens.
   */
  const subTabs = useMemo<HeaderTab[] | undefined>(() => {
    if (tab === 'feed' || NO_SUB_TABS.has(tab)) return undefined;
    if (tab === 'pro' && !isPro) return undefined;
    return [
      { key: LANDING, label: SECTION_LANDING_LABEL[tab] },
      ...(SECTION_SUBS[tab] ?? []).map((s) => ({ key: s.key, label: s.label, Icon: s.Icon })),
    ];
  }, [tab, isPro]);
  // Pro lapsed while on one of PRO's options: back to its landing, which is now the sign-up page.
  useEffect(() => {
    if (!isPro && tab === 'pro' && sub !== null) setSub(null);
  }, [isPro, tab, sub]);
  // FREE PRO gone from the row — went Pro, or December ended — while on it: PRO is the same place.
  // And the other way: PRO hidden while FREE PRO stands in for it.
  useEffect(() => {
    if (tab === FREE_PRO_TAB && !showFreePro) selectTabRef.current('pro');
    else if (tab === 'pro' && showFreePro) selectTabRef.current(FREE_PRO_TAB);
  }, [tab, showFreePro]);
  // Went Pro while on Marketplace Finds: its tab's gone from the row, and PRO has them all.
  useEffect(() => { if (isPro && tab === FINDS_TAB) selectTabRef.current('pro'); }, [isPro, tab]);
  const onSubTabRef = useRef<(key: string) => void>(() => {});
  const onSubTab = (key: string) => {
    // The landing: selectTab on the section you're in brings it back (or to its top).
    if (key === LANDING) selectTab(tab);
    else selectSub(key);
  };
  onSubTabRef.current = onSubTab;
  const bottomPad = 88 + insets.bottom + 32;

  /**
   * Arriving with a tab asked for — the menu's Events, Marketplace or Groups: that
   * tab, at its top, header showing. Keyed on `at` so asking again for the
   * tab you're already on still takes you back up it.
   */
  const route = useRoute<RouteProp<FeedStackParamList, 'Feed'>>();
  /**
   * The photography map's `focus`: where to move and which spot's summary to
   * open. A spot arrives as an id, and the map needs its coordinates, so it's
   * looked up first; the focus is a new object per spot, which is what tells
   * the map to move.
   */
  const [focusSpotId, setFocusSpotId] = useState<string | null>(null);
  /**
   * A marketplace find shown in a panel over PRO — a "New marketplace find"
   * push asked for it (utils/notificationTarget). Its "View in marketplace"
   * goes on to PRO › Finds.
   */
  const [openFindId, setOpenFindId] = useState<string | null>(null);
  /** A find opened from a notice about it — a comment, a mention, a like — in its own pane. */
  const [findThreadId, setFindThreadId] = useState<string | null>(null);
  /** The finds digest's "New finds" modal: its id, '' for the last day's, null closed. */
  const [openDigestId, setOpenDigestId] = useState<string | null>(null);
  const { data: focusSpot } = useGetPhotoSpotQuery(focusSpotId ?? '', { skip: !focusSpotId });
  const photoFocus = useMemo(
    () => (focusSpot && focusSpotId ? { lat: focusSpot.lat, lng: focusSpot.lng, spotId: focusSpotId } : null),
    [focusSpot, focusSpotId],
  );
  const tabBarHeight = useBottomTabBarHeight();
  /**
   * Only the showing pane moves the header: a list still coasting when you
   * switch away keeps sending scrolls, and they'd hide the header again just
   * after the tap brought it back. Gated inside a stable handler rather than
   * by swapping the prop, so a switch doesn't re-render every list.
   */
  type ScrollHandler = (e: any) => void;
  const gated = useMemo(() => {
    const gate = (pane: FeedTab, fn: ScrollHandler): ScrollHandler => (e) => { if (tabRef.current === pane && !subRef.current) fn(e); };
    return {
      feed: gate('feed', onScroll), events: gate('events', onEventsScroll), market: gate('market', onMarketScroll),
      groups: gate('groups', onGroupsScroll), cars: gate('cars', onCarsScroll), members: gate('members', onMembersScroll),
      pro: gate('pro', onProScroll), freepro: gate('freepro', onFreeProScroll),
      spotting: gate('spotting', onSpottingScroll), rallies: gate('rallies', onRalliesScroll),
      finds: gate('finds', onFindsScroll),
    };
  }, [onScroll, onEventsScroll, onMarketScroll, onGroupsScroll, onCarsScroll, onMembersScroll, onProScroll, onFreeProScroll, onSpottingScroll, onRalliesScroll, onFindsScroll]);
  /**
   * The banner collapses with the feed's scroll — gone by the time the feed
   * has moved its height — and stays collapsed on every other tab and section.
   * Back on the feed (which a tab tap returns to its top) it opens again.
   */
  const feedY = useRef(0);
  const feedScroll = useCallback((e: any) => {
    const y = e?.nativeEvent?.contentOffset?.y ?? 0;
    feedY.current = y;
    if (tabRef.current === 'feed' && !subRef.current) {
      homeMessageCollapse.setValue(Math.min(HOME_MESSAGE_INSET, Math.max(0, y)));
    }
    gated.feed(e);
  }, [gated]);
  useEffect(() => {
    const onFeed = tab === 'feed' && !sub;
    Animated.timing(homeMessageCollapse, {
      toValue: onFeed ? Math.min(HOME_MESSAGE_INSET, Math.max(0, feedY.current)) : HOME_MESSAGE_INSET,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [tab, sub]);
  const marketContentStyle = useMemo(() => ({ paddingTop: sectionPad, paddingBottom: 88 + insets.bottom + 32 }), [sectionPad, insets.bottom]);
  // The market's switch and search pin under the header, following it as it hides.
  // The tab row stays when the header hides, so the bar stops under it.
  const marketStickyTop = useMemo(() => headerBottom(sectionPad, insets.top, TABS_STUCK_RISE), [sectionPad, insets.top]);
  // No options row (NO_SUB_TABS): the toggle sits just under the tabs.
  const photoHeader = useMemo(() => <View style={{ height: headerPad }} />, [headerPad]);
  const photoZoom = useMemo(() => ({ bottom: insets.bottom + FAB_BOTTOM, left: FAB_RIGHT }), [insets.bottom]);
  const onDropPin = useCallback((point: { lat: number; lng: number; name?: string; address?: string }) => (navigation as any).navigate('PhotoSpotCreate', {
    lat: point.lat, lng: point.lng, name: point.name, address: point.address,
  }), [navigation]);
  const renderSpotActions = useCallback((spotId: string) => <SpotActions spotId={spotId} />, []);
  // My Spots, the view its button opens (it used to be its own sub-tab).
  const renderMySpots = useCallback((bottom: number) => <MySpotsScreen headerPad={0} bottomPad={bottom} onScroll={() => {}} active />, []);
  const onEditSpot = useCallback((spotId: string) => (navigation as any).navigate('PhotoSpotCreate', { spotId }), [navigation]);
  const eventsScrollRef = useRef<ScrollView>(null);
  /**
   * Events' view — List (the default), Map or Calendar — held here rather
   * than in the pane, because the header changes with it: over the map it
   * drops its ground (clearGround), as on Photography.
   */
  const [eventsView, setEventsView] = useState<EventsViewKey>('list');
  const onEventsView = useCallback((next: EventsViewKey) => {
    // The map doesn't scroll, so the header has to be showing on it.
    showHeader();
    setEventsView(next);
  }, []);
  const proScrollRef = useRef<ScrollView>(null);
  const findsScrollRef = useRef<ScrollView>(null);
  const freeProScrollRef = useRef<ScrollView>(null);
  const marketScrollRef = useRef<FlatList<Listing>>(null);
  const groupsScrollRef = useRef<FlatList<any>>(null);
  const carsScrollRef = useRef<FlatList<any>>(null);
  const membersScrollRef = useRef<FlatList<any>>(null);
  const spottingScrollRef = useRef<FlatList<any>>(null);
  useEffect(() => {
    if (!route.params?.tab) return;
    // Events › ORS Rallys from an older link is the ORS Rallys tab now.
    const { tab: askedTab, sub: askedSub } = migrateHomeTab(route.params.tab, route.params.sub);
    // PRO, asked for by someone without it, while it's free: FREE PRO is where it's open.
    // Once it isn't free, its finds are the latest few under Marketplace Finds.
    const asked = askedTab === 'pro' && !isPro
      ? (freeProOpen() ? FREE_PRO_TAB : askedSub === 'finds' ? FINDS_TAB : askedTab)
      : askedTab === FINDS_TAB && isPro ? 'pro' : askedTab;
    selectTab(asked);
    // One of the section's options, straight away — the home feed's Play
    // asks for PRO › Games (openDailyGames). Set here rather than through
    // selectSub, which reads the tab from before this switch.
    if (askedSub && (SECTION_SUBS[asked] ?? []).some((s) => s.key === askedSub) && (asked !== 'pro' || isPro)) {
      const id = `${asked}:${askedSub}`;
      setMountedSubs((m) => (m.has(id) ? m : new Set(m).add(id)));
      setSub(askedSub);
      recordFeedTab(id);
    }
    // A photo spot to open on the map — a notification about one.
    if (asked === 'photography' && route.params?.spotId) setFocusSpotId(route.params.spotId);
    // A marketplace find to show over PRO (or FREE PRO) — a push about one.
    if ((isProTab(asked) || asked === FINDS_TAB) && route.params?.findId) setOpenFindId(route.params.findId);
    // One somebody commented on, or mentioned you on: its own pane, comments and all.
    if (route.params?.findThreadId) setFindThreadId(route.params.findThreadId);
    // The daily digest of them, as a list over PRO.
    if (isProTab(asked) && route.params?.digestId !== undefined) setOpenDigestId(route.params.digestId);
    // Spent: cleared, so it can't fire again when the screen re-renders.
    navigation.setParams({ tab: undefined, at: undefined, spotId: undefined, sub: undefined, findId: undefined, findThreadId: undefined, digestId: undefined } as never);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.params?.at]);

  /**
   * A post handed to the upload bar: the feed, at its top, at once — so the
   * bar is the first thing on screen. Landed: a fresh first page, with the
   * new post at its head.
   */
  const selectTabRef = useRef(selectTab);
  selectTabRef.current = selectTab;
  useEffect(() => onPostUploadEvent((e) => {
    if (e.type === 'start') {
      if (tabRef.current !== 'feed') selectTabRef.current('feed');
      showHeader();
      scrollRef.current?.scrollToOffset({ offset: 0, animated: false });
    } else {
      setFeedRefresh((n) => n + 1);
    }
  }), []);

  // Keep the client-side blocked-users list in sync so blocked authors'
  // content stays hidden across sessions (Apple UGC requirement).
  const { data: blockedData } = useGetBlockedUsersQuery();
  useEffect(() => {
    if (blockedData?.entries) {
      dispatch(setBlockedUsers(blockedData.entries.map((u) => u.user_id).filter(Boolean)));
    }
  }, [blockedData, dispatch]);

  /**
   * On PRO, its options take the main row's place — a white house (home),
   * then Pro Home (with the
   * wheel), Videos, Games…, plain labels in the Pro red — and the sections' row goes: PRO is reached
   * from the bottom bar, and the logo leads back home. Without Pro (its
   * pitch) there are no options, and the sections' row stays.
   */
  const proRow = isProTab(tab) && !!subTabs?.length;
  const proRowTabs = useMemo<HeaderTab[] | undefined>(
    // Its landing is "Pro Home", with PRO's wheel; the rest red, no wheel.
    // A white house first, the way back to the feed; never lit here.
    () => (proRow ? [{ key: 'feed', label: 'Home', homeIcon: true }, ...subTabs!.map((t) => (t.key === LANDING
      ? { key: t.key, label: 'Pro Home', color: colors.pro }
      : { key: t.key, label: t.label, color: colors.pro, red: true }))] : undefined),
    [proRow, subTabs],
  );

  return (
    <SafeAreaView style={ss.fill} edges={[]}>
      <AppHeader
        tabs={proRowTabs ?? feedTabs}
        activeTab={proRow ? (sub ?? LANDING) : tab}
        onTabPress={proRow ? (k) => (k === 'feed' ? selectTab('feed') : onSubTab(k)) : selectTab}
        subTabs={proRow ? undefined : subTabs}
        activeSubTab={sub ?? LANDING}
        // The photography map, and Events' when it's on its map, run up
        // behind the header — no ground over them, and the tabs on a track
        // of their own. Events' List and Calendar keep the solid header.
        clearGround={tab === 'photography' || (tab === 'events' && eventsView === 'map')}
        // PRO: the header's fade in black, 70% at the top to nothing —
        // PRO's photos (behind the panes) show through it.
        groundTint={isProTab(tab) ? (lightTheme ? COLOR_WHITE : COLOR_BLACK) : undefined}
        onSubTabPress={onSubTab}
        // Events' Add New, after its options rather than on the page.
        // Already home: the logo has nowhere to go, so it does what a pull
        // does — back to the top, header showing, and a fresh page with the
        // spinner turning. On another tab it brings you back to the feed.
        onLogoPress={tab === 'feed' ? () => { selectTab('feed'); setFeedRefresh((n) => n + 1); } : undefined}
        // "Message from Matt", over the tabs at the top of the feed.
        homeMessage
      />
      <View style={ss.fill}>
      {/* PRO's photos, once, behind every PRO screen — Pro Home, Videos,
          Games… — held at the top while each page scrolls over them. */}
      {isProTab(tab) ? <ProBackdrop /> : null}
      {mounted.has('feed') && (
      <View style={tab === 'feed' ? paneShown : paneHidden} pointerEvents={tab === 'feed' ? 'auto' : 'none'}>
      <Animated.View style={[ss.fill, paneAnim.feed]}>
        {/* No `onPostPress`: a tap on a card opens its own text in place rather
            than pushing the post's own screen. The card carries everything
            that screen showed — the full body, the comment thread behind the
            comment button, a summary panel for whoever liked it — so the push
            only ever arrived at the same content one level deeper. */}
        <MemoFeedList
          listRef={scrollRef}
          excludeTypes={FEED_EXCLUDE_TYPES}
          includeGarageAdditions
          ListHeaderComponent={FeedHeader}
          paddingTop={headerPad + FEED_TOP_GAP + messageInset}
          onScroll={feedScroll}
          refreshSignal={feedRefresh}
        />
      </Animated.View>
      </View>
      )}
      {mounted.has('pro') && (
        <View style={landing('pro') ? paneShown : paneHidden} pointerEvents={landing('pro') ? 'auto' : 'none'}>
        <Animated.View style={[ss.fill, paneAnim.pro]}>
          {isPro ? (
            // Home: today's Daily Games, the Pro group, Pro members' posts
            // and cars — under the options row, so it starts where the
            // other sections' panes do.
            <ProHomeScreen scrollRef={proScrollRef} headerPad={proPad} bottomPad={bottomPad} onScroll={gated.pro} active={landing('pro')} />
          ) : (
            <ProPane scrollRef={proScrollRef} headerPad={headerPad} bottomPad={bottomPad} />
          )}
        </Animated.View>
        </View>
      )}
      {mounted.has('freepro') && (
        <View style={landing('freepro') ? paneShown : paneHidden} pointerEvents={landing('freepro') ? 'auto' : 'none'}>
        <Animated.View style={[ss.fill, paneAnim.freepro]}>
          {/* PRO's Home, for everyone — with December's banner over it. */}
          <ProHomeScreen
            scrollRef={freeProScrollRef}
            headerPad={proPad}
            bottomPad={bottomPad}
            onScroll={gated.freepro}
            active={landing('freepro')}
            notice={<FreeProNotice />}
            footer={<ProPage />}
          />
        </Animated.View>
        </View>
      )}
      {mounted.has('events') && (
        <View style={landing('events') ? paneShown : paneHidden} pointerEvents={landing('events') ? 'auto' : 'none'}>
        <Animated.View style={[ss.fill, paneAnim.events]}>
          <MemoEventsSection
            view={eventsView}
            onView={onEventsView}
            headerPad={headerPad}
            bottomPad={bottomPad}
            onScroll={gated.events}
            scrollRef={eventsScrollRef}
            active={landing('events')}
          />
        </Animated.View>
        </View>
      )}
      {mounted.has('market') && (
        <View style={landing('market') ? paneShown : paneHidden} pointerEvents={landing('market') ? 'auto' : 'none'}>
        <Animated.View style={[ss.fill, paneAnim.market]}>
          {/* The same browse the group Market sections use. The bottom pad
              clears the floating tab bar, as the Marketplace screen's did. */}
          {/* For sale only, with no Your Listings card or For sale / Want
              ads switch — Want Ads and My Listings are the header's tabs now. */}
          <MemoMarketplaceBrowse
            lockKind="sale"
            hideManageEntry
            listRef={marketScrollRef}
            onScroll={gated.market}
            contentContainerStyle={marketContentStyle}
            stickyTop={marketStickyTop}
          />
        </Animated.View>
        </View>
      )}
      {mounted.has('groups') && (
        <View style={landing('groups') ? paneShown : paneHidden} pointerEvents={landing('groups') ? 'auto' : 'none'}>
        <Animated.View style={[ss.fill, paneAnim.groups]}>
          <MemoGroupsView headerPad={headerPad} onScroll={gated.groups} scrollRef={groupsScrollRef} />
        </Animated.View>
        </View>
      )}
      {mounted.has('cars') && (
        <View style={landing('cars') ? paneShown : paneHidden} pointerEvents={landing('cars') ? 'auto' : 'none'}>
        <Animated.View style={[ss.fill, paneAnim.cars]}>
          <MemoCarsView headerPad={sectionPad} onScroll={gated.cars} scrollRef={carsScrollRef} />
        </Animated.View>
        </View>
      )}
      {mounted.has('members') && (
        <View style={landing('members') ? paneShown : paneHidden} pointerEvents={landing('members') ? 'auto' : 'none'}>
        <Animated.View style={[ss.fill, paneAnim.members]}>
          <MemoMembersView headerPad={headerPad} onScroll={gated.members} scrollRef={membersScrollRef} />
        </Animated.View>
        </View>
      )}
      {mounted.has('photography') && (
        <View style={landing('photography') ? paneShown : paneHidden} pointerEvents={landing('photography') ? 'auto' : 'none'}>
        <Animated.View style={[ss.fill, paneAnim.photography]}>
          {/* map, shared with the photo app (see its README). The
              header floats over the top, so the shared `header` slot is just
              the space it takes. A map doesn't scroll, so the header stays
              put here rather than hiding. */}
          <MemoPhotography
            header={photoHeader}
            safeTop={false}
            // The header's tab already says "Photography": no heading or
            // line under it, just Pin a spot, My Spots and the Map / List switch.
            title=""
            renderMine={renderMySpots}
            // Pinch zooms; no +/- over the map.
            zoomControls={false}
            gutter={GUTTER}
            bottomInset={tabBarHeight}
            // Down at the bottom, mirroring the corner buttons on the right —
            // the tab bar is an invisible strip, so the space above it is
            // just map.
            zoomPosition={photoZoom}
            focus={photoFocus}
            onDropPin={onDropPin}
            onEditSpot={onEditSpot}
            // A like and the comments, under the spot's photos.
            renderSpotContext={renderSpotActions}
          />
        </Animated.View>
        </View>
      )}
      {mounted.has('spotting') && (
        <View style={landing('spotting') ? paneShown : paneHidden} pointerEvents={landing('spotting') ? 'auto' : 'none'}>
        <Animated.View style={[ss.fill, paneAnim.spotting]}>
          <SpottingView headerPad={headerPad} onScroll={gated.spotting} scrollRef={spottingScrollRef} />
        </Animated.View>
        </View>
      )}
      {mounted.has('rallies') && (
        <View style={landing('rallies') ? paneShown : paneHidden} pointerEvents={landing('rallies') ? 'auto' : 'none'}>
        <Animated.View style={[ss.fill, paneAnim.rallies]}>
          {/* Once Events › ORS Rallys; a main tab now, with no options row. */}
          <MemoRallies headerPad={headerPad} onScroll={gated.rallies} bottomPad={bottomPad} active={landing('rallies')} />
        </Animated.View>
        </View>
      )}
      {mounted.has('finds') && !isPro && (
        <View style={landing('finds') ? paneShown : paneHidden} pointerEvents={landing('finds') ? 'auto' : 'none'}>
        <Animated.View style={[ss.fill, paneAnim.finds]}>
          {/* Members without Pro: the latest few finds, and where the rest are. */}
          <MemoFindsTeaser headerPad={headerPad} bottomPad={bottomPad} onScroll={gated.finds} scrollRef={findsScrollRef} />
        </Animated.View>
        </View>
      )}
      {/* The sections' sub-screens, each mounted on its first pick and kept. */}
      {Object.entries(SECTION_SUBS).flatMap(([section, subs]) => subs.map((s) => {
        const id = `${section}:${s.key}`;
        if (!mountedSubs.has(id)) return null;
        // PRO's options are Pro's: videos, games and the marketplace never show
        // for anyone else under PRO. FREE PRO's are everyone's, through December.
        if (section === 'pro' && !isPro) return null;
        return (
          <SubPane
            key={id}
            sub={s}
            // Clear of the header's options row (PRO has none: its options are the main row).
            headerPad={isProTab(section) ? proPad : sectionPad}
            bottomPad={bottomPad}
            active={tab === section && sub === s.key}
          />
        );
      }))}
      </View>
      <FindDigestModal
        digestId={openDigestId}
        onClose={() => setOpenDigestId(null)}
        onSeeAll={() => {
          setOpenDigestId(null);
          if ((tab === 'pro' && isPro) || tab === FREE_PRO_TAB) selectSub('finds');
        }}
      />
      <FindPane findId={findThreadId} onClose={() => setFindThreadId(null)} />
      <FindDetailModal
        findId={openFindId}
        onClose={() => setOpenFindId(null)}
        onViewInMarketplace={() => {
          setOpenFindId(null);
          // PRO › Finds — where PRO's options show: Pro members, or FREE PRO
          // while it's open. Anyone else stays on the Pro pitch.
          if ((tab === 'pro' && isPro) || tab === FREE_PRO_TAB) selectSub('finds');
        }}
      />
    </SafeAreaView>
  );
}

/**
 * One section sub-screen's pane: hidden but kept when not showing, as the
 * section panes are, with its own header-scroll tracking (gated to when it's
 * showing) and the same fade-and-rise on arrival.
 */
const SubPane = React.memo(function SubPane({ sub, headerPad, bottomPad, active }: {
  sub: SectionSub;
  headerPad: number;
  bottomPad: number;
  active: boolean;
}) {
  const scroll = useHeaderScroll(headerPad);
  const activeRef = useRef(active);
  activeRef.current = active;
  const onScroll = useCallback((e: any) => { if (activeRef.current) scroll(e); }, [scroll]);
  const enter = useRef(new Animated.Value(0)).current;
  const style = useMemo(() => ({
    opacity: enter,
    transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [TAB_ENTER_RISE, 0] }) }],
  }), [enter]);
  useEffect(() => {
    if (!active) return;
    enter.setValue(0);
    Animated.timing(enter, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [active, enter]);
  const Screen = sub.Component;
  return (
    <View style={active ? styles.pane : [styles.pane, styles.hidden]} pointerEvents={active ? 'auto' : 'none'}>
      <Animated.View style={[ss.fill, style]}>
        <Screen headerPad={headerPad} onScroll={onScroll} bottomPad={bottomPad} active={active} />
      </Animated.View>
    </View>
  );
});

/**
 * The PRO tab for a member who isn't Pro: ProPage, straight on the screen —
 * what Pro adds and the way to sign up, with no options row. A Pro member (or
 * an admin) gets Home instead (ProHomeScreen), with Videos, Games and
 * Marketplace in the row above.
 */
function ProPane({ scrollRef, headerPad, bottomPad, onScroll }: {
  scrollRef: React.RefObject<ScrollView | null>;
  headerPad: number;
  bottomPad: number;
  onScroll?: (e: any) => void;
}) {
  return (
    <ScrollView
      ref={scrollRef}
      onScroll={onScroll}
      scrollEventThrottle={16}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingTop: headerPad + 12, paddingBottom: bottomPad, paddingHorizontal: GUTTER + 16 }}
      showsVerticalScrollIndicator={false}
    >
      <ProPage />
    </ScrollView>
  );
}

/**
 * Over FREE PRO's Home: in the Pro red, why PRO is open to everyone this
 * month — said up front, so the change in January isn't a surprise.
 */
function FreeProNotice() {
  return (
    <View style={styles.notice} accessibilityRole="text">
      <SteeringWheel size={18} color={COLOR_BLACK} strokeWidth={2.4} />
      <View style={styles.noticeWords}>
        <Text style={styles.noticeBody}>
          For the month of December, while we're setting up our PRO subscription, we are offering everyone access.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 14, paddingVertical: 12, borderRadius: 14,
    backgroundColor: colors.pro,
  },
  noticeWords: { flex: 1, gap: 2 },
  noticeBody: { fontSize: 12.5, lineHeight: 17, fontFamily: FONT_INTER.medium, color: COLOR_BLACK },
  feedHeader: { paddingBottom: 8 },
  // Every pane fills the space under the header; the showing one is on top.
  pane: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  // A pane whose tab isn't showing: still in the native tree, so a return to
  // it is a prop change rather than a rebuild. See paneAnim.
  hidden: { opacity: 0 },
});
