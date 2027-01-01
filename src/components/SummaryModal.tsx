import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  View, ScrollView, TouchableOpacity, StyleSheet, Modal, Animated, Easing,
  useWindowDimensions, type StyleProp, type ViewStyle,
  Platform,
} from 'react-native';
import { Text } from '../theme/Text';
import { PortalHost } from './Portal';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { useColors, useBrandColor } from '../theme/useColors';
import { useKeyboardOverlap } from '../hooks/useKeyboardOverlap';
import { COMMON_RADIUS } from '../theme/radius';
import { FONT_INTER } from '../theme/fonts';

import { COLOR_BLACK } from 'gandini/tokens';
import { Button, useLayout, usePalette } from 'gandini';
import type { IconName } from 'gandini';

/** The rectangle a summary grows out of, in window coordinates. */
export interface SummaryOrigin { x: number; y: number; w: number; h: number }

/**
 * Measures a view and hands its rect on — or `null` when there's nothing
 * mounted to measure, which opens the panel from the centre instead.
 *
 * Split out of SummaryTouchable for rows whose tap target isn't the row itself
 * (a "View" button inside it), but whose panel should still grow out of the row.
 */
export function measureOrigin(
  node: View | null,
  then: (origin: SummaryOrigin | null) => void,
) {
  if (!node) return then(null);
  node.measureInWindow((x, y, w, h) => then({ x, y, w, h }));
}

/**
 * What a summary's contents — and any summary stacked on it — can ask of the
 * panel they're in.
 */
export interface SummaryPanelHandle {
  /**
   * The room the contents have before the panel stops growing and scrolls:
   * the panel's tallest, less its bottom button. For something inside with a
   * scroller of its own (a group's member list) to size itself to fit, rather
   * than run past the panel's foot and be cut off flat there.
   */
  room: number;
  /**
   * Close this panel, then run `run` once it has gone.
   *
   * When this panel is itself stacked on another, the whole stack closes before
   * `run` does: whatever `run` navigates to would otherwise open *under* the
   * panel that's still up, and on iOS a screen can't be presented over a modal
   * at all.
   */
  closeThen: (run?: () => void) => void;
  /**
   * Scroll the panel's body so this view is in sight.
   *
   * For a field that opens partway down the content — a reply under a
   * comment. When the keyboard comes up the panel shrinks to fit above it
   * (see "The keyboard" at the lift below), and a field that was in view can
   * end up under the fold. Measured in window coordinates, the same ones the
   * panel is sized in, so it is right whatever the panel has done.
   */
  scrollIntoView: (node: { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void } | null) => void;
  /** Scroll the panel's body to its foot — for a composer that lives there. */
  scrollToEnd: (animated?: boolean) => void;
  /**
   * Pin something to the panel's foot, over the bottom of the scroller (and
   * above its bottom button) — a comment composer, say, that should stay put
   * while the thread scrolls on under it to the panel's edge. The scroller is
   * padded by its height so the last of the content still clears it; give it
   * a ground of its own (a blur, a tint) to sit over what passes beneath.
   * Null takes it away. The contents call this on every render they want
   * reflected, and with null when they unmount.
   */
  setFooter: (node: React.ReactNode | null) => void;
}

const SummaryPanelContext = createContext<SummaryPanelHandle | null>(null);

/**
 * The panel the caller is inside, or `null` outside one.
 *
 * Called from a summary's *contents*, it's that summary's panel. Called from a
 * component that renders a SummaryModal of its own, it's the panel *that* one
 * is stacked on — which is how a stacked summary knows to close its parent.
 */
export const useSummaryPanel = () => useContext(SummaryPanelContext);

/**
 * A row or card that hands its own position to its press handler, so the
 * summary it opens can grow out of it.
 *
 * Lives here rather than in each list because measuring needs a ref per item,
 * and a ref per item needs a component per item — which is the whole reason
 * the callers were passing `null` and getting a panel from nowhere.
 */
export function SummaryTouchable({
  onPress,
  children,
  style,
  activeOpacity = 0.85,
  disabled,
  accessibilityLabel,
}: {
  onPress: (origin: SummaryOrigin | null) => void;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  activeOpacity?: number;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const ref = useRef<View>(null);

  return (
    <TouchableOpacity
      ref={ref}
      style={style}
      activeOpacity={activeOpacity}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => measureOrigin(ref.current, onPress)}
    >
      {children}
    </TouchableOpacity>
  );
}

/**
 * The panel's width, as a share of the screen's. Exported for contents laid
 * out to it — a two-up grid sizes its cards from this.
 */
export const SUMMARY_WIDTH_RATIO = 0.95;

/**
 * The panel's width in a window this wide: nearly all of a phone; on a
 * tablet, no wider than the content column (gandini's CONTENT_WIDTH). Shared
 * with anything inside it that has to match it — a gallery paging by it.
 */
export function summaryPanelWidth(windowWidth: number, column: number): number {
  return Math.min(windowWidth * SUMMARY_WIDTH_RATIO, column);
}

/** The two-column panel's cap — wider and the text column's lines run long. */
const WIDE_MAX = 900;
/** Kept clear each side of the two-column panel. */
const WIDE_MARGIN = 24;
/** The leading (photo) column's share of the two-column panel. */
const WIDE_LEAD_SHARE = 0.45;

/**
 * A two-column panel's widths (`width` and `leading` below), for a tablet
 * summary that puts a portrait photo beside its text: about two of the usual
 * panel, inside the window's margins and the cap, and the photo column's
 * share of it. Shared by the summaries that do it, so they match.
 */
export function summaryWideWidths(windowWidth: number, column: number): { width: number; lead: number } {
  const width = Math.min(summaryPanelWidth(windowWidth, column) * 2, windowWidth - WIDE_MARGIN * 2, WIDE_MAX);
  return { width, lead: Math.round(width * WIDE_LEAD_SHARE) };
}
/** The close button's edge, and so how far above the panel it sits. */
const CLOSE_SIZE = 44;
/** Space between the close button and the panel, and between it and the status bar. */
const CLOSE_GAP = 10;

