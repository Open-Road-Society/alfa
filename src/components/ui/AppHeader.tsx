import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, ScrollView, TouchableOpacity, StyleSheet, StatusBar, Image, Animated, Easing, Platform, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { Text } from '../../theme/Text';
import { FONT_INTER } from '../../constants/fonts';
import { type UnderlineTabsAction } from './UnderlineTabs';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { openHaptic } from '../../utils/haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { headerOffset, resetHeader } from '../../hooks/useHeaderScroll';
import { goBackToTop } from '../../hooks/useScrollTopOnBack';
import { ChevronLeft, Bookmark, Search } from 'lucide-react-native';
import { useSearch } from '../../providers/SearchProvider';
import Svg, { Line } from 'react-native-svg';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import NavDrawer from './NavDrawer';
import NotificationsBell from './NotificationsBell';
import { setHeaderTabsBox } from './headerTabsBox';
import { HEADER_TABLET, headerIcon } from './headerMetrics';
import GarageDoor from './GarageDoor';
import GaragePanel from '../cars/GaragePanel';
import GarageThumbs, { garageThumbsWidth } from '../cars/GarageThumbs';
import { useAppSelector } from '../../store/store';
import { useGetUserGarageQuery, useGetLoggedInUserQuery } from '../../api/apiService';
import BookmarksPanel from '../cars/BookmarksPanel';
import SharedModal, { PANE_GRABBER_H } from './SharedModal';
import { useBrandColor, useIsPro } from '../../hooks/useBrandColor';
import MainTabs, { DENSE_TRACK_H, type MainTab } from './MainTabs';
import type { AppStackParamList } from '../../navigation/types';
import { GUTTER, COLOR_BLACK, COLOR_WHITE, COLOR_BORDER, COLOR_COUNT_BADGE, APP_BG, SURFACE_BLACK, COLOR_DARK_GREY, TAB_IDLE_FG } from '../../constants/config';
import { colors, withAlpha } from '../../constants/colors';
import { useCountBadge } from '../../hooks/useCountBadge';
import HomeMessageBanner, { useHomeMessageInset, collapseLift } from '../homeMessages/HomeMessageBanner';
import { Tabs, TABS_HEIGHT, Button, Avatar as GAvatar, SPACE, SIZE, AVATAR_SIZE, useLayout } from 'gandini';
import { toPerson } from '../../utils/person';
import type { TabItem, IconName } from 'gandini';

type NavProp = NativeStackNavigationProp<AppStackParamList>;

const BTN = HEADER_TABLET ? 54 : 46;          // floating button edge length
/** How far the garage button runs in under the logo, so it reads as a tab pulled out from behind it. */
const GARAGE_TUCK = 14;
/** Each car photo on the garage tab — well inside the button's height. */
/** The garage's car photos: a step up on a tablet. */
const GARAGE_THUMB_SIZE = HEADER_TABLET ? 'list' : 'sm';
const GARAGE_THUMB = AVATAR_SIZE[GARAGE_THUMB_SIZE];
/** Around the photos: the same at the ends as above and below them. */
const GARAGE_THUMB_PAD = (BTN - GARAGE_THUMB) / 2;
/** The garage button's own chrome around its photos: padding either end, and the tucked-under length. */
const GARAGE_CHROME = GARAGE_THUMB_PAD * 2 + GARAGE_TUCK;
/** Shown before the room's been measured — what the button always showed. */
const GARAGE_THUMBS_DEFAULT = 2;

/**
 * As many of your cars' photos as fit in `room`, all of them if they do; when
 * they don't, the most that fit beside a "+N" for the rest.
 */
function fitGarageThumbs(count: number, room: number | null): number {
  if (room == null) return GARAGE_THUMBS_DEFAULT;
  const space = room - GARAGE_CHROME;
  if (garageThumbsWidth(count, false, GARAGE_THUMB_SIZE) <= space) return count;
  for (let n = count - 1; n > 1; n--) {
    if (garageThumbsWidth(n, true, GARAGE_THUMB_SIZE) <= space) return n;
  }
  return 1;
}

/** A bare button's drawn width: narrower than BTN, so the glyphs in the right-hand row sit closer. */
const BARE_W = HEADER_TABLET ? 46 : 38;
/** Your photo in the right-hand row: inside a bare button's width. */
/** Its touch target, back out to BTN — neighbours' slop overlaps, and the one under the finger wins. */
const BARE_SLOP = { left: (BTN - BARE_W) / 2, right: (BTN - BARE_W) / 2 };
// Half the button: the logo square (and the garage tab's far end) read as a
// circle. Was the app's shared corner (20), which only came out round at 40.
const BTN_RADIUS = BTN / 2;
const ROW_PAD_V = HEADER_TABLET ? 14 : 8;     // vertical padding around the button row

/**
 * How far below the safe-area inset the button row starts.
 *
 * iOS notch/island insets already clear the status bar generously, so the full
 * pad on top of them leaves the header sitting low. Android's inset is the
 * status bar height exactly and needs the breathing room.
 */
const TOP_OFFSET = Platform.OS === 'ios' ? 0 : ROW_PAD_V;

const ICON = COLOR_BLACK;

/**
 * The back button beside the logo — off for now. With the sections moved into
 * the home screen's tabs and the menu, there's little left to go back through,
 * and a button that rarely appears read as clutter when it did. Everything
 * behind it is intact: set this to true and it slides back in wherever
 * there's history. Screens with a back of their own (a group's page) keep it.
 */
const SHOW_HEADER_BACK = false;

/** The back button is narrower than the others — a chevron, not a destination. */
const BACK_W = 30;
/** Space between the back button and the logo, same as the right-hand row. */
const BACK_GAP = 7;

