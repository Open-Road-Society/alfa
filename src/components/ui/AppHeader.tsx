import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, TouchableOpacity, StyleSheet, StatusBar, Image, Animated, Easing, Platform, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { Text } from '../../theme/Text';
import { FONT_INTER } from '../../constants/fonts';
import { type UnderlineTabsAction } from './UnderlineTabs';
import { LinearGradient } from 'expo-linear-gradient';
import MaskedView from '@react-native-masked-view/masked-view';
import * as Haptics from 'expo-haptics';
import { openHaptic } from '../../utils/haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { headerOffset, resetHeader } from '../../hooks/useHeaderScroll';
import { goBackToTop } from '../../hooks/useScrollTopOnBack';
import { ChevronLeft, Search } from 'lucide-react-native';
import { useSearch } from '../../providers/SearchProvider';
import Svg, { Line } from 'react-native-svg';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import NavDrawer from './NavDrawer';
import NotificationsBell from './NotificationsBell';
import { setHeaderTabsBox } from './headerTabsBox';
import { HEADER_TABLET, headerIcon, BAR_PAD_H, PAGE_EDGE } from './headerMetrics';
import GarageDoor from './GarageDoor';
import GaragePanel from '../cars/GaragePanel';
import { useAppSelector } from '../../store/store';
import { useGetUserGarageQuery, useGetLoggedInUserQuery } from '../../api/apiService';
import SharedModal, { PANE_GRABBER_H } from './SharedModal';
import { useBrandColor, useIsPro } from '../../hooks/useBrandColor';
import MainTabs, { DENSE_TRACK_H, type MainTab } from './MainTabs';
import type { AppStackParamList } from '../../navigation/types';
import { GUTTER, COLOR_BLACK, COLOR_WHITE, COLOR_BORDER, COLOR_COUNT_BADGE, APP_BG, SURFACE_BLACK, COLOR_DARK_GREY, TAB_IDLE_FG } from '../../constants/config';
import { colors, withAlpha } from '../../constants/colors';
import { useCountBadge } from '../../hooks/useCountBadge';
import HomeMessageBanner, { useHomeMessageInset, collapseLift } from '../homeMessages/HomeMessageBanner';
import { Tabs, TABS_HEIGHT, Button, SPACE, SIZE, SearchField, useLayout, usePalette } from 'gandini';
import type { TabItem, IconName } from 'gandini';

type NavProp = NativeStackNavigationProp<AppStackParamList>;

const BTN = HEADER_TABLET ? 54 : 46;          // floating button edge length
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
 * status bar height exactly and needs the breathing room — and so does an
 * iPad's: no island, just the thin status bar, and the logo sat right
 * under the clock.
 */
const TOP_OFFSET = Platform.OS === 'ios' && !HEADER_TABLET ? 0 : ROW_PAD_V;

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

/** Where the logo starts — the page's one left edge (headerMetrics' PAGE_EDGE); the main tabs start there too. */
const LOGO_LEFT = PAGE_EDGE;
/** The page's one left edge (PAGE_EDGE), for rows that line up with the header — the feed's Daily Games. */
export const HEADER_GUTTER = PAGE_EDGE;
/**
 * Where the back button starts: fully past the left edge of the screen, with
 * room for its shadow, so it arrives from outside rather than fading up in
 * place. Always further out than the space opening beside the logo grows, so
 * it never passes over the logo on the way in.
 */
const BACK_ENTER_FROM = -(BAR_PAD_H + BACK_W + 8);


/**
 * How far the ground's fade carries on past the tab row before it's gone —
 * a long, soft tail (was 18), since it only shows once the header has
 * collapsed and the page is running up under the stuck tabs.
 */
const SCRIM_FADE = 56;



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

/** gandini's main Tabs: just the tab's height — the row has no track now. */
const TAB_TRACK_H = TABS_HEIGHT.md;

/** PRO's options' icons, by key — murray's ProSubTabs uses the same ones. The landing (PRO Home) is FeedScreen's LANDING. */
const PRO_TAB_ICONS: Record<string, IconName> = { __landing: 'home', videos: 'video', games: 'gamepad', finds: 'binoculars', routes: 'route', market: 'bag' };

/**
 * The header's tabs as gandini's: words only — the feed's tab spelled out as
 * "Home" rather than a house icon — with PRO (coloured) as gandini's Pro tab,
 * which keeps its wheel. The icons went: beside the words they were clutter.
 */
