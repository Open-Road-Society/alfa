import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { Timer } from 'lucide-react-native';
import { Text } from '../../theme/Text';
import { makeStyles } from 'gandini';
import { formatElapsed } from './game';

const seenKey = (day: string) => `daily_game_seen_${day}`;

/**
 * The stopwatch's zero: when this game's photo first showed today. Kept on
 * the phone from that first moment, so backing out to the home screen and
 * coming back picks the same clock up — guess or no guess. It used to restart
 * on every visit until the first guess was in (and the auction's on every
 * visit, full stop), which read as the timer forgetting. The time away
 * counts: the photo has been seen, and a clock that paused while you were
 * gone would be one you could stop.
 *
 * `_fresh` is no longer consulted; kept so callers needn't change.
 * Null until `running` first turns true.
 */
export function useStopwatchStart(day: string, running: boolean, _fresh?: boolean): number | null {
  const [start, setStart] = useState<number | null>(null);
  const asked = useRef(false);
  useEffect(() => {
    if (!running || asked.current) return;
    asked.current = true;
    const now = Date.now();
    SecureStore.getItemAsync(seenKey(day))
      .then((saved) => {
        const at = Number(saved);
        if (saved && Number.isFinite(at) && at <= now) { setStart(at); return; }
        setStart(now);
        SecureStore.setItemAsync(seenKey(day), String(now)).catch(() => {});
      })
      // No storage: this visit's clock is better than none.
      .catch(() => setStart(now));
  }, [day, running]);
  return start;
}

/**
 * The time since the photo first showed, ticking. Display only — the reading
 * sent with a guess is worked out from the same start when it's sent.
 * `added` is time put on it — skipped guesses' penalty.
 */
export default function Stopwatch({ start, added = 0 }: { start: number | null; added?: number }) {
  const styles = useStyles();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (start == null) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [start]);
  return (
    <View style={styles.wrap} accessibilityLabel={start == null ? 'Timer' : `Time ${formatElapsed(now - start + added)}`}>
      <Timer size={14} color={styles.icon.color} />
      <Text style={styles.text}>{start == null ? '0:00' : formatElapsed(now - start + added)}</Text>
    </View>
  );
}

const useStyles = makeStyles((p) => StyleSheet.create({
  // A pill on the attempt bar's height, so the two read as one row.
  wrap: {
    height: 28, borderRadius: 14, backgroundColor: p.sunk,
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10,
  },
  text: { color: p.inkSoft, fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'], minWidth: 34 },
  icon: { color: p.muted },
}));