/** The bar's side padding: the app's gutter, no extra — the back button's travel has to clear it too. */
const BAR_PAD_H = HEADER_TABLET ? 18 : GUTTER;
/** The header buttons' inset from the screen edge — for rows that should line up with them. */
export const HEADER_GUTTER = BAR_PAD_H;
/**
 * Where the back button starts: fully past the left edge of the screen, with
 * room for its shadow, so it arrives from outside rather than fading up in
 * place. Always further out than the space opening beside the logo grows, so
 * it never passes over the logo on the way in.
 */
const BACK_ENTER_FROM = -(BAR_PAD_H + BACK_W + 8);


/** How far the scrim carries on past the buttons before it's gone. */
const SCRIM_FADE = 18;
/**
 * Where the bar's own scrim is gone by: short of the button row's foot, so
 * its tail doesn't shade the top of a photo starting just below the bar.
 */
const BAR_SCRIM_SHORT = 12;

/**
 * Height the header occupies below the safe-area inset.
 */
export const APP_HEADER_HEIGHT = BTN + TOP_OFFSET + ROW_PAD_V;

/**
 * Top padding a screen's scroll content needs so its first item starts clear of
 * the floating buttons. The bar is an absolute overlay and reserves no layout
 * space, so content scrolls up underneath it.
 */
/**
 * A tablet on its side: the main tabs ride in the button row, in the room
 * between the logo and garage and the buttons on the right, rather than in a
 * row of their own beneath it. The section's options still get their row.
 */
export function useInlineTabs(): boolean {
  // Any tablet, held either way: upright, the row scrolls sideways if the tabs run out of room.
  const { isPhone } = useLayout();
  return !isPhone;
}

/** The main tab row's height: none when the tabs ride in the button row. */
export function useHeaderTabsHeight(): number {
  return useInlineTabs() ? 0 : HEADER_TABS_HEIGHT;
}

export function useHeaderPad({ tabs = false, subTabs = false, proSubTabs = false }: {
  tabs?: boolean;
  subTabs?: boolean;
  /** PRO's options row, which is taller than a section's — see PRO_SUB_TABS_HEIGHT. */
  proSubTabs?: boolean;
} = {}): number {
  const insets = useSafeAreaInsets();
  const tabsH = useHeaderTabsHeight();
  return insets.top + APP_HEADER_HEIGHT + (tabs ? tabsH : 0)
    + (proSubTabs ? PRO_SUB_TABS_HEIGHT : subTabs ? HEADER_SUB_TABS_HEIGHT : 0);
}

/** gandini's Tabs: the tab and the track's padding round it. */
const TAB_TRACK_H = TABS_HEIGHT.md;

/** The home sections' icons on their tabs, by key. */
/** PRO's options' icons, by key — murray's ProSubTabs uses the same ones. The landing (PRO Home) is FeedScreen's LANDING. */
const PRO_TAB_ICONS: Record<string, IconName> = { __landing: 'home', videos: 'video', games: 'gamepad', finds: 'binoculars', routes: 'route', market: 'bag' };
const TAB_ICONS: Record<string, IconName> = { feed: 'home', events: 'calendar', groups: 'users', cars: 'car', members: 'user', photography: 'camera', spotting: 'eye' };

/** The header's tabs as gandini's: an icon by key, Home icon-only, PRO (coloured) as gandini's Pro tab. */
function toTabItems(tabs: HeaderTab[]): TabItem[] {
  return tabs.map((t: any) => ({ key: t.key, label: t.label, icon: TAB_ICONS[t.key], iconOnly: t.iconOnly, pro: !!t.color, count: t.count ?? undefined }));
}

/** Extra room between the button row and the tab row under it. */
const TABS_GAP = 3;

/**
 * Height of the tab row under the buttons, on screens that have one: the
 * tabs' track (MainTabs' DENSE_TRACK_H), the room above it (TABS_GAP) and under it (tabsRow's paddingBottom, 4).
 */
export const HEADER_TABS_HEIGHT = TAB_TRACK_H + 4 + TABS_GAP;

/** One of the smaller options under the main tabs — see SubTabsRow. */
/** The shorter track the options sit in — gandini's Tabs at size sm. */
const SUB_TRACK_H = SIZE.md + SPACE.xs * 2;
const SUB_TAB_H = SUB_TRACK_H + 8;
/**
 * The extra height the tab row grows by when a section's options show under
 * it: the options themselves and the room below them. A screen whose content
 * sits under them pads with `useHeaderPad({ tabs: true, subTabs: true })`.
 */
export const HEADER_SUB_TABS_HEIGHT = SUB_TAB_H;
/**
 * PRO's options instead: a contained track like the main row's (MainTabs,
 * dense) rather than plain labels, so a little taller, with room under it.
 */
export const PRO_SUB_TABS_HEIGHT = SUB_TRACK_H + 8;

/** One entry in the header's tab row — see MainTabs. */
export type HeaderTab = MainTab;

/**
 * Floating header button — a rounded square fully filled with the brand color,
 * sitting below the status bar. `wide` relaxes the fixed width for buttons
 * that carry a label.
 */
/**
 * The menu glyph: two bars rather than lucide's three. Drawn on lucide's
 * 24-unit grid with its bar length and round caps, so it sits beside the
 * other header icons at the same weight — just one bar lighter.
 */
function MenuBars({ size, color, strokeWidth }: { size: number; color: string; strokeWidth: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Line x1={4} y1={8} x2={20} y2={8} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Line x1={4} y1={16} x2={20} y2={16} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </Svg>
  );
}

/**
 * The tab row under the header's buttons.
 *
 * It rides the same `headerOffset` as the buttons, but only for the first
 * APP_HEADER_HEIGHT of the trip: the buttons carry on off the top, and the
 * row stops just under the status bar and sticks there, so it's always in
 * reach. Its background is HeaderGround's, behind the whole header.
 */
