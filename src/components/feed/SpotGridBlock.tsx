import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import SpotTile, { spotPhotoUri } from './SpotTile';
import type { SummaryOrigin } from '../ui/SummaryModal';
import type { Post } from '../../types/api';

/** A photo's shape before (or without) knowing it: a little taller than wide. */
const FALLBACK_RATIO = 4 / 5;
/** The most the shorter column's last card is stretched to end the block level. */
const MAX_STRETCH = 1.6;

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
    ratios.set(uri, r);
    return r;
  } catch {
    ratios.set(uri, FALLBACK_RATIO);
    return FALLBACK_RATIO;
  }
}

/**
 * A run of Car Spotting's grid: its posts in two columns, each photo at its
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
export default function SpotGridBlock({ posts, tileWidth, gap, complete, onOpen }: {
  posts: Post[];
  tileWidth: number;
  gap: number;
  /** No more posts are coming into this run: level its foot. */
  complete: boolean;
  onOpen: (post: Post, origin: SummaryOrigin | null) => void;
}) {
  const uris = useMemo(() => posts.map((p) => spotPhotoUri(p).uri), [posts]);
  const [known, setKnown] = useState<(number | undefined)[]>(() => uris.map((u) => (u ? ratios.get(u) : FALLBACK_RATIO)));

  useEffect(() => {
    let live = true;
    uris.forEach((u, i) => {
      if (known[i] != null) return;
      readRatio(u).then((r) => {
        if (live) setKnown((prev) => { const next = prev.slice(); next[i] = r; return next; });
      });
    });
    return () => { live = false; };
  }, [uris]); // eslint-disable-line react-hooks/exhaustive-deps

  // The posts whose shapes are in, from the top: placed in order, so later
  // ones landing never move earlier ones.
  const columns = useMemo(() => {
    const cols: { post: Post; ratio: number; h: number }[][] = [[], []];
    const heights = [0, 0];
    for (let i = 0; i < posts.length; i++) {
      const ratio = known[i];
      if (ratio == null) break;
      const h = tileWidth / ratio;
      const c = heights[0] <= heights[1] ? 0 : 1;
      cols[c].push({ post: posts[i], ratio, h });
      heights[c] += h + gap;
    }
    const placed = cols[0].length + cols[1].length;
    if (complete && placed === posts.length && cols[0].length && cols[1].length) {
      const short = heights[0] < heights[1] ? 0 : 1;
      const diff = Math.abs(heights[0] - heights[1]);
      const last = cols[short][cols[short].length - 1];
      if (diff > 0.5 && (last.h + diff) / last.h <= MAX_STRETCH) {
        cols[short][cols[short].length - 1] = { ...last, ratio: tileWidth / (last.h + diff), h: last.h + diff };
      }
    }
    return cols;
  }, [posts, known, tileWidth, gap, complete]);

  return (
    <View style={[styles.row, { gap }]}>
      {columns.map((col, c) => (
        <View key={c} style={{ width: tileWidth, gap }}>
          {col.map(({ post, ratio }) => (
            <SpotTile key={post.internal_id} post={post} ratio={ratio} onOpen={onOpen} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
});
