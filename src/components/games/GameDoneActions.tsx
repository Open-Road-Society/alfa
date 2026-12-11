import React from 'react';
import DailyGameTiles from './DailyGameTiles';
import type { DailyGameKind } from '../../types/games';

/**
 * Under today's finished game: the other two games as PRO › Home's rows —
 * NEW until you've played one, its photo clear once you have. A finished
 * game goes on your card in the home feed's Daily Games row by itself; there's
 * nothing to share.
 */
export default function GameDoneActions({ game }: { game: DailyGameKind }) {
  return <DailyGameTiles stacked except={game} replace />;
}