function toTabItems(tabs: HeaderTab[]): TabItem[] {
  return tabs.map((t: any) => ({ key: t.key, label: t.key === 'feed' ? 'Home' : t.label, pro: !!t.color && !t.red, red: !!t.red, count: t.count ?? undefined, ...(t.homeIcon ? { iconOnly: true, icon: 'home' as const } : null) }));
}

/** Extra room between the button row and the tab row under it. */
const TABS_GAP = 3;

/**
 * Height of the tab row under the buttons, on screens that have one: the
 * tabs (gandini's TABS_HEIGHT.md — bare, no track), the room above it (TABS_GAP) and under it (tabsRow's paddingBottom, 4).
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
 * a screen with tabs: the page's colour fading down past the tab row, shown
 * only once the header has collapsed (none at rest).
 *
 * It rides up with the header for the same distance the tab row does, so
 * once the row sticks it covers the status bar and the row and nothing more.
 * It starts TABS_STUCK_RISE above the top of the screen for that reason:
 * off-screen at rest, that's the part that slides down behind the status bar
 * as the rest goes up. Moving a blur is fine on iOS where fading one isn't,
 * so nothing here animates but its position.
 */
/** The ground's fade, as alphas — its colours and, for `backdrop`, its mask. */
const GROUND_ALPHAS = [0.96, 0.88, 0] as const;
const GROUND_STOPS = [0, 0.72, 1] as const;

/**
 * A tinted ground's fade, at each stop — PRO's: in place of the page's fade,
 * see-through even at the top (70%), holding most of that past the tabs
 * before it goes, so what's behind the header (PRO's photos) still shows.
 * (40% easing evenly read as nothing at all.)
 */
const TINT_ALPHAS = [0.7, 0.62, 0] as const;

/** Room the docked header's band leaves under the tab row. */
const GROUND_MARGIN = 8;

function HeaderGround({ height, inset = 0, backdrop, tint, rise = TABS_STUCK_RISE }: {
  height: number; inset?: number; backdrop?: React.ReactNode; tint?: string;
  /**
   * How far it rides up with the header. A tab row's screen: as far as the
   * row does (TABS_STUCK_RISE), so it stays behind the stuck row. With no row
   * (a profile): the buttons' whole height, so only the status bar's part is
   * left once they've gone.
   */
  rise?: number;
}) {
  const p = usePalette();
  const lift = headerOffset.interpolate({
    inputRange: [-rise, 0],
    outputRange: [-rise, 0],
    extrapolate: 'clamp',
  });
  // Up by the home message banner's collapse too, so its foot stays under the tabs.
  const translateY = inset ? Animated.add(lift, collapseLift(inset)) : lift;
  // Always there, at rest as well as docked.
  const opacity = 1;
  return (
    <Animated.View
      pointerEvents="none"
      // A plain ground ends a little past the tabs' foot (GROUND_MARGIN); only
      // a tinted one (PRO) runs its fade on past them.
      style={[styles.ground, { top: -rise, height: height + rise + (tint ? SCRIM_FADE : GROUND_MARGIN), opacity, transform: [{ translateY }] }]}
    >
      {/* A solid band in the page's colour behind the buttons and tabs, ending
          at the tab row — a fade running on past it read as a smudge once
          docked. A tinted ground (PRO) has only its tint, below. */}
      {/* On the light theme see-through (80%), so the page shows under it. */}
      {tint ? null : <View style={[StyleSheet.absoluteFill, { backgroundColor: p.name === 'light' ? withAlpha(p.page, 0.8) : p.page }]} />}
      {/* A screen's backdrop (PRO's photos) over the ground, masked by the
          ground's own fade: where the ground hides the copy behind the page,
          this one shows in its place, so the two add up to one image with no
          seam at the ground's foot. Held at the screen's top: the ground's
          own top is TABS_STUCK_RISE above it, and its lift is undone. */}
      {backdrop ? (
        <MaskedView
          style={StyleSheet.absoluteFill}
          maskElement={<LinearGradient colors={GROUND_ALPHAS.map((a) => `rgba(0,0,0,${a})`) as [string, string, string]} locations={[...GROUND_STOPS]} style={StyleSheet.absoluteFill} />}
        >
          <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: rise, bottom: 0, transform: [{ translateY: Animated.multiply(translateY, -1) }] }}>
            {backdrop}
          </Animated.View>
        </MaskedView>
      ) : null}
      {/* A screen's colour, in the fade's place, easing out as it does. */}
      {tint ? (
        <LinearGradient
          colors={[withAlpha(tint, TINT_ALPHAS[0]), withAlpha(tint, TINT_ALPHAS[1]), withAlpha(tint, TINT_ALPHAS[2])]}
          locations={[...GROUND_STOPS]}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
    </Animated.View>
  );
}

