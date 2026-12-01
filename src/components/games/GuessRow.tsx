import React from 'react';
import { View, StyleSheet } from 'react-native';
import { COLOR_BLACK } from '../../constants/config';
import type { CarGuess } from '../../types/games';
import ModelLabel from './ModelLabel';
import { GUESS_ROW_H, HIT, MISS, RECORD_LINE, RECORD_RADIUS } from './game';

/** One half of a guess: what was said, green or red — the colour is the verdict. */
function Chip({ label, value, correct }: { label: string; value: string; correct: boolean }) {
  return (
    <View
      style={[styles.chip, { backgroundColor: correct ? HIT : MISS }]}
      accessible
      accessibilityLabel={`${label}: ${value || 'none'}, ${correct ? 'right' : 'wrong'}`}
    >
      <ModelLabel value={value || '—'} style={styles.chipValue} />
    </View>
  );
}

/** One guess: its make and model, each marked right or wrong on its own. */
export default function GuessRow({ guess }: { guess: CarGuess }) {
  return (
    <View style={styles.row}>
      <Chip label="Make" value={guess.make} correct={guess.make_correct} />
      <Chip label="Model" value={guess.model} correct={guess.model_correct} />
    </View>
  );
}


/** The table's lines: black at 20%, light against the green and red — shared with the result bar. */
const GRID = RECORD_LINE;

/**
 * Every guess so far as one table — a row each, its make and model cells
 * green or red on their own — rather than a stack of pills. No headings:
 * make then model reads plainly. Lined like a grid, square-celled inside
 * rounded corners.
 */
export function GuessTable({ guesses }: { guesses: CarGuess[] }) {
  if (!guesses.length) return null;
  return (
    <View style={styles.table} accessibilityRole="summary" accessibilityLabel="Your guesses">
      {guesses.map((g, i) => (
        <View key={i} style={styles.tr}>
          <Cell label="Make" value={g.make} correct={g.make_correct} below={i > 0} />
          <Cell label="Model" value={g.model} correct={g.model_correct} next below={i > 0} />
        </View>
      ))}
    </View>
  );
}

/**
 * Someone else's guesses, spoiler-free — the GuessTable's look (colours,
 * lines, rounded frame) without the words, laid sideways: a column a guess,
 * make on top and model under it, green or red. `grid` is the feed's
 * [make right, model right] pairs.
 */
export function GuessGrid({ grid, cellW = 20, cellH = 14 }: { grid: [boolean, boolean][]; cellW?: number; cellH?: number }) {
  if (!grid.length) return null;
  return (
    <View
      style={styles.miniTable}
      accessible
      accessibilityLabel={grid.map(([mk, md], i) => `Guess ${i + 1}: make ${mk ? 'right' : 'wrong'}, model ${md ? 'right' : 'wrong'}`).join('. ')}
    >
      {grid.map(([mk, md], i) => (
        <View key={i}>
          {[mk, md].map((ok, j) => (
            <View
              key={j}
              style={[
                { width: cellW, height: cellH, backgroundColor: ok ? HIT : MISS },
                i > 0 && styles.cellNext,
                j > 0 && styles.cellBelow,
              ]}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

/** One cell of the table: what was said, on green or red. */
function Cell({ label, value, correct, next = false, below = false }: {
  label: string;
  value: string;
  correct: boolean;
  /** Not the row's first: a line on its left. */
  next?: boolean;
  /** Not the table's first row: a line on its top. */
  below?: boolean;
}) {
  return (
    <View
      // Lines drawn on the cell, over its colour — so across and down read the same.
      style={[styles.cell, next && styles.cellNext, below && styles.cellBelow, { backgroundColor: correct ? HIT : MISS }]}
      accessible
      accessibilityLabel={`${label}: ${value || 'none'}, ${correct ? 'right' : 'wrong'}`}
    >
      <ModelLabel value={value || '—'} style={styles.chipValue} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  chip: {
    flex: 1, height: GUESS_ROW_H, flexDirection: 'row', alignItems: 'center',
    borderRadius: 999, paddingHorizontal: 14,
  },
  chipValue: { color: COLOR_BLACK, fontSize: 15, fontWeight: '600' },
  // The grid: rows and cells 1pt apart over the line colour, in one rounded frame.
  // Drawn as borders on the cells (a gap would show the dark screen through,
  // not a line), over a frame of the same.
  table: { borderRadius: RECORD_RADIUS, overflow: 'hidden', borderWidth: 1, borderColor: GRID },
  tr: { flexDirection: 'row' },

  cell: { flex: 1, minHeight: GUESS_ROW_H, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8 },
  cellNext: { borderLeftWidth: 1, borderLeftColor: GRID },
  cellBelow: { borderTopWidth: 1, borderTopColor: GRID },
  miniTable: { flexDirection: 'row', borderRadius: 6, overflow: 'hidden', borderWidth: 1, borderColor: GRID },
});
