import React, { useMemo, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { SelectField, usePalette } from 'gandini';
import { Text } from '../../theme/Text';
import { useBrandColor, useBrandTextColor } from '../../hooks/useBrandColor';
import { useGetCarMakeOptionsQuery, useGetCarModelOptionsQuery } from '../../api/apiService';
import { COLOR_BLACK } from '../../constants/config';
import { MAX_ATTEMPTS } from '../../types/games';
import OptionPicker from './OptionPicker';
import ModelLabel from './ModelLabel';
import { HIT_SOFT } from './game';

/**
 * Which guess this is, as a bar filling toward the last — the brand colour
 * (the Pro red) up to where you are, and "2/5" at its start.
 */
export function AttemptBar({ attempt }: { attempt: number }) {
  const brand = useBrandColor();
  const brandText = useBrandTextColor();
  const p = usePalette();
  return (
    <View style={[styles.track, { backgroundColor: p.sunk }]} accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: MAX_ATTEMPTS, now: attempt }}>
      <View style={[styles.fill, { width: `${(attempt / MAX_ATTEMPTS) * 100}%`, backgroundColor: brand }]} />
      <Text style={[styles.trackText, { color: brandText }]}>{attempt}/{MAX_ATTEMPTS}</Text>
    </View>
  );
}

/**
 * A make's models, one line each: every generation folded into its model —
 * "200SX (S13)" and "200SX (S14)" are just "200SX". The server counts the
 * model right against any of its generations.
 */
export function collapseGenerations(models: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of models) {
    const base = m.replace(/\s*\([^()]+\)\s*$/, '').trim() || m;
    const key = base.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(base);
  }
  return out;
}

/** A half already got right: shown, green, and not for changing. Guess the Car Hard's found fields too. */
export function LockedField({ value }: { value: string }) {
  return (
    <View style={styles.locked}>
      <ModelLabel value={value} style={styles.lockedText} />
    </View>
  );
}

/**
 * A half still open: gandini's SelectField — a field's box with the choice
 * and a chevron — opening the searchable picker.
 */
export function PickField({ value, placeholder, onPress, disabled = false }: {
  value: string;
  placeholder: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return <SelectField value={value || null} placeholder={placeholder} onPress={onPress} disabled={disabled} a11yLabel={placeholder} />;
}

/**
 * The guess: make and model, picked from the reference lists rather than
 * typed, so a typo can't cost a guess. Once a half is right it's locked —
 * the server keeps a solved half correct anyway. Held by the screen, whose
 * Guess button is pinned under the scroll this sits in.
 */
export default function GuessForm({
  solvedMake, solvedModel, make, model, onMakeChange: setMake, onModelChange: setModel,
}: {
  solvedMake: string | null;
  solvedModel: string | null;
  make: string;
  model: string;
  onMakeChange: (v: string) => void;
  onModelChange: (v: string) => void;
}) {
  // Which list the sheet holds, apart from whether it's up: it keeps its list
  // while it slides away, rather than flashing the other one on the way out.
  const [pane, setPane] = useState<'make' | 'model'>('make');
  const [open, setOpen] = useState(false);
  const show = (p: 'make' | 'model') => { setPane(p); setOpen(true); };

  const {
    data: makes = [], isLoading: makesLoading, isError: makesFailed, refetch: refetchMakes,
  } = useGetCarMakeOptionsQuery(undefined, { skip: !!solvedMake });
  // `currentData`: while a new make's list is coming, `data` is still the last make's.
  const modelsOf = solvedMake ?? make;
  const {
    currentData: models, isFetching: modelsLoading, isError: modelsFailed, refetch: refetchModels,
  } = useGetCarModelOptionsQuery(modelsOf, { skip: !modelsOf || !!solvedModel });
  const modelOptions = useMemo(() => collapseGenerations(models ?? []), [models]);

  const pickMake = (v: string) => {
    if (v !== make) {
      setMake(v);
      // The old model belonged to the old make.
      setModel('');
    }
    setOpen(false);
  };
  const pickModel = (v: string) => {
    setModel(v);
    setOpen(false);
  };
  const onModel = pane === 'model';

  return (
    <View style={styles.fields}>
      <View style={styles.column}>
        {solvedMake ? <LockedField value={solvedMake} /> : <PickField value={make} placeholder="Make" onPress={() => show('make')} />}
      </View>
      <View style={styles.column}>
        {solvedModel
          ? <LockedField value={solvedModel} />
          // Nothing to choose from until there's a make to choose within.
          : <PickField value={model} placeholder="Model" onPress={() => show('model')} disabled={!modelsOf} />}
      </View>
      <OptionPicker
        visible={open}
        title={onModel ? `${modelsOf} model` : 'Make'}
        options={onModel ? modelOptions : makes}
        value={onModel ? model : make}
        loading={onModel ? modelsLoading : makesLoading}
        failed={onModel ? modelsFailed : makesFailed}
        onRetry={onModel ? refetchModels : refetchMakes}
        onPick={onModel ? pickModel : pickMake}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 28, borderRadius: 14, overflow: 'hidden',
    justifyContent: 'center', paddingHorizontal: 16,
  },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 14 },
  trackText: { fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
  // Make and model side by side.
  fields: { flexDirection: 'row', alignItems: 'flex-start', gap: 16 },
  column: { flex: 1, minWidth: 0 },
  // Shaped like gandini's field beside it (12 corners, its height), in green.
  locked: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    minHeight: 44, backgroundColor: HIT_SOFT, borderRadius: 12, paddingHorizontal: 14,
  },
  lockedText: { flex: 1, color: COLOR_BLACK, fontSize: 15, fontWeight: '600' },
});
