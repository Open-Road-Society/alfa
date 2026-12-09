import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useHeaderHeight } from '@react-navigation/elements';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CalendarX } from 'lucide-react-native';
import { Button as GButton } from 'gandini';
import { Text } from '../../theme/Text';
import Spinner from '../../components/ui/Spinner';
import EmptyState from '../../components/ui/EmptyState';
import Button from '../../components/ui/Button';
import CarGame from '../../components/games/CarGame';
import HardGame from '../../components/games/HardGame';
import AuctionGame from '../../components/games/AuctionGame';
import Countdown from '../../components/games/Countdown';
import GameDoneActions from '../../components/games/GameDoneActions';
import GameListPane, { type GameList } from '../../components/games/GameListPane';
import { CarStatsSummary, AuctionStatsSummary } from '../../components/games/GameStats';
import { useDayTurnover } from '../../components/games/useDayTurnover';
import {
  GAME_BG, GAME_CARD, GAME_GUTTER, dayLabel, gameLabel, isNoGame, nextLabel,
} from '../../components/games/game';
import {
  apiService,
  useGetCarGameTodayQuery, useGetCarGameDayQuery, useGetCarGameStatsQuery,
  useGetAuctionGameTodayQuery, useGetAuctionGameDayQuery, useGetAuctionGameStatsQuery,
  useGetHardGameTodayQuery, useGetHardGameDayQuery, useGetHardGameStatsQuery,
} from '../../api/apiService';
import { useAppDispatch } from '../../store/store';
import { COLOR_BLACK, COLOR_GRAY_160, COLOR_LIGHT_GREY, COLOR_WHITE } from '../../constants/config';
import type { DailyGameKind, CarStatus } from '../../types/games';
import type { FeedStackParamList } from '../../navigation/types';
import { useGameSide } from '../../components/games/useGameSide';

type Props = NativeStackScreenProps<FeedStackParamList, 'DailyGame'>;

/** This game's Past Games and Leaderboard, each opening as a slide-up pane (GameListPane). */
function GameLinks({ game }: { game: DailyGameKind }) {
  const [open, setOpen] = useState<GameList | null>(null);
  const links = [
    { list: 'past' as const, label: 'Past Games', icon: 'history' as const },
    { list: 'boards' as const, label: 'Leaderboard', icon: 'trophy' as const },
  ];
  return (
    <View style={styles.links}>
      <GameListPane game={game} list={open} onClose={() => setOpen(null)} />
      {/* gandini's outlined buttons, sharing the row over the photo. */}
      {links.map(({ list, label, icon }) => (
        <View key={list} style={styles.link}>
          <GButton label={label} icon={icon} variant="outlined" size="sm" grow onPress={() => setOpen(list)} />
        </View>
      ))}
    </View>
  );
}

/** Nothing scheduled for today: says so, and when to look again. */
function NoGame({ game, nextAt, onRetry }: { game: DailyGameKind; nextAt?: string; onRetry: () => void }) {
  const { bottom } = useSafeAreaInsets();
  // A tablet: down the middle 60%, as the game itself (useGameSide).
  const side = useGameSide();
  return (
    <View style={[styles.noGame, { paddingTop: useHeaderHeight(), paddingBottom: bottom + 24 }, side ? { paddingHorizontal: GAME_GUTTER + 24 + side } : null]}>
      <CalendarX size={36} color={COLOR_GRAY_160} strokeWidth={1.8} />
      <Text style={styles.noGameTitle}>No game today</Text>
      <Text style={styles.noGameText}>
        {`There's no ${game === 'auction' ? 'auction' : 'car'} lined up for today. Past Games are still there to catch up on.`}
      </Text>
      {nextAt ? <Countdown nextAt={nextAt} label={nextLabel(game)} /> : null}
      <View style={styles.noGameLinks}><GameLinks game={game} /></View>
      <Button label="Refresh" variant="secondary" size="sm" onPress={onRetry} />
    </View>
  );
}

/** Under the floating header, like the game itself. */
function UnderHeader({ children }: { children: React.ReactNode }) {
  return <View style={[styles.under, { paddingTop: useHeaderHeight() }]}>{children}</View>;
}

function Loading() {
  return <UnderHeader><Spinner fullScreen /></UnderHeader>;
}

function Failed({ onRetry }: { onRetry: () => void }) {
  return <UnderHeader><EmptyState title="Couldn't load the game" actionLabel="Try again" onAction={onRetry} /></UnderHeader>;
}

/** The note over a day played after it was over. */
function LateNote(_props: { date: string }) {
  return (
    <View style={styles.note}>
      <Text style={styles.noteText}>
        Past games don’t count towards leaderboards and streaks
      </Text>
    </View>
  );
}

/** Which row of the distribution a finished car (or hard car) game lands in — lit under the result. */
const carRow = (play: { status: CarStatus; attempts: number } | null) => (!play || play.status === 'playing' ? null
  : play.status === 'won' ? String(play.attempts) : 'X');

/**
 * A new day moves the log along a row and can end a streak: both refetch
 * once a fresh day's puzzle arrives on a screen that already had one.
 */
