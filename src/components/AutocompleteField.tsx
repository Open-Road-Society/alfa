import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, ScrollView, StyleSheet, Keyboard, type StyleProp, type ViewStyle } from 'react-native';
import { TextField, Dropdown } from 'gandini';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardLift, useFormScrolled } from '../keyboard/FormScrollView';
import { Portal, usePortalHost } from './Portal';

/**
 * How many rows the list will hold. The list scrolls inside itself (LIST_MAX_H),
 * so this isn't how many show at once — it's how many can be reached. At 8 a
 * make's models were cut short: Porsche has 22, and Boxster, Cayenne, Macan and
 * the rest were only findable by typing. 100 holds any one make's models whole;
 * the makes list, untyped, stops there and narrows as you type.
 */
const MAX_SUGGESTIONS = 100;
/**
 * The most the list takes before it scrolls inside itself — about five rows.
 * Kept short on purpose: this, plus the field, has to fit between the top of
 * the screen and the keyboard on the smallest phone.
 */
const LIST_MAX_H = 210;
/** Never less than this, even squeezed under a header — two rows. */
const LIST_MIN_H = 90;
/**
 * Between the list and the field it hangs off — none: the list sits flush on
 * the field's top edge, squared off where they meet, so the two read as one
 * piece that opened upward.
 */
const LIST_GAP = 0;
/** How long the list waits, after a finger leaves it, before closing on a blurred field. */
const LIST_RELEASE_MS = 1200;

/**
 * A text field that offers what's already known.
 *
 * On its own it doesn't insist: whatever is typed is the value, and the known
 * ones are one tap away. A caller that must only ever hold a listed value (the
 * make and model fields) keeps the typed text apart from the value it commits,
 * and uses `message` to say when the two disagree — see MakeModelFields.
 *
 * The list floats over the form rather than opening in the flow — in the
 * flow it shoved every field below it down the page as you typed, and back up
 * when it closed. It opens *above* the field, because below the field is where
 * the keyboard is, and inside a FormScrollView the field is scrolled down to
 * sit just over the keyboard so the list has the screen above it. It's capped
 * (to what fits above the field, at most) and scrolls inside itself.
 *
 * It's drawn in the nearest PortalHost's layer — over the form, its header and
 * its sheet — and pinned to the field by measuring both. Drawn in the form, it
 * was cut off at the top of the form's scroll view. With no host it falls back
 * to hanging off the field in place.
 *
 * In place, floating means stacking: the wrapper is always raised (zIndex, and
 * elevation for Android) so the list draws over the fields above it. Always,
 * not only while open — a zIndex that changes re-orders the native views, and
 * the TextInput taken out and put back loses focus, which closed the list the
 * moment it opened.
 *
 * The field is gandini's TextField and the rows a gandini Dropdown; the
 * floating, measuring and keyboard work stay here, since the list has to
 * escape the form's scroll view.
 */