/**
 * The background behind the whole header — status bar, buttons and tabs — on
 * a screen with tabs: a black-tinted blur.
 *
 * It rides up with the header for the same distance the tab row does, so
 * once the row sticks it covers the status bar and the row and nothing more.
 * It starts TABS_STUCK_RISE above the top of the screen for that reason:
 * off-screen at rest, that's the part that slides down behind the status bar
 * as the rest goes up. Moving a blur is fine on iOS where fading one isn't,
 * so nothing here animates but its position.
 */
function HeaderGround({ height, inset = 0 }: { height: number; inset?: number }) {
  const lift = headerOffset.interpolate({
    inputRange: [-TABS_STUCK_RISE, 0],
    outputRange: [-TABS_STUCK_RISE, 0],
    extrapolate: 'clamp',
  });
  // Up by the home message banner's collapse too, so its foot stays under the tabs.
  const translateY = inset ? Animated.add(lift, collapseLift(inset)) : lift;
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.ground, { top: -TABS_STUCK_RISE, height: height + TABS_STUCK_RISE + SCRIM_FADE, transform: [{ translateY }] }]}
    >
      {/* A fade rather than a band, as the profile's header has: the feed
          scrolls up behind the buttons and tabs and darkens away under them,
          the page's ground at the top easing to nothing past the tab row. */}
      <LinearGradient
        colors={[withAlpha(APP_BG, 0.96), withAlpha(APP_BG, 0.88), withAlpha(APP_BG, 0)]}
        locations={[0, 0.72, 1]}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}

function HeaderTabs({ tabs, activeTab, onTabPress, subTabs, activeSubTab, onSubTabPress, subTabsAction, proSubTabs = false, top, inset = 0, under }: {
  /** The main tabs' place in the button row, when they're there — see UnderBox. */
  under?: UnderBox | null;
  tabs: HeaderTab[];
  /** Draw the options as PRO's contained track — see ProTabsRow. */
  proSubTabs?: boolean;
  activeTab?: string;
  onTabPress?: (key: string) => void;
  subTabs?: HeaderTab[];
  activeSubTab?: string;
  onSubTabPress?: (key: string) => void;
  subTabsAction?: SubTabsAction;
  top: number;
  /** The home message banner's room above the row; the row closes it up as the banner collapses. */
  inset?: number;
}) {
  /**
   * Whether the row has stuck — for the heavier weight it takes there: scaled
   * down, a weight reads lighter, so the stuck tabs step up to Inter Black.
   * A font can't ride the native driver, so this flips as the row arrives
   * rather than easing with it.
   */
  // A Pro member's lit tab is the Pro red, lettered black.
  const isPro = useIsPro();
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    let on = false;
    const id = headerOffset.addListener(({ value }) => {
      const next = value <= -APP_HEADER_HEIGHT + 1;
      if (next !== on) { on = next; setStuck(next); }
    });
    return () => headerOffset.removeListener(id);
  }, []);
  const headerLift = headerOffset.interpolate({
    inputRange: [-TABS_STUCK_RISE, 0],
    outputRange: [-(TABS_STUCK_RISE - TABS_STUCK_TIGHTEN), 0],
    extrapolate: 'clamp',
  });
  const lift = inset ? Animated.add(headerLift, collapseLift(inset)) : headerLift;
  // On a tablet on its side the main tabs are in the button row (AppHeader);
  // this row is only the section's options, if it has any.
  const inline = useInlineTabs();
  if (inline && !subTabs?.length) return null;
  const subH = subTabs?.length ? (proSubTabs ? PRO_SUB_TABS_HEIGHT : HEADER_SUB_TABS_HEIGHT) : 0;

  return (
    <Animated.View style={[styles.tabs, subTabs?.length ? (proSubTabs ? styles.tabsWithProSubs : styles.tabsWithSubs) : null, inline && { height: subH }, { top, transform: [{ translateY: lift }] }]}>
      {/* The pills are MainTabs. What's the header's own is how the row
          rides it: as the row sticks it only moves up — same size, same
          horizontal place, flush with the header's buttons. */}
      {/* Mounted for good: the row stays the same whichever section is
          showing, and the section's own options open beneath it. */}
      {/* gandini's Tabs — the same row murray's home page draws. */}
      {inline ? null : (
        <View style={styles.tabsRow}>
          <Tabs items={toTabItems(tabs)} value={activeTab ?? ''} onChange={(k) => onTabPress?.(k)} />
        </View>
      )}
      {subTabs?.length && proSubTabs ? (
        // PRO's options: one row for all of PRO's screens, so switching
        // between them slides the thumb rather than redrawing the row.
        <ProTabsRow tabs={subTabs} value={activeSubTab} onChange={onSubTabPress} under={inline ? under : null} />
      ) : subTabs?.length ? (
        <SubTabsRow
          // Keyed on the set of options, so moving to another section fades
          // its options in fresh rather than swapping labels in place.
          key={subTabs.map((t) => t.key).join('|')}
          tabs={subTabs}
          value={activeSubTab}
          onChange={onSubTabPress}
          action={subTabsAction}
          under={inline ? under : null}
        />
      ) : null}
    </Animated.View>
  );
}

/**
 * The section's options, under the main tabs: plain labels straight on the
 * header's ground, no band or track — a quieter level below the row above.
 * The lit one in white on a grey pill; the rest grey. Its first
 * label lines up with the inside of the main row's track. Scrolls sideways
 * if they run long.
 */
function SubTabsRow({ tabs, value, onChange, action, under }: {
  tabs: HeaderTab[];
  value?: string;
  onChange?: (key: string) => void;
  action?: SubTabsAction;
  under?: UnderBox | null;
}) {
  return (
    <Reanimated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(120)} style={[styles.subRow, styles.subRowInner, under && underStyle(under)]}>
      {/* gandini's Tabs again, labels only — the section's views. */}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Tabs size="sm" fill={!!under} items={tabs.map(({ key, label }) => ({ key, label }))} value={value ?? ''} onChange={(k) => onChange?.(k)} />
      </View>
      {action ? <Button variant="secondary" size="sm" icon="plus" label={action.label} onPress={() => action.onPress()} /> : null}
    </Reanimated.View>
  );
}

