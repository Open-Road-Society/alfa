import React, { createContext, useContext, useRef, useEffect, useState } from 'react';
import {
  View, StyleSheet, TouchableOpacity, Modal, Animated, Pressable, PanResponder, useWindowDimensions,
  Easing,
} from 'react-native';
import { Text } from '../../theme/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import KeyboardAvoidingView from '../../keyboard/KeyboardAvoidingView';
import { HomeIndicatorSpacer } from '../../keyboard/useKeyboardPadding';
import { useLayout, PaneScroll, usePalette } from 'gandini';
import { PortalHost } from '../Portal';
import { KeyboardHandledAbove } from '../../keyboard/FormScrollView';
import { PANE_OPEN_MS, SHEET_RADIUS } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts'

// Every pane's one surface, header and grabber included, is the theme's page
// (PANE_BG on dark) — no per-sheet override, so all of them agree. Read from
// the palette in SharedModal and set inline.
/** A pane's side padding — the header's, and what its content should use. */
export const PANE_GUTTER = 12;
/**
 * The grabber strip's height. A pane with no title row (`hideHeader`) has it
 * float over its content, so the content starts at the sheet's top edge — its
 * scroller pads its top by this to start clear of it.
 */
export const PANE_GRABBER_H = 24;
/** How tall the fade under a pane's head is — see headSeam. */
const HEAD_FADE_H = 36;
/** The fade under the floating grabber: the pane's grey thinning to clear. */
const FLOAT_FADE_H = 44;
/**
 * The fades' alpha down their height, eased rather than straight: a linear
 * ramp ends on a visible edge, these thin out into nothing.
 */
const FADE_STOPS = [0.75, 0.5, 0.25, 0.08, 0];
const FADE_LOCATIONS = [0, 0.25, 0.5, 0.75, 1] as const;
const fadeColors = (bg: string) =>
  FADE_STOPS.map((a) => withAlpha(bg, a)) as unknown as readonly [string, string, ...string[]];
/**
 * `bg` at `alpha` (0–1) — so a fade to nothing stays the sheet's colour and
 * doesn't pass through grey. `#rrggbb` only; anything else fades from clear.
 */
const withAlpha = (bg: string, alpha: number) =>
  /^#[0-9a-f]{6}$/i.test(bg) ? `${bg}${Math.round(alpha * 255).toString(16).padStart(2, '0')}` : 'transparent';

/**
 * How tall an `overlayHeader` pane's floating head is (grabber and title row),
 * for the content scrolling under it. 0 everywhere else.
 */
const PaneHeaderHeightContext = createContext(0);
/** The floating head's height — see `overlayHeader`. */
export const usePaneHeaderHeight = () => useContext(PaneHeaderHeightContext);
/**
 * The first thing in an `overlayHeader` pane's scroller: room the height of
 * the head floating over it, so the content starts clear of it and scrolls up
 * under it. Nothing in any other pane.
 */
export function PaneHeaderSpacer() {
  const h = useContext(PaneHeaderHeightContext);
  return h > 0 ? <View style={{ height: h }} /> : null;
}
/** The floating head's ground — the pane's colour at half strength. */
const OVERLAY_HEAD_ALPHA = 0.5;

/** How far down a drag has to go before release dismisses rather than snaps back. */
const DISMISS_DISTANCE = 90;
/** Or how fast, so a short flick still closes. */
const DISMISS_VELOCITY = 0.8;

// Android's bottom system UI (gesture bar / nav buttons) overlaps the sheet, so
// pad the bottom to keep content clear of it. iOS clearance is handled by the
// safe-area layout, so this is Android-only.