function useNewDay(game: DailyGameKind, day: string | undefined) {
  const dispatch = useAppDispatch();
  const last = useRef(day);
  useEffect(() => {
    if (!day || day === last.current) return;
    const first = last.current === undefined;
    last.current = day;
    if (!first) {
      const type = ({ car: 'CarGame', hard: 'HardGame', auction: 'AuctionGame' } as const)[game];
      dispatch(apiService.util.invalidateTags([{ type, id: 'DAYS' }, { type, id: 'STATS' }]));
    }
  }, [day, dispatch, game]);
}

/**
 * The screen's title: the game and its day — "Guess the Car · Nov 30" —
 * today's included, once its puzzle's here to say which day that is.
 */
const dayTitle = (game: DailyGameKind, day?: string) => (day ? `${gameLabel(game)} · ${dayLabel(day, 'MMM d')}` : gameLabel(game));

function useDayTitle(game: DailyGameKind, day: string | undefined) {
  const navigation = useNavigation<any>();
  useEffect(() => {
    if (day) navigation.setOptions({ title: dayTitle(game, day) });
  }, [navigation, game, day]);
}

function CarToday() {
  // The header floats over the game (headerTransparent): the scroll starts under it.
  const headerH = useHeaderHeight();
  const { currentData: data, isLoading, isError, error, refetch, isFetching, fulfilledTimeStamp } = useGetCarGameTodayQuery();
  const { data: stats } = useGetCarGameStatsQuery();
  useDayTurnover(data?.next_at, fulfilledTimeStamp, refetch);
  useNewDay('car', data?.puzzle?.play_date);
  useDayTitle('car', data?.puzzle?.play_date);

  if (isLoading || (!data && isFetching && !isError)) return <Loading />;
  if (isNoGame(error) || (data && !data.puzzle)) return <NoGame game="car" nextAt={data?.next_at} onRetry={refetch} />;
  if (isError || !data?.puzzle) return <Failed onRetry={refetch} />;
  const { puzzle, play, next_at } = data;
  return (
    <CarGame
      // A new day's puzzle starts fresh.
      key={puzzle.play_date}
      puzzle={puzzle}
      play={play}
      credit={data.credit}
      onStale={refetch}
      topPad={headerH}
      timed
      refreshing={isFetching && !isLoading}
      onRefresh={refetch}
      // Under the photo and the guesses; the countdown goes on the photo once it's over.
      above={<GameLinks game="car" />}
      resetsAt={next_at}
      afterResult={play ? <GameDoneActions game="car" playId={play.internal_id} shared={!!play.feed_shared} /> : null}
    >
      {stats ? <CarStatsSummary stats={stats} highlight={carRow(play)} /> : null}
    </CarGame>
  );
}

function CarPastDay({ date }: { date: string }) {
  // The header floats over the game (headerTransparent): the scroll starts under it.
  const headerH = useHeaderHeight();
  const { data, isLoading, isError, refetch, isFetching } = useGetCarGameDayQuery(date);
  if (isLoading) return <Loading />;
  if (isError || !data) return <Failed onRetry={refetch} />;
  const { puzzle, play } = data;
  const isToday = date === data.today;
  // Any day but today: none of it counts, whenever it was played — say so on all of them.
  return (
    <CarGame
      key={puzzle.play_date}
      puzzle={puzzle}
      play={play}
      credit={data.credit}
      onStale={refetch}
      topPad={headerH}
      timed={isToday}
      refreshing={isFetching && !isLoading}
      onRefresh={refetch}
      above={isToday ? null : <LateNote date={date} />}
    />
  );
}

function HardToday() {
  // The car's screen, for Guess the Car Hard.
  const headerH = useHeaderHeight();
  const { currentData: data, isLoading, isError, error, refetch, isFetching, fulfilledTimeStamp } = useGetHardGameTodayQuery();
  const { data: stats } = useGetHardGameStatsQuery();
  useDayTurnover(data?.next_at, fulfilledTimeStamp, refetch);
  useNewDay('hard', data?.puzzle?.play_date);
  useDayTitle('hard', data?.puzzle?.play_date);

  if (isLoading || (!data && isFetching && !isError)) return <Loading />;
  if (isNoGame(error) || (data && !data.puzzle)) return <NoGame game="hard" nextAt={data?.next_at} onRetry={refetch} />;
  if (isError || !data?.puzzle) return <Failed onRetry={refetch} />;
  const { puzzle, play, next_at } = data;
  return (
    <HardGame
      key={puzzle.play_date}
      puzzle={puzzle}
      play={play}
      credit={data.credit}
      onStale={refetch}
      topPad={headerH}
      timed
      refreshing={isFetching && !isLoading}
      onRefresh={refetch}
      above={<GameLinks game="hard" />}
      resetsAt={next_at}
      afterResult={play ? <GameDoneActions game="hard" playId={play.internal_id} shared={!!play.feed_shared} /> : null}
    >
      {stats ? <CarStatsSummary stats={stats} highlight={carRow(play)} game="hard" /> : null}
    </HardGame>
  );
}

