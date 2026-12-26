import React, { useEffect } from 'react';
import { Image as ExpoImage } from 'expo-image';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowRight } from 'lucide-react-native';
import { Text } from '../../theme/Text';
import { Image } from '../ui/AppImage';
import { makeStyles } from 'gandini';
import { withAlpha } from '../../theme/colors';
import { DAILY_GAMES, dayLabel, HARD_ACCENT, HARD_GROUND, HARD_GROUND_LIGHT } from './game';
import { imageUrl } from '../../utils/image';
import { useGetCarGameTodayQuery, useGetAuctionGameTodayQuery, useGetHardGameTodayQuery } from '../../api/apiService';
import { colors as palette } from '../../constants/colors';
import { COMMON_RADIUS, COLOR_BLACK, COLOR_WHITE, PILL_RADIUS } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';
import type { DailyGameKind } from '../../types/games';

/** How blurred today's photos are on the tiles — enough that neither answer shows through. */
const TODAY_BLUR = 22;

/** A stacked row's height — and its picture's side. */
const ROW_H = 96;

/**
 * Each game's tile, by game — drawn in DAILY_GAMES' order. The bundled
 * picture stands in for today's photo; the hard car shares the car's.
 */
const TILES: Record<DailyGameKind, { label: string; blurb: string; image: number; hot?: boolean }> = {
  car: { label: 'Guess the Car', blurb: '5 guesses to get the make and model', image: require('../../../assets/games/guess-the-car.jpg') },
  auction: { label: 'Guess the Auction', blurb: 'Guess the auction result, ranked by closest', image: require('../../../assets/games/guess-the-auction.jpg') },
  // Hot: its own ember colours and a pepper, so it reads as the hard one.
  hard: { label: '🌶️ Guess the Car Hard', blurb: 'Make, model, generation and year — 5 guesses', image: require('../../../assets/games/guess-the-car.jpg'), hot: true },
};

/** "Tue, Nov 17" — the day these games are for, or today's date before they've loaded. */
const todayPill = (date?: string) => (date
  ? dayLabel(date, 'EEE, MMM d')
  : new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }));

/**
 * Today's Daily Games as tiles, twice as wide as tall, side by side —
 * PRO › Home's lead and PRO › Games. Over them, `title` (if any) and the
 * day's date as a pill; on a tile, "New" until you've played it. Each opens
 * that game's screen (DailyGameScreen), where its Past Games and Leaderboard
 * are.
 */
export default function DailyGameTiles({ title, titleNode, stacked = false, except, replace = false }: {
  title?: string;
  /**
   * One above the other, each the full width, with a line on each and an
   * arrow — the Daily Games page and PRO › Home. Side by side otherwise.
   */
  stacked?: boolean;
  /** Drawn in the title's place — the Pro screen's red heading. */
  titleNode?: React.ReactNode;
  /** Leave this game out — under a finished game, the rows to the other two. */
  except?: DailyGameKind;
  /**
   * Open a game in this screen's place rather than over it — from a game's
   * own screen, so back still goes where it came from.
   */
  replace?: boolean;
}) {
  const styles = useStyles();
  const navigation = useNavigation<any>();
  // The games' own today — shared with their screens and the status hooks.
  const car = useGetCarGameTodayQuery().data;
  const auction = useGetAuctionGameTodayQuery().data;
  const hard = useGetHardGameTodayQuery().data;
  const today: Record<DailyGameKind, { puzzle: unknown; play: { status: string } | null } | undefined> = { car, auction, hard };
  const date = car?.puzzle?.play_date ?? auction?.puzzle?.play_date ?? hard?.puzzle?.play_date;
  // Today's own photos — the cars' and the auction's cover — heavily blurred,
  // so they set the scene without giving any answer away. The bundled
  // pictures stand in until they load, or on a day with no game.
  const todayPictures: Record<DailyGameKind, string | null> = {
    car: car?.puzzle?.image ? imageUrl(car.puzzle.image, 'medium') : null,
    auction: auction?.puzzle?.images?.[0] ? imageUrl(auction.puzzle.images[0], 'medium') : null,
    hard: hard?.puzzle?.image ? imageUrl(hard.puzzle.image, 'medium') : null,
  };
  // The car games draw their photo from a much bigger copy (ZoomedPuzzleImage).
  // Fetched while the tile's in front of you, so it's there when it's opened.
  const toFetch = [car, hard].map((g) => (g?.puzzle?.image && (!g.play || g.play.status === 'playing') ? imageUrl(g.puzzle.image, 'zoom') : null)).filter(Boolean).join('\n');
  useEffect(() => { if (toFetch) ExpoImage.prefetch(toFetch.split('\n'), 'disk').catch(() => {}); }, [toFetch]);
  const open = (game: DailyGameKind) => (replace
    ? navigation.replace('DailyGame', { game })
    : navigation.navigate('DailyGame', { game }));
  const pictureOf = (g: DailyGameKind) => (todayPictures[g] ? { uri: todayPictures[g]! } : null);
  // Once you've finished today's game the answer's no secret: its photo shows clear.
  const blurOf = (g: DailyGameKind) => {
    const status = today[g]?.play?.status;
    return todayPictures[g] && status && status !== 'playing' ? undefined : TODAY_BLUR;
  };

  return (
    <View style={styles.wrap}>
      {/* Stacked goes without the date — the countdown under the tiles says
          which day it is — and without the row at all when there's no title
          (the Daily Games page). PRO › Home keeps its heading. */}
      {stacked && !(titleNode || title) ? null : (
        <View style={styles.head}>
          {titleNode ?? (title ? <Text style={styles.title} numberOfLines={1}>{title}</Text> : null)}
          {stacked ? null : (
            <View style={styles.datePill}>
              <Text style={styles.dateText}>{todayPill(date)}</Text>
            </View>
          )}
        </View>
      )}

      <View style={stacked ? styles.stack : styles.grid}>
        {DAILY_GAMES.filter((g) => g.value !== except).map(({ value: game }) => {
          const t = TILES[game];
          // Today's game, and you've not made a move in it yet.
          const isNew = !!today[game]?.puzzle && !today[game]?.play;
          return (
            stacked ? (
              // A row: the picture as a blurred square on the left (flush,
              // its other corners rounded), then the title and line, then the arrow.
              <TouchableOpacity
                key={t.label}
                style={[styles.row, t.hot && styles.rowHot]}
                onPress={() => open(game)}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel={isNew ? `${t.label}, new` : t.label}
              >
                <View style={styles.square}>
                  <Image source={pictureOf(game) ?? t.image} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={blurOf(game)} />
                  {isNew ? (
                    <View style={[styles.newBadge, styles.newBadgeStacked]}>
                      <Text style={[styles.newText, styles.newTextStacked]}>NEW</Text>
                    </View>
                  ) : null}
                </View>
                <View style={styles.stackedWords}>
                  <Text style={[styles.label, styles.labelStacked, styles.labelOnCard, t.hot && styles.labelHot]} numberOfLines={1}>{t.label}</Text>
                  <Text style={styles.blurb} numberOfLines={2}>{t.blurb}</Text>
                </View>
                <ArrowRight size={22} color={t.hot ? HARD_ACCENT : styles.labelOnCard.color} strokeWidth={2.4} />
              </TouchableOpacity>
            ) : (
            <TouchableOpacity
              key={t.label}
              style={[styles.tile, t.hot && styles.tileHot]}
              onPress={() => open(game)}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={isNew ? `${t.label}, new` : t.label}
            >
              <Image source={pictureOf(game) ?? t.image} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={blurOf(game)} />
              {/* Clear at the top, darkening down to the title. */}
              <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.75)']} locations={[0.35, 1]} style={StyleSheet.absoluteFill} />
              {isNew ? (
                <View style={styles.newBadge}>
                  <Text style={styles.newText}>NEW</Text>
                </View>
              ) : null}
              <Text style={[styles.label, t.hot && styles.labelHot]} numberOfLines={2}>{t.label}</Text>
            </TouchableOpacity>
            )
          );
        })}
      </View>
    </View>
  );
}

