import React, { useEffect, useRef, useState } from 'react';
import { View, ScrollView, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import Reanimated from 'react-native-reanimated';
import { TAB_EASING, TAB_LAYOUT, thumbMoveMs } from './tabMotion';
import { selectionHaptic } from '../../utils/haptics';
import { Text } from '../../theme/Text';
import { useColors } from '../../hooks/useColors';
import { useBrandColor, contrastText } from '../../hooks/useBrandColor';
import { COMMON_RADIUS } from '../../constants/config';
import { usePalette } from 'gandini';
import { withAlpha } from '../../theme/colors';
import { FONT_INTER } from '../../constants/fonts';

/*
 * The track behind the options is the theme's sunk ground (solid black on the
 * dark theme), under any ground; `tone="grey"`'s is the same at 80% — the
 * home header's (AppHeader's MainTabs).
 */

/** The track's inner padding, and the gap between segments. */
const SEG_PAD = 3;
const SEG_GAP = 3;
/** `tall`: MainTabs' dense sizes (TAB_H_DENSE, TRACK_PAD_DENSE). */
const TALL_SEG_H = 38;
const TALL_PAD = 5;

/**
 * Sub tabs: a choice within a view — a post's category, a listing's
 * condition — where MainTabs choose between views or kinds of thing.
 *
 * One of a few, in a track, and a thumb in the accent colour that slides to
 * whichever is picked rather than one segment lighting and another going
 * out. The thumb is a view under the labels; the labels only change colour.
 *
 * By default the track runs the full width, and each option is its own width
 * plus an even share of whatever room is left, so a short set spreads out
 * across it; one too long to fit (the categories run to five) scrolls
 * sideways instead — the thumb follows the measured segment, and the row
 * scrolls to keep the lit one in view. `stretch` runs the
 * track the full width instead and shares it between the options, as
 * MainTabs' `stretch` does. Both animate on the JS driver, since the thumb's
 * width changes too.
 */
export default function SubTabs<T extends string>({ options, value, onChange, onLongPress, trailing, stretch = false, inset = 12, padX, tone = 'brand', tall = false }: {
  /** `Icon`, optionally, before the label in the label's colour. */
  options: { key: T; label: string; Icon?: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }> }[];
  value: T;
  onChange: (key: T) => void;
  /** A long press on an option — the new-post form's edit / delete for your own types. */
  onLongPress?: (key: T) => void;
  /** After the last option, inside the track — the new-post form's "+ New". */
  trailing?: React.ReactNode;
  /** Run the track the full width, the options sharing it equally. */
  stretch?: boolean;
  /** The track's side margin — 12 by default; a host lines it up with its own edge. */
  inset?: number;
  /** Each option's side padding when they keep their own widths — wider than the default 14 for a roomier row. */
  padX?: number;
  /**
   * `grey` dresses it as the home header's MainTabs: a grey thumb with white
   * words, and the others white too, a weight lighter. `brand` (default) is
   * the brand-coloured thumb. `header` matches MainTabs as the app header
   * and the new-post form's Post / Poll / Listing row dress it: black track,
   * a light grey thumb (#3A3A3A), white lit label, grey unlit ones.
   */
  tone?: 'brand' | 'grey' | 'header';
  /**
   * As tall as MainTabs' dense row (38pt segments in a 5pt track), for a
   * stack where the two sit together — the new-post form's.
   */
  tall?: boolean;
}) {
  const pad = tall ? TALL_PAD : SEG_PAD;
  const fit = stretch ? 'equal' : 'scroll';
  const colors = useColors();
  const p = usePalette();
  const brandColor = useBrandColor();
  const header = tone === 'header';
  // `grey` here is "a quiet tone": both grey and header drop the brand fill.
  const grey = tone === 'grey' || header;
  const brand = grey ? p.card : brandColor;
  const litText = grey ? p.ink : contrastText(brandColor);
  const unlitText = header ? p.tabIdle : grey ? p.ink : colors.muted;
  const trackBg = header ? p.sunk : grey ? withAlpha(p.sunk, 0.8) : p.sunk;
  const [trackW, setTrackW] = useState(0);
  const [cells, setCells] = useState<Record<string, { x: number; w: number }>>({ });
  const scrollRef = useRef<ScrollView>(null);
  const n = Math.max(1, options.length);
  // -1 while nothing's picked: no thumb, every label unlit.
  const index = options.findIndex((o) => o.key === value);

  // Where the thumb goes: a share of the track, or the measured segment.
  const target = index < 0 ? null : fit === 'equal'
    ? (trackW > 0 ? { x: pad + index * ((trackW - pad * 2 - SEG_GAP * (n - 1)) / n + SEG_GAP), w: (trackW - pad * 2 - SEG_GAP * (n - 1)) / n } : null)
    : (cells[value] ?? null);

  const x = useRef(new Animated.Value(0)).current;
  const w = useRef(new Animated.Value(0)).current;
  const placed = useRef(false);
  /** Where the thumb was last sent — for how far its next move is. */
  const lastX = useRef(0);
  useEffect(() => {
    if (!target) return;
    if (!placed.current) {
      // First layout: land, don't slide in from the left edge.
      placed.current = true;
      x.setValue(target.x); w.setValue(target.w);
      lastX.current = target.x;
      return;
    }
    // Out, with a slight overshoot, and longer the further it goes — see tabMotion.
    const duration = thumbMoveMs(target.x - lastX.current);
    lastX.current = target.x;
    Animated.parallel([
      Animated.timing(x, { toValue: target.x, duration, easing: TAB_EASING, useNativeDriver: false }),
      Animated.timing(w, { toValue: target.w, duration, easing: TAB_EASING, useNativeDriver: false }),
    ]).start();
    if (fit === 'scroll' && trackW > 0) {
      // The lit one in view, with the one before it peeking.
      scrollRef.current?.scrollTo({ x: Math.max(0, target.x - 24), animated: true });
    }
  }, [target?.x, target?.w]); // eslint-disable-line react-hooks/exhaustive-deps

  const segments = (
    <>
      {target && (
        <Animated.View
          pointerEvents="none"
          style={[styles.segmentThumb, tall && { top: pad, bottom: pad }, { width: w, backgroundColor: brand, transform: [{ translateX: x }] }]}
        />
      )}
      {options.map((o) => {
        const active = o.key === value;
        return (
          // Eases to its new place and width when a label changes; measured
          // here, where its place in the row is.
          <Reanimated.View
            key={o.key}
            layout={TAB_LAYOUT}
            style={fit === 'equal' ? styles.segmentShare : styles.segmentGrow}
            onLayout={fit === 'scroll'
              ? (e) => { const { x: lx, width } = e.nativeEvent.layout; setCells((c) => (c[o.key]?.x === lx && c[o.key]?.w === width ? c : { ...c, [o.key]: { x: lx, w: width } })); }
              : undefined}
          >
          <TouchableOpacity
            style={[styles.segment, tall && styles.segmentTall, fit === 'scroll' && styles.segmentOwn, fit === 'scroll' && padX != null && { paddingHorizontal: padX }]}
            onPress={() => { if (o.key !== value) selectionHaptic(); onChange(o.key); }}
            onLongPress={onLongPress ? () => onLongPress(o.key) : undefined}
            activeOpacity={0.8}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
          >
            <View style={styles.segmentInner}>
              {o.Icon ? <o.Icon size={14} color={active ? litText : unlitText} strokeWidth={grey && !active ? 2 : 2.4} /> : null}
              <Text style={[styles.segmentLabel, grey && !active && styles.segmentLabelUnlit, { color: active ? litText : unlitText }]} numberOfLines={1}>
                {o.label}
              </Text>
            </View>
          </TouchableOpacity>
          </Reanimated.View>
        );
      })}
      {trailing}
    </>
  );

  if (fit === 'scroll') {
    return (
      // Full width. The row is at least as wide as the track, and each option
      // grows by an equal share of the room the labels leave; past the
      // track's width there's no room left to share, and they scroll.
      <View style={[styles.segmentRoom, { marginHorizontal: inset }]} onLayout={(e) => setTrackW(e.nativeEvent.layout.width)}>
      <View style={[
        styles.segmentTrack, styles.segmentTrackScroll,
        { backgroundColor: trackBg },
        trackW > 0 ? null : styles.unmeasured,
      ]}>
        <ScrollView
          ref={scrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.segmentScrollRow, tall && { padding: pad }]}
          keyboardShouldPersistTaps="handled"
          accessibilityRole="radiogroup"
        >
          {segments}
        </ScrollView>
      </View>
      </View>
    );
  }
  return (
    <View
      style={[styles.segmentTrack, tall && { padding: pad }, { backgroundColor: trackBg, marginHorizontal: inset }]}
      onLayout={(e) => setTrackW(e.nativeEvent.layout.width)}
      accessibilityRole="radiogroup"
    >
      {segments}
    </View>
  );
}

