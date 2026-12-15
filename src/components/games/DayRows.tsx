import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { ChevronRight } from 'lucide-react-native';
import { Text } from '../../theme/Text';
import { useBrandColor } from '../../hooks/useBrandColor';
import { imageUrl } from '../../utils/image';
import { makeStyles, usePalette } from 'gandini';
import { COMMON_RADIUS, COLOR_BLACK } from '../../constants/config';
import type { AuctionDay, CarDay, CarPuzzle, HardDay } from '../../types/games';
import HintBulb from './HintBulb';
import { GuessGrid, HardGuessGrid, hardCells } from './GuessRow';
import {
  answerLabel, auctionGrade, dayLabel, formatPrice, hardAnswerLabel,
} from './game';

/**
 * One day in a game's log (Past Games), ported from Car Spotter's DayRow,
 * ResultRow and GameDayRow: the date and result, then — once it's over —
 * what the car was or what the auction sold for. A day still to play keeps
 * them back behind "???" and a chevron.
 */

/** A small pill beside the date: "3/5" in green or red, or an auction's "7/10". */
function Pill({ label, bg, fg = COLOR_BLACK, a11y }: { label: string; bg: string; fg?: string; a11y?: string }) {
  const styles = useStyles();
  return (
    <View style={[styles.pill, { backgroundColor: bg }]} accessibilityLabel={a11y}>
      <Text style={[styles.pillText, { color: fg }]}>{label}</Text>
    </View>
  );
}

function Row({ onPress, children }: { onPress: () => void; children: React.ReactNode }) {
  const styles = useStyles();
  return (
    <TouchableOpacity activeOpacity={0.7} onPress={onPress} style={[styles.row]} accessibilityRole="button">
      {children}
    </TouchableOpacity>
  );
}

/** The car rows' height — and the square photo's side. */
const CAR_ROW_H = 72;
const CAR_ROW_RADIUS = 14;

/**
 * One day of Guess the Car: the car's photo as a square on the left — flush
 * with the row's edge, its other corners rounded to match — then the date and
 * what the car was, and on the right the guesses as the played-today list
 * draws them (GuessGrid). A day you haven't finished shows a "?" in the
 * photo's place, keeps the car back, and offers "Play now" (or "Continue").
 */
export function CarDayRow({ day, isToday, onPress }: { day: CarDay; isToday: boolean; onPress: () => void }) {
  const { play } = day;
  const finished = !!play && play.status !== 'playing';
  return (
    <PuzzleDayRow
      day={day}
      isToday={isToday}
      onPress={onPress}
      answer={finished ? answerLabel(day.answer ?? play?.answer) : null}
      grid={play ? <GuessGrid grid={play.guesses.map((g) => [g.make_correct, g.model_correct] as [boolean, boolean])} /> : null}
    />
  );
}

/** One day of Guess the Car Hard: the car's row, with the four-row grid and the years in the answer. */
export function HardDayRow({ day, isToday, onPress }: { day: HardDay; isToday: boolean; onPress: () => void }) {
  const { play } = day;
  const finished = !!play && play.status !== 'playing';
  return (
    <PuzzleDayRow
      day={day}
      isToday={isToday}
      onPress={onPress}
      answer={finished ? hardAnswerLabel(day.answer ?? play?.answer) : null}
      grid={play ? <HardGuessGrid grid={play.guesses.map(hardCells)} /> : null}
    />
  );
}

