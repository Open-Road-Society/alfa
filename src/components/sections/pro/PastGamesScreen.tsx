import React, { useMemo, useState } from 'react';
import { View, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import EmptyState from '../../ui/EmptyState';
import Spinner from '../../ui/Spinner';
import { CarDayRow, AuctionDayRow, HardDayRow } from '../../games/DayRows';
import { CarStatsSummary, AuctionStatsSummary } from '../../games/GameStats';
import GamePicker from './GamePicker';
import {
  useGetCarGameDaysInfiniteQuery, useGetAuctionGameDaysInfiniteQuery,
  useGetCarGameStatsQuery, useGetAuctionGameStatsQuery,
  useGetHardGameDaysInfiniteQuery, useGetHardGameStatsQuery,
} from '../../../api/apiService';
import { useRefreshControl } from '../../../hooks/useRefreshControl';
import { GUTTER } from '../../../constants/config';
import { usePalette } from 'gandini';
import type { AuctionDay, CarDay, DailyGameKind, HardDay } from '../../../types/games';
import type { SectionScreenProps } from '../types';
import { useGameSide } from '../../games/useGameSide';

/**
 * A game's pages of days, newest first, de-duplicated: a refetch after
 * midnight pushes every page boundary along by one.
 */
function useDays<D extends { play_date: string }>(pages?: { days?: D[] }[]) {
  return useMemo(() => {
    const seen = new Set<string>();
    const out: D[] = [];
    for (const page of pages ?? []) {
      for (const d of page.days ?? []) {
        if (seen.has(d.play_date)) continue;
        seen.add(d.play_date);
        out.push(d);
      }
    }
    return out;
  }, [pages]);
}

type Row = { kind: 'car'; day: CarDay } | { kind: 'auction'; day: AuctionDay } | { kind: 'hard'; day: HardDay };

/**
 * PRO › Past Games: every day so far of one game, newest first — played,
 * missed or still going — under that game's record. Any day opens full
 * screen, to play it late or look back on it; today's is today's game.
 * Ported from Car Spotter's History screen.
 */
export default function PastGamesScreen({ headerPad, onScroll, bottomPad, game: fixed, onLeave }: SectionScreenProps & {
  /** Just this game's days, with no switch — from the game's own screen (GameListScreen). */
  game?: DailyGameKind;
  /**
   * In a pane (GameListPane), opening a day has to wait for the pane to
   * close — this is handed the navigation to run once it has.
   */
  onLeave?: (go: () => void) => void;
}) {
  const navigation = useNavigation<any>();
  const p = usePalette();
  // A tablet: the content down the middle 60% (useGameSide).
  const side = useGameSide();
  const [picked, setGame] = useState<DailyGameKind>('car');
  const game = fixed ?? picked;
  const isCar = game === 'car';
  const isHard = game === 'hard';

  const car = useGetCarGameDaysInfiniteQuery();
  const auction = useGetAuctionGameDaysInfiniteQuery();
  const hard = useGetHardGameDaysInfiniteQuery();
  const { data: carStats, refetch: refetchCarStats } = useGetCarGameStatsQuery();
  const { data: auctionStats, refetch: refetchAuctionStats } = useGetAuctionGameStatsQuery();
  const { data: hardStats, refetch: refetchHardStats } = useGetHardGameStatsQuery();
  const carDays = useDays<CarDay>(car.data?.pages);
  const auctionDays = useDays<AuctionDay>(auction.data?.pages);
  const hardDays = useDays<HardDay>(hard.data?.pages);
  const q = isCar ? car : isHard ? hard : auction;
  const today = q.data?.pages?.[0]?.today;

  const rows = useMemo<Row[]>(() => (isCar
    ? carDays.map((day) => ({ kind: 'car' as const, day }))
    : isHard
      ? hardDays.map((day) => ({ kind: 'hard' as const, day }))
      : auctionDays.map((day) => ({ kind: 'auction' as const, day }))), [isCar, isHard, carDays, hardDays, auctionDays]);

  const refreshControl = useRefreshControl(
    () => Promise.all(isCar ? [car.refetch(), refetchCarStats()]
      : isHard ? [hard.refetch(), refetchHardStats()]
      : [auction.refetch(), refetchAuctionStats()]),
    headerPad,
  );

  // Today's is the game itself; any other day is that day's.
  const open = (date: string) => {
    const go = () => navigation.navigate('DailyGame', date === today ? { game } : { game, date });
    if (onLeave) onLeave(go); else go();
  };

  // Fixed to one game (its pane, from the game's screen): just the days —
  // the record's already on the game. PRO › Games keeps its switch and record.
  const header = fixed ? null : (
    <View style={styles.header}>
      <GamePicker value={game} onChange={setGame} />
      {isCar
        ? (carStats ? <CarStatsSummary stats={carStats} /> : null)
        : isHard
          ? (hardStats ? <CarStatsSummary stats={hardStats} game="hard" /> : null)
          : (auctionStats ? <AuctionStatsSummary stats={auctionStats} /> : null)}
    </View>
  );

  return (
    <FlatList
      data={rows}
      keyExtractor={(r) => `${r.kind}:${r.day.play_date}`}
      renderItem={({ item }) => (item.kind === 'car'
        ? <CarDayRow day={item.day} isToday={item.day.play_date === today} onPress={() => open(item.day.play_date)} />
        : item.kind === 'hard'
          ? <HardDayRow day={item.day} isToday={item.day.play_date === today} onPress={() => open(item.day.play_date)} />
          : <AuctionDayRow day={item.day} isToday={item.day.play_date === today} onPress={() => open(item.day.play_date)} />)}
      ListHeaderComponent={header}
      ListEmptyComponent={q.isLoading ? <Spinner />
        : q.isError ? <EmptyState title="Couldn't load past games" actionLabel="Try again" onAction={q.refetch} />
        : <EmptyState title="Nothing yet" />}
      ListFooterComponent={q.isFetchingNextPage ? <ActivityIndicator style={styles.more} color={p.ink} /> : null}
      ItemSeparatorComponent={() => <View style={[styles.sep, fixed && styles.sepPane]} />}
      // In the game's pane the rows run nearly the pane's full width.
      contentContainerStyle={[styles.content, fixed && styles.contentPane, { paddingTop: headerPad + (fixed ? 24 : 12), paddingBottom: bottomPad }, side ? { paddingHorizontal: (fixed ? 12 : GUTTER + 8) + side } : null]}
      onEndReached={() => { if (q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage(); }}
      onEndReachedThreshold={0.5}
      refreshControl={refreshControl}
      onScroll={onScroll}
      scrollEventThrottle={16}
      showsVerticalScrollIndicator={false}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: GUTTER + 8 },
  contentPane: { paddingHorizontal: 12 },
  header: { gap: 12, marginBottom: 14 },
  sep: { height: 10 },
  sepPane: { height: 14 },
  more: { marginVertical: 16 },
});
