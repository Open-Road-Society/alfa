import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  View, TouchableOpacity, StyleSheet, Pressable, Animated, Easing, type LayoutChangeEvent, type NativeSyntheticEvent, type NativeScrollEvent,
} from 'react-native';
import { Text } from '../../theme/Text';
import { Image } from '../ui/AppImage';
// Gesture-handler's list, not RN's: the photos' pinch has to be told about the
// list's scroll (see PinchZoom), and only this one can be named to it.
import { FlatList } from 'react-native-gesture-handler';
import { NavigationContext } from '@react-navigation/native';
import Reanimated, {
  useSharedValue, useAnimatedStyle, withTiming, Easing as REasing,
} from 'react-native-reanimated';
import Svg, { Polygon } from 'react-native-svg';
import VideoLightbox from '../ui/VideoLightbox';
import PinchZoom from './PinchZoom';
import { clampMediaRatio, mediaShape, DEFAULT_MEDIA_RATIO, type PostMedia } from '../../utils/postMedia';
import { FONT_INTER } from '../../constants/fonts';
import { COLOR_BLACK, COLOR_WHITE, COLOR_DARK_GREY } from '../../constants/config';
import { setCapped } from '../../utils/cappedMap';

/**
 * Every photo's pixel size once it has loaded, by URL, for the life of the app.
 *
 * A card only learns its photo's shape from `onLoad`, so it is drawn at the
 * default shape first and then resized. The feed unmounts cards a couple of
 * screens away (its `windowSize`) and remounts them on the way back, so that
 * resize happened again for every card scrolled past — each one shoving the
 * cards below it, which is the jumping in older posts. With the size held
 * here, a card coming back is the right height on its first frame.
 */
const knownSizes = new Map<string, { w: number; h: number }>();
const sizeKey = (item: PostMedia) => (item.kind === 'image' ? item.url : item.poster) || null;

/** How long the adaptive height takes to ease to the next slide's shape. */
const SETTLE_MS = 260;
/** The tallest a video's poster stands in the strip — 3:4. See `shapeOf`. */
const VIDEO_MIN_RATIO = 3 / 4;

/**
 * A post's photos and videos in one swipeable strip.
 *
 * ## One shape for the whole strip
 *
 * Every slide is drawn at the same aspect ratio, taken from the first item and
 * clamped to something usable. Sizing each slide to its own photo is what made
 * the gallery lurch: a tall portrait followed by a landscape changed the height
 * of the media by hundreds of points mid-swipe, dragging the caption, the like
 * button and everything below it up the screen while the thumb was still
 * moving. Fixing the box means the only thing that moves during a swipe is the
 * photo, which is the thing being swiped.
 *
 * Slides are covered rather than fitted, so a photo that isn't the strip's
 * shape fills it and crops instead of sitting in letterbox bars. That's the
 * right trade in a feed — the alternative shows more of the photo but makes
 * every post a different, mostly-empty height.
 *
 * ## Unless the height follows the slide
 *
 * With `adaptiveHeight` (the home feed), each slide is rounded to one of three
 * shapes — landscape, square, portrait (see mediaShape) — and the strip's
 * height follows the swipe from one slide's shape to the next, in step with
 * the thumb rather than jumping when the page lands. A gallery of the same
 * shape doesn't move at all.
 *
 * ## Videos play full screen, not in the strip
 *
 * A video slide is only ever its poster frame. Tapping it opens VideoLightbox,
 * which owns the player — the strip's shape came from a photo, and a video
 * fitted into it played as a sliver between black bars. It also means the
 * strip holds no player of its own: nothing decodes for a post nobody has
 * chosen to watch, however many videos are in the feed.
 */
