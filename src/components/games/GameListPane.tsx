import React, { useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SharedModal from '../ui/SharedModal';
import PastGamesScreen from '../sections/pro/PastGamesScreen';
import LeaderboardsScreen from '../sections/pro/LeaderboardsScreen';
import type { DailyGameKind } from '../../types/games';

export type GameList = 'past' | 'boards';

const noop = () => {};

/**
 * One game's Past Games or Leaderboard as a slide-up pane over its screen —
 * what the game's links open. The PRO › Games lists, fixed to the one game.
 *
 * Opening a day or a member from the list closes the pane first and goes
 * once it's gone (`onDismissed`): pushing a screen while the pane's Modal is
 * still up leaves the new screen under it, or freezes iOS.
 */
export default function GameListPane({ game, list, onClose }: {
  game: DailyGameKind;
  /** Which list, or null when closed. */
  list: GameList | null;
  onClose: () => void;
}) {
  const { bottom } = useSafeAreaInsets();
  // The list stays drawn while the pane slides away.
  const [shown, setShown] = useState<GameList | null>(list);
  if (list && list !== shown) setShown(list);
  const after = useRef<(() => void) | null>(null);

  const leave = (go: () => void) => {
    after.current = go;
    onClose();
  };

  const props = { headerPad: 0, bottomPad: bottom + 24, onScroll: noop, active: true, game, onLeave: leave };
  return (
    <SharedModal
      visible={!!list}
      onClose={onClose}
      onDismissed={() => { const go = after.current; after.current = null; go?.(); }}
      title={shown === 'boards' ? 'Leaderboard' : 'Past Games'}
      // No title row on either — the rows and the switches say what they are: the grabber alone.
      hideHeader
      heightRatio={0.9}
      edgeToEdge
    >
      <View style={styles.fill}>
        {shown === 'boards' ? <LeaderboardsScreen {...props} /> : shown === 'past' ? <PastGamesScreen {...props} /> : null}
      </View>
    </SharedModal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