/** The photo-guessing games' day row (CarDayRow, HardDayRow): `answer` once it's over, `grid` how it went. */
function PuzzleDayRow({ day, isToday, onPress, answer, grid }: {
  day: { play_date: string; puzzle: CarPuzzle; play: { status: string; late?: boolean; hint_used?: boolean } | null };
  isToday: boolean;
  onPress: () => void;
  answer: string | null;
  grid: React.ReactNode;
}) {
  const styles = useStyles();
  const { play } = day;
  const finished = !!play && play.status !== 'playing';
  const image = finished && day.puzzle?.image ? imageUrl(day.puzzle.image, 'thumb') : null;
  const date = isToday ? 'Today' : dayLabel(day.play_date, 'EEE, MMM d');
  return (
    // TouchableOpacity, not Pressable: NativeWind's Pressable drops a style function.
    <TouchableOpacity
      onPress={onPress}
      style={styles.carRow}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={finished ? `${date}: ${answer}` : `${date}: not played. Play now`}
    >
      <View style={styles.carSquare}>
        {image ? (
          <Image source={{ uri: image }} style={StyleSheet.absoluteFill} contentFit="cover" />
        ) : (
          <Text style={styles.carUnknown}>?</Text>
        )}
      </View>
      <View style={styles.carCopy}>
        <Text style={styles.carDate} numberOfLines={1}>
          {date}{finished && play?.late ? ' · caught up' : ''}
        </Text>
        {answer ? <Text style={styles.carTitle} numberOfLines={2}>{answer}</Text> : null}
      </View>
      <View style={styles.carEnd}>
        {finished && play ? (
          <>
            {play.hint_used ? <HintBulb size={14} /> : null}
            {grid}
          </>
        ) : (
          <View style={styles.playNow}>
            <Text style={styles.playNowText}>{play ? 'Continue' : 'Play now'}</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

export function AuctionDayRow({ day, isToday, onPress }: { day: AuctionDay; isToday: boolean; onPress: () => void }) {
  const p = usePalette();
  const styles = useStyles();
  const brand = useBrandColor();
  const { play, puzzle } = day;
  return (
    <Row onPress={onPress}>
      {play && puzzle.images?.[0] ? (
        <Image source={{ uri: imageUrl(puzzle.images[0], 'thumb') ?? undefined }} style={styles.auctionThumb} contentFit="cover" />
      ) : null}
      <View style={styles.copy}>
        <View style={styles.metaRow}>
          <Text style={styles.meta}>{isToday ? 'Today' : dayLabel(day.play_date, 'EEE, MMM d')}</Text>
          {play ? <Pill label={`${auctionGrade(play.score, play.bullseye)}/10`} bg={p.fieldEdge} fg={p.ink} /> : null}
          {play?.late ? <Text style={styles.tag}>caught up</Text> : null}
        </View>
        {play ? (
          <Text style={styles.main} numberOfLines={2}>{`${puzzle.title} · ${formatPrice(play.answer?.price)}`}</Text>
        ) : (
          <>
            {/* The title's no spoiler — the price is the puzzle. */}
            <Text style={styles.main} numberOfLines={2}>{puzzle.title}</Text>
            {isToday ? <Text style={[styles.note, { color: brand }]}>Guess today’s price</Text> : null}
          </>
        )}
      </View>
      <ChevronRight size={20} color={p.dim} />
    </Row>
  );
}

const useStyles = makeStyles((p) => StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: p.card, borderRadius: COMMON_RADIUS, padding: 12, paddingHorizontal: 14,
  },
  pressed: { opacity: 0.7 },
  copy: { flex: 1, minWidth: 0 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  meta: { color: p.muted, fontSize: 12, fontWeight: '600' },
  tag: { color: p.muted, fontSize: 12, fontWeight: '500' },
  main: { color: p.ink, fontSize: 15, fontWeight: '600', marginTop: 4 },
  answerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  answerText: { flex: 1, marginTop: 0 },
  unknown: { color: p.dim },
  note: { fontSize: 13, fontWeight: '600', marginTop: 3 },
  thumb: { width: 40, height: 30, borderRadius: 6, backgroundColor: p.sunk },
  auctionThumb: { width: 56, height: 42, borderRadius: 8, backgroundColor: p.sunk },
  pill: { height: 20, justifyContent: 'center', borderRadius: 10, paddingHorizontal: 8 },
  pillText: { fontSize: 11.5, fontWeight: '700', fontVariant: ['tabular-nums'] },
  // Guess the Car's day: a full row, slightly lighter than the pane.
  carRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12, height: CAR_ROW_H,
    backgroundColor: p.card, borderRadius: CAR_ROW_RADIUS, overflow: 'hidden', paddingRight: 12,
  },
  // Flush left (the row's corners round it there); its own right corners match the row's.
  carSquare: {
    width: CAR_ROW_H, height: CAR_ROW_H, alignItems: 'center', justifyContent: 'center',
    backgroundColor: p.sunk, overflow: 'hidden',
    borderTopRightRadius: CAR_ROW_RADIUS, borderBottomRightRadius: CAR_ROW_RADIUS,
  },
  carUnknown: { color: p.dim, fontSize: 26, fontWeight: '700' },
  carCopy: { flex: 1, minWidth: 0, gap: 2 },
  carDate: { color: p.muted, fontSize: 12, fontWeight: '600' },
  carTitle: { color: p.ink, fontSize: 15, fontWeight: '600' },
  carEnd: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  // Inverted: the body copy's grey under the ground below the page.
  playNow: { height: 28, paddingHorizontal: 12, borderRadius: 8, justifyContent: 'center', backgroundColor: p.inkSoft },
  playNowText: { color: p.sunk, fontSize: 12.5, fontWeight: '700' },
}));
