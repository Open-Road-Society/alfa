import React, { useState } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from '../../theme/Text';
import { Car, CarFront, ChevronRight, Gavel, Target } from 'lucide-react-native';
import SummaryModal, { useSummaryPanel, type SummaryOrigin } from '../ui/SummaryModal';
import Avatar from '../ui/Avatar';
import InlineComments from '../social/InlineComments';
import LikersSheet from '../social/LikersSheet';
import { ActionRail, usePalette } from 'gandini';
import { DAILY_PLAY_TYPE, useDailyPlay } from '../../hooks/useDailyPlay';
import { useColors } from '../../hooks/useColors';
import { colors as palette } from '../../constants/colors';
import { openDailyGames } from '../games/openDailyGames';
import { PlayerResult } from '../games/GameStats';
import { useAppSelector } from '../../store/store';
import { GuessDots, HardGuessDots, HIT, MISS, MAX_ATTEMPTS, SimpleCrown, SpotHintBadge, winnerOf } from './SpotResultBody';
import {
  COMMON_RADIUS,
  COLOR_SHEEN_GOLD,
} from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';
import type {
  SpotDayAuction, SpotDayCar, SpotDayGames, SpotDayHard, SpotFeedToday, SpotGameKind, User,
} from '../../types/api';

export const SPOT_GAMES: {
  key: SpotGameKind;
  label: string;
  /** "Play today's …" */
  noun: string;
  Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
}[] = [
  { key: 'car', label: 'Guess the Car', noun: 'car', Icon: Car },
  { key: 'hard', label: 'Guess the Car Hard', noun: 'hard car', Icon: CarFront },
  { key: 'auction', label: 'Guess the Price', noun: 'auction', Icon: Gavel },
];

// ── How each game reads ──────────────────────────────────────────────────────

/** How full a game's ring is, 0–1: fewer guesses fill more, the score is the score. */
function fillOf(game: SpotGameKind, day: SpotDayGames): number | null {
  if (game === 'car') {
    const c = day.car;
    return c ? (c.won ? (MAX_ATTEMPTS + 1 - c.attempts) / MAX_ATTEMPTS : 0) : null;
  }
  if (game === 'hard') {
    const h = day.hard;
    return h ? (h.won ? (MAX_ATTEMPTS + 1 - h.attempts) / MAX_ATTEMPTS : 0) : null;
  }
  return day.auction ? Math.min(1, Math.max(0, day.auction.score / 100)) : null;
}

/** "Within 3%", "12% over", "8% under". */
function offLabel(a: SpotDayAuction): string | null {
  if (a.off_pct == null) return null;
  const pct = Math.abs(a.off_pct);
  const n = pct < 10 ? pct.toFixed(1).replace(/\.0$/, '') : Math.round(pct);
  if (a.bullseye) return `Within ${n}%`;
  return `${n}% ${a.off_pct > 0 ? 'over' : 'under'}`;
}

function auctionWinner(me: SpotDayAuction, them: SpotDayAuction): 'me' | 'them' | null {
  if (me.score === them.score) return null;
  return me.score > them.score ? 'me' : 'them';
}

// The hard car is settled the car's way: a win, then fewer guesses, the hint, the time.
const carGame = (c: SpotDayCar | SpotDayHard) => ({ won: c.won, attempts: c.attempts, time_ms: c.time_ms, hint_used: c.hint_used });

// ── Each game, side by side ──────────────────────────────────────────────────

/** "Play today's auction" — the PRO tab's Daily Games. */
function PlayButton({ game }: { game: (typeof SPOT_GAMES)[number] }) {
  const p = usePalette();
  const colors = useColors();
  // The panel is a Modal over the whole app: it closes, and the games open
  // once it's gone — switching tabs under a Modal still on its way down is
  // what leaves one stuck over the screen.
  const panel = useSummaryPanel();
  const onPlay = () => (panel ? panel.closeThen(openDailyGames) : openDailyGames());
  return (
    <TouchableOpacity
      onPress={onPlay}
      activeOpacity={0.8}
      accessibilityRole="link"
      style={[styles.playBtn, { borderColor: colors.borderDark, backgroundColor: colors.card }]}
    >
      <View style={[styles.playIcon, { backgroundColor: p.sunk }]}>
        <game.Icon size={14} color={palette.pro} strokeWidth={2.4} />
      </View>
      <Text style={[styles.playText, { color: colors.fg }]} numberOfLines={1}>Play today's {game.noun}</Text>
      <ChevronRight size={15} color={colors.muted} strokeWidth={2.5} />
    </TouchableOpacity>
  );
}

/**
 * One person's line in a game, as the results page's played-today list draws
 * it: their face and name, then how it went at the right (PlayerResult) —
 * the guess table small and without words, or how far off the price — and a
 * crown after it if they took it.
 */
