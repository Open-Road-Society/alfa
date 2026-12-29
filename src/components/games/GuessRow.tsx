import React from 'react';
import { View, StyleSheet } from 'react-native';
import { ArrowDown, ArrowUp } from 'lucide-react-native';
import { Text } from '../../theme/Text';
import { COLOR_BLACK } from '../../constants/config';
import { SKIP_PENALTY_MS, type CarGuess, type HardGuess, type HardResult } from '../../types/games';
import ModelLabel from './ModelLabel';
import { GUESS_ROW_H, HIT, MISS, RECORD_LINE, RECORD_RADIUS, formatElapsed, resultColor } from './game';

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
      {guesses.map((g, i) => (g.skipped ? <SkippedRow key={i} below={i > 0} /> : (
        <View key={i} style={styles.tr}>
          <Cell label="Make" value={g.make} color={g.make_correct ? HIT : MISS} verdict={verdict(g.make_correct)} below={i > 0} />
          <Cell label="Model" value={g.model} color={g.model_correct ? HIT : MISS} verdict={verdict(g.model_correct)} next below={i > 0} />
        </View>
      )))}
    </View>
  );
}

/** A guess passed on: one red cell the width of the table, with what it cost on the clock. */
function SkippedRow({ below }: { below: boolean }) {
  const cost = `+${formatElapsed(SKIP_PENALTY_MS)}`;
  return (
    <View
      style={[styles.tr, styles.cell, styles.skipped, below && styles.cellBelow]}
      accessible
      accessibilityLabel={`Skipped, ${SKIP_PENALTY_MS / 1000} seconds added`}
    >
      <Text style={styles.chipValue}>Skipped</Text>
      <Text style={[styles.chipValue, styles.smallValue]}>{cost}</Text>
    </View>
  );
}

const verdict = (ok: boolean) => (ok ? 'right' : 'wrong');
const hardVerdict = (r: HardResult) => (r === 'hit' ? 'right' : r === 'close' ? 'close' : 'wrong');

/** The year's room in a hard row: four digits and the arrow, never squeezed. */
const YEAR_W = 78;

/**
 * Guess the Car Hard's guesses: GuessTable's look with four cells a row —
 * make, model, generation, year — each green, red or (the year) yellow for
 * close, the year with an arrow to where the answer lies. The generation's
 * cell is a dash when none was named.
 */
export function HardGuessTable({ guesses }: { guesses: HardGuess[] }) {
  if (!guesses.length) return null;
  return (
    <View style={styles.table} accessibilityRole="summary" accessibilityLabel="Your guesses">
      {guesses.map((g, i) => {
        if (g.skipped) return <SkippedRow key={i} below={i > 0} />;
        const dir = g.year_result === 'hit' ? null : g.year_dir;
        const Arrow = dir === 'up' ? ArrowUp : dir === 'down' ? ArrowDown : null;
        const later = dir === 'up' ? ', later' : dir === 'down' ? ', earlier' : '';
        return (
          <View key={i} style={styles.tr}>
            <Cell label="Make" value={g.make} color={resultColor(g.make_result)} verdict={hardVerdict(g.make_result)} below={i > 0} small />
            <Cell label="Model" value={g.model} color={resultColor(g.model_result)} verdict={hardVerdict(g.model_result)} next below={i > 0} small />
            <Cell label="Generation" value={g.generation ?? ''} color={resultColor(g.generation_result)} verdict={hardVerdict(g.generation_result)} next below={i > 0} small />
            <View
              style={[styles.cell, styles.cellSmall, styles.yearCell, styles.cellNext, i > 0 && styles.cellBelow, { backgroundColor: resultColor(g.year_result) }]}
              accessible
              accessibilityLabel={`Year: ${g.year ?? 'none'}, ${hardVerdict(g.year_result)}${later}`}
            >
              <Text style={[styles.chipValue, styles.smallValue]} numberOfLines={1}>{g.year ?? '—'}</Text>
              {Arrow ? <Arrow size={15} color={COLOR_BLACK} strokeWidth={2.8} /> : null}
            </View>
          </View>
        );
      })}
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
  return (
    <MiniGrid
      cols={grid.map((pair) => pair.map((ok) => (ok ? HIT : MISS)))}
      cellW={cellW}
      cellH={cellH}
      label={grid.map(([mk, md], i) => `Guess ${i + 1}: make ${verdict(mk)}, model ${verdict(md)}`).join('. ')}
    />
  );
}

/**
 * GuessGrid for Guess the Car Hard: a column a guess, four cells down —
 * make, model, generation, year — green, yellow (a close year) or red.
 * `grid` is the feed's rows of results, or a play's guesses run through
 * hardCells. Shorter cells, so four stack about as tall as the car's two.
 */
export function HardGuessGrid({ grid, cellW = 20, cellH = 9 }: { grid: HardResult[][]; cellW?: number; cellH?: number }) {
  return (
    <MiniGrid
      cols={grid.map((row) => row.map(resultColor))}
      cellW={cellW}
      cellH={cellH}
      label={grid.map((row, i) => `Guess ${i + 1}: ${['make', 'model', 'generation', 'year']
        .map((f, j) => `${f} ${hardVerdict(row[j])}`).join(', ')}`).join('. ')}
    />
  );
}

/** A hard guess's four results, in the grid's order. */
export const hardCells = (g: HardGuess): HardResult[] => [g.make_result, g.model_result, g.generation_result, g.year_result];

/** The mini tables' drawing: a column a guess, a cell per colour, lined as the big table is. */
function MiniGrid({ cols, cellW, cellH, label }: { cols: string[][]; cellW: number; cellH: number; label: string }) {
  if (!cols.length) return null;
  return (
    <View style={styles.miniTable} accessible accessibilityLabel={label}>
      {cols.map((col, i) => (
        <View key={i}>
          {col.map((color, j) => (
            <View
              key={j}
              style={[
                { width: cellW, height: cellH, backgroundColor: color },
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

/** One cell of the table: what was said, on its verdict's colour. */
function Cell({ label, value, color, verdict: said, next = false, below = false, small = false }: {
  label: string;
  value: string;
  color: string;
  /** "right", "wrong" or "close" — for a screen reader. */
  verdict: string;
  /** Not the row's first: a line on its left. */
  next?: boolean;
  /** Not the table's first row: a line on its top. */
  below?: boolean;
  /** Four to a row (the hard car): tighter, so the names still fit. */
  small?: boolean;
}) {
  return (
    <View
      // Lines drawn on the cell, over its colour — so across and down read the same.
      style={[styles.cell, small && styles.cellSmall, next && styles.cellNext, below && styles.cellBelow, { backgroundColor: color }]}
      accessible
      accessibilityLabel={`${label}: ${value || 'none'}, ${said}`}
    >
      <ModelLabel value={value || '—'} style={[styles.chipValue, small && styles.smallValue]} />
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
  skipped: { backgroundColor: MISS, justifyContent: 'space-between' },
  cellSmall: { paddingHorizontal: 8 },
  smallValue: { fontSize: 13 },
  // The year: a set width, the number then its arrow.
  yearCell: { flex: 0, width: YEAR_W, gap: 2, justifyContent: 'space-between' },
  cellNext: { borderLeftWidth: 1, borderLeftColor: GRID },
  cellBelow: { borderTopWidth: 1, borderTopColor: GRID },
  miniTable: { flexDirection: 'row', borderRadius: 6, overflow: 'hidden', borderWidth: 1, borderColor: GRID },
});
