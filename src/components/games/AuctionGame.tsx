import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, FlatList, StyleSheet, Alert, Linking, Keyboard, TouchableOpacity } from 'react-native';
import RefreshControl from '../ui/RefreshControl';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { ArrowUpRight, CalendarDays } from 'lucide-react-native';
import { COLOR_WHITE, makeStyles, usePalette } from 'gandini';
import { Text, TextInput } from '../../theme/Text';
import FormScrollView, { KEYBOARD_GAP } from '../../keyboard/FormScrollView';
import Button from '../ui/Button';
import { useBrandColor } from '../../hooks/useBrandColor';
import { usePlayAuctionGameMutation } from '../../api/apiService';
import { imageUrl } from '../../utils/image';
import { usePagerWidth } from '../../hooks/usePagerWidth';
import type { AuctionPlay, AuctionPuzzle } from '../../types/games';
import Stopwatch, { useStopwatchStart } from './Stopwatch';
import Bullseye from './Bullseye';
import Odometer, { milesIn } from './Odometer';
import Countdown from './Countdown';
import {
  GAME_GUTTER as GUTTER, HIT, RECORD_LINE, RECORD_RADIUS, dayLabel, formatPrice,
} from './game';
import { useGameSide } from './useGameSide';

const SOURCE_NAMES: Record<AuctionPuzzle['source'], string | null> = {
  bat: 'Bring a Trailer',
  carsandbids: 'Cars & Bids',
  other: null,
};

/** The space between the pieces of the page. */
const CONTENT_GAP = 14;

/** The result card's padding — the target's strip reaches back out through it, edge to edge. */
const RESULT_PAD = 16;

/** The pinned footer's height above the safe area: the field-and-button row and its padding. */
const FOOTER_H = 12 + 46 + 4;

/**
 * The listing's photos (up to four, its main image first), edge to edge, a swipe apiece — with a
 * dot for each so you know there's more. The rest load behind the cover, so
 * a swipe never lands on a blank. `onReady` once the cover is on screen
 * (or has failed to load).
 */