export default function PostMediaCarousel({
  media,
  onPressItem,
  overlay,
  showPageIndicator = true,
  visible,
  ratio: fixedRatio,
  videoOpensItem = false,
  pinchZoom = false,
  adaptiveHeight = false,
  exactShape = false,
}: {
  media: PostMedia[];
  /**
   * A tap on a photo. Videos handle their own tap — it opens the full-screen
   * viewer rather than leaving the post — unless `videoOpensItem` says otherwise.
   */
  onPressItem?: (index: number) => void;
  /**
   * Badges and counters drawn over the media, in the strip's own box. A
   * function gets the page on show, for a host that draws its own dots
   * (PageDots) somewhere other than the foot's centre.
   */
  overlay?: React.ReactNode | ((page: { active: number; count: number }) => React.ReactNode);
  showPageIndicator?: boolean;
  /**
   * Whether the post this belongs to is on screen.
   *
   * Going false closes the video viewer if this post had it open — the list
   * underneath can move without a scroll (a refresh, a deep link), and the
   * viewer shouldn't outlive the card it was opened from. Undefined means the
   * surface isn't tracking visibility (a detail screen, say), and the viewer
   * is left alone.
   */
  visible?: boolean;
  /**
   * Draw the strip at this shape instead of the lead item's.
   *
   * For tiles in a row — a shelf of posts where every card has to be the same
   * height, so letting each one take its photo's shape would make the row
   * ragged. Left unset, the strip measures its first item as described above.
   */
  ratio?: number;
  /**
   * A tap on a video opens the post instead of the viewer.
   *
   * For a tile in a shelf — the row of posts on a profile, where the card is a
   * way into the post and a tap that played the video instead would be
   * skipping the thing you were trying to open. The poster frame and its play
   * badge still say there's a video; the post is where you watch it.
   */
  videoOpensItem?: boolean;
  /** Photos grow under a pinch and settle back on release — see PinchZoom. */
  pinchZoom?: boolean;
  /**
   * The strip's height follows the slide on show, rounded to landscape, square
   * or portrait — see "Unless the height follows the slide" above. Ignored
   * with a fixed `ratio`.
   */
  adaptiveHeight?: boolean;
  /**
   * With `adaptiveHeight`, each slide keeps its photo's own ratio rather than
   * being rounded to landscape, square or portrait — the box is exactly the
   * shape of the slide on show, so nothing is cropped. The swipe still eases
   * the height from one slide's shape to the next.
   */
  exactShape?: boolean;
}) {
  const [width, setWidth] = useState(0);
  // The lead photo's size, when it's been seen before — see `knownSizes`.
  const leadSize = media[0] ? knownSizes.get(sizeKey(media[0]) ?? '') : undefined;
  const [measuredRatio, setRatio] = useState(() => (leadSize ? clampMediaRatio(leadSize.w / leadSize.h) : DEFAULT_MEDIA_RATIO));
  const ratio = fixedRatio ?? measuredRatio;
  const [active, setActive] = useState(0);
  /** The video open in the full-screen viewer. Null when it's closed. */
  const [watchingId, setWatchingId] = useState<string | null>(null);
  const ratioLocked = useRef(!!leadSize);
  const listRef = useRef<FlatList<PostMedia>>(null);
  /** A photo is being pinched — the strip holds still so it doesn't page. */
  const [pinching, setPinching] = useState(false);

  /**
   * The strip's shape, decided once by whichever item leads it.
   *
   * Locked after the first measurement so a later slide loading can't resize
   * the strip out from under a swipe — which would be the same lurch, only
   * arriving unpredictably.
   */
  const lockRatio = useCallback((w: number, h: number) => {
    if (ratioLocked.current || !w || !h) return;
    ratioLocked.current = true;
    setRatio(clampMediaRatio(w / h));
  }, []);

  /** Each slide's rounded shape, as its image reports its size — adaptive only. */
  const adaptive = adaptiveHeight && fixedRatio == null;
  const shapeOf = useCallback(
    (w: number, h: number, kind?: PostMedia['kind']) => {
      const shape = exactShape && w && h ? w / h : mediaShape(w, h);
      // A video's slide is only its poster — it plays full screen at its own
      // shape (VideoLightbox) — so in the strip it's kept short: never taller
      // than 3:4, a tall portrait clip cropped to fill rather than standing tall.
      return kind === 'video' ? Math.max(shape, VIDEO_MIN_RATIO) : shape;
    },
    [exactShape],
  );
  // Seeded from photos already seen, so a remounted card starts at its size.
  const [shapes, setShapes] = useState<Record<number, number>>(() => {
    const seed: Record<number, number> = {};
    media.forEach((item, i) => {
      const key = sizeKey(item);
      const size = key ? knownSizes.get(key) : undefined;
      if (size && adaptive) seed[i] = shapeOf(size.w, size.h, item.kind);
      // A video before its poster has loaded: already at its short shape.
      else if (adaptive && item.kind === 'video') seed[i] = VIDEO_MIN_RATIO;
    });
    return seed;
  });
  const noteSize = useCallback((index: number, w: number, h: number) => {
    const key = media[index] ? sizeKey(media[index]) : null;
    if (key && w && h) setCapped(knownSizes, key, { w, h });
    if (index === 0) lockRatio(w, h);
    if (!adaptive) return;
    const shape = shapeOf(w, h, media[index]?.kind);
    setShapes((prev) => (prev[index] === shape ? prev : { ...prev, [index]: shape }));
  }, [adaptive, media, shapeOf, lockRatio]);

  const closeViewer = useCallback(() => setWatchingId(null), []);

  // The card left the list's viewport while the viewer was up. See `visible`.
  useEffect(() => {
    if (visible === false) closeViewer();
  }, [visible, closeViewer]);

  /**
   * Left the screen entirely: same close.
   *
   * The viewer is a Modal, which draws over the whole app rather than over this
   * screen. Nothing inside it navigates, but a notification tap or a deep link
   * can — and the viewer would then be sitting on top of wherever that went.
   *
   * Read from the context rather than `useNavigation`, which throws outside a
   * navigator; a carousel with no screen around it just has nothing to hear.
   */
  const navigation = useContext(NavigationContext);
  useEffect(() => {
    if (!navigation) return undefined;
    return navigation.addListener('blur', closeViewer);
  }, [navigation, closeViewer]);

  /** Set below, once the slides' heights are known — see `settledH`. */
  const settleTo = useRef<(index: number) => void>(() => {});
  const onMomentumEnd = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!width) return;
    const index = Math.round(e.nativeEvent.contentOffset.x / width);
    setActive(index);
    settleTo.current(index);
  }, [width]);

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    setWidth(e.nativeEvent.layout.width);
  }, []);

  const renderItem = useCallback(({ item, index }: { item: PostMedia; index: number }) => {
    const slide = { width, height: '100%' as const };

    if (item.kind === 'image') {
      return (
        <TouchableOpacity
          style={slide}
          onPress={onPressItem ? () => onPressItem(index) : undefined}
          activeOpacity={onPressItem ? 0.95 : 1}
          disabled={!onPressItem}
        >
          <PinchZoom
            style={StyleSheet.absoluteFill}
            enabled={pinchZoom}
            simultaneousWith={media.length > 1 ? listRef : undefined}
            onActiveChange={setPinching}
          >
            <Image
              source={{ uri: item.url }}
              style={StyleSheet.absoluteFill}
              // Pinched into, and its box changes height as you swipe: decoded
              // at the photo's own size, not the box's first one.
              enforceEarlyResizing={false}
              contentFit="cover"
              transition={200}
              onLoad={(e) => noteSize(index, e.source.width, e.source.height)}
            />
          </PinchZoom>
        </TouchableOpacity>
      );
    }

    return (
      <Pressable
        style={slide}
        onPress={() => {
          if (videoOpensItem) return onPressItem?.(index);
          if (item.status === 'ready' && item.videoId) setWatchingId(item.videoId);
        }}
        accessibilityRole="button"
        accessibilityLabel={
          videoOpensItem ? 'Open post'
          : item.status === 'ready' ? 'Play video'
          : 'Video still processing'
        }
      >
        {item.poster ? (
          <Image
            source={{ uri: item.poster }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={200}
            onLoad={(e) => noteSize(index, e.source.width, e.source.height)}
          />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.processingBg]} />
        )}

        <View style={styles.playOverlay}>
          {item.status === 'ready' ? (
            <View style={styles.playCircle}>
              {/* Nudged right by an eighth of its width. A triangle's mass sits
                  toward its base, so centring it geometrically leaves it
                  looking like it has drifted left inside the circle. */}
              <Svg width={32} height={32} viewBox="0 0 22 22" style={styles.playGlyph}>
                <Polygon points="6,3 19,11 6,19" fill={COLOR_WHITE} />
              </Svg>
            </View>
          ) : (
            <View style={styles.processingPill}>
              <Text style={styles.processingText}>Processing…</Text>
            </View>
          )}
        </View>
      </Pressable>
    );
  }, [width, onPressItem, noteSize, videoOpensItem, pinchZoom, media.length]);

  const keyExtractor = useCallback((item: PostMedia) => item.key, []);
  const getItemLayout = useCallback(
    (_: unknown, index: number) => ({ length: width, offset: width * index, index }),
    [width],
  );

  const dots = useMemo(() => media.map((m) => m.key), [media]);

  /**
   * The strip's height, adaptive: each page's shape as a height, and one ease
   * from the old to the new as a swipe heads to the next slide. A slide not
   * yet loaded borrows the lead's shape.
   *
   * Not following the thumb frame by frame. That handed every scroll frame to
   * JS (this list is gesture-handler's, for the pinch, so its scroll can't be
   * read on the UI thread), and laid out the card — and every card under it
   * in the feed — on every one of them: a stutter whenever JS was busy, and
   * on Android it was switched off and waited for the swipe to stop dead,
   * which read as slow. Now the swipe only says which slide it's going to —
   * once, as it passes halfway or as it's flung — and a 260ms ease on the UI
   * thread does the rest, on both platforms.
   */
  const lead = shapes[0] ?? DEFAULT_MEDIA_RATIO;
  const heights = useMemo(
    () => (adaptive && width ? media.map((_, i) => width / (shapes[i] ?? lead)) : []),
    [adaptive, width, media, shapes, lead],
  );
  const settledH = useSharedValue(0);
  /** The slide the height is on, or easing to. */
  const heading = useRef(0);
  // A slide's photo arriving changes its height: take it, without easing.
  useEffect(() => {
    if (heights.length) settledH.value = heights[Math.min(heading.current, heights.length - 1)];
  }, [heights]); // eslint-disable-line react-hooks/exhaustive-deps
  settleTo.current = (index: number) => {
    const to = heights[index];
    if (!to || index === heading.current && settledH.value === to) return;
    heading.current = index;
    settledH.value = withTiming(to, { duration: SETTLE_MS, easing: REasing.out(REasing.cubic) });
  };
  const adaptiveStyle = useAnimatedStyle(() => {
    if (heights.length === 0) return {};
    if (heights.length === 1) return { height: heights[0] };
    return { height: settledH.value || heights[0] };
  }, [heights]);
  /** Which slide the swipe is nearer — told once, as it crosses halfway. */
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!width) return;
    const index = Math.max(0, Math.min(media.length - 1, Math.round(e.nativeEvent.contentOffset.x / width)));
    if (index !== heading.current) settleTo.current(index);
  }, [width, media.length]);
  /** A flick: iOS says where it'll land, so the height can start on release. */
  const onScrollEndDrag = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const target = (e.nativeEvent as any).targetContentOffset?.x;
    if (!width || target == null) return;
    settleTo.current(Math.max(0, Math.min(media.length - 1, Math.round(target / width))));
  }, [width, media.length]);

  if (media.length === 0) return null;

  return (
    <Reanimated.View
      style={[
        styles.wrap,
        // Shaped by the lead until it can be measured, then by the slides.
        heights.length ? adaptiveStyle : { aspectRatio: adaptive ? lead : ratio },
      ]}
      onLayout={onLayout}
    >
      {/* Nothing can be laid out until the strip has been measured — a
          paging list needs its page width, and that's the width of this box. */}
      {width > 0 && (
        media.length === 1 ? (
          <View style={StyleSheet.absoluteFill}>{renderItem({ item: media[0], index: 0 })}</View>
        ) : (
          <FlatList
            ref={listRef}
            data={media}
            keyExtractor={keyExtractor}
            renderItem={renderItem}
            horizontal
            pagingEnabled
            scrollEnabled={!pinching}
            showsHorizontalScrollIndicator={false}
            style={StyleSheet.absoluteFill}
            getItemLayout={getItemLayout}
            // The slide in view and one either side, not all of them: a feed
            // of ten-photo posts held every photo of every post on screen
            // decoded at once, and that was most of the app's memory.
            initialNumToRender={2}
            maxToRenderPerBatch={1}
            windowSize={3}
            // Off, on every platform. Android's FlatList defaults it on, and
            // it decides which slides are off screen from the strip's box —
            // which starts at the default shape and resizes once the first
            // photo says its own (adaptiveHeight). The first slide was judged
            // clipped against the old box and left detached: black until a
            // swipe away and back made the list look again. With windowSize 3
            // there are never more than three slides mounted to detach anyway.
            removeClippedSubviews={false}
            onMomentumScrollEnd={onMomentumEnd}
            // Only to learn which slide it's heading for — see adaptiveStyle.
            onScroll={adaptive ? onScroll : undefined}
            onScrollEndDrag={adaptive ? onScrollEndDrag : undefined}
            scrollEventThrottle={32}
          />
        )
      )}

      {typeof overlay === 'function' ? overlay({ active, count: media.length }) : overlay}

      {showPageIndicator && media.length > 1 && (
        <View style={styles.dots} pointerEvents="none">
          {dots.map((key, i) => (
            <View key={key} style={[styles.dot, i === active && styles.dotActive]} />
          ))}
        </View>
      )}

      <VideoLightbox videoId={watchingId} onClose={closeViewer} />
    </Reanimated.View>
  );
}

