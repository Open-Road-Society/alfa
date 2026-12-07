import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLayout } from 'gandini';
import { View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

/**
 * How much of a long scroll is worth keeping drawn: what's on screen, and
 * this many screens' height either side of it.
 */
const KEEP_SCREENS = 1.5;

/** Where a scroll view is looking, for the cards in it to check against. */
export type ScrollWindow = {
  top: number;
  height: number;
  subscribe: (fn: () => void) => () => void;
};

/**
 * A scroll view's window, and the handler that keeps it current — for a long
 * list that isn't a list: the Cars page's mosaic is one row of a FlatList, so
 * the list can't drop the cards in it that have scrolled far away, and every
 * car loaded kept its photo decoded for as long as the tab was open.
 */
export function useScrollWindow() {
  // Only a first guess; the first scroll event measures the real view.
  const { height } = useLayout();
  const store = useRef<ScrollWindow & { listeners: Set<() => void> }>({
    top: 0,
    height,
    listeners: new Set(),
    subscribe(fn) {
      store.current.listeners.add(fn);
      return () => { store.current.listeners.delete(fn); };
    },
  });
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const s = store.current;
    s.top = e.nativeEvent.contentOffset.y;
    s.height = e.nativeEvent.layoutMeasurement.height;
    s.listeners.forEach((fn) => fn());
  }, []);
  return { scrollWindow: store.current as ScrollWindow, onScroll };
}

/**
 * Draws its children only while they're near the window; further off, a gap
 * of the same height in their place, so nothing around it moves.
 *
 * Where it sits in the scroll is read from the screen once it's laid out —
 * its place on screen plus how far the view had scrolled — which assumes the
 * scroll view starts at the top of the screen, as the app's full-screen lists
 * do. Out by a little either way is absorbed by the screen and a half kept.
 * Not yet laid out, it's always drawn: a gap can't be sized from nothing.
 */
export function WindowGate({ window, onFrame, children }: {
  window?: ScrollWindow;
  /** Told where it sits in the scroll view's content, each time that changes. */
  onFrame?: (frame: { y: number; h: number }) => void;
  children: React.ReactNode;
}) {
  const onFrameRef = useRef(onFrame);
  onFrameRef.current = onFrame;
  const ref = useRef<View>(null);
  const [frame, setFrame] = useState<{ y: number; h: number } | null>(null);
  const [near, setNear] = useState(true);

  useEffect(() => {
    if (!window || !frame) return;
    const check = () => {
      // Drawn within KEEP_SCREENS, let go only past twice that: a card at the
      // edge whose height changes as it's drawn or let go (a photo's shape
      // arriving) would otherwise move the cards round it back and forth
      // across the line, and they'd mount and unmount each other forever.
      const within = (screens: number) => {
        const keep = window.height * screens;
        return frame.y + frame.h > window.top - keep && frame.y < window.top + window.height + keep;
      };
      setNear((was) => (was ? within(KEEP_SCREENS * 2) : within(KEEP_SCREENS)));
    };
    check();
    return window.subscribe(check);
  }, [window, frame]);

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    if (!window) return;
    const h = e.nativeEvent.layout.height;
    const top = window.top;
    ref.current?.measureInWindow((_x, y) => {
      const next = { y: y + top, h };
      onFrameRef.current?.(next);
      // A pixel either way is the same place: layout rounding alone moves a
      // card by that, and re-rendering on it could chase its own tail.
      setFrame((f) => (f && Math.abs(f.y - next.y) < 1 && Math.abs(f.h - h) < 1 ? f : next));
    });
  }, [window]);

  const gapped = !near && !!frame;
  return (
    <View ref={ref} collapsable={false} onLayout={onLayout} style={gapped ? { height: frame!.h } : undefined}>
      {gapped ? null : children}
    </View>
  );
}
