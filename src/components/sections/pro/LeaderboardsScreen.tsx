import React, { useCallback, useState } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { Text } from '../../../theme/Text';
import { DAILY_GAMES } from '../../games/game';
import { FONT_INTER } from '../../../constants/fonts';
import { useNavigation } from '@react-navigation/native';
import EmptyState from '../../ui/EmptyState';
import SubTabs from '../../ui/SubTabs';
import RankedBoard, { type BoardMetric, type RankedRow } from '../../games/RankedBoard';
import GamePicker from './GamePicker';
import { formatElapsed } from '../../games/game';
import { useGetCarGameLeaderboardQuery, useGetAuctionGameLeaderboardQuery, useGetHardGameLeaderboardQuery } from '../../../api/apiService';
import { useAppSelector } from '../../../store/store';
import { usePalette } from 'gandini';
import type {
  AuctionLeaderboardEntry, CarLeaderboardEntry, DailyGameKind, GameUserLite, LeaderboardPeriod,
} from '../../../types/games';
import type { SectionScreenProps } from '../types';

/**
 * The car's board has one ranking — points: each game's accuracy plus a
 * bonus for a quick win, summed (horacio's POINTS_EXPR) — rather than
 * separate most-solved and fastest boards.
 */
const CAR_SORT = 'best' as const;

/**
 * The windows a board can cover. The week first and the default — the
 * current board starts over at midnight Monday (the puzzle's timezone); all
 * time never does. Week / month / year are calendar
 * windows (week from Monday) — the server keeps every game; a window only
 * decides which count.
 */