/**
 * PRO's options, under the main tabs: the main row's own contained track at
 * the same gutters, the tabs scrolling inside it once they run past it. The
 * picked one on a Pro-red thumb, lettered black, sliding to it; the rest in
 * the Pro red, so the row reads as PRO's. Each with its icon (PRO_TAB_ICONS).
 */
function ProTabsRow({ tabs, value, onChange, under }: {
  tabs: HeaderTab[];
  value?: string;
  onChange?: (key: string) => void;
  under?: UnderBox | null;
}) {
  return (
    <Reanimated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(120)} style={[styles.proSubRow, styles.subRowInner, under && underStyle(under)]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Tabs tone="pro" size="sm" fill={!!under} items={tabs.map(({ key, label }) => ({ key, label, icon: PRO_TAB_ICONS[key] }))} value={value ?? ''} onChange={(k) => onChange?.(k)} />
      </View>
    </Reanimated.View>
  );
}

/**
 * Where the main tabs sit when they ride in the button row (a tablet on its
 * side), across the window — so a section's options line up beneath them,
 * the same width.
 */
type UnderBox = { x: number; width: number };
const underStyle = (b: UnderBox) => ({ paddingHorizontal: 0, marginLeft: b.x, width: b.width });

/** An action at the end of a section's options. */
export type SubTabsAction = UnderlineTabsAction;

/** An unlit option's lettering — quieter than the main row's white. */
const SUB_IDLE_FG = TAB_IDLE_FG;

function FloatingButton({
  onPress, children, label, tint, wide, bare, outlined, round, style,
}: {
  onPress: () => void;
  children: React.ReactNode;
  label: string;
  tint: string;
  wide?: boolean;
  /**
   * No fill — just the glyph, like the notifications bell beside it.
   *
   * For the controls that aren't destinations. The shadow stays either way:
   * the bar floats over content of any brightness, and an unbacked white icon
   * needs it to stay legible over a pale photo.
   */
  bare?: boolean;
  /**
   * Outlined instead of filled: a white hairline over a barely-there black
   * ground. Between `bare` and the brand fill — enough of a surface to read as
   * a button, without claiming the brand colour.
   */
  outlined?: boolean;
  /** A full circle rather than the rounded square — the profile photo's. */
  round?: boolean;
  /** Last word on the button's own box — the garage's tab shape. */
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={label}
      // Bare buttons are drawn narrower so their glyphs sit closer; the slop
      // gives each its full width back to the touch.
      hitSlop={bare ? BARE_SLOP : undefined}
      // The color lives on the shadowed view itself: iOS won't cast a shadow
      // from a view with no background, and it guarantees the tint fills the
      // button rather than relying on an absolutely-positioned sibling.
      style={[
        styles.btn,
        wide && styles.btnWide,
        round && styles.btnRound,
        bare ? styles.btnBare
          : outlined ? styles.btnOutlined
          : { backgroundColor: tint },
        style,
      ]}
    >
      {/* Round (your photo): no clip — gandini's Avatar crops itself, and its Pro wheel sits on the edge. */}
      <View style={[styles.btnIcon, wide && styles.btnIconWide, round && styles.btnRound, round && styles.btnIconOpen]}>{children}</View>
    </TouchableOpacity>
  );
}

interface AppHeaderProps {
  /**
   * Reserve layout space for the header instead of floating over the content.
   * Screens whose scroll container applies `useHeaderPad()` leave this off so
   * their content passes under the buttons.
   */
  spacer?: boolean;
  /**
   * A row of tabs under the buttons — "Your Feed" on the home screen. When the
   * header scrolls away the buttons leave, but this row stops at the top of
   * the screen and stays, so it can be used however far down you are. A
   * screen with tabs pads its content with `useHeaderPad({ tabs: true })`.
   */
  tabs?: HeaderTab[];
  /** The tab that's lit — the one whose content is showing. */
  activeTab?: string;
  onTabPress?: (key: string) => void;
  /**
   * A smaller row of options under the tabs — the section you're in, its
   * views. The tab row stays as it is and grows to show them beneath.
   */
  subTabs?: HeaderTab[];
  /** The option that's lit. */
  activeSubTab?: string;
  onSubTabPress?: (key: string) => void;
  /** An action at the end of the options — Events' Add New. */
  subTabsAction?: SubTabsAction;
  /** The options are PRO's: drawn as a contained track (ProTabsRow), a little taller. */
  proSubTabs?: boolean;
  /**
   * What the logo does on a screen that's already where it leads — the home
   * feed refreshing itself. Left out, the logo goes to the home feed.
   */
  onLogoPress?: () => void;
  /**
   * Show the current home message — "Message from Matt" — between the buttons
   * and the tabs, when there is one. The home screen only. Its room is
   * `useHomeMessageInset()`; how much of it is open is `homeMessageCollapse`,
   * which the screen drives from the feed's scroll.
   */
  /**
   * No dark ground fading down behind the tabs — for a screen that's a map
   * running up behind the header (Photography), which the ground would hide.
   * The scrim behind the buttons and status bar stays.
   */
  clearGround?: boolean;
  homeMessage?: boolean;
}