const styles = StyleSheet.create({
  segmentTrack: { flexDirection: 'row', marginHorizontal: 12, padding: SEG_PAD, borderRadius: COMMON_RADIUS, gap: SEG_GAP },
  // The scrolling track: its padding moves onto the scroller's content, so
  // the row can run under the track's rounded ends.
  segmentTrackScroll: { padding: 0, overflow: 'hidden', marginHorizontal: 0 },
  // The row the track fills — the track's own side margins, moved out here.
  segmentRoom:  { marginHorizontal: 12 },
  unmeasured:   { opacity: 0 },
  // At least the track's width, so the options have its spare room to share.
  segmentScrollRow:   { flexDirection: 'row', gap: SEG_GAP, padding: SEG_PAD, flexGrow: 1 },
  // Its own width, plus an even share of what's spare.
  segmentGrow:  { flexGrow: 1 },
  segmentThumb: { position: 'absolute', top: SEG_PAD, bottom: SEG_PAD, left: 0, borderRadius: COMMON_RADIUS - SEG_PAD },
  // Sharing the track equally, in `stretch`.
  segmentShare: { flex: 1 },
  // No flex of its own: its wrapper (segmentShare) takes the share of the
  // track; flex here, in that column, collapsed it to nothing.
  segment:      { alignItems: 'center', justifyContent: 'center', paddingVertical: 7, paddingHorizontal: 4 },
  segmentTall:  { height: TALL_SEG_H, paddingVertical: 0 },
  // Its own width, at full size — the row scrolls instead.
  segmentOwn:   { paddingHorizontal: 14 },
  segmentInner: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  segmentLabel: { fontSize: 13, fontFamily: FONT_INTER.bold },
  segmentLabelUnlit: { fontFamily: FONT_INTER.medium },
});