interface SharedModalProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  /**
   * Custom header content in place of the plain `title` text — for headers that
   * need more than a string (an avatar plus a name, say).
   */
  titleContent?: React.ReactNode;
  /** Extra element rendered on the right of the header (before the close X). */
  headerRight?: React.ReactNode;
  /**
   * Fired once the close animation finishes and the underlying RN Modal has
   * unmounted. Use this to chain a follow-up modal (iOS can't present a new
   * modal until the current one has fully dismissed).
   */
  onDismissed?: () => void;
  /**
   * Fill the screen instead of sizing to content.
   *
   * Content-sized is right for a sheet you skim and dismiss, but wrong for one
   * you live in — a chat thread sized to its content opens at the 50% floor and
   * leaves its message list with no room to scroll.
   */
  fullHeight?: boolean;
  /**
   * Pin the sheet to a fraction of the screen (0–1) instead of sizing to
   * content. For a sheet whose contents vary wildly — a list that might hold
   * two rows or fifty — a stable height beats one that jumps per open.
   */
  heightRatio?: number;
  /**
   * Size to the content with no 50% floor — for a short menu (an action
   * sheet, a few choices) that would otherwise sit in half a screen of empty
   * pane. Still capped to the room above the keyboard.
   */
  fitContent?: boolean;
  /**
   * Keep the X in the header.
   *
   * Every sheet has a grabber now — tap it or drag it down — so the X is a
   * second control for the same job. It stays available for sheets that want
   * the extra affordance.
   */
  showClose?: boolean;
  /** No title row — the grabber alone, for a sheet whose content heads itself. */
  hideHeader?: boolean;
  /**
   * The content runs to the device's bottom edge, with no home-indicator
   * spacer under it — the content pads its own foot for the device's UI.
   */
  edgeToEdge?: boolean;
  // (A gandini PaneScroll body gets edgeToEdge without asking: see runsToFoot.)
  /**
   * The fade under the title row — off where something pinned sits right
   * under it. With `hideHeader`, the fade under the floating grabber too.
   */
  headFade?: boolean;
  /**
   * Stop following the keyboard — for a pane with another pane open over it
   * (an edit form over the item it edits). Both sheets resized to the same
   * keyboard, the one underneath shuffling its content behind the scrim, and
   * the pair never settled.
   */
  keyboardInert?: boolean;
  /** The pane's surface, when it isn't PANE_BG — the create forms use FORM_PANE_BG. */
  background?: string;
  /**
   * The grabber and title row float over the content, on the pane's colour at
   * half strength, instead of sitting above it — so the content runs the
   * pane's full height and scrolls up under the head. The content starts with
   * a `PaneHeaderSpacer` to begin clear of it. Pair with `edgeToEdge` (and
   * pad the content's foot) to run it to the bottom as well.
   */
  overlayHeader?: boolean;
  children: React.ReactNode;
}

/**
 * Shared bottom-sheet modal — the pane surface (PANE_BG), dark scrim, grows with content
 * between 50% and 90% of screen height, or fills the screen with `fullHeight`.
 * Convert other modals to this when asked to "use SharedModal". The caller
 * supplies the scrollable content as children.
 */