export default function AutocompleteField({
  label,
  value,
  onChangeText,
  onSelect,
  suggestions,
  placeholder,
  autoCapitalize = 'words',
  style,
  onBlur,
  editable = true,
  message,
  invalid = false,
}: {
  label?: string;
  value: string;
  onChangeText: (v: string) => void;
  /** Defaults to `onChangeText`. */
  onSelect?: (v: string) => void;
  suggestions: string[];
  placeholder?: string;
  autoCapitalize?: 'none' | 'words' | 'sentences' | 'characters';
  style?: StyleProp<ViewStyle>;
  /** No longer used — the field is gandini's TextField, which draws its own box. Kept so callers still type-check. */
  inputStyle?: any;
  /** Called on blur, as it happens — before a tapped suggestion lands. */
  onBlur?: () => void;
  editable?: boolean;
  /** A line under the field: a hint, or with `invalid`, what's wrong. */
  message?: string;
  /** Outlines the field in red and colours `message` to match. */
  invalid?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  /** How tall the list may be — what fits between the field and the top of the form. */
  const [listMax, setListMax] = useState(LIST_MAX_H);

  const lift = useKeyboardLift();
  const host = usePortalHost();
  const insets = useSafeAreaInsets();
  /** Where the list goes in the host's layer. */
  const [anchor, setAnchor] = useState<{ left: number; width: number; bottom: number; max: number } | null>(null);
  const wrapRef = useRef<View>(null);
  const boxRef = useRef<View>(null);
  /** Focus as of now — `focused` trails a blur on purpose (see onBlur). */
  const hasFocus = useRef(false);
  const waiting = useRef<{ remove: () => void } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /**
   * A finger on the list — a tap or a scroll. The field can blur under it
   * (a drag that drops the keyboard, a press held past the blur's grace), and
   * closing then took the list away mid-scroll or before the tap landed: the
   * state was never set. While touched, and for a moment after, it stays.
   */
  const touchingList = useRef(false);
  const releaseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (releaseTimer.current) clearTimeout(releaseTimer.current); }, []);
  const holdList = () => {
    touchingList.current = true;
    if (releaseTimer.current) clearTimeout(releaseTimer.current);
    releaseTimer.current = null;
  };
  /** The finger's off (and any fling has settled): close soon if the field isn't focused. */
  const releaseList = () => {
    if (releaseTimer.current) clearTimeout(releaseTimer.current);
    releaseTimer.current = setTimeout(() => {
      releaseTimer.current = null;
      touchingList.current = false;
      if (!hasFocus.current) setFocused(false);
    }, LIST_RELEASE_MS);
  };

  const stopPlacing = () => {
    waiting.current?.remove();
    waiting.current = null;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stopPlacing, []);

  /** Pin the list to the field, in the host's layer. */
  const measure = () => {
    const box = boxRef.current;
    const layer = host?.layer.current;
    if (!box || !layer) return;
    layer.measureInWindow((lx, ly, _lw, lh) => {
      box.measureInWindow((bx, by, bw) => {
        const top = by - ly;
        // Up to the status bar — over the sheet's header is fine; under the clock isn't.
        const room = top - LIST_GAP - Math.max(0, insets.top + 8 - ly);
        setAnchor({
          left: bx - lx,
          width: bw,
          bottom: lh - top + LIST_GAP,
          max: Math.max(LIST_MIN_H, Math.min(LIST_MAX_H, room)),
        });
      });
    });
  };
  // Once a frame at most while the form scrolls under it.
  const frame = useRef<number | null>(null);
  const remeasure = () => {
    if (!host || frame.current != null) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      measure();
    });
  };
  useEffect(() => () => { if (frame.current != null) cancelAnimationFrame(frame.current); }, []);

  /**
   * Bring the field down to the keyboard and size the list to the room above.
   *
   * After the keyboard is up, and a beat after that: the form's own scroll
   * (out from behind the keyboard) runs as it rises and on a change of field,
   * and this should land after it rather than race it.
   */
  const place = () => {
    stopPlacing();
    const run = () => {
      timer.current = null;
      const box = boxRef.current;
      const wrap = wrapRef.current;
      if (!hasFocus.current || !box || !wrap) return;
      box.measureInWindow((_x, boxTop) => {
        lift(wrap).then((r) => {
          if (!hasFocus.current) return;
          if (host) { remeasure(); return; }
          if (!r) return;
          const room = boxTop - r.shift - r.top - LIST_GAP;
          setListMax(Math.max(LIST_MIN_H, Math.min(LIST_MAX_H, room)));
        });
      });
    };
    if (Keyboard.isVisible()) {
      timer.current = setTimeout(run, 150);
    } else {
      waiting.current = Keyboard.addListener('keyboardDidShow', () => {
        waiting.current?.remove();
        waiting.current = null;
        timer.current = setTimeout(run, 50);
      });
    }
  };

  const matches = useMemo(() => {
    const q = value.trim().toLowerCase();
    // Nothing typed yet: offer the head of the list rather than nothing, so
    // the field advertises that there is a list at all.
    const pool = q
      ? suggestions.filter((s) => s.toLowerCase().includes(q) && s.toLowerCase() !== q)
      : suggestions;
    // Anything starting with what you typed comes first — "911" should not be
    // buried under every model with a 9 in it.
    const starts = pool.filter((s) => s.toLowerCase().startsWith(q));
    const rest = pool.filter((s) => !s.toLowerCase().startsWith(q));
    return [...starts, ...rest].slice(0, MAX_SUGGESTIONS);
  }, [suggestions, value]);

  const pick = (v: string) => {
    if (!editable) return;
    (onSelect ?? onChangeText)(v);
    touchingList.current = false;
    if (releaseTimer.current) clearTimeout(releaseTimer.current);
    releaseTimer.current = null;
    setFocused(false);
  };

  const open = focused && editable && matches.length > 0;

  useFormScrolled(() => { if (open) remeasure(); });
  useEffect(() => {
    if (!open || !host) { setAnchor(null); return undefined; }
    measure();
    // The sheet rides on the keyboard, so the field moves when it does.
    const show = Keyboard.addListener('keyboardDidShow', remeasure);
    const hide = Keyboard.addListener('keyboardDidHide', remeasure);
    return () => { show.remove(); hide.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, host]);

  const list = (
    <ScrollView
      style={[
        styles.list,
        host
          ? anchor && { position: 'absolute', left: anchor.left, width: anchor.width, bottom: anchor.bottom, maxHeight: anchor.max }
          : { maxHeight: listMax },
      ]}
      keyboardShouldPersistTaps="always"
      // Its own scroll: dragging the list never drops the keyboard.
      keyboardDismissMode="none"
      nestedScrollEnabled
      onTouchStart={holdList}
      onScrollBeginDrag={holdList}
      onMomentumScrollBegin={holdList}
      onTouchEnd={releaseList}
      onTouchCancel={releaseList}
      onScrollEndDrag={releaseList}
      onMomentumScrollEnd={releaseList}
    >
      <Dropdown rows={matches.map((s) => ({ key: s, item: { id: s, label: s }, onPress: () => pick(s) }))} />
    </ScrollView>
  );

  return (
    <View ref={wrapRef} style={[style, styles.raised]}>
      {/* The field (and its label and message) in a box the list is pinned to. */}
      <View ref={boxRef} collapsable={false}>
        <TextField
          label={label}
          value={value}
          onChange={onChangeText}
          disabled={!editable}
          onFocus={() => {
            hasFocus.current = true;
            setFocused(true);
            place();
          }}
          // Deferred: a tap on a suggestion blurs the field first, and closing on
          // blur would unmount the row out from under the finger.
          onBlur={() => {
            hasFocus.current = false;
            stopPlacing();
            onBlur?.();
            // Not while a finger is on the list — it closes when that lets go.
            setTimeout(() => { if (!touchingList.current) setFocused(false); }, 150);
          }}
          placeholder={placeholder}
          // TextField has no 'words'; a name's first letter still goes up.
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          // In place (no host), the list hangs off the field's top edge.
          dropdown={open && !host ? list : null}
          error={invalid ? message ?? null : null}
          hint={invalid ? null : message ?? null}
        />
        {/* Drawn only once it knows where — a frame at the layer's corner first looks like a glitch. */}
        {open && host && anchor && <Portal>{list}</Portal>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Over the fields above it, so the list is too. Both, because iOS stacks by
  // zIndex and Android by elevation. Constant — see the note up top.
  raised: { zIndex: 50, elevation: 50 },
  list: {
    zIndex: 50, elevation: 50,
    shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 12, shadowOffset: { width: 0, height: -4 },
  },
});
