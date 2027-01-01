import React, { useRef, useState } from 'react';
import { View, Animated, StyleSheet, type ScrollView, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Tabs, TABS_HEIGHT, PINNED_WASH, usePalette } from 'gandini';
import { withAlpha } from '../theme/colors';
import { headerBottom, holdHeader } from './useHeaderScroll';
import { GUTTER } from '../constants/config';

/**
 * The pinned bar's height — what a section lands under when its tab is tapped.
 * gandini's Tabs as drawn: just a tab, the main row having no track.
 */
const BAR_H = TABS_HEIGHT.md;
/** The row's room above its tabs, in the page. */
const ROW_PAD_TOP = 14;
/**
 * Fewest sections with something in them before the page gets tabs at all.
 * Two (a profile's Info and Garage, a car's Info and Records) is a page you
 * can see the whole of — a tab row over it is chrome for nothing.
 */
const MIN_SECTIONS = 3;
/**
 * How far over empty a section must measure to count as having something.
 * Android lays out to whole pixels, so the same 12pt of padding measures
 * 11.8 or 12.2 depending on where it falls on the page (at 2.625x, 2.8125x
 * and 3.5x: many Pixels and Galaxys). Without the slack, an empty section
 * that rounded up brought in the tab row, which moved it down to where it
 * rounded the other way, which took the row out again — for as long as the
 * page was open.
 */
const ROUNDING = 1;

/**
 * A long page's sections as sub tabs — the profile's, a car's.
 *
 * Each section reports where it sits (`measure(key)` on a wrapping View), and
 * a tab shows only for a section with something in it. The row (`row`) sits
 * in the page where the host puts it; once scrolled up to the header a copy
 * (`pinned`, rendered over the scroll view) pins just under the header's foot
 * and follows it if the header hides. A tap scrolls its section up under the
 * pinned bar; the lit tab follows the scroll. Spread `onScroll` into the
 * scroll view's, with `scrollEventThrottle={16}`.
 *
 * `headerPad` is the floating header's height (useHeaderPad), tabs and all.
 *
 * Height alone can't always tell an empty section: a wrapper's padding, an
 * empty state ("No cars yet"), an owner's Add prompt or a loading skeleton all
 * take room. `has` says outright, where the page knows: `false` is no tab,
 * whatever it measures. A `minor` section (a car's "More": ways off the page,
 * not its content) gets a tab but doesn't count toward MIN_SECTIONS.
 * `emptyHeight` is what a wrapper measures with nothing in it.
 */
export function useSectionTabs<K extends string>({ sections, scrollRef, headerPad, has, emptyHeight = 0 }: {
  sections: { key: K; label: string; pro?: boolean; minor?: boolean }[];
  scrollRef: React.RefObject<ScrollView | null>;
  headerPad: number;
  has?: Partial<Record<K, boolean>>;
  emptyHeight?: number;
}) {
  const insets = useSafeAreaInsets();
  const p = usePalette();
  const [layout, setLayout] = useState<Partial<Record<K, { y: number; h: number }>>>({});
  const [rowY, setRowY] = useState<number | null>(null);
  const [stuck, setStuck] = useState(false);
  const [active, setActive] = useState<K | null>(null);
  /** While a tapped tab's scroll runs, the lit tab stays the tapped one. */
  const jumpingUntil = useRef(0);

  /**
   * Where the pinned bar sits with the header shown — for the scroll maths.
   * At the header's foot (headerPad already holds the room under its buttons),
   * not tucked up into it: tucked, the track met the buttons and overlapped them.
   */
  const pinTop = headerPad;
  /**
   * And live: under the header's foot as it slides away, stopping at the
   * status bar. As a translate from `pinTop`, not a `top` — the header's offset
   * runs on the native driver, which can move a view but not re-lay it out.
   */
  const pinShift = Animated.subtract(headerBottom(headerPad, insets.top), headerPad);

  const measure = (key: K) => (e: LayoutChangeEvent) => {
    const { y, height } = e.nativeEvent.layout;
    setLayout((prev) => (prev[key]?.y === y && prev[key]?.h === height ? prev : { ...prev, [key]: { y, h: height } }));
  };

  const tabs = sections.filter((sec) => has?.[sec.key] !== false && (layout[sec.key]?.h ?? 0) > emptyHeight + ROUNDING);
  const enough = tabs.filter((sec) => !sec.minor).length >= MIN_SECTIONS;
  const value = active ?? tabs[0]?.key;

  const jumpTo = (key: K) => {
    const at = layout[key];
    if (!at) return;
    setActive(key);
    jumpingUntil.current = Date.now() + 600;
    // A jump isn't a swipe: the header stays as it is through it.
    holdHeader(700);
    scrollRef.current?.scrollTo({ y: Math.max(0, at.y - pinTop - BAR_H), animated: true });
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    if (rowY != null) {
      // Hand over when the row's tabs (below its padding) reach the pinned
      // bar, so the swap doesn't jump.
      const next = y > rowY + ROW_PAD_TOP - pinTop;
      if (next !== stuck) setStuck(next);
    }
    if (Date.now() < jumpingUntil.current) return;
    // The last section whose top has reached the pinned bar.
    let current = tabs[0]?.key;
    for (const sec of tabs) {
      const at = layout[sec.key];
      if (at && at.y - pinTop - BAR_H - 8 <= y) current = sec.key;
    }
    if (current && current !== active) setActive(current);
  };

  const tabsEl = enough && value ? (
    // Edge to edge, the first tab in by the header's own margin (inside the
    // scroll), so it lines up with the buttons above it.
    <View>
      <Tabs items={tabs} value={value} onChange={(k) => jumpTo(k as K)} inset={GUTTER} />
    </View>
  ) : null;

  // Hidden — but still holding its place — while the pinned copy shows, so
  // the two are never on screen together: with the header slid away the
  // pinned bar sits higher than where the row hands over to it.
  const row = (
    // No tabs, no room: an empty row's padding was a gap on a page with no sections.
    <View style={[tabsEl && styles.row, stuck && styles.rowHidden]} pointerEvents={stuck ? 'none' : 'auto'} onLayout={(e) => setRowY(e.nativeEvent.layout.y)}>
      {tabsEl}
    </View>
  );

  // Over a see-through strip of the page's colour (PINNED_WASH) that runs on
  // up behind the status bar, the page showing through as it passes.
  const pinned = stuck && tabsEl ? (
    <Animated.View style={[styles.pinned, { top: pinTop, transform: [{ translateY: pinShift }] }]} pointerEvents="box-none">
      <View pointerEvents="none" style={[styles.wash, { top: -insets.top, backgroundColor: withAlpha(p.page, PINNED_WASH) }]} />
      {tabsEl}
    </Animated.View>
  ) : null;

  return { measure, row, pinned, onScroll };
}

const styles = StyleSheet.create({
  row: { paddingTop: ROW_PAD_TOP },
  rowHidden: { opacity: 0 },
  // Over the header's fading ground (AppHeader's, 18), under its buttons (20+).
  pinned: {
    position: 'absolute', left: 0, right: 0, zIndex: 19,
    height: BAR_H, justifyContent: 'center',
  },
  // A little past the tabs' foot.
  wash: { position: 'absolute', left: 0, right: 0, bottom: -6 },
});