export default function SharedModal({ visible, onClose, title, titleContent, headerRight, onDismissed, fullHeight = false, heightRatio, fitContent = false, showClose = false, hideHeader = false, edgeToEdge = false, headFade = true, keyboardInert = false, background, overlayHeader = false, children }: SharedModalProps) {
  // Every pane's one surface, unless this one is a create form (FORM_PANE_BG).
  const p = usePalette();
  const bg = background ?? p.page;
  const bgStyle = { backgroundColor: bg };
  // A floating head only where there's a title row to float.
  const overlay = overlayHeader && !hideHeader;
  const [headH, setHeadH] = useState(0);
  const slideY = useRef(new Animated.Value(600)).current;
  const overlayOpacity = useRef(new Animated.Value(0)).current;
  const mountedRef = useRef(false);
  const [rendered, setRendered] = useState(false);
  const insets = useSafeAreaInsets();
  /** Its body is gandini's PaneScroll: the scroll runs to the screen's foot, padded clear of the bar. */
  const runsToFoot = React.Children.toArray(children).some((c) => React.isValidElement(c) && c.type === PaneScroll);
  const { height: windowHeight } = useWindowDimensions();
  // On a tablet, either way up, the pane is a centred modal: a card in the
  // middle of the screen, rounded all round, that fades and lifts in rather
  // than sliding up from the foot — a sheet the width of an iPad's column,
  // pinned to its bottom edge, read as a phone screen stretched.
  const { isPhone, column } = useLayout();
  const modal = !isPhone;
  const sheetWidth = modal ? { width: Math.min(column, MODAL_MAX_W), alignSelf: 'center' as const } : undefined;
  /** How far the pane starts below its place: off the screen for a sheet, a short lift for a modal. */
  const startY = modal ? MODAL_LIFT : 600;


  useEffect(() => {
    if (visible) {
      mountedRef.current = true;
      setRendered(true);
      slideY.setValue(startY);
      overlayOpacity.setValue(0);
      Animated.parallel([
        // A plain ease-out — no overshoot.
        Animated.timing(slideY, { toValue: 0, duration: PANE_OPEN_MS, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(overlayOpacity, { toValue: 1, duration: 220, useNativeDriver: true }),
      ]).start();
    } else if (mountedRef.current) {
      Animated.parallel([
        // Plain ease-out, and the whole way off: it used to stop 600 down —
        // short of the bottom for a tall pane, which then vanished mid-slide —
        // on the default ease-in-out.
        Animated.timing(slideY, { toValue: modal ? MODAL_LIFT : windowHeight, duration: modal ? 180 : 240, easing: Easing.bezier(0, 0, 0.58, 1), useNativeDriver: true }),
        Animated.timing(overlayOpacity, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]).start(() => {
        mountedRef.current = false;
        setRendered(false);
        onDismissed?.();
      });
    }
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * Drag the sheet down to dismiss it, by its grabber.
   *
   * The grabber is the affordance people already reach for on a sheet, and it
   * was missing — the only way out was the X, or a tap on the backdrop nobody
   * knew was tappable. The pan lives on the header rather than the whole sheet
   * so it can't fight a scrolling list underneath.
   *
   * Built once and held in a ref: PanResponder reads its handlers at creation,
   * so rebuilding it per render would hand the Modal a new responder mid-drag.
   */
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 4 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => {
        // Downward only — dragging up shouldn't lift the sheet off the bottom.
        if (g.dy > 0) slideY.setValue(g.dy);
      },
      onPanResponderRelease: (_, g) => {
        // Far enough, or fast enough. A flick should close even if it's short.
        if (g.dy > DISMISS_DISTANCE || g.vy > DISMISS_VELOCITY) {
          onCloseRef.current();
        } else {
          Animated.spring(slideY, {
            toValue: 0, tension: 60, friction: 12, useNativeDriver: true,
          }).start();
        }
      },
    }),
  ).current;

  if (!rendered) return null;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      {/* A Modal is its own window, so the app root's layer is under it: a
          layer of its own for lists that float over the sheet (autocompletes). */}
      <PortalHost>
      <View style={styles.fill}>
        {/* A near-black scrim that fades with the sheet — dark enough that the
            sheet stands off the screen behind it. No blur: a blur can't fade
            and either popped in or cost the whole open. */}
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: p.scrim, opacity: overlayOpacity }]} pointerEvents="none" />
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        {/* The sheet rides on the keyboard: this fills the screen below the
            status bar and shrinks by the keyboard's height (keyboard/
            KeyboardAvoidingView), and the sheet sits at its bottom, capped to
            it — a short sheet lifts, a tall one shrinks. Callers with fields
            give it a FormScrollView body. `box-none` lets a tap on the empty
            part through to the backdrop. */}
        <KeyboardAvoidingView
          style={[styles.stack, { paddingTop: insets.top + 8 }, modal && [styles.stackModal, { paddingTop: insets.top + 24, paddingBottom: Math.max(insets.bottom, 24) }]]}
          pointerEvents="box-none"
          enabled={!keyboardInert}
        >
        {/* The sheet's own colour under its foot, shown only while the opening
            overshoots — so the screen doesn't show through below a sheet that
            has risen a little past its place. */}
        {modal ? null : (
        <Animated.View
          pointerEvents="none"
          style={[styles.overshootFill, bgStyle, { opacity: slideY.interpolate({ inputRange: [-1, 0, 1], outputRange: [1, 1, 0], extrapolate: 'clamp' }) }]}
        />
        )}
        <Animated.View
          style={[
            styles.sheet,
            bgStyle,
            sheetWidth,
            heightRatio
              // A flex basis that can shrink, not a fixed height: the stack
              // pads itself by the keyboard, and a fixed height ignored that
              // — `maxHeight: '100%'` resolves against the stack's full
              // height, padding included — so the sheet kept its size and
              // was pushed up out of the screen instead of giving up room.
              ? [styles.sheetRatio, { flexBasis: Math.round(heightRatio * windowHeight) }]
              : fullHeight ? styles.sheetFull : fitContent ? styles.sheetFit : styles.sheetSized,
            // A modal is rounded all round, and fades in with the scrim as it lifts.
            modal && [styles.sheetModal, { opacity: overlayOpacity }],
            { transform: [{ translateY: slideY }] },
          ]}
        >
          {/* No status-bar padding of its own: the stack's top padding already
              keeps every sheet, full-height included, clear of it. */}
          {/* The grabber always floats over the content, on a fade of the
              pane's grey to clear rather than a solid strip, so the content
              runs to the pane's top edge and scrolls up under it — see
              PANE_GRABBER_H. With a title row, the row sits just under it. */}
          <View
            {...panResponder.panHandlers}
            style={
              overlay ? [styles.grabberFloat, { backgroundColor: withAlpha(bg, OVERLAY_HEAD_ALPHA) }]
                : hideHeader ? styles.grabberFloat
                  : undefined
            }
            onLayout={overlay ? (e) => setHeadH(Math.round(e.nativeEvent.layout.height)) : undefined}
          >
            {hideHeader && headFade ? (
              <LinearGradient
                colors={fadeColors(bg)}
                locations={FADE_LOCATIONS}
                style={styles.floatFade}
                pointerEvents="none"
              />
            ) : null}
            {/* Tap it or drag it down — both close. */}
            <Pressable
              onPress={onClose}
              style={[styles.grabberHit, bgStyle, (hideHeader || overlay) && styles.grabberClear]}
              hitSlop={6}
            >
              {/* A modal keeps the strip (content is laid out under it) but not the bar: it isn't a sheet to drag. */}
              <View style={[styles.grabber, { backgroundColor: withAlpha(p.ink, 0.5) }, modal && styles.grabberHidden]} />
            </Pressable>
            {hideHeader ? null : (
            <View style={[styles.header, bgStyle, overlay && styles.headerClear]}>
              {titleContent ?? <Text style={[styles.title, { color: p.ink }]} numberOfLines={1}>{title}</Text>}
              <View style={styles.headerRight}>
                {headerRight}
                {showClose && (
                  <TouchableOpacity onPress={onClose} hitSlop={8}>
                    <X size={22} color={withAlpha(p.ink, 0.7)} />
                  </TouchableOpacity>
                )}
              </View>
            </View>
            )}
          </View>
          {/* The sheet has already shrunk for the keyboard: a FormScrollView
              inside adds no keyboard space of its own. */}
          {/* Content scrolling up under the title row fades into it rather
              than being sliced off on a hard line. Over the content — zIndex,
              as it comes first. */}
          {hideHeader || overlay || !headFade ? null : (
            <View style={styles.headSeam} pointerEvents="none">
              <LinearGradient
                colors={fadeColors(bg)}
                locations={FADE_LOCATIONS}
                style={styles.headFade}
              />
            </View>
          )}
          <PaneHeaderHeightContext.Provider value={overlay ? headH : 0}>
            <KeyboardHandledAbove>{children}</KeyboardHandledAbove>
          </PaneHeaderHeightContext.Provider>
          {/* The home indicator's clearance, only while the keyboard is down —
              with it up, the keyboard covers that strip. A spacer that
              collapses as the keyboard rises, not a padding switched on its
              events: that switch made the sheet's foot hop on Android. */}
          {/* A gandini PaneScroll body runs to the foot itself and pads clear
              of the bar, so it gets no strip under it — edgeToEdge, by itself. */}
          {edgeToEdge || runsToFoot ? null : modal ? <View style={{ height: 12 }} /> : <HomeIndicatorSpacer height={Math.max(insets.bottom, 12)} />}
        </Animated.View>
        </KeyboardAvoidingView>
      </View>
      </PortalHost>
    </Modal>
  );
}

