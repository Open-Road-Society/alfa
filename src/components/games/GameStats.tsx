import React, { useRef, useState } from 'react';
import { View, Pressable, TouchableOpacity, StyleSheet, LayoutAnimation } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ChevronDown, Flame, Zap } from 'lucide-react-native';
import { Text } from '../../theme/Text';
import Avatar from '../ui/Avatar';
import AvatarStack from '../ui/AvatarStack';
import SummaryModal from '../ui/SummaryModal';
import { SpotHintBadge } from '../feed/SpotResultBody';
import { GuessGrid, HardGuessGrid } from './GuessRow';
import { HEAT, bandOf } from './Bullseye';
import { useGetSpotFeedTodayQuery } from '../../api/apiService';
import { useAppSelector } from '../../store/store';
import { colors } from '../../constants/colors';
import { makeStyles, usePalette } from 'gandini';
import { withAlpha } from '../../theme/colors';
import { COMMON_RADIUS } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';
import { MAX_ATTEMPTS, type AuctionStats, type CarStats, type DailyGameKind } from '../../types/games';
import type { SpotDayGames } from '../../types/api';

/**
 * A game's record, under a finished game: the car's played, win %, streaks
 * and guess distribution; the auction's played, average and best score, and
 * bullseyes. Ported from Car Spotter's StatsSummary and GameStatsSummary.
 */

/**
 * One number on its own tile — `icon` beside it, `extra` under the label;
 * `wide` takes twice the room; `inline` puts the label beside the number, in
 * white ("12 played").
 */
function Stat({ value, label, icon, extra, wide = false, inline = false }: {
  value: string | number;
  label: string;
  icon?: React.ReactNode;
  extra?: React.ReactNode;
  wide?: boolean;
  inline?: boolean;
}) {
  const styles = useStyles();
  return (
    <View style={[styles.tile, wide && styles.tileWide]}>
      <View style={[styles.valueRow, inline && styles.valueRowInline]}>
        {icon}
        <Text style={styles.statValue}>{value}</Text>
        {inline ? <Text style={styles.inlineLabel} numberOfLines={1}>{label.toLowerCase()}</Text> : null}
      </View>
      {/* One line, whatever the tile's width: shrinks a touch rather than wrap. */}
      {inline ? null : (
        <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{label}</Text>
      )}
      {extra ? <View style={styles.extra}>{extra}</View> : null}
    </View>
  );
}

/** How many faces show before the "+N". */
const FACES = 5;
const FACE = 30;

/**
 * Today's car players, as a row of faces on the Played tile — up to five,
 * then "+N" — opening the list of everyone who's played today's car and how
 * they did (the home feed's Played Today, car only). You first, marked
 * "You". A row opens that member's profile once the panel has closed.
 */
function TodayPlayers({ game = 'car' }: { game?: DailyGameKind }) {
  const p = usePalette();
  const styles = useStyles();
  const navigation = useNavigation<any>();
  const { data } = useGetSpotFeedTodayQuery();
  const userInfo = useAppSelector((s) => s.auth.userInfo);
  const [open, setOpen] = useState(false);
  // Navigating while the panel's still fading out freezes iOS — go once it's gone.
  const afterClose = useRef<(() => void) | null>(null);

  // Who's played this game today: the car's guessers, the hard car's, or the auction's.
  const played = (p: { car: unknown; auction: unknown; hard?: unknown }) => !!p[game];
  const others = (data?.players ?? []).filter((p) => played(p) && p.user.user_id !== userInfo?.user_id);
  const me = data?.me && played(data.me) && userInfo
    ? { user: userInfo as any, car: data.me.car, auction: data.me.auction, hard: data.me.hard ?? null, played_at: null as string | null }
    : null;
  const everyone = me ? [me, ...others] : others;
  if (!everyone.length) return null;

  const openProfile = (u: { user_id: string; username: string }) => {
    afterClose.current = () => navigation.navigate('UserDetail', { userId: u.user_id, username: u.username });
    setOpen(false);
  };

  return (
    <>
      <TouchableOpacity
        onPress={() => setOpen(true)}
        style={styles.faces}
        activeOpacity={0.8}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`${everyone.length} played today's ${game === 'car' ? 'car' : game === 'hard' ? 'hard car' : 'auction'}. See how they did`}
      >
        {/* The group page's stack (AvatarStack): bare faces, a white "+N". */}
        <AvatarStack
          users={everyone.map((p) => p.user)}
          max={FACES}
          size={FACE}
          edge={false}
          moreColor={p.ink}
          moreTextColor={p.sunk}
        />
      </TouchableOpacity>

      <SummaryModal
        visible={open}
        onClose={() => setOpen(false)}
        onClosed={() => { const go = afterClose.current; afterClose.current = null; go?.(); }}
      >
        <View style={styles.sheet}>
          {everyone.map((p, i) => (
            <TouchableOpacity
              key={p.user.user_id}
              onPress={() => openProfile(p.user)}
              style={[styles.player, i === everyone.length - 1 && styles.playerLast]}
              activeOpacity={0.8}
              accessibilityRole="button"
            >
              <View style={styles.playerFace}><Avatar user={p.user} size={44} edge={false} /></View>
              {/* Level with the photo's middle. */}
              <Text style={styles.playerName} numberOfLines={1}>{p === me ? 'You' : p.user.username}</Text>
              <PlayerResult game={game} day={p} />
            </TouchableOpacity>
          ))}
        </View>
      </SummaryModal>
    </>
  );
}