function PlayerLine({ user, name, game, day, crowned }: {
  user: User | null; name: string; game: SpotGameKind; day: SpotDayGames; crowned: boolean;
}) {
  const colors = useColors();
  return (
    <View style={styles.line}>
      {user ? <Avatar user={user} size={32} edge={false} /> : null}
      <Text style={[styles.lineName, { color: colors.fg }]} numberOfLines={1}>{name}</Text>
      <PlayerResult game={game} day={day} />
      {crowned ? <SimpleCrown size={14} color={COLOR_SHEEN_GOLD} /> : null}
    </View>
  );
}

export function CarResult({ car }: { car: SpotDayCar }) {
  const colors = useColors();
  return (
    <>
      {car.hint_used ? <SpotHintBadge /> : null}
      <GuessDots won={car.won} attempts={car.attempts} grid={car.grid} />
      <Text style={[styles.figure, { color: car.won ? colors.fg : MISS }]}>
        {car.won ? `${car.attempts}/${MAX_ATTEMPTS}` : 'Stumped'}
      </Text>
    </>
  );
}

/** CarResult for the hard car: its four rows of dots — the year's yellow when it was near. */
export function HardResult({ hard }: { hard: SpotDayHard }) {
  const colors = useColors();
  return (
    <>
      {hard.hint_used ? <SpotHintBadge /> : null}
      <HardGuessDots grid={hard.grid} />
      <Text style={[styles.figure, { color: hard.won ? colors.fg : MISS }]}>
        {hard.won ? `${hard.attempts}/${MAX_ATTEMPTS}` : 'Stumped'}
      </Text>
    </>
  );
}

export function AuctionResult({ auction }: { auction: SpotDayAuction }) {
  const colors = useColors();
  const off = offLabel(auction);
  return (
    <>
      <View style={styles.auctionCol}>
        <View style={[styles.scoreTrack, { backgroundColor: colors.card }]}>
          <View style={[styles.scoreFill, { width: `${Math.max(2, auction.score)}%`, backgroundColor: auction.bullseye ? HIT : COLOR_SHEEN_GOLD }]} />
        </View>
        {off ? <Text style={[styles.offText, { color: auction.bullseye ? HIT : colors.muted }]}>{off}</Text> : null}
      </View>
      {auction.bullseye ? <Target size={14} color={HIT} strokeWidth={2.6} /> : null}
      <Text style={[styles.figure, { color: colors.fg }]}>{auction.score}</Text>
    </>
  );
}

function GameCard({ game, them, me, theirUser, myUser, theirName, self = false }: {
  game: (typeof SPOT_GAMES)[number];
  them: SpotDayGames; me: SpotDayGames;
  theirUser: User; myUser: User | null;
  theirName: string;
  /** Your own day: one line per game, nobody to beat. */
  self?: boolean;
}) {
  const p = usePalette();
  const colors = useColors();
  const k = game.key;

  let winner: 'me' | 'them' | null = null;
  // Your own day has no one to beat.
  if (!self && k === 'car' && them.car && me.car) winner = winnerOf(carGame(me.car), carGame(them.car));
  if (!self && k === 'auction' && them.auction && me.auction) winner = auctionWinner(me.auction, them.auction);
  if (!self && k === 'hard' && them.hard && me.hard) winner = winnerOf(carGame(me.hard), carGame(them.hard));

  const iPlayed = fillOf(k, me) != null;

  return (
    <View style={[styles.game, { borderColor: colors.borderDark, backgroundColor: p.sunk }]}>
      <View style={styles.gameHead}>
        <game.Icon size={19} color={colors.fg} strokeWidth={2.2} />
        <Text style={[styles.gameTitle, { color: colors.fg }]}>{game.label}</Text>
        {winner ? (
          <Text style={[styles.gameWinner, { color: COLOR_SHEEN_GOLD }]} numberOfLines={1}>
            {winner === 'me' ? 'You took it' : `${theirName} took it`}
          </Text>
        ) : null}
      </View>

      {/* Only cards for games they played are drawn — see the panel. */}
      <PlayerLine user={theirUser} name={self ? 'You' : theirName} game={k} day={them} crowned={winner === 'them'} />

      {self ? null : iPlayed ? (
        <PlayerLine user={myUser} name="You" game={k} day={me} crowned={winner === 'me'} />
      ) : (
        <View style={styles.playRow}><PlayButton game={game} /></View>
      )}
    </View>
  );
}

// ── Likes and comments ───────────────────────────────────────────────────────

/**
 * The day's like — the heart, how many and their faces, which open the full
 * list — over its comments. The box for writing is pinned to the panel's foot.
 * Nothing from a server that doesn't name the day yet.
 */
