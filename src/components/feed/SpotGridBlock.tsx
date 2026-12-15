import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import SpotTile, { spotPhotoUri } from './SpotTile';
import type { SummaryOrigin } from '../ui/SummaryModal';
import type { Post } from '../../types/api';
import { useGridColumns } from '../../hooks/useGridColumns';
import { WindowGate } from '../ui/ScrollWindow';
import type { ScrollWindow } from '../ui/ScrollWindow';
import { setCapped } from '../../utils/cappedMap';

/** A photo's shape before (or without) knowing it: a little taller than wide. */
const FALLBACK_RATIO = 4 / 5;
/** The most the shorter column's last card is stretched to end the block level. */
const MAX_STRETCH = 1.6;
/** Between a tablet's columns — the home feed's. */
const TABLET_GAP = 16;

/** Every photo's width ÷ height once read, so a block drawn again doesn't wait. */
const ratios = new Map<string, number>();

/** A photo's shape: from the cache, or read from the file (expo-image caches the file too). */
async function readRatio(uri: string | null): Promise<number> {
  if (!uri) return FALLBACK_RATIO;
  const known = ratios.get(uri);
  if (known) return known;
  try {
    const ref = await Image.loadAsync(uri, { maxWidth: 64 });
    const r = ref.width > 0 && ref.height > 0 ? ref.width / ref.height : FALLBACK_RATIO;
    ref.release?.();
    setCapped(ratios, uri, r);
    return r;
  } catch {
    setCapped(ratios, uri, FALLBACK_RATIO);
    return FALLBACK_RATIO;
  }
}

/**
 * A run of Car Spotting's grid: its posts in two columns (a tablet's 3 or 4), each photo at its
 * own shape, every one going under whichever column is shorter so far. The
 * grid is a list of these, one under the next, so it still only draws what's
 * near the screen.
 *
 * Each photo's shape is read before it's placed, and posts go in in order,
 * so a card never moves once it's down — more posts arriving (the last run
 * of a page filling up) only add under it. Once the run is `complete`, the
 * shorter column's last card is stretched (its photo cropped a touch more)
 * so the run ends level and the next starts on a straight line.
 */
export default function SpotGridBlock({ posts, tileWidth: phoneTile, gap, complete, onOpen, window }: {
  posts: Post[];
  /** A phone's two-across tile; a tablet re-cuts the same row into its own. */
  tileWidth: number;
  gap: number;
  /** No more posts are coming into this run: level its foot. */
  complete: boolean;
  onOpen: (post: Post, origin: SummaryOrigin | null) => void;
  /** A long unbroken grid (a tablet's): tiles well off screen are let go, keeping their room. */
  window?: ScrollWindow;
}) {
  // Two on a phone; a tablet's 3 or 4, across the same row the two filled.
  const count = useGridColumns(2);
  const across = count > 2 ? TABLET_GAP : gap;
  const tileWidth = count > 2 ? (phoneTile * 2 + gap - across * (count - 1)) / count : phoneTile;
  const uris = useMemo(() => posts.map((p) => spotPhotoUri(p).uri), [posts]);
  const [known, setKnown] = useState<(number | undefined)[]>(() => uris.map((u) => (u ? ratios.get(u) : FALLBACK_RATIO)));

  useEffect(() => {
    let live = true;
    // Shapes arrive one photo at a time; each used to re-lay the whole grid.
    // Gathered and applied once a frame instead.
    let pending: [number, number][] = [];
    let frame: number | null = null;
    const flush = () => {
      frame = null;
      if (!live || !pending.length) return;
      const batch = pending;
      pending = [];
      setKnown((prev) => { const next = prev.slice(); batch.forEach(([i, r]) => { next[i] = r; }); return next; });
    };
    uris.forEach((u, i) => {
      if (known[i] != null) return;
      readRatio(u).then((r) => {
        if (!live) return;
        pending.push([i, r]);
        if (frame == null) frame = requestAnimationFrame(flush);
      });
    });
    return () => { live = false; if (frame != null) cancelAnimationFrame(frame); };
  }, [uris]); // eslint-disable-line react-hooks/exhaustive-deps

  // The posts whose shapes are in, from the top: placed in order, so later
  // ones landing never move earlier ones.
  const columns = useMemo(() => {
    const cols: { post: Post; ratio: number; h: number }[][] = Array.from({ length: count }, () => []);
    const heights = cols.map(() => 0);
    for (let i = 0; i < posts.length; i++) {
      const ratio = known[i];
      if (ratio == null) break;
      const h = tileWidth / ratio;
      // The shortest so far; the leftmost on a tie (a phone's 0-then-1).
      const c = heights.indexOf(Math.min(...heights));
      cols[c].push({ post: posts[i], ratio, h });
      heights[c] += h + gap;
    }
    const placed = cols.reduce((n, col) => n + col.length, 0);
    if (complete && placed === posts.length && cols.every((col) => col.length)) {
      // Each shorter column's last card stretched to the tallest's foot.
      const tallest = Math.max(...heights);
      cols.forEach((col, c) => {
        const diff = tallest - heights[c];
        const last = col[col.length - 1];
        if (diff > 0.5 && (last.h + diff) / last.h <= MAX_STRETCH) {
          col[col.length - 1] = { ...last, ratio: tileWidth / (last.h + diff), h: last.h + diff };
        }
      });
    }
    return cols;
  }, [posts, known, tileWidth, gap, complete, count]);

  return (
    <View style={[styles.row, { gap: across }]}>
      {columns.map((col, c) => (
        <View key={c} style={{ width: tileWidth, gap }}>
          {col.map(({ post, ratio }) => (window ? (
            <WindowGate key={post.internal_id} window={window}>
              <SpotTile post={post} ratio={ratio} onOpen={onOpen} />
            </WindowGate>
          ) : (
            <SpotTile key={post.internal_id} post={post} ratio={ratio} onOpen={onOpen} />
          )))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
});