const ROWS = [...Array.from({ length: MAX_ATTEMPTS }, (_, i) => String(i + 1)), 'X'];

/**
 * The car's — and the hard car's, the same record (`game` says whose players
 * the Played tile shows). `highlight` is the row today's game landed in
 * ('1'–'5', or 'X' for a loss), lit light grey; the distribution opens with
 * it, folded away otherwise.
 */
export function CarStatsSummary({ stats, highlight, game = 'car' }: {
  stats: CarStats;
  highlight?: string | null;
  game?: 'car' | 'hard';
}) {
  const p = usePalette();
  const styles = useStyles();
  const dist = stats.distribution ?? {};
  // Today's row in the distribution: the body copy's grey, so it reads as "you" without shouting.
  const lit = p.inkSoft;
  const losses = Math.max(0, (stats.played ?? 0) - (stats.won ?? 0));
  const counts = ROWS.map((k) => (k === 'X' ? losses : Number(dist[k]) || 0));
  const most = Math.max(1, ...counts);
  const [open, setOpen] = useState(!!highlight);
  const toggle = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpen((o) => !o);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.tiles}>
        {/* Twice the room: five faces and the "+N" don't fit a third. */}
        <Stat value={stats.played ?? 0} label="Played" extra={<TodayPlayers game={game} />} wide inline />
        {/* How well, not just whether: 100 is every car first try (horacio's accuracyOf). */}
        <Stat value={`${Math.round(stats.accuracy ?? stats.win_rate ?? 0)}%`} label="Accuracy" />
        <Stat
          value={stats.current_streak ?? 0}
          label="Streak"
          icon={<Zap size={17} color={p.ink} fill={p.ink} strokeWidth={2} />}
        />
      </View>
      <View style={styles.card}>
        <Pressable onPress={toggle} style={styles.headingRow} hitSlop={8} accessibilityRole="button" accessibilityState={{ expanded: open }}>
          <Text style={styles.heading}>Guess distribution</Text>
          <ChevronDown size={16} color={p.muted} strokeWidth={2.6} style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }} />
        </Pressable>
        {open && (
          <View style={styles.bars}>
            {ROWS.map((k, i) => {
              const on = highlight === k;
              const n = counts[i];
              return (
                <View key={k} style={styles.barRow}>
                  <Text style={styles.barKey}>{k}</Text>
                  <View style={styles.barTrack}>
                    {/* A floor width so a zero still shows its count. */}
                    <View style={[styles.bar, { width: `${Math.max(8, (n / most) * 100)}%`, backgroundColor: on ? lit : p.fieldEdge }]}>
                      <Text style={[styles.barCount, { color: on ? p.sunk : p.ink }]}>{n}</Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </View>
    </View>
  );
}

/**
 * How one member did at one game, spoiler-free, at the right of a row: the
 * results page's guess table, small and without the words (the hint bulb
 * first if they used it), or how far off the auction guess was. Shared by
 * the played-today list and the home feed's day panel (SpotDaySummaryModal).
 */
export function PlayerResult({ game, day }: { game: DailyGameKind; day: Pick<SpotDayGames, 'car' | 'auction'> & { hard?: SpotDayGames['hard'] } }) {
  const styles = useStyles();
  if (game === 'car' && day.car) {
    return (
      <View style={styles.playerResult}>
        {day.car.hint_used ? <SpotHintBadge /> : null}
        <GuessGrid grid={day.car.grid} />
      </View>
    );
  }
  if (game === 'hard' && day.hard) {
    return (
      <View style={styles.playerResult}>
        {day.hard.hint_used ? <SpotHintBadge /> : null}
        <HardGuessGrid grid={day.hard.grid} />
      </View>
    );
  }
  return game === 'auction' && day.auction ? <AuctionOff auction={day.auction} /> : null;
}

/**
 * How far off an auction guess was, for the played-today list: a dot in the
 * strip's colours (Bullseye's HEAT) and "8% under" — spoiler-free, no prices.
 */
function AuctionOff({ auction }: { auction: { off_pct: number | null; bullseye: boolean } }) {
  const p = usePalette();
  const styles = useStyles();
  const off = auction.off_pct;
  const pct = off == null ? null : Math.abs(off);
  const color = pct == null ? p.dim : HEAT[bandOf(pct)];
  return (
    <View style={styles.playerResult}>
      <View style={[styles.offDot, { backgroundColor: color }]} />
      <Text style={styles.offText}>
        {pct == null ? '—' : pct < 0.5 ? 'On the price' : `${Math.round(pct)}% ${off! < 0 ? 'under' : 'over'}`}
      </Text>
    </View>
  );
}

/**
 * The auction's: played (with today's players, as the car's), and the
 * average and best score.
 */
export function AuctionStatsSummary({ stats }: { stats: AuctionStats }) {
  const styles = useStyles();
  return (
    <View style={styles.tiles}>
      <Stat value={stats.played ?? 0} label="Played" extra={<TodayPlayers game="auction" />} wide inline />
      <Stat value={Math.round(stats.average_score ?? 0)} label="Avg score" />
      <Stat value={stats.best_score ?? 0} label="Best score" />
    </View>
  );
}

/**
 * The current streak: a flame in the Pro red on the sunk ground (black on dark) — the same red for
 * everyone, so a streak always reads as heat.
 */
export function StreakBadge({ streak, small = false }: { streak: number; small?: boolean }) {
  const styles = useStyles();
  return (
    <View style={[styles.streak, small && styles.streakSmall]} accessibilityLabel={`Current streak ${streak}`}>
      <Flame size={small ? 13 : 16} color={colors.pro} fill={colors.pro} strokeWidth={2} />
      <Text style={[styles.streakText, small && styles.streakTextSmall]}>{streak}</Text>
    </View>
  );
}

const useStyles = makeStyles((p) => StyleSheet.create({
  wrap: { gap: 8 },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    backgroundColor: p.card, borderRadius: COMMON_RADIUS, paddingVertical: 14, paddingHorizontal: 4,
  },
  tileWide: { flex: 2 },
  card: { backgroundColor: p.card, borderRadius: COMMON_RADIUS, paddingHorizontal: 16, paddingBottom: 16 },
  valueRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  valueRowInline: { alignItems: 'baseline', gap: 6 },
  inlineLabel: { color: p.ink, fontSize: 15, fontWeight: '600' },
  statValue: { color: p.ink, fontSize: 20, fontWeight: '800' },
  statLabel: { color: p.muted, fontSize: 11, fontWeight: '600', textAlign: 'center', marginTop: 2, maxWidth: '100%' },
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 16 },
  heading: { color: p.ink, fontSize: 14, fontWeight: '400' },
  bars: { gap: 5, marginTop: 8 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barKey: { width: 12, color: p.muted, fontSize: 13, fontWeight: '800', textAlign: 'center' },
  barTrack: { flex: 1 },
  bar: { minHeight: 20, borderRadius: 4, justifyContent: 'center', alignItems: 'flex-end', paddingHorizontal: 6 },
  barCount: { fontSize: 12, fontWeight: '800' },
  pressed: { opacity: 0.8 },
  faces: { flexDirection: 'row', alignItems: 'center' },
  // The room between a tile's number and what's under it (the Played faces).
  extra: { marginTop: 16 },
  // The panel's full width, each row across it: who on the left, how on the right.
  // No side padding here: each row pads itself, so the rules between them run to the panel's edges.
  sheet: { alignSelf: 'stretch', width: '100%', paddingTop: 4, paddingBottom: 4 },
  player: {
    alignSelf: 'stretch', width: '100%',
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14, paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: withAlpha(p.ink, 0.15),
  },
  playerLast: { borderBottomWidth: 0 },
  playerFace: { alignSelf: 'center' },
  playerName: { flex: 1, minWidth: 0, alignSelf: 'center', color: p.ink, fontSize: 15, lineHeight: 20, fontFamily: FONT_INTER.bold },
  offDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: '#000000' },
  offText: { color: p.inkSoft, fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  playerResult: { alignSelf: 'center', marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 10, flexShrink: 0 },
  streak: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    height: 34, borderRadius: 17, paddingHorizontal: 12,
    backgroundColor: p.sunk, borderWidth: 1, borderColor: withAlpha(p.ink, 0.25),
  },
  streakSmall: { height: 24, borderRadius: 12, paddingHorizontal: 8, gap: 4 },
  streakText: { color: p.ink, fontSize: 15 },
  streakTextSmall: { fontSize: 12, fontWeight: '700' },
}));