export default function AppHeader({ spacer, tabs, activeTab, onTabPress, subTabs, activeSubTab, onSubTabPress, subTabsAction, proSubTabs = false, onLogoPress, homeMessage = false, clearGround = false }: AppHeaderProps = {}) {
  /** How much the options row adds under the tabs, when there is one. */
  const subRowH = subTabs?.length ? (proSubTabs ? PRO_SUB_TABS_HEIGHT : HEADER_SUB_TABS_HEIGHT) : 0;
  const inlineTabs = useInlineTabs() && !!tabs?.length;
  const inlineRef = useRef<View>(null);
  const [under, setUnder] = useState<UnderBox | null>(null);
  const measureInline = useCallback(() => {
    inlineRef.current?.measureInWindow((x, _y, width) => {
      setUnder((b) => (b && Math.abs(b.x - x) < 1 && Math.abs(b.width - width) < 1 ? b : { x, width }));
      setHeaderTabsBox({ x, width });
    });
  }, []);
  // Shared with the screen below, for rows that line up under the tabs.
  useEffect(() => { if (!inlineTabs) setHeaderTabsBox(null); }, [inlineTabs]);
  const tabsRowH = useHeaderTabsHeight();
  // Room for the home message banner, when this header shows one and there is one.
  const messageInset = useHomeMessageInset(homeMessage);
  const badge = useCountBadge();
  const navigation = useNavigation<NavProp>();
  const userInfo = useAppSelector((s) => s.auth.userInfo);
  const insets = useSafeAreaInsets();
  const { isLoggedIn } = useAppSelector((s) => s.auth);
  const { openSearch } = useSearch();
  const [drawerOpen, setDrawerOpen] = useState(false);
  // Where the menu button sits, captured at press time — the drawer grows out
  // of that rectangle, so it has to be measured, not assumed.
  const menuRef = useRef<View>(null);
  const [drawerOrigin, setDrawerOrigin] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  // The garage opens the same way — measured off its own button.
  const garageRef = useRef<View>(null);
  const [garageOpen, setGarageOpen] = useState(false);
  const [garageOrigin, setGarageOrigin] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const openGarage = useCallback(() => {
    const node = garageRef.current;
    if (!node) { setGarageOpen(true); return; }
    node.measureInWindow((x, y, w, h) => {
      setGarageOrigin({ x, y, w, h });
      setGarageOpen(true);
    });
  }, []);
  const openDrawer = useCallback(() => {
    openHaptic();
    const node = menuRef.current;
    if (!node) { setDrawerOpen(true); return; }
    node.measureInWindow((x, y, w, h) => {
      setDrawerOrigin({ x, y, w, h });
      setDrawerOpen(true);
    });
  }, []);

  // Buttons carry the brand color; icons are black on top of it.
  const tint = useBrandColor();
  const isPro = useIsPro();

  // `headerOffset` is shared across screens, so a screen left mid-scroll would
  // otherwise hand the next one a header that's still slid off-screen.
  useEffect(() => { resetHeader(); }, []);

  // Any screen with somewhere to return to gets a back button ahead of the
  // logo. `canGoBack` isn't reactive, so it's re-read whenever this screen comes
  // into focus — tab screens stay mounted, and the tab history behind them can
  // change while they're out of view.
  const [hasHistory, setHasHistory] = useState(() => navigation.canGoBack());
  useFocusEffect(useCallback(() => { setHasHistory(navigation.canGoBack()); }, [navigation]));
  const canGoBack = SHOW_HEADER_BACK && hasHistory;

  // Starts collapsed so arriving on a screen pushes the button in from the edge
  // and eases the logo over to make room, rather than the logo simply being
  // there.
  // Width can't run on the native driver, and neither can anything sharing
  // this value with it.
  // Starts where it belongs. It used to start collapsed and run a 700ms,
  // JS-driven width animation on every screen arrival — the same moment the
  // screen was doing its first render, so both stuttered and the page read
  // as still arriving. It only moves now when a screen's history changes
  // under it, which is rare.
  const backProgress = useRef(new Animated.Value(canGoBack ? 1 : 0)).current;
  const firstBack = useRef(true);
  useEffect(() => {
    if (firstBack.current) { firstBack.current = false; return; }
    Animated.timing(backProgress, {
      toValue: canGoBack ? 1 : 0,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [canGoBack, backProgress]);

  const { data: garageData } = useGetUserGarageQuery(undefined, { skip: !isLoggedIn });
  const garageCars = garageData?.entries ?? [];
  // Only once the garage has loaded — not a dot that flashes on every launch.
  const garageEmpty = !!garageData && garageCars.length === 0;
  /**
   * The room the garage button has to grow into: everything between the logo
   * and the right-hand row. Measured rather than worked out, since that row
   * changes — the bell is only there with something in it, the bookmarks
   * only once there's one — and the back button slides in on its own.
   */
  const [garageRoom, setGarageRoom] = useState<number | null>(null);
  const garageThumbMax = fitGarageThumbs(garageCars.length, inlineTabs ? null : garageRoom);

  // Bookmarked models, from the live profile — the button appears with the first.
  const { data: me } = useGetLoggedInUserQuery(undefined, { skip: !isLoggedIn });
  // Posts and car models together — the button's panel has a tab for each.
  const bookmarkCount = (me?.modelBookmarks?.length ?? 0) + (me?.makeBookmarks?.length ?? 0)
    + (me?.postBookmarks?.length ?? 0) + (me?.carBookmarks?.length ?? 0);
  const bookmarksRef = useRef<View>(null);
  /** The bookmarks pane, slid up from the foot of the screen. */
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const openBookmarks = useCallback(() => setBookmarksOpen(true), []);
  /** A row's page, opened once the pane has slid away (see onDismissed). */
  const afterBookmarks = useRef<(() => void) | null>(null);
  const leaveBookmarks = useCallback((go: () => void) => {
    afterBookmarks.current = go;
    setBookmarksOpen(false);
  }, []);

  // Fully faded by the time it's travelled its own height — about where the
  // status bar would start to cut it off.
  const barFade = headerOffset.interpolate({
    inputRange: [-APP_HEADER_HEIGHT, 0],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const go = (screen: string, params?: object) =>
    (navigation as any).navigate('MainTabs', { screen, params });

  return (
    <>
      {/* The bar is transparent, so the status bar shows the screen behind it. */}
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {spacer && <View style={{ height: insets.top + APP_HEADER_HEIGHT + messageInset + (tabs?.length ? tabsRowH : 0) + (tabs?.length ? subRowH : 0) }} />}

      {tabs?.length && !clearGround ? (
        <HeaderGround
          height={insets.top + APP_HEADER_HEIGHT + messageInset + tabsRowH + subRowH}
          inset={messageInset}
        />
      ) : null}

      {/* A scrim from the very top of the device down past the button row.
          The bar floats over whatever the screen is showing, and against a
          photo — which is most of this app — black icons on brand-coloured
          squares sat on top of the picture with nothing separating them, and
          the status bar's own clock and battery competed with it. It rides the
          same offset as the bar, so it leaves with it on scroll. */}
      <Animated.View
        style={[
          styles.scrim,
          {
            height: insets.top + APP_HEADER_HEIGHT - BAR_SCRIM_SHORT,
            transform: [{ translateY: headerOffset }],
          },
        ]}
        pointerEvents="none"
      >
        <LinearGradient
          // The page's own ground (APP_BG) rather than black: over the
          // page it vanishes, so the header area and the screen read as one
          // surface, and over a photo it still darkens as before.
          colors={[withAlpha(APP_BG, 0.86), withAlpha(APP_BG, 0.62), withAlpha(APP_BG, 0)]}
          locations={[0, 0.6, 1]}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      {/* Sits below the status bar, not behind it. Slides up out of view when
          the screen is scrolled down, back in when scrolled up. */}
      <Animated.View
        style={[
          styles.bar,
          {
            top: insets.top + TOP_OFFSET,
            transform: [{ translateY: headerOffset }],
            // Fades as it slides, over the same stretch, so the buttons dissolve
            // on the way out rather than being cut off by the top of the screen.
            opacity: barFade,
          },
        ]}
        pointerEvents="box-none"
      >
        <View style={[styles.leftActions, inlineTabs && styles.leftActionsInline]}>
        {/* Back — collapses to nothing on a screen with no history. */}
        <Animated.View
          style={{ width: backProgress.interpolate({ inputRange: [0, 1], outputRange: [0, BACK_W + BACK_GAP], extrapolateLeft: 'clamp' }) }}
          pointerEvents={canGoBack ? 'box-none' : 'none'}
          accessibilityElementsHidden={!canGoBack}
          importantForAccessibility={canGoBack ? 'auto' : 'no-hide-descendants'}
        >
          <Animated.View
            style={{
              transform: [{ translateX: backProgress.interpolate({ inputRange: [0, 1], outputRange: [BACK_ENTER_FROM, 0] }) }],
            }}
          >
            <TouchableOpacity
              // Lands the screen it returns to at the top, header showing — see
              // useScrollTopOnBack. Swipe/hardware back keep their place.
              onPress={() => goBackToTop(navigation)}
              activeOpacity={0.75}
              hitSlop={{ top: 6, bottom: 6, left: 10, right: 4 }}
              accessibilityRole="button"
              accessibilityLabel="Back"
              style={[styles.btn, styles.btnOutlined, styles.backBtn]}
            >
              <ChevronLeft size={22} color={COLOR_WHITE} strokeWidth={2.4} />
            </TouchableOpacity>
          </Animated.View>
        </Animated.View>

        {/* Logo returns to the home feed — the Feed tab, at its top. Over the
            garage button, which tucks in behind it. */}
        <View style={styles.logoOnTop}>
        <FloatingButton
          label={isPro ? 'Home feed, Pro member' : 'Home feed'}
          // The brand colour: Pro red for a Pro account, blue otherwise.
          tint={tint}
          onPress={() => {
            // A tap you can feel — no permissions or native setup behind it,
            // and a no-op on a device without a haptic engine.
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            if (onLogoPress) onLogoPress();
            else go('FeedTab', { screen: 'Feed', params: { tab: 'feed', at: Date.now() } });
          }}
        >
          <Image
            source={require('../../../assets/logo.png')}
            style={styles.logo}
            tintColor={ICON}
          />
        </FloatingButton>
        </View>

        {/* Garage, a tab pulled out from behind the logo: a garage-door icon
            in place of the word, and as many of your cars as there's room
            for. Opens in place rather than navigating to the garage tab. */}
        <View style={inlineTabs ? styles.garageRoomInline : styles.garageRoom} onLayout={inlineTabs ? undefined : (e) => setGarageRoom(e.nativeEvent.layout.width)}>
        <View ref={garageRef} collapsable={false}>
          <FloatingButton
            label="Garage"
            // A solid black fill, no border: the same box as the logo's, so
            // the two read as one pair at the same height.
            tint={COLOR_BLACK}
            // Always laid out wide: the tab sizes to what's in it, door alone or not.
            wide
            style={[styles.garageTab, garageCars.length > 0 && styles.garageTabCars, garageEmpty && styles.garageTabEmpty]}
            onPress={openGarage}
          >
            {/* Your cars are the button; the door only stands in for an empty garage. */}
            {garageCars.length > 0 ? (
              <GarageThumbs cars={garageCars} max={garageThumbMax} size={GARAGE_THUMB_SIZE} />
            ) : (
              <View>
                <GarageDoor size={headerIcon(23)} color={COLOR_WHITE} strokeWidth={2.4} />
                {/* No cars yet: a notice dot, the nudge to add the first. */}
                {garageEmpty && <View style={[styles.garageDot, { backgroundColor: badge.bg }]} />}
              </View>
            )}
          </FloatingButton>
        </View>
        </View>
        </View>

        {/* A tablet on its side: the main tabs here, in the room between. */}
        {inlineTabs ? (
          <View style={styles.inlineTabs}>
            <View ref={inlineRef} collapsable={false} onLayout={measureInline} style={styles.inlineTabsTrack}>
              <Tabs items={toTabItems(tabs!)} value={activeTab ?? ''} onChange={(k) => onTabPress?.(k)} />
            </View>
          </View>
        ) : null}

        {/* Right — notifications unfilled, then bookmarks, search and menu.
            Search moved to the tab bar: it's something you do *while* looking
            at something, and the bar is on screen at all times where this row
            scrolls away with the header. */}
        <View style={styles.rightActions}>
          {/* Leads the row, and unfilled. The four buttons after it are places
              you choose to go; this one is the app telling you something, and
              a fifth identical pill made that indistinguishable. Always
              present — only its count bubble comes and goes. */}
          <NotificationsBell />

          {/* Your bookmarks — only once there's one. Opens in place, like the
              bell and the garage. */}
          {bookmarkCount > 0 && (
            // As tight to the bell as search is to it — one spacing for the three.
            <View ref={bookmarksRef} collapsable={false} style={styles.bookmarkTight}>
              <FloatingButton label="Bookmarks" tint={tint} bare round onPress={openBookmarks}>
                <Bookmark size={headerIcon(21)} color={COLOR_WHITE} strokeWidth={2.4} />
              </FloatingButton>
            </View>
          )}

          {/* Search. */}
          <FloatingButton
            label="Search"
            tint={tint}
            bare round
            // Tucked a little closer to the bookmark before it.
            style={bookmarkCount > 0 && styles.searchAfterBookmark}
            onPress={openSearch}
          >
            <Search size={headerIcon(22)} color={COLOR_WHITE} strokeWidth={2.4} />
          </FloatingButton>

          {/* Your profile photo, just left of the menu. */}
          <FloatingButton
            label="Your profile"
            tint={tint}
            bare round
            // A little closer to search than the row's spacing.
            style={styles.profileTight}
            onPress={() => (navigation as any).navigate('MainTabs', { screen: 'FeedTab', params: { screen: 'Profile' } })}
          >
            <GAvatar person={toPerson(userInfo as any)} size="md" />
          </FloatingButton>

          {/* No badge. An unread message raises a notice in the bell next to
              this button — a red dot on the menu could only say that something
              somewhere was waiting, and left you to open the drawer and hunt
              for it. The notice says who wrote and opens the conversation. */}
          <View ref={menuRef} collapsable={false}>
            <FloatingButton
              label="Menu"
              tint={tint}
              bare round
              onPress={openDrawer}
            >
              <MenuBars size={headerIcon(24)} color={COLOR_WHITE} strokeWidth={2.2} />
            </FloatingButton>
          </View>
        </View>
      </Animated.View>

      {tabs?.length ? (
        <HeaderTabs
          tabs={tabs}
          activeTab={activeTab}
          onTabPress={onTabPress}
          subTabs={subTabs}
          activeSubTab={activeSubTab}
          onSubTabPress={onSubTabPress}
          subTabsAction={subTabsAction}
          proSubTabs={proSubTabs}
          top={insets.top + APP_HEADER_HEIGHT + messageInset}
          inset={messageInset}
          under={under}
        />
      ) : null}

      {/* Between the buttons and the tabs, riding the header out and back. */}
      {homeMessage && messageInset ? (
        <HomeMessageBanner top={insets.top + APP_HEADER_HEIGHT} fadeOver={APP_HEADER_HEIGHT + messageInset} />
      ) : null}

      <NavDrawer visible={drawerOpen} origin={drawerOrigin} onClose={() => setDrawerOpen(false)} />
      <GaragePanel visible={garageOpen} origin={garageOrigin} onClose={() => setGarageOpen(false)} drop />
      <SharedModal
        visible={bookmarksOpen}
        onClose={() => setBookmarksOpen(false)}
        // Most of the screen, just the grabber over the tabs: no title row,
        // no fade.
        heightRatio={0.9}
        hideHeader
        headFade={false}
        onDismissed={() => { const go = afterBookmarks.current; afterBookmarks.current = null; go?.(); }}
      >
        {/* Starts clear of the floating grabber — see PANE_GRABBER_H. */}
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: PANE_GRABBER_H }}>
          <BookmarksPanel leave={leaveBookmarks} />
        </ScrollView>
      </SharedModal>
    </>
  );
}


/**
 * Taken off the tab row's top padding once it sticks: under the status bar
 * the full padding read as a gap, where under the buttons it was breathing
 * room.
 */
const TABS_STUCK_TRIM = 6 + TABS_GAP;
/** How far the tab row (and the ground behind it) travels up before it sticks. */
/**
 * How far the tab row rises when the header collapses — exported so a screen
 * that pins something under the header can rise with it, rather than leave a
 * gap where the buttons were.
 */
/**
 * How much further the header's ground rises than the tabs do, once stuck.
 * Scaled down, the pills leave most of their row empty below them; the ground
 * and anything pinned under it close that up, while the tabs stop where they
 * are under the status bar.
 */
// Kept small: closed up all the way, the ground's edge ran right under the
// docked pills with nothing beneath them.
const TABS_STUCK_TIGHTEN = 4;
export const TABS_STUCK_RISE = APP_HEADER_HEIGHT + TABS_STUCK_TRIM + TABS_STUCK_TIGHTEN;

/** Room before the first tab: the global gutter, so it lines up with the header's buttons and the page under it. */
const TABS_START_PAD = GUTTER;


const styles = StyleSheet.create({
  // Over the scrim and level with the buttons, so it covers the content
  // scrolling under it once it sticks.
  tabs: {
    position: 'absolute',
    left: 0, right: 0,
    height: HEADER_TABS_HEIGHT,
    zIndex: 21,
  },
  // Grown to hold the section's options beneath the main row.
  tabsWithSubs: { height: HEADER_TABS_HEIGHT + HEADER_SUB_TABS_HEIGHT },
  tabsWithProSubs: { height: HEADER_TABS_HEIGHT + PRO_SUB_TABS_HEIGHT },
  // Full width, black, flush under the main row.
  subRow: { height: HEADER_SUB_TABS_HEIGHT },
  subRowInner: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: GUTTER },
  // PRO's track, with a little room above it and the rest below.
  proSubRow: { height: PRO_SUB_TABS_HEIGHT, paddingTop: 2 },
  // Under the scrim and the buttons, over the screen's content.
  ground: { position: 'absolute', left: 0, right: 0, zIndex: 18 },
  // MainTabs' row, with the header's own room at the end and below.
  tabsRow: {
    // Less above than below: the pills sit up near the buttons they belong
    // to, and the room under them parts the row from the page.
    paddingTop: TABS_GAP,
    paddingBottom: 4,
    paddingHorizontal: GUTTER,
  },

  // Behind the bar, and starting at the physical top of the screen rather than
  // below the safe-area inset — the status bar is translucent, so the content
  // runs underneath it too.
  scrim: {
    position: 'absolute',
    top: 0, left: 0, right: 0,
    zIndex: 19,
  },

  bar: {
    position: 'absolute',
    left: 0, right: 0,
    zIndex: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: BAR_PAD_H,
    // A touch more on the left, where the logo would otherwise sit tight to the edge.
    paddingLeft: BAR_PAD_H + 4,
  },

  // Takes what the right-hand row leaves, so the garage button can grow into it.
  leftActions:  { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' },
  // With the tabs between: only as wide as the logo and garage.
  leftActionsInline: { flex: 0, flexShrink: 0 },
  garageRoomInline: { marginLeft: -GARAGE_TUCK },
  // The tabs' room: what's left between the two ends, the row centred in it.
  // Clipped to its room: a long row of tabs scrolls inside it and never
  // spreads over the buttons either side — the bell, when it appears, has
  // to have its place on the right.
  inlineTabs: { flex: 1, minWidth: 0, alignItems: 'center', paddingHorizontal: 12, overflow: 'hidden' },
  inlineTabsTrack: { maxWidth: '100%' },
  // The garage button's room: off the logo by 7, and kept 7 clear of the
  // right-hand row. The button sits at its start, at its own width.
  garageRoom:   { flex: 1, minWidth: 0, marginLeft: -GARAGE_TUCK, marginRight: 7, alignItems: 'flex-start' },
  // Over the garage tab — zIndex for iOS, a higher elevation for Android,
  // which stacks siblings by elevation.
  logoOnTop:    { zIndex: 2, elevation: 8 },
  // Square where it disappears under the logo, and padded past it so the door
  // clears the logo's edge.
  // The logo's height, set here so nothing inside can grow it.
  garageTab: {
    height: BTN,
    paddingLeft: 12 + GARAGE_TUCK, paddingRight: 12,
    borderTopLeftRadius: 0, borderBottomLeftRadius: 0,
  },
  // Holding photos rather than the door: padded evenly round them.
  garageTabCars: { paddingLeft: GARAGE_THUMB_PAD + GARAGE_TUCK, paddingRight: GARAGE_THUMB_PAD },
  // An empty garage: more room on the right, for the door and its dot.
  garageTabEmpty: { paddingRight: 18 },
  // The notice dot, on the door's top-right corner, ringed in the tab's black.
  garageDot: {
    position: 'absolute', top: -4, right: -6,
    width: 10, height: 10, borderRadius: 5,
    backgroundColor: COLOR_COUNT_BADGE,
    borderWidth: 1.5, borderColor: COLOR_BLACK,
  },
  // A small gap between the unfilled glyphs; each button's hitSlop still
  // reaches its neighbour, so there's no dead space between targets.
  // Never squeezed: on a tablet the tabs between give way instead, so the
  // bell has room to appear when something's waiting.
  rightActions: { flexDirection: 'row', alignItems: 'center', flexShrink: 0, gap: HEADER_TABLET ? 14 : 6 },
  // Bell, bookmark and search sit closer together than the rest of the row.
  searchAfterBookmark: { marginLeft: HEADER_TABLET ? -4 : -10 },
  bookmarkTight: { marginLeft: HEADER_TABLET ? -4 : -10 },
  // The full button's width, so the larger photo is a circle, not clipped to the bare 38.
  profileTight: { marginLeft: -4, width: BTN },

  btn: {
    width: BTN, height: BTN,
    borderRadius: BTN_RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLOR_BLACK,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 6,
  },
  btnIcon: {
    // Fills whatever the parent leaves — `BTN` on a plain button, two points
    // less on a bordered one. Fixed at `BTN` it overflowed the stroke.
    width: '100%', height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    // Clips the avatar to the button's corners. Sits inside the shadowed view
    // so overflow:hidden can't crop the shadow.
    borderRadius: BTN_RADIUS,
    overflow: 'hidden',
  },
  btnRound: { borderRadius: BTN / 2 },
  btnIconOpen: { overflow: 'visible' },
  // Labelled buttons size to their content instead of the fixed square.
  // Unfilled, and no rounded ground to fill — the radius would only show as a
  // pressed-state artefact on a button that has no surface.
  btnBare: { backgroundColor: 'transparent', width: BARE_W },
  btnOutlined: {
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderWidth: 1,
    // 40% rather than solid: at full white the stroke was the brightest thing
    // in the bar and read as a focus ring rather than an edge.
    borderColor: COLOR_BORDER,
  },
  backBtn:     { width: BACK_W },
  btnWide:     { width: undefined, paddingHorizontal: 11 },
  btnIconWide: {
    width: undefined, flexDirection: 'row', alignItems: 'center', gap: 6.5,
    overflow: 'visible',
  },

  logo: { width: HEADER_TABLET ? 38 : 32, height: HEADER_TABLET ? 38 : 32 },

});
