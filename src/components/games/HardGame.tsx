import React, { useState } from 'react';
import { useGuessHardGameMutation, useRevealHardGameHintMutation } from '../../api/apiService';
import type { CarPuzzle, HardPlay } from '../../types/games';
import { GuessGame, type GuessGameFrame } from './CarGame';
import HardGuessForm, { useHardGenerations, type HardValues } from './HardGuessForm';
import { HardGuessTable } from './GuessRow';
import { hardAnswerLabel } from './game';

const EMPTY: HardValues = { make: '', model: '', generation: '', year: '' };

/**
 * One day of Guess the Car Hard, played: Guess the Car's screen (GuessGame)
 * with a guess of four — make, model, generation and year — and a table
 * that marks each green, yellow (a near year, with an arrow to the answer)
 * or red. Found fields lock; all four found wins.
 */
export default function HardGame({ puzzle, play, ...shell }: GuessGameFrame & {
  puzzle: CarPuzzle;
  play: HardPlay | null;
}) {
  const [guess, { isLoading: guessing }] = useGuessHardGameMutation();
  const [revealHint, { isLoading: revealing }] = useRevealHardGameHintMutation();
  const [values, setValues] = useState<HardValues>(EMPTY);

  // What goes: a found field's value whatever's in the form (the server
  // keeps it anyway), the form's for the rest.
  const solved = play?.solved;
  const locked = play?.locked;
  const make = (solved?.make ? locked?.make : null) ?? values.make;
  const model = (solved?.model ? locked?.model : null) ?? values.model;
  const generations = useHardGenerations(play, values.make, values.model, puzzle.asks_generation !== false);
  const year = solved?.year && locked?.year != null ? locked.year : Number(values.year) || null;
  // The generation is wanted only where the model has a choice of them —
  // and the Guess button waits while that's still being looked up.
  const generation = generations.asks ? values.generation : '';
  const ready = !!make.trim() && !!model.trim() && year != null
    && !generations.loading && (!generations.asks || !!generation);

  return (
    <GuessGame
      {...shell}
      puzzle={puzzle}
      play={play}
      // Its own clock, not Guess the Car's (see GuessGame's clockKey).
      clockKey={`hard_${puzzle.play_date}`}
      answer={hardAnswerLabel(play?.answer)}
      table={<HardGuessTable guesses={play?.guesses ?? []} />}
      form={<HardGuessForm play={play} values={values} onChange={setValues} generations={generations} />}
      ready={ready}
      guessing={guessing}
      sendGuess={async (meta) => (await guess({
        make, model, generation: generation || null, year, ...meta,
      }).unwrap()).play}
      sendSkip={async (meta) => (await guess({ skip: true, ...meta }).unwrap()).play}
      skips={play?.guesses.filter((g) => g.skipped).length ?? 0}
      // Whatever wasn't found was wrong: the form starts over, found fields locked.
      onGuessed={() => setValues(EMPTY)}
      revealHint={(meta) => revealHint(meta).unwrap()}
      revealing={revealing}
    />
  );
}