function DayReactions({ player }: { player: SpotFeedToday['players'][number] }) {
  const p = usePalette();
  // Undefined while closed: null is open, from no place in particular.
  const [likers, setLikers] = useState<SummaryOrigin | null | undefined>(undefined);
  const { actions, extras } = useDailyPlay(player, {
    onOpenLikers: (origin) => setLikers(origin as SummaryOrigin | null),
    faces: true,
  });
  const id = player.internal_id;
  if (!id) return null;
  return (
    <>
      <View style={styles.rail}><ActionRail actions={actions} /></View>
      {extras}
      <InlineComments
        documentId={id}
        entryType={DAILY_PLAY_TYPE}
        variant="panel"
        backgroundColor="transparent"
        pinComposer
        pinnedBackground={p.postCard}
      />
      <LikersSheet entryId={id} visible={likers !== undefined} origin={likers} onClose={() => setLikers(undefined)} />
    </>
  );
}

// ── The panel ────────────────────────────────────────────────────────────────

/**
 * A Pro member's Daily Games day, opened from the home feed's "played
 * today" row: each game side by side, with a way into the one you haven't
 * played yet.
 *
 * Spoiler-free like a shared result: no puzzle photo, no auction listing, no
 * trivia answer — only how each of you did. Under the games, the day's like
 * and comments (DayReactions).
 */
export default function SpotDaySummaryModal({ player, me, onClose, origin, self = false }: {
  player: SpotFeedToday['players'][number] | null;
  me: SpotDayGames | null;
  /** The card is your own — your day on its own, not against yourself. */
  self?: boolean;
  onClose: () => void;
  origin?: SummaryOrigin | null;
}) {
  const colors = useColors();
  const myself = useAppSelector((s) => s.auth.userInfo) as User | null;
  const mine: SpotDayGames = me ?? { car: null, auction: null, hard: null };
  const user = player?.user;
  const name = user?.username || 'They';
  const shortName = user?.username
    ? (user.username.length > 12 ? `${user.username.slice(0, 12)}…` : user.username)
    : 'Them';

  return (
    <SummaryModal visible={!!player} onClose={onClose} origin={origin}>
      {player && user ? (
        <>
        <View style={styles.body}>
          <View style={styles.head}>
            <Avatar user={user} size={52} />
            <View style={styles.headText}>
              <Text style={[styles.name, { color: colors.fg }]} numberOfLines={1}>{name}</Text>
              <Text style={[styles.sub, { color: colors.muted }]} numberOfLines={2}>
                {self ? 'You played the Daily Games today' : 'played the Daily Games today'}
              </Text>
            </View>
          </View>

          {/* Only the games they played — a game they skipped has nothing of
              theirs to compare against. */}
          {SPOT_GAMES.filter((g) => fillOf(g.key, player) != null).map((g) => (
            <GameCard key={g.key} game={g} them={player} me={mine} theirUser={user} myUser={myself} theirName={shortName} self={self} />
          ))}

        </View>
        {/* Outside the body: the thread pads its own sides. */}
        <DayReactions key={player.internal_id} player={player} />
        </>
      ) : null}
    </SummaryModal>
  );
}

const styles = StyleSheet.create({
  body: { padding: 16, paddingTop: 20, gap: 12 },
  rail: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 36 },
  headText: { flex: 1, minWidth: 0 },
  name: { fontSize: 18, fontFamily: FONT_INTER.extrabold },
  sub: { fontSize: 13, fontFamily: FONT_INTER.semibold, marginTop: 1 },


  game: {
    borderWidth: StyleSheet.hairlineWidth, borderRadius: COMMON_RADIUS,
    paddingHorizontal: 12, paddingVertical: 10, gap: 8,
  },
  gameHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  gameTitle: { fontSize: 14, fontFamily: FONT_INTER.bold },
  gameWinner: { marginLeft: 'auto', fontSize: 11, fontFamily: FONT_INTER.bold, flexShrink: 1 },
  // The played-today list's row: face, name, then the result at the right.
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 36 },
  lineName: { flex: 1, minWidth: 0, fontSize: 14, fontFamily: FONT_INTER.bold },
  figure: { fontSize: 13, fontFamily: FONT_INTER.extrabold, fontVariant: ['tabular-nums'] },
  auctionCol: { flex: 1, maxWidth: 120, gap: 3 },
  scoreTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  scoreFill: { height: '100%', borderRadius: 3 },
  offText: { fontSize: 10.5, fontFamily: FONT_INTER.semibold },

  playRow: { alignItems: 'flex-start' },
  playBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingLeft: 6, paddingRight: 10, paddingVertical: 6,
    borderRadius: 999, borderWidth: StyleSheet.hairlineWidth, maxWidth: '100%',
  },
  playIcon: { width: 24, height: 24, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  playText: { flexShrink: 1, fontSize: 12.5, fontFamily: FONT_INTER.bold },
});

