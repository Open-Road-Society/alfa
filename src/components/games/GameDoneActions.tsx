import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Button as GButton } from 'gandini';
import { Text } from '../../theme/Text';
import { DAILY_GAMES } from './game';
import {
  useGetCarGameTodayQuery, useGetHardGameTodayQuery, useGetAuctionGameTodayQuery,
  useShareDailyGameToFeedMutation,
} from '../../api/apiService';
import { COLOR_PRO } from '../../constants/config';
import type { DailyGameKind } from '../../types/games';

/** Whether today's game of each kind is finished — the car games once won or lost, the auction once guessed. */
function useTodayPlayed(): Record<DailyGameKind, boolean> {
  const car = useGetCarGameTodayQuery().data?.play;
  const hard = useGetHardGameTodayQuery().data?.play;
  const auction = useGetAuctionGameTodayQuery().data?.play;
  return {
    car: !!car && car.status !== 'playing',
    hard: !!hard && hard.status !== 'playing',
    auction: !!auction,
  };
}

/**
 * Under today's finished game: "Share to the home feed", which puts this
 * game on your card in the home feed's Daily Games row (nothing goes there
 * until you press it), then a button to each of the other two games, in the
 * games' order — marked Played once you've played it, and still opening it,
 * to see how you did.
 */
export default function GameDoneActions({ game, playId, shared }: {
  game: DailyGameKind;
  playId: string;
  shared: boolean;
}) {
  const navigation = useNavigation<any>();
  const played = useTodayPlayed();
  const [share, { isLoading, isError }] = useShareDailyGameToFeedMutation();
  const others = DAILY_GAMES.filter((g) => g.value !== game);

  return (
    <View style={styles.wrap}>
      <GButton
        label={shared ? 'Shared to the home feed' : 'Share to the home feed'}
        icon={shared ? 'check' : 'share'}
        variant={shared ? 'outlined' : 'primary'}
        grow
        busy={isLoading}
        disabled={shared}
        onPress={() => { share({ game, play_id: playId }); }}
      />
      {isError ? <Text style={styles.error}>Couldn’t share that. Try again.</Text> : null}

      <View style={styles.others}>
        {others.map((g) => (
          <View key={g.value} style={styles.other}>
            <GButton
              label={played[g.value] ? `${g.label} · Played` : `Play ${g.label}`}
              icon={played[g.value] ? 'check' : 'play'}
              variant="outlined"
              size="sm"
              grow
              // This screen, showing the other game: back still goes where it came from.
              onPress={() => navigation.replace('DailyGame', { game: g.value })}
            />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  error: { color: COLOR_PRO, fontSize: 13, textAlign: 'center' },
  // One over the other, across the game: a game's full name and "Played" fit on a phone.
  others: { gap: 8 },
  other: { flexDirection: 'row' },
});