function Photos({ images, onReady, resetsAt }: { images: string[]; onReady: () => void; resetsAt?: string | null }) {
  const p = usePalette();
  const styles = useStyles();
  const [at, setAt] = useState(0);
  const listRef = useRef<FlatList>(null);
  // Edge to edge: a page is the strip's own width, 3:2.
  const pager = usePagerWidth({ ref: listRef, index: at });
  const photoW = pager.width;
  const photoH = Math.round(photoW * (2 / 3));
  useEffect(() => {
    const rest = images.slice(1).map((img) => imageUrl(img)).filter((u): u is string => !!u);
    if (rest.length) Image.prefetch(rest).catch(() => {});
  }, [images]);
  return (
    <View style={styles.photos}>
      <FlatList
        ref={listRef}
        onLayout={pager.onLayout}
        data={images}
        keyExtractor={(img, i) => `${i}:${img}`}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setAt(pager.pageOf(e))}
        renderItem={({ item, index }) => (
          <Image
            source={{ uri: imageUrl(item) ?? undefined }}
            style={{ width: photoW, height: photoH, backgroundColor: p.sunk }}
            contentFit="cover"
            transition={150}
            onLoad={index === 0 ? onReady : undefined}
            onError={index === 0 ? onReady : undefined}
            accessibilityIgnoresInvertColors
          />
        )}
      />
      {/* Once it's over, the countdown to the next auction in the corner — as the car's. */}
      {resetsAt ? (
        <View style={styles.resetsPill} pointerEvents="none">
          <Countdown nextAt={resetsAt} small onPhoto />
        </View>
      ) : null}
      {images.length > 1 ? (
        <View style={styles.photoDots} pointerEvents="none" accessibilityLabel={`Photo ${at + 1} of ${images.length}`}>
          {images.map((img, i) => (
            <View key={`${i}:${img}`} style={[styles.photoDot, i === at && styles.photoDotOn]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Digits only, grouped as they're typed: "210000" → "210,000". */
const groupDigits = (raw: string) => {
  const digits = raw.replace(/\D/g, '').replace(/^0+/, '').slice(0, 10);
  return digits ? Number(digits).toLocaleString('en-US') : '';
};

/**
 * How close it came, after: your guess and how far over or under it was, as
 * two pills, then where it landed on a target (Bullseye). No grade or word
 * for it — the target shows how close.
 */
function Result({ play }: { play: AuctionPlay }) {
  const styles = useStyles();
  const answer = play.answer;
  const off = play.off_pct ?? null;
  return (
    <View style={styles.result}>
      <View style={styles.resultPills}>
        <View style={styles.resultPill}><Text style={styles.resultPillText}>{`You guessed ${formatPrice(play.guess)}`}</Text></View>
        {off != null ? (
          <View style={styles.resultPill}>
            <Text style={styles.resultPillText}>
              {off === 0 ? 'Right on the price' : `${Math.abs(off)}% ${off < 0 ? 'under' : 'over'}`}
            </Text>
          </View>
        ) : null}
      </View>
      {answer?.price ? <Bullseye guess={play.guess} price={answer.price} sold={answer.sold !== false} bleed={RESULT_PAD} /> : null}
    </View>
  );
}

/**
 * The day's auction, played: the listing's photos, its title and facts and
 * the day it ended, the price pixelated out, and a field pinned to the bottom
 * for your guess. One guess — then the price, how close you came, and a link
 * to the listing.
 *
 * Today's and a past day's from the log are the same game.
 */
export default function AuctionGame({
  puzzle, play, onStale, above, below, resetsAt, refreshing, onRefresh, timed = false, children, doneFooter, afterResult, topPad = 0,
}: {
  puzzle: AuctionPuzzle;
  play: AuctionPlay | null;
  onStale: () => void;
  above?: React.ReactNode;
  /** After the game — on a guessed one, under the rule and over the record (the car's order). */
  below?: React.ReactNode;
  /** When the next auction comes — a pill on the photo once this one's guessed. */
  resetsAt?: string | null;
  refreshing: boolean;
  onRefresh: () => void;
  timed?: boolean;
  children?: React.ReactNode;
  doneFooter?: React.ReactNode;
  /** Right under the result once it's guessed — today's share button and the other games. */
  afterResult?: React.ReactNode;
  /** Room at the top for a header floating over the scroll — it scrolls up under it. */
  topPad?: number;
}) {
  const p = usePalette();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const brand = useBrandColor();
  const [send, { isLoading }] = usePlayAuctionGameMutation();
  const [text, setText] = useState('');
  const guessed = !!play;
  const overOnArrival = useRef(guessed).current;
  const scrollRef = useRef<any>(null);
  // A guess made here: the keyboard goes, and the page runs down to the
  // result once the photo has made way for it.
  useEffect(() => {
    if (!guessed || overOnArrival) return;
    Keyboard.dismiss();
    const t = setTimeout(() => scrollRef.current?.scrollToEnd?.({ animated: true }), 250);
    return () => clearTimeout(t);
  }, [guessed, overOnArrival]);
  // The clock waits for the cover photo, so a slow connection costs no time.
  // A listing with no photos has nothing to wait for.
  const [photoShown, setPhotoShown] = useState(puzzle.images.length === 0);
  const onPhotoReady = useCallback(() => setPhotoShown(true), []);
  // Until the guess is in, every visit starts at 0:00 again, like the car
  // before its first guess.
  const clockStart = useStopwatchStart(`auction_${puzzle.play_date}`, timed && photoShown && !overOnArrival, true);
  // Nothing's pinned now — the guess is in the page.
  const footerH = 0;
  const side = useGameSide();
  const value = Number(text.replace(/\D/g, ''));

  const submit = async () => {
    if (!value) return;
    const elapsed = timed && clockStart != null ? Date.now() - clockStart : undefined;
    try {
      const next = (await send({ play_date: puzzle.play_date, guess: value, elapsed_ms: elapsed }).unwrap()).play;
      Haptics.notificationAsync(next.score >= 75
        ? Haptics.NotificationFeedbackType.Success
        : Haptics.NotificationFeedbackType.Warning).catch(() => {});
    } catch (err: any) {
      Alert.alert('Error', err?.data?.error || "That guess didn't go through. Please try again.");
      onStale();
    }
  };

  const source = SOURCE_NAMES[puzzle.source] ?? null;
  // Where it was and who sold it aren't part of the game.
  const facts = puzzle.facts.filter((f) => !/^(location|seller)$/i.test(f.label ?? ''));
  const labelled = facts.filter((f) => f.label);
  const lines = facts.filter((f) => !f.label);
  // The mileage, on an odometer: a "Mileage" fact, else the first line that reads as miles.
  const mileageFact = labelled.find((f) => /mile|odometer/i.test(f.label ?? '') && milesIn(f.value, true) != null);
  const mileageLine = mileageFact ? undefined : lines.find((f) => milesIn(f.value) != null);
  const odometerFact = mileageFact ?? mileageLine;
  const odometerMiles = mileageFact ? milesIn(mileageFact.value, true) : mileageLine ? milesIn(mileageLine.value) : null;
  const url = play?.answer?.url;

  return (
    <View style={styles.screen}>
      <FormScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.content, { paddingTop: topPad, paddingBottom: insets.bottom + footerH + 16 }, side ? { paddingHorizontal: GUTTER + side } : null]}
        scrollIndicatorInsets={{ top: topPad }}
        bottomOffset={KEYBOARD_GAP + footerH}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} progressViewOffset={topPad} />}
      >
        {/* Right on top of the photos: the content's gap taken back. */}
        {above ? <View style={{ marginBottom: -CONTENT_GAP }}>{above}</View> : null}
        {/* The photos stay once it's guessed, as the car's does — the countdown on them. */}
        {puzzle.images.length ? (
          <Photos images={puzzle.images} onReady={onPhotoReady} resetsAt={guessed ? resetsAt : null} />
        ) : null}

        <View style={styles.heading}>
          <View style={styles.titleRow}>
            <View style={styles.titleCopy}>
              <Text style={styles.title}>{puzzle.title}</Text>
              {puzzle.subtitle ? <Text style={styles.subtitle}>{puzzle.subtitle}</Text> : null}
            </View>
          </View>
          <View style={styles.metaRow}>
            {puzzle.ended_on ? (
              <View style={styles.metaPill}>
                <CalendarDays size={13} color={p.inkSoft} />
                <Text style={styles.metaText}>{`Ended ${dayLabel(puzzle.ended_on, 'MMM d, yyyy')}`}</Text>
              </View>
            ) : null}
            {source ? <View style={styles.metaPill}><Text style={styles.metaText}>{source}</Text></View> : null}
            {puzzle.sold === false ? (
              <View style={styles.metaPill}><Text style={styles.metaText}>Reserve not met</Text></View>
            ) : puzzle.sold ? (
              <View style={styles.metaPill}><Text style={styles.metaText}>Sold</Text></View>
            ) : null}
            {timed && !guessed ? <View style={styles.clock}><Stopwatch start={clockStart} /></View> : null}
          </View>
        </View>

        {/* What it went for: a small pill saying which ("Sold for", or "Bid to"
            when the reserve wasn't met) over the price, full width — on green
            once it's out, grey over the hidden blocks until then. */}
        {/* Your guess, over the price it's for — in the page, not pinned. */}
        {!guessed ? (
          <View style={styles.guessRow}>
            <View style={[styles.field, text ? { borderColor: brand } : null]}>
              <Text style={styles.dollar}>$</Text>
              <TextInput
                value={text}
                onChangeText={(t) => setText(groupDigits(t))}
                keyboardType="number-pad"
                returnKeyType="done"
                onSubmitEditing={submit}
                style={styles.input}
                maxLength={13}
                accessibilityLabel="Your price guess, in dollars"
              />
            </View>
            <View style={styles.buttonCol}>
              <Button label="Guess" variant="light" size="full" onPress={submit} disabled={!value} loading={isLoading} />
            </View>
          </View>
        ) : null}

        {/* What it went for — only once it's guessed: before, there's no price to show. */}
        {guessed ? (
        <View style={[styles.priceCard, styles.priceCardOut]}>
          <View style={styles.priceTop}>
            <View style={[styles.pricePill, styles.pricePillOut]}>
              <Text style={[styles.pricePillText, styles.priceInk]}>
                {play.answer?.sold === false ? 'Bid to' : 'Sold for'}
              </Text>
            </View>
            {/* The listing, once it can't give the price away. */}
            {url ? (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => Linking.openURL(url).catch(() => {})}
                style={styles.view}
                hitSlop={8}
                accessibilityRole="link"
                accessibilityLabel={`View the auction${source ? ` on ${source}` : ''}`}
              >
                <Text style={styles.viewText}>View</Text>
                <ArrowUpRight size={13} color="#000000" strokeWidth={2.4} />
              </TouchableOpacity>
            ) : null}
          </View>
          <Text style={styles.price} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            {formatPrice(play.answer?.price)}
          </Text>
        </View>
        ) : null}

        {guessed ? <Result play={play} /> : null}
        {guessed && afterResult ? afterResult : null}


        {/* Once guessed: a rule, the links (`below`), then the record — the car's order. */}
        {guessed ? (
          <>
            <View style={styles.rule} />
            {below}
            {children ? <View style={styles.finished}>{children}</View> : null}
          </>
        ) : null}

        {/* The listing's specs are clues — gone once the guess is in. */}
        {!guessed && (labelled.length || lines.length) ? (
          <View style={styles.facts}>
            {/* The mileage on its own, as the dial, top left — out of the list below it. */}
            {odometerMiles != null ? <View style={styles.odo}><Odometer miles={odometerMiles} /></View> : null}
            {labelled.filter((f) => f !== odometerFact).map((f, i) => (
              <View key={`l${i}`} style={styles.factRow}>
                <Text style={styles.factLabel}>{f.label}</Text>
                <Text style={styles.factValue}>{f.value}</Text>
              </View>
            ))}
            {lines.filter((f) => f !== odometerFact || odometerMiles == null).map((f, i) => (
              <View key={`v${i}`} style={styles.lineRow}>
                <View style={styles.dot} />
                <Text style={styles.lineText}>{f.value}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {!guessed ? below : null}
        {/* Anything else for a finished game, at the end of the scroll. */}
        {guessed && doneFooter ? <View style={styles.doneFooter}>{doneFooter}</View> : null}
      </FormScrollView>

    </View>
  );
}

const useStyles = makeStyles((p) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: p.page },
  content: { paddingHorizontal: GUTTER, gap: CONTENT_GAP },
  // Edge to edge, lined top and bottom — the car's photo frame.
  photos: {
    marginHorizontal: -GUTTER, borderColor: p.edge,
    borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  resetsPill: {
    position: 'absolute', right: 10, bottom: 10,
    height: 26, paddingHorizontal: 10, borderRadius: 999,
    justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.7)',
  },
  // A dark grey line, edge to edge like the photo — between the game and the record.
  rule: { height: 1, marginHorizontal: -GUTTER, backgroundColor: p.fieldEdge },
  photoDots: {
    position: 'absolute', alignSelf: 'center', bottom: 10, flexDirection: 'row', gap: 6,
    paddingHorizontal: 8, height: 18, borderRadius: 9, alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.45)',
  },
  photoDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.45)' },
  photoDotOn: { backgroundColor: COLOR_WHITE },
  heading: { gap: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  titleCopy: { flex: 1, minWidth: 0, gap: 4 },
  title: { color: p.ink, fontSize: 18, lineHeight: 23, fontWeight: '800', letterSpacing: -0.2 },
  subtitle: { color: p.muted, fontSize: 14, lineHeight: 19 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 2 },
  // Sharing the row's width between them, centred.
  metaPill: {
    flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, height: 26, paddingHorizontal: 10,
    borderRadius: 13, backgroundColor: p.card,
  },
  metaText: { color: p.inkSoft, fontSize: 12, fontWeight: '600' },
  clock: { flexShrink: 0 },
  // Black, white lettering, until the price is out (then green).
  priceCard: {
    alignItems: 'stretch', gap: 10,
    backgroundColor: '#000000', borderRadius: RECORD_RADIUS, paddingHorizontal: 16, paddingVertical: 14,
    borderWidth: 1, borderColor: 'transparent',
  },
  // Out: the result bar's green, its edge too.
  priceCardOut: { backgroundColor: HIT, borderColor: RECORD_LINE },
  priceTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  // Small, on the green: black at 15%, like the label opposite.
  view: {
    flexDirection: 'row', alignItems: 'center', gap: 3, height: 22, paddingLeft: 9, paddingRight: 7,
    borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.15)',
  },
  viewText: { color: '#000000', fontSize: 12, fontWeight: '700' },
  pricePill: { alignSelf: 'flex-start', height: 22, paddingHorizontal: 9, borderRadius: 11, justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.15)' },
  pricePillOut: { backgroundColor: 'rgba(0,0,0,0.15)' },
  pricePillText: { color: COLOR_WHITE, fontSize: 12, fontWeight: '700' },
  priceInk: { color: '#000000' },
  // The width of the card, as large as it'll go.
  price: { color: '#000000', fontSize: 44, lineHeight: 50, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -0.5 },
  // A shade lighter than the screen: a card.
  result: { backgroundColor: p.card, borderRadius: RECORD_RADIUS, padding: RESULT_PAD, gap: 10, overflow: 'hidden' },
  resultPills: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  resultPill: { height: 26, paddingHorizontal: 10, borderRadius: 13, justifyContent: 'center', backgroundColor: p.line },
  resultPillText: { color: p.inkSoft, fontSize: 12.5, fontWeight: '700', fontVariant: ['tabular-nums'] },
  offLine: { color: p.inkSoft, fontSize: 13, fontWeight: '600' },
  // The lighter grey of the result card.
  facts: { backgroundColor: p.card, borderRadius: RECORD_RADIUS, padding: 14, gap: 10 },
  odo: { alignSelf: 'flex-start', marginBottom: 2 },
  guessRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  factRow: { flexDirection: 'row', gap: 12 },
  factLabel: { width: 84, color: p.muted, fontSize: 13, fontWeight: '600' },
  factValue: { flex: 1, color: p.ink, fontSize: 14 },
  lineRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: p.dim, marginTop: 8 },
  lineText: { flex: 1, color: p.inkSoft, fontSize: 14, lineHeight: 20 },
  link: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 40,
    borderRadius: RECORD_RADIUS, borderWidth: StyleSheet.hairlineWidth, borderColor: p.dim,
  },
  linkText: { color: p.ink, fontSize: 14, fontWeight: '500' },
  pressed: { opacity: 0.7 },
  finished: { gap: 16 },
  footerWrap: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  footer: { paddingHorizontal: GUTTER, paddingTop: 12, backgroundColor: p.page },
  // The price and its button side by side.
  guessFooter: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  doneFooter: { gap: 10, paddingTop: 4 },
  field: {
    flex: 1, flexDirection: 'row', alignItems: 'center', height: 46, borderRadius: 23, paddingHorizontal: 16,
    // Sunk (black on dark), edged in a line — the brand colour once there's a figure in it.
    backgroundColor: p.sunk, borderWidth: 1.5, borderColor: p.line,
  },
  dollar: { color: p.muted, fontSize: 18, fontWeight: '700', marginRight: 4 },
  input: { flex: 1, color: p.ink, fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'], paddingVertical: 0 },
  buttonCol: { width: 110 },
}));
