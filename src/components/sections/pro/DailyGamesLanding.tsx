import React from 'react';
import { View, ScrollView, StyleSheet, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Countdown from '../../games/Countdown';
import DailyGameTiles from '../../games/DailyGameTiles';
import { useDayTurnover } from '../../games/useDayTurnover';
import {
  HIT, MISS, auctionGrade, gradeWord, isNoGame,
} from '../../games/game';
import {
  useGetCarGameTodayQuery, useGetCarGameStatsQuery, useGetAuctionGameTodayQuery, useGetAuctionGameStatsQuery,
  useGetHardGameTodayQuery, useGetHardGameStatsQuery,
} from '../../../api/apiService';
import { useRefreshControl } from '../../../hooks/useRefreshControl';
import { colors } from '../../../constants/colors';
import { usePalette } from 'gandini';
import {
  GUTTER,
} from '../../../constants/config';
import { MAX_ATTEMPTS, type CarStats, type CarStatus } from '../../../types/games';
import { useGameSide } from '../../games/useGameSide';
import ProScreenHeading from '../../pro/ProScreenHeading';

/** Where today stands in one game, as the button says it. */
export interface Status {
  /** "Not played yet", "Won in 3/5", "7/10 · Close", "No game today". */
  label: string;
  /** The label's colour: green for a win, red for a loss, white to play, grey for none. */
  tone: string;
  /** A little more, under it — the record so far. */
  record: string | null;
  streak: number;
  nextAt?: string;
  /** Still loading — the button holds its shape with no words yet. */
  loading: boolean;
}

export function useCarStatus(): Status & { refetch: () => Promise<unknown> } {
  return useGuessStatus(useGetCarGameTodayQuery(), useGetCarGameStatsQuery());
}

/** Guess the Car Hard's, read the car's way: the same play states and record. */
export function useHardStatus(): Status & { refetch: () => Promise<unknown> } {
  return useGuessStatus(useGetHardGameTodayQuery(), useGetHardGameStatsQuery());
}

/** The car games' status, from a game's today and stats queries. */
function useGuessStatus(
  today: {
    data?: { puzzle: unknown; play: { status: CarStatus; attempts: number } | null; next_at: string };
    error?: unknown; isError: boolean; isLoading: boolean; fulfilledTimeStamp?: number; refetch: () => any;
  },
  statsQuery: { data?: CarStats; refetch: () => any },
): Status & { refetch: () => Promise<unknown> } {
  const { data: stats, refetch: refetchStats } = statsQuery;
  const p = usePalette();
  useDayTurnover(today.data?.next_at, today.fulfilledTimeStamp, today.refetch);
  const play = today.data?.play;
  const none = isNoGame(today.error) || (today.data && !today.data.puzzle);
  const label = none ? 'No game today'
    : today.isError ? 'Couldn’t load today’s game'
    : !play ? 'Not played yet'
    : play.status === 'playing' ? `In progress · guess ${play.attempts + 1} of ${MAX_ATTEMPTS}`
    : play.status === 'won' ? `Won in ${play.attempts}/${MAX_ATTEMPTS}`
    : 'Stumped';
  const tone = none || today.isError ? p.muted
    : play?.status === 'won' ? HIT : play?.status === 'lost' ? MISS : p.ink;
  return {
    label, tone,
    record: stats?.played ? `${stats.played} played · ${Math.round(stats.accuracy ?? stats.win_rate)}% accuracy` : null,
    streak: stats?.current_streak ?? 0,
    nextAt: today.data?.next_at,
    loading: today.isLoading,
    refetch: () => Promise.all([today.refetch(), refetchStats()]),
  };
}

export function useAuctionStatus(): Status & { refetch: () => Promise<unknown> } {
  const today = useGetAuctionGameTodayQuery();
  const { data: stats, refetch: refetchStats } = useGetAuctionGameStatsQuery();
  const p = usePalette();
  useDayTurnover(today.data?.next_at, today.fulfilledTimeStamp, today.refetch);
  const play = today.data?.play;
  const none = isNoGame(today.error) || (today.data && !today.data.puzzle);
  const grade = play ? auctionGrade(play.score, play.bullseye) : null;
  const label = none ? 'No game today'
    : today.isError ? 'Couldn’t load today’s game'
    : grade == null ? 'Not played yet'
    : `${grade}/10 · ${gradeWord(grade)}`;
  const tone = none || today.isError ? p.muted
    : grade == null ? p.ink : grade
 >= 7 ? HIT : grade >= 4 ? colors.pro : MISS;
  return {
    label, tone,
    record: stats?.played ? `${stats.played} played · avg ${Math.round(stats.average_score)} · best ${stats.best_score}` : null,
    streak: stats?.current_streak ?? 0,
    nextAt: today.data?.next_at,
    loading: today.isLoading,
    refetch: () => Promise.all([today.refetch(), refetchStats()]),
  };
}

/**
 * PRO › Games › Today (see GamesScreen): the games as tiles, each opening
 * its game full screen (DailyGameScreen), then today's results from the other
 * Pro players, a tab per game.
 */
export default function DailyGamesLanding({ scrollRef, headerPad, bottomPad, onScroll, notice, title }: {
  scrollRef?: React.RefObject<ScrollView | null>;
  /** The page's title at its top, as Finds has it — PRO › Games. */
  title?: string;
  /** Above the games — the Games tab's "open to everyone for now". */
  notice?: React.ReactNode;
  headerPad: number;
  bottomPad: number;
  onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
}) {
  const car = useCarStatus();
  const auction = useAuctionStatus();
  const hard = useHardStatus();
  // A tablet: the content down the middle 60% (useGameSide).
  const side = useGameSide();
  const sharedNext = car.nextAt ?? auction.nextAt ?? hard.nextAt;
  const refreshControl = useRefreshControl(() => Promise.all([car.refetch(), auction.refetch(), hard.refetch()]), headerPad);

  return (
    <ScrollView
      ref={scrollRef}
      contentContainerStyle={[styles.content, { paddingTop: headerPad + 2, paddingBottom: bottomPad }, side ? { paddingHorizontal: GUTTER + 8 + side } : null]}
      showsVerticalScrollIndicator={false}
      onScroll={onScroll}
      scrollEventThrottle={16}
      refreshControl={refreshControl}
      keyboardShouldPersistTaps="handled"
    >
      {/* Out past the content's own side room (its gutter, 8 more, a tablet's extra), so the title takes the same gutter as Finds'. */}
      {title ? <ProScreenHeading title={title} style={{ marginHorizontal: -(GUTTER + 8 + (side || 0)), marginBottom: -14 }} /> : null}
      {notice}
      <DailyGameTiles stacked />
      {sharedNext ? <Countdown nextAt={sharedNext} label="Resets in" small /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: GUTTER + 8, gap: 14 },
});