function HeaderTabs({ tabs, activeTab, onTabPress, subTabs, activeSubTab, onSubTabPress, subTabsAction, proSubTabs = false, top, inset = 0, under, overMap = false }: {
  /** A map runs up under the row (clearGround): the tabs on a track of their own — see MapTabsTrack. */
  overMap?: boolean;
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
          {/* The lit tab on the global buttons' corner (gandini's RADIUS.soft), as murray's. */}
          {overMap ? (
            <MapTabsTrack>
              <Tabs items={toTabItems(tabs)} value={activeTab ?? ''} onChange={(k) => onTabPress?.(k)} inset={0} corner="soft" />
            </MapTabsTrack>
          ) : (
            <Tabs items={toTabItems(tabs)} value={activeTab ?? ''} onChange={(k) => onTabPress?.(k)} inset={LOGO_LEFT} corner="soft" />
          )}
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

/** The track round the main tabs over a map: murray's quick-actions capsule's size — 50 tall, 6 inside. */
const MAP_TRACK_H = 50;
const MAP_TRACK_PAD = 6;
/** Concentric round the lit tab's RADIUS.soft (12), as murray's 18. */
const MAP_TRACK_RADIUS = 18;

/**
 * The main tabs over a map (Photography, Events' map), where the header has
 * no ground: instead of sitting bare on the page, they sit on a rounded
 * track of their own, only as wide as they are (scrolling inside it when
 * they run out of room), in the page's own colour with a light shadow — so
 * they read over any tiles without a band across the map. murray's
 * HomeMainTabs `overMap` draws the same.
 */
function MapTabsTrack({ children }: { children: React.ReactNode }) {
  const p = usePalette();
  return (
    // The logo's edge either side, so the track's max width is the room between.
    <View style={styles.mapTrackRoom}>
      <View style={[styles.mapTrack, { backgroundColor: p.page }]}>
        {/* Taken back out of the row's own margin above and below (gandini's
            main row carries SPACE.sm each way), so the tabs centre in the track. */}
        <View style={styles.mapTrackInner}>{children}</View>
      </View>
    </View>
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

/**
 * The outlined button's ground and edge: half the sunk ground (black on the
 * dark theme), and the ink at 25% (COLOR_BORDER on dark) — 25% rather than
 * solid: at full strength the stroke was the brightest thing in the bar and
 * read as a focus ring rather than an edge.
 */
const outlinedColors = (p: ReturnType<typeof usePalette>) => ({
  backgroundColor: withAlpha(p.sunk, 0.5),
  borderColor: withAlpha(p.ink, 0.25),
});

function FloatingButton({
  onPress, children, label, tint, wide, bare, outlined, round, flat, style,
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
  /** No shadow — the logo, search, the garage and the menu. (A bare button's shadow falls from its glyph on iOS.) */
  flat?: boolean;
  /** Last word on the button's own box — the garage's tab shape. */
  style?: StyleProp<ViewStyle>;
}) {
  const p = usePalette();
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
          : outlined ? [styles.btnOutlined, outlinedColors(p)]
          : { backgroundColor: tint },
        flat && styles.btnFlat,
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
   */
  clearGround?: boolean;
  homeMessage?: boolean;
  /**
   * Drawn in the header's ground too — a screen's backdrop that sits at the
   * screen's top behind its page (PRO's photos, ProBackdrop), so it still
   * shows under the buttons and tabs rather than stopping at the ground.
   */
  groundBackdrop?: React.ReactNode;
  /** A colour for the ground's fade, in place of the page's and see-through at the top — PRO's black. */
  groundTint?: string;
  /**
   * The fading ground behind the header even with no tab row — a profile's,
   * so the page darkens away under the buttons and the status bar as the
   * other screens' do.
   */
  ground?: boolean;
}

export default function AppHeader({ spacer, tabs, activeTab, onTabPress, subTabs, activeSubTab, onSubTabPress, subTabsAction, proSubTabs = false, onLogoPress, homeMessage = false, clearGround = false, groundBackdrop, groundTint, ground = false }: AppHeaderProps = {}) {
  const p = usePalette();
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
      <StatusBar barStyle={p.bars === 'light' ? 'light-content' : 'dark-content'} translucent backgroundColor="transparent" />

      {spacer && <View style={{ height: insets.top + APP_HEADER_HEIGHT + messageInset + (tabs?.length ? tabsRowH : 0) + (tabs?.length ? subRowH : 0) }} />}

      {(tabs?.length || ground) && !clearGround ? (
        <HeaderGround
          height={insets.top + APP_HEADER_HEIGHT + messageInset + (tabs?.length ? tabsRowH + subRowH : 0)}
          rise={tabs?.length ? TABS_STUCK_RISE : APP_HEADER_HEIGHT}
          inset={messageInset}
          backdrop={groundBackdrop}
          tint={groundTint}
        />
      ) : null}

      {/* No scrim behind the buttons: the header's only ground is
          HeaderGround's fade, there at rest and docked alike. */}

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
              style={[styles.btn, styles.btnOutlined, outlinedColors(p), styles.backBtn]}
            >
              <ChevronLeft size={22} color={p.ink} strokeWidth={2.4} />
            </TouchableOpacity>
          </Animated.View>
        </Animated.View>

        {/* Logo returns to the home feed — the Feed tab, at its top. */}
        <View style={styles.logoOnTop}>
        <FloatingButton
          flat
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

        {/* Search, as a field across the room between the logo and the
            buttons — murray's header has it the same. A tap opens the search
            screen; the typing happens there. A tablet on its side has its tabs
            in this room, so it keeps the round button on the right instead. */}
        {!inlineTabs ? (
          <View style={styles.searchField}>
            <SearchField onPress={openSearch} clear placeholder="Search" a11yLabel="Search" />
          </View>
        ) : null}

        </View>

        {/* A tablet on its side: the main tabs here, in the room between. */}
        {inlineTabs ? (
          <View style={styles.inlineTabs}>
            <View ref={inlineRef} collapsable={false} onLayout={measureInline} style={styles.inlineTabsTrack}>
              <Tabs items={toTabItems(tabs!)} value={activeTab ?? ''} onChange={(k) => onTabPress?.(k)} corner="soft" />
            </View>
          </View>
        ) : null}

        {/* Right — notifications, then the garage and menu (and search, as a
            button, only on a tablet on its side — elsewhere it's the field). */}
        <View style={styles.rightActions}>
          {inlineTabs ? (
            <FloatingButton
              label="Search"
              tint={tint}
              bare round flat
              onPress={openSearch}
            >
              <Search size={headerIcon(22)} color={p.ink} strokeWidth={2.4} />
            </FloatingButton>
          ) : null}

          {/* Where search was, now the field has the room. Always present —
              only its count bubble comes and goes. */}
          <NotificationsBell />


          {/* Your garage. Opens in place, like the bell — measured off its
              own button. */}
          <View ref={garageRef} collapsable={false}>
            <FloatingButton label="Garage" tint={tint} bare round flat onPress={openGarage}>
              {/* Up a touch: the door's roofline makes it read low when centred. */}
              <View style={styles.garageDoorNudge}>
                <GarageDoor size={headerIcon(22)} color={p.ink} strokeWidth={2.4} />
                {/* No cars yet: a notice dot, the nudge to add the first. */}
                {garageEmpty && <View style={[styles.garageDot, { backgroundColor: badge.bg, borderColor: p.page }]} />}
              </View>
            </FloatingButton>
          </View>

          {/* Your profile photo is in the bottom bar now (CreateFab), as Profile. */}

          {/* No badge. An unread message raises a notice in the bell next to
              this button — a red dot on the menu could only say that something
              somewhere was waiting, and left you to open the drawer and hunt
              for it. The notice says who wrote and opens the conversation. */}
          <View ref={menuRef} collapsable={false}>
            <FloatingButton
              label="Menu"
              tint={tint}
              bare round flat
              onPress={openDrawer}
            >
              <MenuBars size={headerIcon(24)} color={p.ink} strokeWidth={2.2} />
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
          overMap={clearGround}
        />
      ) : null}

      {/* Between the buttons and the tabs, riding the header out and back. */}
      {homeMessage && messageInset ? (
        <HomeMessageBanner top={insets.top + APP_HEADER_HEIGHT} fadeOver={APP_HEADER_HEIGHT + messageInset} />
      ) : null}

      <NavDrawer visible={drawerOpen} origin={drawerOrigin} onClose={() => setDrawerOpen(false)} />
      <GaragePanel visible={garageOpen} origin={garageOrigin} onClose={() => setGarageOpen(false)} drop />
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
    // No side padding: the row runs edge to edge and scrolls under both
    // sides; the room before the first tab is the Tabs' `inset` (LOGO_LEFT),
    // inside the scroll, so it starts under the logo.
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
    paddingLeft: LOGO_LEFT,
  },

  // See MapTabsTrack. Lined up with the logo, never wider than the screen
  // less that edge each side; clipped to its corners.
  mapTrackRoom: { paddingHorizontal: LOGO_LEFT, alignItems: 'flex-start' },
  mapTrack: {
    maxWidth: '100%',
    height: MAP_TRACK_H, paddingHorizontal: MAP_TRACK_PAD,
    borderRadius: MAP_TRACK_RADIUS, overflow: 'hidden',
    justifyContent: 'center',
    boxShadow: '0px 2px 8px rgba(0, 0, 0, 0.18)',
  },
  mapTrackInner: { marginVertical: -SPACE.sm },
  // Takes what the right-hand row leaves.
  leftActions:  { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' },
  // With the tabs between: only as wide as the logo.
  leftActionsInline: { flex: 0, flexShrink: 0 },
  // The tabs' room: what's left between the two ends, the row centred in it.
  // Clipped to its room: a long row of tabs scrolls inside it and never
  // spreads over the buttons either side — the bell, when it appears, has
  // to have its place on the right.
  inlineTabs: { flex: 1, minWidth: 0, alignItems: 'center', paddingHorizontal: 12, overflow: 'hidden' },
  inlineTabsTrack: { maxWidth: '100%' },
  // Over what's beside it — zIndex for iOS, a higher elevation for Android,
  // which stacks siblings by elevation.
  logoOnTop:    { zIndex: 2, elevation: 8 },
  // The search field (gandini's SearchField, as every list's search): the
  // room left between the logo and the buttons, the field centred in it.
  searchField: {
    flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center',
    marginLeft: HEADER_TABLET ? 16 : 12, marginRight: HEADER_TABLET ? 12 : 6,
  },
  garageDoorNudge: { marginTop: -2 },
  // The notice dot, on the door's top-right corner, ringed in the tab's fill (inline).
  garageDot: {
    position: 'absolute', top: -4, right: -6,
    width: 10, height: 10, borderRadius: 5,
    backgroundColor: COLOR_COUNT_BADGE,
    borderWidth: 1.5,
  },
  // A small gap between the unfilled glyphs; each button's hitSlop still
  // reaches its neighbour, so there's no dead space between targets.
  // Never squeezed: on a tablet the tabs between give way instead, so the
  // bell has room to appear when something's waiting.
  // Close-set, so the search field before them gets the room.
  rightActions: { flexDirection: 'row', alignItems: 'center', flexShrink: 0, gap: HEADER_TABLET ? 10 : 2 },
  // The full button's width, so the larger photo is a circle, not clipped to the bare 38.
  // Set off from the glyphs before it by more than they are from each other.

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
  // `flat`: the shadow off (iOS) and the elevation that draws it (Android).
  btnFlat: { shadowOpacity: 0, elevation: 0 },
  btnIconOpen: { overflow: 'visible' },
  // Labelled buttons size to their content instead of the fixed square.
  // Unfilled, and no rounded ground to fill — the radius would only show as a
  // pressed-state artefact on a button that has no surface.
  btnBare: { backgroundColor: 'transparent', width: BARE_W },
  // Colours from outlinedColors(), per theme.
  btnOutlined: {
    borderWidth: 1,
  },
  backBtn:     { width: BACK_W },
  btnWide:     { width: undefined, paddingHorizontal: 11 },
  btnIconWide: {
    width: undefined, flexDirection: 'row', alignItems: 'center', gap: 6.5,
    overflow: 'visible',
  },

  logo: { width: HEADER_TABLET ? 38 : 32, height: HEADER_TABLET ? 38 : 32 },

});