const PANEL_RADIUS = 32;
/** The panel's border, in the post card's line — the panel's height math counts it. */
const PANEL_BORDER = 1;
/** Height to assume before the content has been measured. */
const UNMEASURED_RATIO = 0.55;
/** How long the panel waits for a burst of measurements to finish before re-fitting. */
const REFIT_SETTLE_MS = 70;
/**
 * The least any panel is: it opens at this and only grows from it. Opening at
 * a guess and then fitting the content — shrinking a short summary from half
 * the screen, or stretching a long one up from a sliver — was a hard jump on
 * every open; from a floor this size the fit is a short ease, and only ever
 * upward. A summary shorter than this keeps the room.
 *
 * Off (0) for now — it was 400, and a short list (four players, a few likers)
 * sat in a panel of empty space. With no floor a panel opens at the
 * unmeasured guess (UNMEASURED_RATIO) and fits its content from there; a
 * caller wanting a floor still passes `minHeightRatio`.
 */
const MIN_PANEL_H = 0;
/**
 * The most an opening panel waits, invisible, for its content's size to
 * settle before opening on whatever it has. Long enough for a cached fetch
 * and a photo or two to land; a slow network still opens, on the loading state.
 */
const MEASURE_WAIT_MS = 700;
/**
 * How long the content's size has to hold still before the panel opens. A
 * summary measures more than once as it loads — the stand-ins, then the
 * fetch, then a photo learning its ratio — and opening on the first of those
 * meant a panel that visibly resized as the rest came in.
 */
const SIZE_SETTLE_MS = 160;
/**
 * The least a panel shrinks to for the keyboard. Below this it rises instead:
 * better a panel partly under the status bar than one too short to show the
 * field being typed into and anything of what it's answering.
 */
const MIN_KEYBOARD_H = 220;
/** How long the box takes to grow — and so how long the contents wait. */
const OPEN_MS = 260;
/** How long the contents take to come up once the box has landed. */
const CONTENT_MS = 180;
/**
 * A touch slower than it arrives, eased at both ends: opening is a response
 * to a tap and wants to feel immediate; closing is the panel taking its
 * leave, and at 180ms on an ease-in it read as being snatched away.
 */
const CLOSE_MS = 240;
/** The backdrop's fade in, from the moment the Modal is up — not held for the panel's measuring. */
const SCRIM_IN_MS = 220;
/**
 * The beat between the Modal being gone and what the close was for — a
 * screen, another panel. Android's whole wait (it reports no dismissal), and
 * a last breath after iOS's `onDismiss`.
 */
const DISMISS_BEAT_MS = 60;
/** When the contents start to fade in — and so, near enough, become scrollable. */
const CONTENT_DELAY_MS = 40;
/** The close settles to this scale as it fades. */
const EXIT_SCALE = 0.97;
/** Where the panel starts from on the way in: full size — it fades in, it doesn't grow. */
const OPEN_SCALE_FROM = 1;

/**
 * A summary of one thing, in a panel that grows out of whatever you tapped.
 *
 * The pattern: a list shows you enough to find the thing, this shows you enough
 * to decide about it, and "view more" is the way to the whole page. Tapping a
 * row in a list shouldn't have to mean leaving the list.
 *
 * The panel takes its height from its content, up to 90% of the screen — past
 * that the content scrolls inside it. A fixed 90% left a two-line summary
 * sitting in a mostly-empty box.
 *
 * ## Why it animates the way it does
 *
 * The same way GrowPanel does, with two layers and three values:
 *  - The **box** is childless: the black surface, its border and its shadow,
 *    and nothing else. It morphs from the tapped row's rect to the panel's on
 *    the JS driver (`box`), since position, size and corner radius are layout.
 *    With nothing inside it there's nothing to re-lay out, so a frame costs
 *    one rectangle. It's see-through at the row's size and opaque by an
 *    eighth of the way out, so it never sits as a black slab on the row.
 *  - The **content** is laid out once, at the panel's final size, and only
 *    ever fades (`content`, native). It waits for the box to land.
 *  - The scrim and the close button fade on `reveal` (native).
 *
 * The version before this put all of it — surface, content, and a uniform
 * scale out of the row — on one view, driven natively, and on iOS the black
 * surface appeared only once the grow had finished. Two things fed that:
 *  - The panel re-renders while it grows: the scroller reports its content
 *    height a frame or two in, and that moves the panel and its origin
 *    offsets. Each render built fresh interpolations of a natively-driven
 *    value, and a natively-driven value's JS side still reads 0 until the
 *    animation ends — so every mid-grow commit handed the panel opacity 0
 *    and start-scale again, and it stayed that way until the finished
 *    spring synced its 1 back.
 *  - The spring started a frame after the Modal was *asked* for, not after
 *    it was on screen. iOS presents it as a view controller of its own, and
 *    a native animation that runs while that's still happening drives views
 *    that aren't there yet.
 *
 * So here the surface lives on the JS driver, where every commit carries its
 * real current value; every native-driven view has a style that never
 * changes from render to render, so a re-render has nothing to overwrite; and
 * nothing starts until the Modal reports itself shown.
 *
 * ## Stacking
 *
 * A summary can open another over itself — a group's member, a post's liker —
 * through `stacked`. That node is rendered *inside* this panel's Modal, not
 * beside it, and that placement is the whole trick:
 *
 * - iOS presents a Modal from the nearest view controller up its view tree.
 *   Inside this panel, that's this panel's own controller, so the second one
 *   presents over it. As a sibling it would try to present from the root
 *   controller, which is already presenting this panel — and UIKit refuses
 *   that with a console warning and nothing on screen.
 * - Android gives every Modal its own Dialog window, and a newer one sits over
 *   an older one wherever it was rendered, so either placement works there.
 *   Back closes the top one first, because the top Dialog takes the key.
 *
 * Any action in a stacked summary — its bottom button, or anything its
 * contents run through `useSummaryPanel().closeThen` — closes the whole stack
 * before it runs. See SummaryPanelHandle.
 */
