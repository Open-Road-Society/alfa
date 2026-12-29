import React, { useMemo, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useGetCarGenerationsQuery, useGetCarMakeOptionsQuery, useGetCarModelOptionsQuery } from '../../api/apiService';
import type { HardField, HardPlay } from '../../types/games';
import OptionPicker from './OptionPicker';
import { LockedField, PickField, collapseGenerations } from './GuessForm';

/** The earliest year worth guessing, as horacio's FIRST_YEAR — and next year's cars are on sale. */
const FIRST_YEAR = 1886;

/** Every year a guess may name, newest first: most cars asked about are recent-ish. */
function yearOptions(): string[] {
  const last = new Date().getFullYear() + 1;
  return Array.from({ length: last - FIRST_YEAR + 1 }, (_, i) => String(last - i));
}

export type HardValues = Record<HardField, string>;

/**
 * The generations to choose between for a guess's model — what the form
 * asks and what the Guess button waits on. Only a model with two or more
 * has the field (the server judges "none named" right for the rest). Held by
 * the game, which needs to know whether a generation is still to pick.
 * `wanted` false: this puzzle doesn't ask for one (its `asks_generation`).
 */
export function useHardGenerations(play: HardPlay | null, make: string, model: string, wanted = true) {
  const solved = !wanted || !!play?.solved.generation;
  const mk = play?.locked.make ?? make;
  const md = play?.locked.model ?? model;
  const { currentData, isFetching, isError, refetch } = useGetCarGenerationsQuery(
    { make: mk, model: md },
    { skip: solved || !mk || !md },
  );
  // The year-free label players pick from — the server judges against it.
  const names = useMemo(() => (currentData ?? []).map((g) => g.label || g.name).filter(Boolean), [currentData]);
  // A list that won't load leaves the field out rather than blocking the guess:
  // a model with one generation (or none) is the usual case.
  const asks = !solved && !!mk && !!md && !isError && names.length >= 2;
  return { names, asks, loading: !solved && !!mk && !!md && isFetching, failed: isError, refetch };
}

/**
 * Guess the Car Hard's guess: GuessForm's pickers for the make and model,
 * then the generation (only when the model has two or more) and the year.
 * A found field is locked in its place, green — `play.locked` holds what it
 * was; a car found to have no generation has no field at all.
 */
export default function HardGuessForm({ play, values, onChange, generations }: {
  play: HardPlay | null;
  values: HardValues;
  /** One field picked; picking a make clears the model and generation, a model the generation. */
  onChange: (next: HardValues) => void;
  generations: ReturnType<typeof useHardGenerations>;
}) {
  const locked = play?.locked;
  const solved = play?.solved;
  const lockedMake = solved?.make ? locked?.make ?? null : null;
  const lockedModel = solved?.model ? locked?.model ?? null : null;
  const lockedGeneration = solved?.generation ? locked?.generation ?? null : null;
  const lockedYear = solved?.year && locked?.year != null ? String(locked.year) : null;

  // Which list the sheet holds, apart from whether it's up — see GuessForm.
  const [pane, setPane] = useState<HardField>('make');
  const [open, setOpen] = useState(false);
  const show = (p: HardField) => { setPane(p); setOpen(true); };

  const {
    data: makes = [], isLoading: makesLoading, isError: makesFailed, refetch: refetchMakes,
  } = useGetCarMakeOptionsQuery(undefined, { skip: !!lockedMake });
  const modelsOf = lockedMake ?? values.make;
  const {
    currentData: models, isFetching: modelsLoading, isError: modelsFailed, refetch: refetchModels,
  } = useGetCarModelOptionsQuery(modelsOf, { skip: !modelsOf || !!lockedModel });
  const modelOptions = useMemo(() => collapseGenerations(models ?? []), [models]);
  const years = useMemo(yearOptions, []);
  const modelOf = lockedModel ?? values.model;

  const pick = (v: string) => {
    if (pane === 'make' && v !== values.make) onChange({ ...values, make: v, model: '', generation: '' });
    else if (pane === 'model' && v !== values.model) onChange({ ...values, model: v, generation: '' });
    else if (pane !== 'make' && pane !== 'model') onChange({ ...values, [pane]: v });
    setOpen(false);
  };

  const lists: Record<HardField, {
    title: string; options: string[]; loading: boolean; failed: boolean; onRetry?: () => void;
  }> = {
    make: { title: 'Make', options: makes, loading: makesLoading, failed: makesFailed, onRetry: refetchMakes },
    model: { title: `${modelsOf} model`, options: modelOptions, loading: modelsLoading, failed: modelsFailed, onRetry: refetchModels },
    generation: {
      title: `${modelOf} generation`, options: generations.names, loading: generations.loading,
      failed: generations.failed, onRetry: generations.refetch,
    },
    year: { title: 'Year', options: years, loading: false, failed: false },
  };
  const list = lists[pane];

  // The generation's place: found (locked, or nothing for a car without one),
  // or asked for once the model is known to have a choice of them.
  const generationField = lockedGeneration
    ? <LockedField value={lockedGeneration} />
    : generations.asks
      ? <PickField value={values.generation} placeholder="Generation" onPress={() => show('generation')} />
      : null;

  return (
    <View style={styles.fields}>
      <View style={styles.row}>
        <View style={styles.column}>
          {lockedMake ? <LockedField value={lockedMake} /> : <PickField value={values.make} placeholder="Make" onPress={() => show('make')} />}
        </View>
        <View style={styles.column}>
          {lockedModel
            ? <LockedField value={lockedModel} />
            : <PickField value={values.model} placeholder="Model" onPress={() => show('model')} disabled={!modelsOf} />}
        </View>
      </View>
      <View style={styles.row}>
        {generationField ? <View style={styles.column}>{generationField}</View> : null}
        <View style={styles.column}>
          {lockedYear ? <LockedField value={lockedYear} /> : <PickField value={values.year} placeholder="Year" onPress={() => show('year')} />}
        </View>
      </View>
      <OptionPicker
        visible={open}
        title={list.title}
        options={list.options}
        value={values[pane]}
        loading={list.loading}
        failed={list.failed}
        onRetry={list.onRetry}
        onPick={pick}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fields: { gap: 16 },
  // GuessForm's pair of fields, twice: make and model, then generation and year.
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 16 },
  column: { flex: 1, minWidth: 0 },
});