/** A tablet's modal pane: never wider than this, however wide the column. */
const MODAL_MAX_W = 640;
/** How far a tablet's modal lifts as it opens. */
const MODAL_LIFT = 24;

const styles = StyleSheet.create({
  fill:  { flex: 1 },
  stack: { flex: 1, justifyContent: 'flex-end' },
  // A tablet: the pane in the middle, clear of both edges.
  stackModal: { justifyContent: 'center' },
  sheetModal: { borderRadius: SHEET_RADIUS },
  grabberHidden: { opacity: 0 },
  overshootFill: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 80 },
  sheet: {
    overflow: 'hidden',
    // Never taller than the room left above the keyboard.
    maxHeight: '100%',
  },
  // Grows with its content from half of that room, and gives it back to the
  // keyboard — `flexShrink`, since the percentage cap doesn't see the padding.
  sheetSized: {
    minHeight: '50%',
    flexShrink: 1,
    borderTopLeftRadius: SHEET_RADIUS,
    borderTopRightRadius: SHEET_RADIUS,
  },
  // Content-sized with no floor — `fitContent`, for a short menu.
  sheetFit: {
    flexShrink: 1,
    borderTopLeftRadius: SHEET_RADIUS,
    borderTopRightRadius: SHEET_RADIUS,
  },
  // Fills whatever the keyboard leaves, so the sheet shrinks rather than slides
  // and its own bottom bar stays on screen. It still stops below the status
  // bar, so it has a top edge to round like every other sheet.
  sheetFull: {
    flex: 1,
    borderTopLeftRadius: SHEET_RADIUS,
    borderTopRightRadius: SHEET_RADIUS,
  },
  // A fraction of the screen to start from: keeps the sized sheet's rounded
  // cap, drops its minimum, and shrinks for the keyboard — see the basis above.
  sheetRatio: {
    flexShrink: 1, flexGrow: 0,
    borderTopLeftRadius: SHEET_RADIUS,
    borderTopRightRadius: SHEET_RADIUS,
  },
  // The strip you drag by — 24 tall rather than 16, full width, so the drag
  // starts on the first try. The header below gives back the extra, so the
  // title barely moves. (The header drags the sheet too; a sheet without one
  // has only this strip.)
  grabberHit: {
    alignItems: 'center', paddingTop: 10, paddingBottom: 6,
  },
  grabberFloat: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 3, elevation: 3 },
  // Past the grabber's own strip, so it diffuses well into the content.
  floatFade: { position: 'absolute', top: 0, left: 0, right: 0, height: FLOAT_FADE_H },
  grabberClear: { backgroundColor: 'transparent' },
  // Bigger and brighter than it was — at 38×4 and 28% it all but vanished.
  grabber: {
    width: 44, height: 5, borderRadius: 2.5,
  },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: PANE_GUTTER, paddingTop: 0, paddingBottom: 10,
    // No rule under it: the header shares the sheet's ground now, so a line
    // only redraws a seam the colour change already removed.
  },
  headerClear: { backgroundColor: 'transparent' },
  headSeam: { height: 0, zIndex: 2, elevation: 2 },
  headFade: { position: 'absolute', left: 0, right: 0, top: 0, height: HEAD_FADE_H },
  title:       { flex: 1, fontSize: 17, fontFamily: FONT_INTER.bold },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