function HardPastDay({ date }: { date: string }) {
  const headerH = useHeaderHeight();
  const { data, isLoading, isError, refetch, isFetching } = useGetHardGameDayQuery(date);
  if (isLoading) return <Loading />;
  if (isError || !data) return <Failed onRetry={refetch} />;
  const { puzzle, play } = data;
  const isToday = date === data.today;
  return (
    <HardGame
      key={puzzle.play_date}
      puzzle={puzzle}
      play={play}
      credit={data.credit}
      onStale={refetch}
      topPad={headerH}
      timed={isToday}
      refreshing={isFetching && !isLoading}
      onRefresh={refetch}
      above={isToday ? null : <LateNote date={date} />}
    />
  );
}

function AuctionToday() {
  // The header floats over the game (headerTransparent): the scroll starts under it.
  const headerH = useHeaderHeight();
  const { currentData: data, isLoading, isError, error, refetch, isFetching, fulfilledTimeStamp } = useGetAuctionGameTodayQuery();
  const { data: stats } = useGetAuctionGameStatsQuery();
  useDayTurnover(data?.next_at, fulfilledTimeStamp, refetch);
  useNewDay('auction', data?.puzzle?.play_date);
  useDayTitle('auction', data?.puzzle?.play_date);

  if (isLoading || (!data && isFetching && !isError)) return <Loading />;
  if (isNoGame(error) || (data && !data.puzzle)) return <NoGame game="auction" nextAt={data?.next_at} onRetry={refetch} />;
  if (isError || !data?.puzzle) return <Failed onRetry={refetch} />;
  const { puzzle, play, next_at } = data;
  return (
    <AuctionGame
      key={puzzle.play_date}
      puzzle={puzzle}
      play={play}
      onStale={refetch}
      topPad={headerH}
      timed
      refreshing={isFetching && !isLoading}
      onRefresh={refetch}
      // The car's layout: the links under the game, the countdown on the photo.
      above={<GameLinks game="auction" />}
      resetsAt={next_at}
      afterResult={play ? <GameDoneActions game="auction" playId={play.internal_id} shared={!!play.feed_shared} /> : null}
    >
      {stats ? <AuctionStatsSummary stats={stats} /> : null}
    </AuctionGame>
  );
}

function AuctionPastDay({ date }: { date: string }) {
  // The header floats over the game (headerTransparent): the scroll starts under it.
  const headerH = useHeaderHeight();
  const { data, isLoading, isError, refetch, isFetching } = useGetAuctionGameDayQuery(date);
  if (isLoading) return <Loading />;
  if (isError || !data) return <Failed onRetry={refetch} />;
  const { puzzle, play } = data;
  const isToday = date === data.today;

  return (
    <AuctionGame
      key={date}
      puzzle={puzzle}
      play={play}
      onStale={refetch}
      topPad={headerH}
      timed={isToday}
      refreshing={isFetching && !isLoading}
      onRefresh={refetch}
      above={isToday ? null : <LateNote date={date} />}
    />
  );
}

/**
 * One of the PRO tab's Daily Games, full screen: today's (no `date`), or a
 * past day's from Past Games — to play late, or to look back on. Played the
 * same either way; one begun after its day is `late`, and the server keeps
 * it out of the stats, the streak and the board.
 */
export default function DailyGameScreen({ route, navigation }: Props) {
  const { game, date } = route.params;
  // A past day's title is known now; today's is the game's name until its
  // puzzle says which day (useDayTitle in CarToday / HardToday / AuctionToday). A layout
  // effect, so it lands before those — a child's effects run before this
  // screen's, and a cached puzzle's dated title mustn't be overwritten.
  useLayoutEffect(() => {
    navigation.setOptions({ title: dayTitle(game, date) });
  }, [navigation, game, date]);

  return (
    <View style={styles.screen}>
      {game === 'car'
        ? (date ? <CarPastDay date={date} /> : <CarToday />)
        : game === 'hard'
          ? (date ? <HardPastDay date={date} /> : <HardToday />)
          : (date ? <AuctionPastDay date={date} /> : <AuctionToday />)}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: GAME_BG },
  under: { flex: 1 },
  // A muted red — a note that this one doesn't count, not an alarm — centred, with room either side.
  // Edge to edge under the header — out past the games' gutter, square-cornered.
  note: { backgroundColor: 'rgba(255,95,106,0.16)', marginHorizontal: -GAME_GUTTER, paddingHorizontal: 44, paddingVertical: 10 },
  noteText: { color: '#FF9AA1', fontSize: 13, fontWeight: '600', lineHeight: 18, textAlign: 'center' },
  noGame: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: GAME_GUTTER + 24 },
  noGameTitle: { color: COLOR_WHITE, fontSize: 20, fontWeight: '800' },
  // Over the photo: the game pulls `above` onto the photo by its gap, so this keeps 12 between them.
  links: { flexDirection: 'row', gap: 8, marginBottom: 28 },
  link: { flex: 1, flexDirection: 'row' },
  noGameLinks: { alignSelf: 'stretch' },
  noGameText: { color: COLOR_GRAY_160, fontSize: 14, lineHeight: 20, textAlign: 'center' },
});