/** At most this many dots show; past it, they slide under a window. */
const MAX_DOTS = 3;
const DOT_SIZE = 6;
const DOT_GAP = 5;
/** One dot and the gap after it — how far the row moves per page. */
const DOT_STEP = DOT_SIZE + DOT_GAP;

/**
 * The page dots on their own, for a host placing them — see `overlay`. The
 * same small white/translucent row the strip draws at its foot's centre.
 */
export function PageDots({ count, active }: { count: number; active: number }) {
  // Where the window of visible dots starts: the active one in the middle,
  // except near the ends, where the window stops at the first or last dot.
  const shown = Math.min(count, MAX_DOTS);
  const first = Math.max(0, Math.min(active - Math.floor(MAX_DOTS / 2), count - shown));

  // The row slides under a fixed window, one dot's step per page, so a swipe
  // shows which way you went. Native-driven: it's only a translate.
  const slide = useRef(new Animated.Value(-first * DOT_STEP)).current;
  useEffect(() => {
    Animated.timing(slide, {
      toValue: -first * DOT_STEP,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [first, slide]);

  if (count < 2) return null;
  const moreBefore = first > 0;
  const moreAfter = first + shown < count;
  return (
    <View
      style={[styles.dotsWindow, { width: shown * DOT_STEP - DOT_GAP }]}
      pointerEvents="none"
    >
      <Animated.View style={[styles.dotsInline, { transform: [{ translateX: slide }] }]}>
        {Array.from({ length: count }, (_, i) => {
          // The dot at an edge of the window, with more beyond it, shrinks —
          // it's the hint that the row goes on.
          const edge = (moreBefore && i === first) || (moreAfter && i === first + shown - 1);
          return (
            <View
              key={i}
              style={[styles.dot, i === active && styles.dotActive, edge && styles.dotEdge]}
            />
          );
        })}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // A window three dots wide; the row inside slides under it.
  dotsWindow: { overflow: 'hidden', height: DOT_SIZE + 2, justifyContent: 'center' },
  dotsInline: { flexDirection: 'row', alignItems: 'center', gap: DOT_GAP },
  dotEdge:    { transform: [{ scale: 0.6 }] },
  wrap:        { width: '100%', overflow: 'hidden', position: 'relative', backgroundColor: COLOR_BLACK },
  playOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  playCircle:  {
    width: 76, height: 76, borderRadius: 38,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center', justifyContent: 'center',
  },
  playGlyph:   { marginLeft: 4 },
  processingBg:   { backgroundColor: COLOR_DARK_GREY },
  processingPill: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  processingText: { color: COLOR_WHITE, fontSize: 13, fontFamily: FONT_INTER.semibold },
  dots: {
    position: 'absolute', bottom: 10, left: 0, right: 0,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5,
  },
  dot:       { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.45)' },
  dotActive: { backgroundColor: COLOR_WHITE },
});