const PERIODS: { key: LeaderboardPeriod; label: string }[] = [
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
  { key: 'all', label: 'All time' },
];
/** How a window reads in a sentence: "this week", "all time". */
const SPAN: Record<LeaderboardPeriod, string> = { week: 'this week', month: 'this month', year: 'this year', all: 'of all time' };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : word.endsWith('s') ? 'es' : 's'}`;

/** The car's rows (and the hard car's, the same shape), by points — accuracy and speed together. */
const carRows = (entries: CarLeaderboardEntry[]): RankedRow[] => entries.map((e) => {
  const points = e.points ?? e.won;
  const accuracy = Math.round(e.accuracy ?? e.win_rate);
  return {
    user: e.user,
    value: points,
    valueLabel: `${points.toLocaleString()} pts`,
    // The podium's pills: accuracy, then the average solve time.
    pills: [`${accuracy}%`, ...(e.avg_ms != null ? [formatElapsed(e.avg_ms)] : [])],
    podium: points > 0,
    detailPills: [
      `${e.won}/${e.played} solved`,
      `${accuracy}%`,
      ...(e.avg_ms != null ? [`avg ${formatElapsed(e.avg_ms)}`] : []),
      ...(e.hints ? [plural(e.hints, 'hint')] : []),
    ],
    detail: `${e.won} of ${plural(e.played, 'car')} solved`
      + ` · ${accuracy}% accuracy`
      + `${e.avg_ms != null ? ` · avg ${formatElapsed(e.avg_ms)}` : ''}`
      + `${e.hints ? ` · ${plural(e.hints, 'hint')}` : ''}`,
  };
});

const auctionRows = (entries: AuctionLeaderboardEntry[]): RankedRow[] => entries.map((e) => ({
  user: e.user,
  value: e.average_score ?? 0,
  valueLabel: `${Math.round(e.average_score ?? 0)}`,
  short: plural(e.played, 'guess'),
  detail: `Best ${e.best_score ?? 0} · ${plural(e.played, 'auction')} played`,
  detailPills: [`Best ${e.best_score ?? 0}`, `${plural(e.played, 'auction')} played`],
}));

/** What a board ranks by, in words — said for the window it covers. */
const metricFor = (game: DailyGameKind, period: LeaderboardPeriod): BoardMetric => {
  const span = SPAN[period];
  if (game === 'car' || game === 'hard') return { name: 'Points', how: `Each car scores its accuracy, plus up to 20 for a quick solve — summed ${span}.` };
  return { name: 'Average score', how: `Each guess scores up to 100 for how close it came to the sale price — averaged ${period === 'all' ? 'over every game' : span}.`, max: 100 };
};

/** "Nobody has finished a car this week." — for the window. */
const emptyFor = (game: DailyGameKind, period: LeaderboardPeriod) => (game !== 'auction'
  ? { title: 'No one yet', message: `Nobody has finished a car ${period === 'all' ? 'yet' : SPAN[period]}.` }
  : { title: 'No one yet', message: `Nobody has guessed an auction ${period === 'all' ? 'yet' : SPAN[period]}.` });

/** One game's board for a sort and a window — the screen's and the Games tab's. */
function useBoard(game: DailyGameKind, period: LeaderboardPeriod) {
  const car = useGetCarGameLeaderboardQuery({ sort: CAR_SORT, period }, { skip: game !== 'car' });
  const auction = useGetAuctionGameLeaderboardQuery(period, { skip: game !== 'auction' });
  // The hard car ranks as the car does, on its own plays.
  const hard = useGetHardGameLeaderboardQuery({ sort: CAR_SORT, period }, { skip: game !== 'hard' });
  const q = game === 'car' ? car : game === 'hard' ? hard : auction;
  const rows = game === 'car' ? carRows(car.data?.entries ?? [])
    : game === 'hard' ? carRows(hard.data?.entries ?? [])
    : auctionRows(auction.data?.entries ?? []);
  return { q, rows, metric: metricFor(game, period), empty: emptyFor(game, period) };
}

/**
 * PRO › Leaderboards: each game's board over a window — all time (the
 * default; it never starts over), this year, month or week — Pro members only — the server leaves everyone else off. The top
 * three on a podium, then everyone else as bars on one scale. Ported from
 * Car Spotter's Leaderboard and RankedBoard.
 */
export default function LeaderboardsScreen({ headerPad, onScroll, bottomPad, game: fixed, onLeave }: SectionScreenProps & {
  /** Just this game's board, with no switch — from the game's own screen (GameListScreen). */
  game?: DailyGameKind;
  /** In a pane (GameListPane): opening a member waits for the pane to close — see PastGamesScreen. */
  onLeave?: (go: () => void) => void;
}) {
  const p = usePalette();
  const navigation = useNavigation<any>();
  const me = useAppSelector((s) => s.auth.userInfo?.user_id);
  const [picked, setGame] = useState<DailyGameKind>('car');
  const game = fixed ?? picked;
  const [period, setPeriod] = useState<LeaderboardPeriod>('week');
  const { q, rows, metric, empty } = useBoard(game, period);
  const openUser = useCallback((user: GameUserLite) => {
    const go = () => navigation.navigate('UserDetail', { userId: user.user_id, username: user.username });
    if (onLeave) onLeave(go); else go();
  }, [navigation, onLeave]);

  const switches = (
    <View style={styles.switches}>
      {fixed ? null : <GamePicker value={game} onChange={setGame} />}
      <SubTabs options={PERIODS} value={period} onChange={setPeriod} inset={0} tone="grey" stretch />
    </View>
  );

  if (q.isLoading || q.isError) {
    return (
      <View style={[styles.fill, { paddingTop: headerPad + 12 }]}>
        <View style={styles.padded}>{switches}</View>
        {q.isLoading
          ? <ActivityIndicator style={styles.loading} color={p.ink} />
          : <EmptyState title="Couldn't load the leaderboard" actionLabel="Try again" onAction={q.refetch} />}
      </View>
    );
  }

  return (
    <RankedBoard
      rows={rows}
      metric={metric}
      me={me}
      onOpen={openUser}
      // The week, month and year start over (the week at midnight Monday); all time has no reset.
      resetsAt={q.data?.resets_at ?? undefined}
      // In the game's pane there's no title row — room under the grabber, as Past Games has.
      top={headerPad + (fixed ? 32 : 8)}
      bottom={bottomPad}
      above={switches}
      onScroll={onScroll}
      stale={q.isFetching}
      refreshing={q.isFetching && !q.isLoading}
      onRefresh={q.refetch}
      empty={empty}
    />
  );
}

/** How many rows the Games tab's short board shows — the podium and the next seven. */
const SHORT_BOARD = 10;
const GAME_TABS = DAILY_GAMES.map((g) => ({ key: g.value, label: g.value === 'auction' ? 'Guess the Auction' : g.short ?? g.label }));

/**
 * A leaderboard on the Games tab, under Today's Results: a game at a time
 * (tabs, as the results above), the window (all time by default), and for the
 * car most solved or fastest — the top ten, drawn in the page rather than as a
 * list of its own. The full board is PRO › Leaderboards.
 */
export function GamesLeaderboard() {
  const p = usePalette();
  const navigation = useNavigation<any>();
  const me = useAppSelector((s) => s.auth.userInfo?.user_id);
  const [game, setGame] = useState<DailyGameKind>('car');
  const [period, setPeriod] = useState<LeaderboardPeriod>('week');
  const { q, rows, metric, empty } = useBoard(game, period);
  const openUser = useCallback(
    (user: GameUserLite) => navigation.navigate('UserDetail', { userId: user.user_id, username: user.username }),
    [navigation],
  );

  return (
    <View style={styles.short}>
      <Text style={[styles.heading, { color: p.ink }]}>Leaderboard</Text>
      <SubTabs<DailyGameKind> options={GAME_TABS} value={game} onChange={setGame} inset={0} stretch />
      <SubTabs options={PERIODS} value={period} onChange={setPeriod} inset={0} tone="grey" stretch />
      {q.isLoading ? (
        <ActivityIndicator style={styles.loading} color={p.ink} />
      ) : q.isError ? (
        <EmptyState title="Couldn't load the leaderboard" actionLabel="Try again" onAction={q.refetch} />
      ) : (
        <RankedBoard
          inline
          limit={SHORT_BOARD}
          rows={rows}
          metric={metric}
          me={me}
          onOpen={openUser}
          resetsAt={q.data?.resets_at ?? undefined}
          bottom={0}
          stale={q.isFetching}
          empty={empty}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  padded: { paddingHorizontal: 14 },
  switches: { gap: 10 },
  loading: { marginTop: 40 },
  short: { gap: 10 },
  heading: { fontSize: 17, fontFamily: FONT_INTER.bold },
});