export default function SummaryModal({
  visible,
  onClose,
  origin,
  actionLabel = 'View more',
  onAction,
  actionIcon,
  actionAside,
  stacked,
  header,
  onClosed,
  minHeightRatio = 0,
  topLeftRadius,
  topRightRadius,
  bottomRadius,
  width,
  leading,
  scrimColor,
  blurIntensity,
  closeColor,
  closeEdge,
  surfaceColor,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  /** The wash behind the panel. The dark grey scrim when left out; an app sets its own to match its panes. */
  scrimColor?: string;
  /**
   * A dark blur of the screen behind, under the wash — iOS only, and off when
   * left out. Its strength, as expo-blur's `intensity`.
   */
  blurIntensity?: number;
  /** The close button's fill, in place of solid black. */
  closeColor?: string;
  /** A 1px edge round it, in this colour. */
  closeEdge?: string;
  /** The panel's own ground, in place of solid black — an app sets its page colour. */
  surfaceColor?: string;
  /** Rect to grow out of. The centre of the screen when omitted. */
  origin?: SummaryOrigin | null;
  /** Bottom button. Omitted along with `onAction` to leave it out. */
  actionLabel?: string;
  /**
   * Runs *after* the panel has finished closing — iOS won't present a screen
   * over a modal that is still dismissing, and this is nearly always a
   * navigation.
   */
  onAction?: () => void;
  /** An icon before the bottom button's label — a message bubble, say. */
  /** gandini's icon before the words: 'car', 'user', 'message', 'bag'. */
  actionIcon?: IconName;
  /**
   * A smaller button to the right of the bottom one, sharing its row — the
   * car summary's Follow. The bottom button takes what's left of the width.
   */
  actionAside?: React.ReactNode;
  /**
   * A second summary to present over this one — see "Stacking" above. Render
   * it here rather than next to this panel, or it won't appear on iOS.
   */
  stacked?: React.ReactNode;
  /**
   * Pinned above the scroller — a heading that should stay put while the
   * content under it scrolls, and stay in sight when the keyboard shrinks the
   * panel and the scroller goes to the field.
   */
  header?: React.ReactNode;
  /**
   * Once the panel has finished closing, however it was closed — for a caller
   * that has to present something of its own afterwards (iOS won't present
   * over a Modal that is still on its way out).
   */
  onClosed?: () => void;
  /**
   * A floor for the panel, as a share of the most it can be. For a caller whose
   * content can be one row or fifty: the panel opens at a guess and fits to
   * the content once measured, and a floor keeps a short section from
   * collapsing far out of that guess.
   */
  minHeightRatio?: number;
  /**
   * A rounder top-left corner, for a summary that opens on a round photo
   * tucked into that corner — the corner follows the circle rather than
   * cutting across it.
   */
  topLeftRadius?: number;
  /** The same for the top-right — to keep the top edge symmetrical around it. */
  topRightRadius?: number;
  /**
   * Both bottom corners, for a summary whose footer is a pill — the corners
   * follow the pill's ends rather than squaring off under them.
   */
  bottomRadius?: number;
  /**
   * The panel's width, in place of summaryPanelWidth — for a summary laid out
   * wider than the rest (the car's two-column tablet layout). Left out, every
   * summary is the width it always was.
   */
  width?: number;
  /**
   * A column down the panel's left — a portrait photo, beside everything
   * else. The header, the scroller and the bottom buttons move into the
   * column to its right. `height` is what it wants to be: the panel is at
   * least that tall (screen allowing), and the node is stretched to the
   * panel's full height. Left out, the panel is the one column it always was.
   */
  leading?: { node: React.ReactNode; width: number; height: number };
  children: React.ReactNode;
}) {
  const parentPanel = useSummaryPanel();
  const colors = useColors();
  const p = usePalette();
  /**
   * The defaults when the caller sets none. Dark: the black panel on a dark
   * grey 92% scrim, as ever. Light: the theme's raised (white) panel on its
   * scrim — a black slab would be the one dark thing on a light screen.
   */
  const defaultSurface = p.postCard;
  const defaultScrim = p.name === 'dark' ? 'rgba(42,42,42,0.92)' : p.scrim;
  const brand = useBrandColor();
  const { width: screenW, height: screenH } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  /** Stays true through the closing animation, so the panel can be seen leaving. */
  const [rendered, setRendered] = useState(false);
  /** True once grown — gates touches, so a panel still arriving can't eat them. */
  const [expanded, setExpanded] = useState(false);
  const pendingAction = useRef<(() => void) | null>(null);
  const wasVisible = useRef(false);
  /**
   * Whether the Modal is up. Reopening during the close animation finds it
   * still up, and then there's no `onShow` coming to start the grow.
   */
  const presented = useRef(false);
  /**
   * The native Modal's own visibility, a step behind `rendered` on the way
   * out: the panel's fade ends, the Modal is hidden, and only once it's
   * actually gone is the panel unmounted and whatever comes next run (see
   * `finishClose`).
   */
  const [modalUp, setModalUp] = useState(false);
  /** A close waiting on the Modal to be gone — cleared if it's reopened first. */
  const closing = useRef(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** The box's morph — JS-driven: it's layout. */
  const box = useRef(new Animated.Value(0)).current;
  /** The scrim and the close button — native. */
  const reveal = useRef(new Animated.Value(0)).current;
  /** The contents' fade, held until the box has landed — native. */
  const content = useRef(new Animated.Value(0)).current;
  /** The close: 1 while up, fading and settling smaller to 0 on the way out. */
  const exit = useRef(new Animated.Value(1)).current;
  /** When the contents become scrollable — cleared if it closes first. */
  const unlockTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Built once, not per render: see "Why it animates" — a native-driven view
  // whose props are the same from one render to the next is one a mid-grow
  // re-render leaves alone.
  const fadeStyles = useMemo(() => ({
    reveal: { opacity: reveal },
    // The close button arrives with the panel, not ahead of it on the backdrop.
    closeBtn: { opacity: box },
    content: { flex: 1, opacity: content },
    // The box's scale, built once for the same reason: rebuilt per render it
    // was a new native node on every mid-grow commit, and there are several.
    boxScale: box.interpolate({ inputRange: [0, 1], outputRange: [OPEN_SCALE_FROM, 1] }),
  }), [reveal, content, box]);

  /**
   * How far the panel has to rise to clear the keyboard.
   *
   * Only a summary with a field in it (the invite) ever raises one; for every
   * other summary this stays at zero. Applied to a wrapper rather than to the
   * panel itself, so the layers inside it can each keep their own driver.
   */
  // Measured off an invisible stand-in at the panel's resting rect rather
  // than off the panel: the panel shrinks and rises for the keyboard, and
  // measuring a view mid-move is what had it bouncing on Android. See the
  // hook's `resting`.
  const restRef = useRef<View>(null);
  const { lift, animated: keyboardLift, onLayout: onRestLayout } = useKeyboardOverlap(restRef, 16, { resting: true });
  const keyboardUp = lift > 0;
  /** The body's scroller, and where it is — for scrollIntoView. */
  const scrollRef = useRef<ScrollView>(null);
  const scrollOffset = useRef(0);

  const { column } = useLayout();
  const panelW = width ?? summaryPanelWidth(screenW, column);
  const panelX = (screenW - panelW) / 2;
  /**
   * Short enough that the close button, which sits above the panel, always
   * clears the status bar. The panel is centred, so the room it leaves above
   * is half of what it leaves in all — at the full ratio on a notched phone
   * the button landed on the clock and the battery, where it can't be tapped.
   */
  const closeClearance = insets.top + CLOSE_SIZE + CLOSE_GAP * 2;
  /**
   * Room kept at the foot: clear of the home indicator, and no more. The top
   * has to leave the close button its room, but the bottom has nothing to
   * leave room for — so a tall panel uses it, rather than stopping as far
   * from the bottom as it does from the top.
   */
  const footClearance = insets.bottom + CLOSE_GAP * 2;
  const maxH = screenH - closeClearance - footClearance;

  /**
   * The panel's height: the scroller's content plus the footer.
   *
   * Measured off the scroller rather than off any container — this panel has no
   * height until it is given one, and a ScrollView inside a container with no
   * height reports almost nothing. Plain state, not an animated value: it
   * changes once or twice per open, so it costs one layout pass, not one per
   * frame. The box follows it on the JS driver, so a late measurement moves
   * the box's target rather than fighting a native animation.
   */
  const [scrollH, setScrollH] = useState<number | null>(null);
  const [footerH, setFooterH] = useState(0);
  /** What the contents pinned to the foot — see SummaryPanelHandle.setFooter. */
  const [pinned, setPinned] = useState<React.ReactNode | null>(null);
  const [pinnedH, setPinnedH] = useState(0);
  /** The same, for scrollIntoView, which is built once. */
  const pinnedHRef = useRef(0);
  pinnedHRef.current = pinned ? pinnedH : 0;
  const [headerH, setHeaderH] = useState(0);
  // The pinned footer's height is already in scrollH — the scroller is padded
  // by it, since the footer lies over its foot (see setFooter).
  // Beside a leading column, the taller of the two sides.
  const measured = scrollH == null ? null
    : Math.max(scrollH + headerH + footerH, leading?.height ?? 0) + PANEL_BORDER * 2;
  // The caller's floor, or the panel's own — whichever is more — and never
  // past what the screen can hold.
  const minH = Math.min(maxH, Math.max(maxH * minHeightRatio, MIN_PANEL_H));
  // With a floor, the guess is the floor: the panel opens there and only grows
  // once the content turns out to need more — never shrinks back from a guess.
  const guessH = minH > 0 ? minH : maxH * UNMEASURED_RATIO;
  const liveH = Math.min(Math.max(measured ?? guessH, minH), maxH);
  /**
   * Held still while the keyboard is up.
   *
   * The lift was computed against this height and this screen. Anything that
   * moves either while the keyboard is up — Android resizing the window
   * under the keyboard, a content measurement arriving late, a field growing
   * a line — would move the resting rect, and the lift with it: the panel
   * visibly hunting. So the panel keeps the size it had when the keyboard
   * came up, and takes any change once the keyboard has gone.
   */
  const held = useRef(liveH);
  if (!keyboardUp) held.current = liveH;
  const fitH = keyboardUp ? held.current : liveH;
  // Centred while it fits; past that, pinned under the close button and
  // growing down toward the foot.
  const fitY = Math.max(closeClearance, (screenH - fitH) / 2);
  /**
   * Fits its contents, open or opening, and stays centred.
   *
   * A late measurement (the fetch replacing the stand-ins, a photo learning
   * its ratio) grows it; content going away (a list folded shut, a shorter
   * tab) shrinks it back, down to the caller's floor (`minHeightRatio`, which
   * is what keeps tabbed panels from jumping between tabs). Either way the
   * change eases in after a short settle (REFIT_SETTLE_MS), so a burst of
   * measurements moves it once. It used to only grow, and a panel that had
   * held a long list stayed that tall after the list folded away.
   *
   * Centred as it changes — its top used to stay where it opened, so a panel
   * that grew after opening sat low with room going spare above. Clear of the
   * close button above and the foot below; what doesn't fit scrolls.
   */
  const pin = useRef<{ top: number; h: number } | null>(null);
  if (!expanded) pin.current = null;
  else if (!pin.current) pin.current = { top: fitY, h: fitH };
  else {
    const h = Math.min(fitH, maxH);
    const centred = Math.max(closeClearance, (screenH - h) / 2);
    pin.current = { h, top: Math.min(centred, screenH - footClearance - h) };
  }
  const settledH = pin.current ? pin.current.h : fitH;
  const panelY = pin.current ? pin.current.top : fitY;
  /**
   * The box and the panel follow the height and the top through these, so a
   * measurement that lands after the open — the fetch replacing the stand-ins,
   * a photo settling its ratio — eases the panel to its new size rather than
   * snapping it. Layout props, so JS-driven, but only for the moment of the
   * change and never during the open itself.
   */
  const heightAnim = useRef(new Animated.Value(settledH)).current;
  const topAnim = useRef(new Animated.Value(panelY)).current;
  const sized = useRef(false);
  useEffect(() => {
    if (!rendered) { sized.current = false; heightAnim.setValue(settledH); topAnim.setValue(panelY); return; }
    if (!sized.current) { sized.current = true; heightAnim.setValue(settledH); topAnim.setValue(panelY); return; }
    // After a short beat, not at once: measurements come in bursts — the
    // fetch, then a second query, then a row measuring its own width — and
    // each restarting the ease from mid-flight jerked the panel, and the
    // footer riding its foot, a few times over. Waiting out the burst
    // eases once, to where it ends.
    // Set, not eased: a panel visibly stretching and shrinking as its
    // content loads read as unsettled. The open waits for the size to settle
    // (SIZE_SETTLE_MS), so this is only for content that changes after.
    const t = setTimeout(() => {
      heightAnim.setValue(settledH);
      topAnim.setValue(panelY);
    }, REFIT_SETTLE_MS);
    return () => clearTimeout(t);
  }, [settledH, panelY, rendered, heightAnim, topAnim]);

  /**
   * The keyboard: the panel rises only as far as the close button's room
   * allows, and gives up height for the rest.
   *
   * It used to rise by the whole overlap. A short panel (the invite) has room
   * above it and that was fine; a tall one (the comments) had none, and the
   * whole thing went up under the status bar, its top third off the screen.
   * Now the overlap is split, rise first: `moveUp` is what fits in the room
   * above, and `shrink` is the remainder, taken off the panel's height so its
   * foot lands on the keyboard with its head under the close button. A
   * centred panel rises and shrinks together; one already pinned at the top
   * only shrinks. The scroller inside is the part that gives, which is what
   * it's for. A floor keeps the field and some of the thread in view; past it
   * the panel rises after all.
   *
   * Both are derived from the hook's one animated value, so they ease on the
   * keyboard's own timing. The hook's self-correction holds: it recovers the
   * resting position by adding the lift it applied back onto where the panel's
   * foot is, and the foot has moved by exactly moveUp + shrink.
   */
  const room = Math.max(0, panelY - closeClearance);
  const maxShrink = Math.max(0, settledH - MIN_KEYBOARD_H);
  const clampTo = (v: Animated.Animated, cap: number) =>
    cap > 0
      ? (v as Animated.Value).interpolate({ inputRange: [0, cap], outputRange: [0, cap], extrapolate: 'clamp' })
      : (v as Animated.Value).interpolate({ inputRange: [0, 1], outputRange: [0, 0] });
  const moveUp = clampTo(keyboardLift, room);
  const shrink = clampTo(Animated.subtract(keyboardLift, moveUp), maxShrink);
  // Whatever neither could take: the panel rises regardless, as it used to.
  const overflow = Animated.subtract(Animated.subtract(keyboardLift, moveUp), shrink);
  const rise = Animated.add(moveUp, overflow);

  // `origin` is still taken — every caller hands its row's rectangle over —
  // but the panel no longer grows out of it; see `grow`.
  void origin;

  /**
   * The open waits for the content's size: with no floor (MIN_PANEL_H), a
   * panel that opened on its guess then visibly shrank or grew to fit. Held
   * back, it's still invisible (`box` at 0) while it measures, and opens at
   * its height. MEASURE_WAIT_MS is the most it waits — content that never
   * reports a size opens on the guess, as before.
   */
  const measuredRef = useRef(false);
  measuredRef.current = scrollH != null;
  const growPending = useRef(false);
  const growFallback = useRef<ReturnType<typeof setTimeout> | null>(null);

  const startGrow = useCallback(() => {
    growPending.current = false;
    if (growFallback.current) { clearTimeout(growFallback.current); growFallback.current = null; }
    // Closed while it waited: starting the open now would cut the close's
    // fade short, and the close only takes the Modal down when its fade
    // finishes — an invisible Modal left over the app, taking every touch.
    if (!wasVisible.current) return;
    {
      Animated.parallel([
        // The box fades in and eases up from a touch under full size, on the
        // native driver. It used to morph from the tapped row's rectangle —
        // left, top, width and height tweened on the JS thread, which is the
        // one thread a busy screen can't keep smooth, so the open stuttered.
        Animated.timing(box, {
          toValue: 1,
          duration: OPEN_MS,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        // The surface arrives, then what's on it: filling a box still in
        // motion reads as a screen appearing rather than a panel opening.
        //
        // A little before the box has quite settled, though — the last of its
        // travel is the small overshoot, and the contents can ride that.
        Animated.timing(content, {
          toValue: 1,
          delay: CONTENT_DELAY_MS,
          duration: CONTENT_MS,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
      // Scrollable as soon as the contents start to show, not once every fade
      // has finished — waiting that out made a panel feel stuck.
      unlockTimer.current = setTimeout(() => setExpanded(true), CONTENT_DELAY_MS + 40);
    }
  }, [box, content]);

  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const armSettle = useCallback(() => {
    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => {
      settleTimer.current = null;
      requestAnimationFrame(() => { if (growPending.current) startGrow(); });
    }, SIZE_SETTLE_MS);
  }, [startGrow]);
  useEffect(() => () => { if (settleTimer.current) clearTimeout(settleTimer.current); }, []);

  const grow = useCallback(() => {
    // One frame of head start, so the content's first layout pass lands —
    // then, if it hasn't reported its size yet, wait for it (below).
    requestAnimationFrame(() => {
      if (!wasVisible.current) return;
      // The backdrop starts now, so the tap is answered at once; the panel
      // fades in over it once its content has a size (startGrow).
      Animated.timing(reveal, {
        toValue: 1,
        duration: SCRIM_IN_MS,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start();
      growPending.current = true;
      growFallback.current = setTimeout(() => { if (growPending.current) startGrow(); }, MEASURE_WAIT_MS);
      // Already measured (reopened on the same content): settle from here.
      if (measuredRef.current) armSettle();
    });
  }, [startGrow, reveal]);

  // Each new size restarts the wait: the panel opens once its content has
  // held one size for SIZE_SETTLE_MS — at that size, a frame on so it's landed.
  useEffect(() => {
    if (scrollH == null || !growPending.current) return;
    armSettle();
  }, [scrollH, headerH, footerH, armSettle]);

  const onShow = useCallback(() => {
    presented.current = true;
    // Closed again before the Modal made it up: growing now would stop the
    // close animation short, and the panel would never unmount.
    if (wasVisible.current) grow();
  }, [grow]);

  useEffect(() => {
    if (visible === wasVisible.current) return;
    wasVisible.current = visible;

    if (visible) {
      // Reopened while the last close was still waiting on the Modal: that
      // close is off, and the Modal goes back up.
      closing.current = false;
      if (closeTimer.current) clearTimeout(closeTimer.current);
      setRendered(true);
      setModalUp(true);
      box.setValue(0);
      reveal.setValue(0);
      content.setValue(0);
      exit.setValue(1);
      // Already up means reopened mid-close: same content, which won't report
      // a size change, so keep the height it last measured — and no `onShow`
      // is coming, so start from here. Otherwise the Modal's `onShow` does.
      if (presented.current) grow();
      else setScrollH(null);
      return;
    }

    setExpanded(false);
    if (unlockTimer.current) clearTimeout(unlockTimer.current);
    // Fade and settle in place, rather than flying back to the row it came
    // from — on the way out that travel is just something to wait for.
    Animated.parallel([
      Animated.timing(exit, {
        toValue: 0,
        duration: CLOSE_MS,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(reveal, {
        toValue: 0,
        duration: CLOSE_MS,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      // Cut short by a reopen: that reopen has the Modal now. Cut short by
      // anything else — an open fade that started late, a stray animation on
      // the same values — the close still has to finish. Bailing here left a
      // see-through Modal over the whole app: nothing could be scrolled or
      // tapped, the header's tabs included.
      if (!finished && wasVisible.current) return;
      presented.current = false;
      // Hidden first, and the rest once it's gone: a screen pushed, or
      // another modal presented, while iOS is still taking this one down is
      // how the app froze and crashed. iOS says when it's done (`onDismiss`);
      // Android doesn't, and gets a beat. The timer is also iOS's fallback,
      // should `onDismiss` never come.
      closing.current = true;
      setModalUp(false);
      if (closeTimer.current) clearTimeout(closeTimer.current);
      closeTimer.current = setTimeout(finishClose, Platform.OS === 'ios' ? 500 : DISMISS_BEAT_MS);
    });
  }, [visible, box, reveal, content, exit, grow]);

  /**
   * The Modal is gone: unmount, tell the host, and run what the close was
   * for — a tick later still, so the navigation lands on a settled screen.
   * Once only, whichever of `onDismiss` and the timer gets here first.
   */
  const finishClose = useCallback(() => {
    if (!closing.current) return;
    closing.current = false;
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setRendered(false);
    onClosedRef.current?.();
    const go = pendingAction.current;
    pendingAction.current = null;
    if (go) setTimeout(go, DISMISS_BEAT_MS);
  }, []);
  useEffect(() => () => { if (closeTimer.current) clearTimeout(closeTimer.current); }, []);

  // Through refs, because a stacked panel calls `closeThen` from its own close
  // animation's callback — a closure from a render 300ms ago, whose `onClose`
  // may since have been replaced.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const onClosedRef = useRef(onClosed);
  onClosedRef.current = onClosed;
  const parentRef = useRef(parentPanel);
  parentRef.current = parentPanel;

  const closeThen = useCallback((run?: () => void) => {
    const parent = parentRef.current;
    // Up the stack before running: the parent closes (and so on up), and only
    // the last one to go runs `run`.
    pendingAction.current = run ? (parent ? () => parent.closeThen(run) : run) : null;
    onCloseRef.current();
  }, []);
  const scrollIntoView = useCallback<SummaryPanelHandle['scrollIntoView']>((node) => {
    const scroller = scrollRef.current;
    if (!node || !scroller) return;
    // The scroller's host view is what has a window position.
    const host = scroller.getNativeScrollRef?.() as unknown as { measureInWindow?: typeof node.measureInWindow } | null;
    if (!host?.measureInWindow) return;
    host.measureInWindow((_sx: number, sy: number, _sw: number, sh: number) => {
      node.measureInWindow((_nx, ny, _nw, nh) => {
        if (!sh || !nh) return;
        // Down to the pinned footer's top, not the scroller's: under it is hidden.
        const below = ny + nh - (sy + sh - pinnedHRef.current);
        const above = sy - ny;
        if (below > 0) scroller.scrollTo({ y: scrollOffset.current + below + 8, animated: true });
        else if (above > 0) scroller.scrollTo({ y: Math.max(0, scrollOffset.current - above - 8), animated: true });
      });
    });
  }, []);
  /**
   * Until when the body stays held at its foot. A scroll to the end lands on
   * the foot as it is *now* — but asked for as a field opens, the keyboard is
   * still rising and the panel still shrinking under it, frame by frame, and
   * the foot moves out from under the scroll. For a moment after, every change
   * to the body's frame or its content scrolls it back down, so the box being
   * typed in stays in view however the keyboard animates.
   */
  const holdEndUntil = useRef(0);
  const holdEnd = () => {
    if (Date.now() < holdEndUntil.current) scrollRef.current?.scrollToEnd({ animated: false });
  };
  const scrollToEnd = useCallback((animated = true) => {
    holdEndUntil.current = Date.now() + 900;
    scrollRef.current?.scrollToEnd({ animated });
  }, []);

  const contentRoom = maxH - footerH - PANEL_BORDER * 2;
  const panelHandle = useMemo<SummaryPanelHandle>(
    () => ({ room: contentRoom, closeThen, scrollIntoView, scrollToEnd, setFooter: setPinned }),
    [contentRoom, closeThen, scrollIntoView, scrollToEnd],
  );



  const runAction = useCallback(() => closeThen(onAction), [closeThen, onAction]);

  /** The header, the scroller and the bottom buttons — the whole panel, or its right column beside `leading`. */
  const mainColumn = (
    <>
      {header ? (
        <View onLayout={(e) => setHeaderH(e.nativeEvent.layout.height)}>{header}</View>
      ) : null}
      {/* The scroller belongs to the panel rather than to each summary: it's
          the only thing that knows how tall the content wants to be, and
          every summary needs the same "grow to fit, then scroll". */}
      <ScrollView
        ref={scrollRef}
        // Beside a leading column it fills the height, so the buttons sit
        // at the foot rather than straight under shorter content.
        style={leading ? styles.bodyFill : styles.body}
        showsVerticalScrollIndicator={false}
        onScroll={(e) => { scrollOffset.current = e.nativeEvent.contentOffset.y; }}
        scrollEventThrottle={32}
        // A button under an open keyboard should take the first tap, not
        // spend it on dismissing the keyboard.
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={(_w, h) => { setScrollH(h); holdEnd(); }}
        // The panel shrinking for the keyboard — see holdEndUntil.
        onLayout={holdEnd}
        // Room at the foot for the pinned footer lying over it.
        contentContainerStyle={pinned ? { paddingBottom: pinnedH } : undefined}
      >
        {children}
      </ScrollView>

      {pinned ? (
        <View
          style={[styles.pinned, { bottom: footerH }]}
          onLayout={(e) => setPinnedH(e.nativeEvent.layout.height)}
        >
          {pinned}
        </View>
      ) : null}

      {onAction && (
        <View
          style={[styles.footer, { borderTopColor: colors.border }]}
          onLayout={(e) => setFooterH(e.nativeEvent.layout.height)}
        >
          <View style={styles.actionRow}>
          {/* gandini's primary button — the same one murray's summaries use. */}
          <Button label={actionLabel} icon={actionIcon} grow onPress={runAction} />
          {actionAside}
          </View>
        </View>
      )}
    </>
  );

  if (!rendered) return null;

  return (
    <Modal
      visible={modalUp}
      transparent
      animationType="none"
      onRequestClose={onClose}
      onShow={onShow}
      onDismiss={finishClose}
      statusBarTranslucent
    >
      <SummaryPanelContext.Provider value={panelHandle}>
      {/* A portal layer of its own: a Modal is its own window, so anything
          drawn into the app root's layer — a photo growing under a pinch —
          would land underneath this panel. */}
      <PortalHost>
      {/* A dark grey, translucent scrim that fades with the panel — over a
          blur of the screen behind, on iOS, when the app asks for one
          (`blurIntensity`). The blur rides the same fade as the scrim, as the
          header's notifications panel has it. */}
      <Animated.View style={[StyleSheet.absoluteFill, fadeStyles.reveal]} pointerEvents="none">
        <View style={[StyleSheet.absoluteFill, { backgroundColor: scrimColor || defaultScrim }]} />
      </Animated.View>

      <TouchableOpacity
        style={StyleSheet.absoluteFill}
        activeOpacity={1}
        onPress={onClose}
        accessibilityLabel="Close"
      />

      <View
        ref={restRef}
        onLayout={onRestLayout}
        pointerEvents="none"
        style={{ position: 'absolute', left: panelX, top: panelY, width: panelW, height: settledH }}
      />

      <Animated.View
        style={[StyleSheet.absoluteFill, { transform: [{ translateY: Animated.multiply(rise, -1) }] }]}
        pointerEvents="box-none"
      >
      {/* The close's fade and settle, on its own view: the box inside runs a
          JS-driven layout animation, and one view can't mix the two drivers. */}
      <Animated.View
        style={[StyleSheet.absoluteFill, { opacity: exit, transform: [{ scale: exit.interpolate({ inputRange: [0, 1], outputRange: [EXIT_SCALE, 1] }) }] }]}
        pointerEvents="box-none"
      >
      {/* The box: the surface, laid out where it will stay. Three layers so
          the drivers never meet on one view — a view with any native-driven
          prop hands all its animated props to native, and the next JS resize
          of top or height then throws. The outer is placed and sized (JS: the
          panel re-fits its content); the middle fades and settles (native);
          the inner carries the keyboard's shrink (JS, layout). */}
      <Animated.View
        pointerEvents="none"
        style={{ position: 'absolute', left: panelX, top: topAnim, width: panelW, height: heightAnim }}
      >
        <Animated.View
          style={[StyleSheet.absoluteFill, { opacity: box, transform: [{ scale: fadeStyles.boxScale }] }]}
        >
          <Animated.View
            style={[
              styles.box,
              { borderColor: p.postLine },
              { backgroundColor: surfaceColor || defaultSurface },
              { left: 0, top: 0, width: panelW, height: Animated.subtract(heightAnim, shrink), borderRadius: PANEL_RADIUS },
              topLeftRadius != null && { borderTopLeftRadius: topLeftRadius }, topRightRadius != null && { borderTopRightRadius: topRightRadius }, bottomRadius != null && { borderBottomLeftRadius: bottomRadius, borderBottomRightRadius: bottomRadius },
            ]}
          />
        </Animated.View>
      </Animated.View>

      {/* The content, at the panel's final size throughout. The positioned
          view is plain, so a late measurement moving it touches no animated
          props; the fade is on the view inside, whose style never changes. */}
      <Animated.View
        style={[styles.panel, { left: panelX, top: topAnim, width: panelW, height: Animated.subtract(heightAnim, shrink) }, topLeftRadius != null && { borderTopLeftRadius: topLeftRadius }, topRightRadius != null && { borderTopRightRadius: topRightRadius }, bottomRadius != null && { borderBottomLeftRadius: bottomRadius, borderBottomRightRadius: bottomRadius }]}
        pointerEvents={expanded ? 'auto' : 'none'}
      >
        <Animated.View style={fadeStyles.content}>
          {leading ? (
            // Two columns: the leading node at its width, full height; the
            // usual header / scroller / buttons in what's left beside it.
            <View style={styles.split}>
              <View style={[styles.leading, { width: leading.width }]}>{leading.node}</View>
              <View style={styles.splitMain}>{mainColumn}</View>
            </View>
          ) : mainColumn}
        </Animated.View>
      </Animated.View>

      {/* Just outside the panel's top-right corner: in line with its right
          edge, CLOSE_GAP above its top, and riding that top as it re-fits or
          the keyboard lifts it. It used to be pinned under the status bar,
          which on a tablet left it far above a short, centred panel. Over the
          content it sat on the photo every summary opens with; out here it's
          on the dimmed backdrop. The panel's top never rises above
          `closeClearance`, which keeps this clear of the status bar.
          Positioned by this view (JS: the panel's top) and faded by the one
          inside (native), as the box is. */}
      <Animated.View
        style={[
          styles.close,
          { left: panelX + panelW - CLOSE_SIZE, top: Animated.add(topAnim, -(CLOSE_SIZE + CLOSE_GAP)) },
        ]}
        pointerEvents={expanded ? 'box-none' : 'none'}
      >
        <Animated.View style={fadeStyles.closeBtn}>
          <TouchableOpacity
            style={[styles.closeBtn, closeColor ? { backgroundColor: closeColor } : null, closeEdge ? { borderWidth: 1, borderColor: closeEdge } : null]}
            onPress={onClose}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <X size={24} color="rgba(255,255,255,0.7)" strokeWidth={2.2} />
          </TouchableOpacity>
        </Animated.View>
      </Animated.View>
      </Animated.View>
      </Animated.View>

      {/* Last, and inside this Modal — see "Stacking" above. A Modal takes no
          room in the layout it's written in, so where in here it sits doesn't
          matter; that it's in here at all is what lets iOS present it. */}
      {stacked}
      </PortalHost>
      </SummaryPanelContext.Provider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  // Lighter than it would be on its own — the blur underneath is doing most of
  // the separating.
  // A dark grey over the blur — the screen behind reads as dimmed and
  // frosted, so the panel stands forward of it rather than sitting on a
  // screen that is still nearly as bright as it is.
  // The dark grey, translucent scrim behind the panel; it fades with `reveal`.
  // (Its colour is `defaultScrim`, applied inline, unless the caller sets one.)

  /**
   * Stacking, bottom to top: scrim, backdrop press, the box, the content, the
   * close button. Both zIndex and elevation, because iOS honours tree order
   * and zIndex while Android honours elevation over tree order.
   */
  box: {
    position: 'absolute',
    overflow: 'hidden',
    borderWidth: PANEL_BORDER,
    // Opaque: the blurred screen behind must not read through the panel that
    // is covering it. (Its colour is `defaultSurface`, applied inline, unless
    // the caller sets one.)
    shadowColor: COLOR_BLACK,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    zIndex: 10, elevation: 20,
  },
  // No surface of its own — the box under it is the surface. The transparent
  // border keeps the content inside the box's border rather than over it.
  panel: {
    position: 'absolute',
    borderRadius: PANEL_RADIUS,
    borderWidth: PANEL_BORDER,
    borderColor: 'transparent',
    overflow: 'hidden',
    zIndex: 20, elevation: 22,
  },
  // Takes what the footer leaves. Once the content is taller than the cap, this
  // is the bounded box it scrolls inside.
  body: { flexShrink: 1 },
  bodyFill: { flexShrink: 1, flexGrow: 1 },
  // The two-column layout (`leading`): side by side, each the panel's height.
  split: { flex: 1, flexDirection: 'row' },
  leading: { overflow: 'hidden' },
  splitMain: { flex: 1, minWidth: 0 },
  // Over the scroller's foot, the content passing under it.
  pinned: { position: 'absolute', left: 0, right: 0 },

  close: { position: 'absolute', width: CLOSE_SIZE, height: CLOSE_SIZE, zIndex: 30, elevation: 24 },
  closeBtn: {
    width: CLOSE_SIZE, height: CLOSE_SIZE, borderRadius: CLOSE_SIZE / 2,
    alignItems: 'center', justifyContent: 'center',
    // Solid black, so it reads as a button on any backdrop — a dimmed photo
    // or the page — with the glyph stepped back to 70% white on it.
    backgroundColor: COLOR_BLACK,
  },

  // No rule over the button: the panel's one ground runs to its foot.
  footer:    { padding: 14 },
  actionRow: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
});