const useStyles = makeStyles((p) => StyleSheet.create({
  wrap: { gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  // The home shelves' heading (PostStrip's title), so Daily Games reads as one of them.
  title: { flexShrink: 1, color: p.ink, fontSize: 17, fontFamily: FONT_INTER.semibold },
  // The home feed's Played Today date pill.
  datePill: {
    height: 26, paddingHorizontal: 10, borderRadius: PILL_RADIUS, borderWidth: 1,
    borderColor: withAlpha(p.ink, 0.2), backgroundColor: withAlpha(p.ink, 0.06),
    alignItems: 'center', justifyContent: 'center',
  },
  dateText: { color: p.ink, fontSize: 12.5, lineHeight: 16, fontFamily: FONT_INTER.bold },
  grid: { flexDirection: 'row', gap: 10 },
  stack: { gap: 10 },
  tile: {
    flex: 1, aspectRatio: 2, borderRadius: COMMON_RADIUS, overflow: 'hidden',
    backgroundColor: p.card, justifyContent: 'flex-end',
  },
  // Stacked: a full-width row, the picture a square at its left.
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 14, height: ROW_H, paddingRight: 16,
    borderRadius: COMMON_RADIUS, overflow: 'hidden', backgroundColor: p.card,
  },
  // Guess the Car Hard: an ember ground.
  rowHot: { backgroundColor: p.name === 'light' ? HARD_GROUND_LIGHT : HARD_GROUND },
  tileHot: { borderWidth: 1.5, borderColor: HARD_ACCENT },
  labelHot: { color: HARD_ACCENT },
  // Flush left (the row's corners round it there); its own right corners match the row's.
  square: {
    width: ROW_H, height: ROW_H, overflow: 'hidden', backgroundColor: p.sunk,
    borderTopRightRadius: COMMON_RADIUS, borderBottomRightRadius: COMMON_RADIUS,
  },
  // Top left, in the Pro red.
  newBadge: {
    position: 'absolute', top: 8, left: 8,
    paddingHorizontal: 7, paddingVertical: 2.5, borderRadius: PILL_RADIUS, backgroundColor: palette.pro,
  },
  newText: { color: COLOR_BLACK, fontSize: 10, fontFamily: FONT_INTER.extrabold, letterSpacing: 0.6 },
  // The Daily Games page: black with white lettering.
  newBadgeStacked: { top: 10, left: 12, backgroundColor: COLOR_BLACK },
  newTextStacked: { color: COLOR_WHITE },
  label: { color: COLOR_WHITE, fontSize: 15, fontFamily: FONT_INTER.bold, paddingHorizontal: 10, paddingBottom: 9 },
  labelStacked: { fontSize: 19, paddingHorizontal: 0, paddingBottom: 0 },
  // The stacked row's words sit on the card, not on a photo.
  labelOnCard: { color: p.ink },
  stackedWords: { flex: 1, minWidth: 0, gap: 2 },
  blurb: { color: withAlpha(p.ink, 0.8), fontSize: 12.5, fontFamily: FONT_INTER.medium },
}));
