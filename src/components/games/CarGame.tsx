import React, { useCallback, useRef, useState } from 'react';
import { View, StyleSheet, Alert, Linking, TouchableOpacity } from 'react-native';
import RefreshControl from '../ui/RefreshControl';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardStickyView } from 'react-native-keyboard-controller';
import { useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { ArrowUpRight, Timer } from 'lucide-react-native';
import { Text } from '../../theme/Text';
import FormScrollView, { KEYBOARD_GAP } from '../../keyboard/FormScrollView';
import { Button as GButton, useLayout, makeStyles, usePalette } from 'gandini';
import { useIsPro } from '../../hooks/useBrandColor';
import Avatar from '../ui/Avatar';
import { useBrandColor, useBrandTextColor } from '../../hooks/useBrandColor';
import { useGuessCarGameMutation, useRevealCarGameHintMutation } from '../../api/apiService';
import { COLOR_BLACK, COLOR_WHITE, COMMON_RADIUS } from '../../constants/config';
import {
  MAX_ATTEMPTS, SKIP_PENALTY_MS, type CarCredit, type CarMode, type CarPhotoCredit, type CarPlay, type CarPuzzle, type CarStatus,
} from '../../types/games';
import ZoomedPuzzleImage from './ZoomedPuzzleImage';
import GuessForm, { AttemptBar } from './GuessForm';
import { GuessTable } from './GuessRow';
import Stopwatch, { useStopwatchStart } from './Stopwatch';
import Countdown from './Countdown';
import {
  GAME_GUTTER, HIT, MISS, RECORD_LINE, RECORD_RADIUS,
  answerLabel, blurForAttempts, formatElapsed, pixelatedImage, scatterFocus, scatterZoom, zoomForAttempts,
} from './game';
import { useGameSide } from './useGameSide';

/**
 * What the shell (GuessGame) reads off a play — the car's and the hard car's
 * alike. The guesses themselves are the game's own (its table and form).
 */
export interface GuessGamePlay {
  status: CarStatus;
  attempts: number;
  mode?: CarMode;
  hint_used?: boolean;
  hint?: string | null;
  time_ms?: number | null;
  /** Only once it's over — `answer` here is only its presence and the photo's credit; the words come apart. */
  answer?: { photo_credit?: CarPhotoCredit };
}

/** The pinned footer's height above the safe area: the button and its padding. */
const FOOTER_H = 12 + 46 + 4;

/** How a win is called by how long it took — 1–2 guesses need no words. */
function winLine(attempts: number): string {
  if (attempts <= 2) return '';
  if (attempts < MAX_ATTEMPTS) return 'Got it —';
  return 'Barely got it —';
}

/**
 * The photo, edge to edge — zooming out to the whole car once it's over
 * (how it went is the ResultBar under it). Once it's over, `resetsAt` puts
 * the countdown to the next car in its bottom-right corner.
 */
function PuzzleCard({ puzzle, play, mode, resetsAt, onReady }: {
  puzzle: CarPuzzle;
  play: GuessGamePlay | null;
  mode: CarMode;
  resetsAt?: string | null;
  onReady?: () => void;
}) {
  const styles = useStyles();
  const status = play?.status ?? 'playing';
  const finished = status !== 'playing';
  const attempts = play?.attempts ?? 0;
  // Zoom pulls back each miss. The other modes come only from a game begun
  // in Car Spotter: blur sharpens, scattered jumps about, pixelated refines.
  const scattered = mode === 'scattered';
  const focus = scattered
    ? scatterFocus(puzzle.internal_id, attempts, { x: puzzle.focus_x, y: puzzle.focus_y })
    : { x: puzzle.focus_x, y: puzzle.focus_y };
  const pixelated = !finished && mode === 'pixelated';
  const scale = finished || mode === 'blur' || mode === 'pixelated' ? 1
    : scattered ? scatterZoom(puzzle.zoom, attempts)
    : zoomForAttempts(puzzle.zoom, attempts);
  const blur = !finished && mode === 'blur' ? blurForAttempts(attempts) : 0;
  const { height: screenHeight } = useLayout();

  return (
    <View style={styles.frame}>
      <ZoomedPuzzleImage
        image={pixelated ? pixelatedImage(puzzle.internal_id, attempts) : puzzle.image}
        focusX={focus.x}
        focusY={focus.y}
        scale={scale}
        cut={mode}
        blurRadius={blur}
        duration={finished ? 900 : scattered ? 250 : 600}
        // Never less than 30% of the screen, so a wide photo is cropped rather than a strip.
        style={{ minHeight: Math.round(screenHeight * 0.3) }}
        onReady={onReady}
      />
      {finished && resetsAt ? (
        <View style={styles.resetsPill} pointerEvents="none">
          <Countdown nextAt={resetsAt} small onPhoto />
        </View>
      ) : null}
    </View>
  );
}

/**
 * How it went, under the photo and over the guesses: the answer on green for
 * a win or red for a miss, with the guess count and time beside it. Squared
 * off like the guess table, so the two read as one record.
 */
function ResultBar({ play, answer, timeMs }: { play: GuessGamePlay; answer: string; timeMs?: number | null }) {
  const styles = useStyles();
  if (play.status === 'playing' || !play.answer) return null;
  const won = play.status === 'won';
  const attempts = play.attempts ?? 0;
  return (
    // The guess table's greens and reds, corner and edge, so the two read as one record.
    <View style={[styles.banner, { backgroundColor: won ? HIT : MISS }]}>
      <View style={styles.bannerCopy}>
        <Text style={styles.bannerTitle}>
          {won
            ? [winLine(attempts), answer].filter(Boolean).join(' ')
            : `The answer was ${answer}`}
        </Text>
      </View>
      {won ? (
        <View style={styles.timePill} accessibilityLabel={`In ${attempts} of ${MAX_ATTEMPTS} guesses`}>
          <Text style={styles.timeText}>{attempts}/{MAX_ATTEMPTS}</Text>
        </View>
      ) : null}
      {timeMs ? (
        <View style={styles.timePill} accessibilityLabel={`Time ${formatElapsed(timeMs)}`}>
          <Timer size={13} color={COLOR_WHITE} />
          <Text style={styles.timeText}>{formatElapsed(timeMs)}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** A Commons or Unsplash photographer's credit, which their licences ask for. */
function PhotoCredit({ credit }: { credit: CarPhotoCredit }) {
  const styles = useStyles();
  const text = ['Photo', credit.author ? `by ${credit.author}` : null].filter(Boolean).join(' ')
    + ` · ${[credit.license, credit.source].filter(Boolean).join(' · ')}`;
  return (
    <Text
      style={styles.photoCredit}
      numberOfLines={2}
      onPress={credit.url ? () => Linking.openURL(credit.url!).catch(() => {}) : undefined}
      accessibilityRole={credit.url ? 'link' : 'text'}
    >
      {text}
    </Text>
  );
}

/**
 * After the reveal, whose car it was: "This is @jess's 1991 NSX" — a member's
 * garage car. Their face opens their profile; View Car opens the build.
 */
function MemberCredit({ credit, car }: { credit: CarCredit; car: string }) {
  const styles = useStyles();
  const navigation = useNavigation<any>();
  const brand = useBrandColor();
  const brandText = useBrandTextColor();
  const { user } = credit;
  return (
    <View style={styles.credit}>
      <TouchableOpacity activeOpacity={0.7}
        onPress={() => navigation.navigate('UserDetail', { userId: user.user_id, username: user.username })}
        style={[styles.creditWho]}
        accessibilityRole="button"
        accessibilityLabel={`@${user.username}'s profile`}
      >
        <Avatar user={user} size={40} />
        <Text style={styles.creditLine} numberOfLines={2}>
          This is <Text style={styles.creditHandle}>@{user.username}</Text>{car ? `'s ${car}` : "'s car"}
        </Text>
      </TouchableOpacity>
      {credit.garage_car_id ? (
        <TouchableOpacity activeOpacity={0.7}
          onPress={() => navigation.navigate('CarDetail', { carId: credit.garage_car_id })}
          style={[styles.viewCar, { backgroundColor: brand }]}
          accessibilityRole="button"
        >
          <Text style={[styles.viewCarText, { color: brandText }]}>View Car</Text>
          <ArrowUpRight size={13} color={brandText} strokeWidth={2.4} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

/** The used hint mid-game, over the buttons — `width` is the pair's, so a long hint wraps inside it. */
function HintLine({ hint, width }: { hint: string; width: number | null }) {
  const styles = useStyles();
  return (
    <View style={[styles.hintLine, width ? { width } : null]}>
      <View style={styles.hintPill}>
        <Text style={styles.hintLineText}>{hint}</Text>
      </View>
    </View>
  );
}

/**
 * Asking for the hint, beside the guess button. It asks first, because using
 * it is on the record: the result says so, and it loses a tie.
 */
function HintButton({ busy, used, onUse }: { busy: boolean; used: boolean; onUse: () => void }) {
  const confirm = () => Alert.alert(
    'Use a hint?',
    'It’s one-time — once it’s shown, that’s your hint for this car. Your result will show that you used it, and anyone with the same score who didn’t will rank ahead of you.',
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Show hint', onPress: onUse },
    ],
  );
  // gandini's outlined button; once used it stays, spent — the hint's over it now.
  return <GButton label="Hint" icon="lightbulb" variant="outlined" onPress={confirm} disabled={used} busy={busy} />;
}

/**
 * Passing on this guess to see more of the photo, at the cost of the guess
 * and time on the clock. Asks the first time in a game (`ask`), so a stray
 * tap beside Guess costs nothing; after that they know.
 */
function SkipButton({ busy, disabled, ask, timed, onSkip }: {
  busy: boolean; disabled: boolean; ask: boolean; timed: boolean; onSkip: () => void;
}) {
  const press = () => {
    if (!ask) { onSkip(); return; }
    Alert.alert(
      'Skip this guess?',
      `The photo zooms out a step. It counts as a wrong guess${timed ? ` and adds ${SKIP_PENALTY_MS / 1000} seconds to your time` : ''}.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Skip', onPress: onSkip },
      ],
    );
  };
  return <GButton label="Skip" variant="outlined" onPress={press} busy={busy} disabled={disabled} />;
}

/**
 * One day's car, played: the photo, the guesses so far and the form for the
 * next, in a scroll that keeps the field above the keyboard — and the Guess
 * button pinned to the bottom, riding up on the keyboard. Today's car and a
 * past day's are the same game; `puzzle.play_date` is what guesses are for.
 *
 * `above` goes over the photo; `below` after the guesses (and, mid-game, the
 * form); `children` under a finished game, set off from the guesses by a
 * rule; `resetsAt` is the countdown on the finished photo; `doneFooter` is
 * pinned to the bottom once it's over.
 */
export default function CarGame({
  puzzle, play, ...shell
}: GuessGameFrame & {
  puzzle: CarPuzzle;
  play: CarPlay | null;
}) {
  const [guess, { isLoading: guessing }] = useGuessCarGameMutation();
  const [revealHint, { isLoading: revealing }] = useRevealCarGameHintMutation();
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');

  const guesses = play?.guesses ?? [];
  // The answer never comes mid-game, but a correct half is in the guess that got it.
  const solvedMake = play?.make_solved ? guesses.find((g) => g.make_correct)?.make ?? null : null;
  const solvedModel = play?.model_solved ? guesses.find((g) => g.model_correct)?.model ?? null : null;
  const finalMake = solvedMake ?? make;
  const finalModel = solvedModel ?? model;

  return (
    <GuessGame
      {...shell}
      puzzle={puzzle}
      play={play}
      answer={answerLabel(play?.answer)}
      table={<GuessTable guesses={guesses} />}
      form={(
        <GuessForm
          solvedMake={solvedMake}
          solvedModel={solvedModel}
          make={make}
          model={model}
          onMakeChange={setMake}
          onModelChange={setModel}
        />
      )}
      ready={!!finalMake.trim() && !!finalModel.trim()}
      guessing={guessing}
      sendGuess={async (meta) => (await guess({ make: finalMake, model: finalModel, ...meta }).unwrap()).play}
      sendSkip={async (meta) => (await guess({ skip: true, ...meta }).unwrap()).play}
      skips={guesses.filter((g) => g.skipped).length}
      // A wrong guess clears the open half for the next try.
      onGuessed={() => { setMake(''); setModel(''); }}
      revealHint={(meta) => revealHint(meta).unwrap()}
      revealing={revealing}
    />
  );
}

/** What the screens hand either car game: where it sits, and what goes round it. */
export interface GuessGameFrame {
  /** Room at the top for a header floating over the scroll — it scrolls up under it. */
  topPad?: number;
  /** Whose car it is — sent once the game is over. */
  credit?: CarCredit | null;
  /** A refused guess: pick up the game's real state. */
  onStale: () => void;
  above?: React.ReactNode;
  below?: React.ReactNode;
  /** When the next car comes — shown on the photo once this one's over. */
  resetsAt?: string | null;
  refreshing: boolean;
  onRefresh: () => void;
  /** On-the-day games are timed, from the photo first showing. */
  timed?: boolean;
  children?: React.ReactNode;
  doneFooter?: React.ReactNode;
  /** Right under the result once it's over — today's share button and the other games. */
  afterResult?: React.ReactNode;
}

/**
 * The guessing games' shell — Guess the Car's (CarGame) and Guess the Car
 * Hard's (HardGame): the photo, the result and credit once it's over, the
 * progress and clock, the game's own `table` of guesses and `form` for the
 * next, and the pinned hint and Guess buttons. The game says when a guess is
 * `ready` and sends it (`sendGuess`, given the day, the mode and the time);
 * the shell times it, buzzes, and on a refusal says so and calls `onStale`.
 */
export function GuessGame({
  puzzle, play, answer, credit, onStale, above, below, resetsAt, refreshing, onRefresh, timed = false, children, doneFooter, afterResult, topPad = 0,
  table, form, ready, guessing, sendGuess, sendSkip, skips, onGuessed, revealHint, revealing, clockKey,
}: GuessGameFrame & {
  /**
   * Where this game's stopwatch start is kept on the phone — its own per
   * game. Guess the Car's is the day itself; Hard passes its own. The two
   * used to share the day's key, so Hard's clock started when you first saw
   * the car's photo, and a 30-second Hard game read as minutes.
   */
  clockKey?: string;
  puzzle: CarPuzzle;
  play: GuessGamePlay | null;
  /** The answer in words, for the result bar and the credit — empty mid-game. */
  answer: string;
  table: React.ReactNode;
  form: React.ReactNode;
  ready: boolean;
  guessing: boolean;
  /** Sends the guess in the form; resolves to the play after it, or throws (the server's `data.error`). */
  sendGuess: (meta: { play_date: string; mode: CarMode; elapsed_ms?: number }) => Promise<{ status: CarStatus }>;
  /** Passes on this guess, as sendGuess sends one. */
  sendSkip: (meta: { play_date: string; mode: CarMode }) => Promise<unknown>;
  /** How many have been passed on: each is SKIP_PENALTY_MS on the clock. */
  skips: number;
  /** The guess went through: clear the form for the next. */
  onGuessed: () => void;
  revealHint: (meta: { play_date: string; mode: CarMode }) => Promise<unknown>;
  revealing: boolean;
}) {
  const p = usePalette();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const isPro = useIsPro();
  // Every new game is zoom; one begun in Car Spotter keeps its own way.
  const mode: CarMode = play?.mode ?? 'zoom';

  // From the photo first showing (a slow connection eats no one's time) to
  // the game's end. A game already over when it opened has no clock.
  const overOnArrival = useRef((play?.status ?? 'playing') !== 'playing').current;
  const [photoShown, setPhotoShown] = useState(false);
  const onPhotoReady = useCallback(() => setPhotoShown(true), []);
  const clockStart = useStopwatchStart(clockKey ?? puzzle.play_date, timed && photoShown && !overOnArrival, !play);
  /** The stopwatch at the guess that ended it, for the banner until the server's time lands. */
  const [endedAt, setEndedAt] = useState<number | null>(null);

  const onGuess = useCallback(async () => {
    try {
      const elapsed = timed && clockStart != null ? Date.now() - clockStart : undefined;
      const next = await sendGuess({ play_date: puzzle.play_date, mode, elapsed_ms: elapsed });
      if (next.status !== 'playing' && elapsed != null) setEndedAt(elapsed + skips * SKIP_PENALTY_MS);
      if (next.status === 'won') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      else if (next.status === 'lost') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      return true;
    } catch (err: any) {
      Alert.alert('Error', err?.data?.error || "That guess didn't go through. Please try again.");
      // Already finished elsewhere (another device, or Car Spotter): pick up the real state.
      onStale();
      return false;
    }
  }, [sendGuess, puzzle.play_date, mode, onStale, timed, clockStart, skips]);

  const [skipping, setSkipping] = useState(false);
  const skip = useCallback(async () => {
    setSkipping(true);
    try {
      await sendSkip({ play_date: puzzle.play_date, mode });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    } catch (err: any) {
      Alert.alert('Error', err?.data?.error || "That didn't go through. Please try again.");
      onStale();
    } finally {
      setSkipping(false);
    }
  }, [sendSkip, puzzle.play_date, mode, onStale]);

  const askForHint = useCallback(async () => {
    try {
      await revealHint({ play_date: puzzle.play_date, mode });
    } catch (err: any) {
      Alert.alert('Error', err?.data?.error || "Couldn't show the hint. Please try again.");
      onStale();
    }
  }, [puzzle.play_date, mode, revealHint, onStale]);

  const finished = (play?.status ?? 'playing') !== 'playing';
  const attempts = play?.attempts ?? 0;
  const submit = async () => {
    if (!ready) return;
    if (await onGuess()) onGuessed();
  };

  const hasHint = puzzle.has_hint ?? !!puzzle.hint;
  const usedHint = play?.hint_used ? play.hint ?? puzzle.hint ?? null : null;
  // Measured: a used hint over the buttons makes the footer taller.
  const [footerMeasured, setFooterMeasured] = useState<number | null>(null);
  const [pairWidth, setPairWidth] = useState<number | null>(null);
  const [doneFooterH, setDoneFooterH] = useState(0);
  const footerH = finished ? (doneFooter ? doneFooterH : 0) : footerMeasured ?? FOOTER_H;
  const side = useGameSide();

  return (
    <View style={styles.screen}>
      <FormScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: topPad, paddingBottom: insets.bottom + footerH + 16 },
          side ? { paddingHorizontal: GAME_GUTTER + side } : null,
        ]}
        scrollIndicatorInsets={{ top: topPad }}
        // Clear of the pinned button too, not just the keyboard.
        bottomOffset={KEYBOARD_GAP + footerH}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} progressViewOffset={topPad} />}
      >
        {/* Right on top of the photo: the content's gap taken back. */}
        {above ? <View style={{ marginBottom: -16 }}>{above}</View> : null}
        <PuzzleCard puzzle={puzzle} play={play} mode={mode} resetsAt={resetsAt} onReady={onPhotoReady} />

        {finished && play?.answer?.photo_credit ? <PhotoCredit credit={play.answer.photo_credit} /> : null}
        {finished && play ? <ResultBar play={play} answer={answer} timeMs={play.time_ms ?? endedAt} /> : null}
        {finished && play && credit ? <MemberCredit credit={credit} car={answer} /> : null}
        {finished && play && afterResult ? afterResult : null}

        {/* Where you are, then how you got here, then the next guess. */}
        {!finished && (
          <View style={styles.progressRow}>
            <View style={styles.progress}><AttemptBar attempt={Math.min(attempts + 1, MAX_ATTEMPTS)} /></View>
            {timed ? <Stopwatch start={clockStart} added={skips * SKIP_PENALTY_MS} /> : null}
          </View>
        )}

        {table}

        {!finished && form}

        {/* Your game above, the record below: a rule between them, then
            `below` (Past Games, Leaderboard) over the record. Mid-game,
            `below` is in the footer, under the Guess button. */}
        {finished && play ? (
          <>
            <View style={styles.rule} />
            {below}
            {children ? <View style={styles.finished}>{children}</View> : null}
          </>
        ) : null}
      </FormScrollView>

      {finished && doneFooter ? (
        <View
          style={[styles.footerWrap, styles.footer, { paddingBottom: insets.bottom + 8 }, side ? { paddingHorizontal: GAME_GUTTER + side } : null]}
          onLayout={(e) => setDoneFooterH(e.nativeEvent.layout.height - insets.bottom)}
        >
          {doneFooter}
        </View>
      ) : null}

      {!finished && (
        // The safe area's under it with the keyboard down; up, that padding is
        // taken back so the button sits right on the keys.
        <KeyboardStickyView style={styles.footerWrap} offset={{ closed: 0, opened: insets.bottom }}>
          <View
            style={[styles.footer, { paddingBottom: insets.bottom + 4 }, side ? { paddingHorizontal: GAME_GUTTER + side } : null]}
            onLayout={(e) => setFooterMeasured(e.nativeEvent.layout.height - insets.bottom)}
          >
            {usedHint ? <HintLine hint={usedHint} width={pairWidth} /> : null}
            {/* The hint at the left, the guess — gandini's, in the member's colour — at the right. */}
            <View style={styles.footerRow} onLayout={(e) => setPairWidth(e.nativeEvent.layout.width)}>
              {hasHint ? <HintButton busy={revealing} used={!!play?.hint_used} onUse={askForHint} /> : null}
              {/* Not on the last: there's no next step to see. */}
              {attempts < MAX_ATTEMPTS - 1
                ? <SkipButton busy={skipping} disabled={guessing} ask={!skips} timed={timed} onSkip={skip} />
                : null}
              <View style={styles.guessCol}>
                <GButton
                  label={`Guess ${Math.min(attempts + 1, MAX_ATTEMPTS)} of ${MAX_ATTEMPTS}`}
                  variant="secondary"
                  tone={isPro ? 'pro' : undefined}
                  grow
                  onPress={submit}
                  disabled={!ready || skipping}
                  busy={guessing}
                />
              </View>
            </View>
            {/* Past Games and Leaderboard, under the Guess button. */}
            {below}
          </View>
        </KeyboardStickyView>
      )}
    </View>
  );
}

const useStyles = makeStyles((p) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: p.page },
  content: { paddingHorizontal: GAME_GUTTER, gap: 16 },
  footerWrap: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  footer: { paddingHorizontal: GAME_GUTTER, paddingTop: 12, backgroundColor: p.page, gap: 10 },
  // Inside the gutter, its corners rounded, a hairline along its top.
  frame: {
    overflow: 'hidden', borderRadius: COMMON_RADIUS, borderColor: p.edge,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  // The guess table's corners (GuessTable), in the content's own gap.
  banner: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    borderRadius: RECORD_RADIUS, borderWidth: 1, borderColor: RECORD_LINE, overflow: 'hidden',
    paddingLeft: 12, paddingRight: 8, paddingVertical: 8, minHeight: 40,
  },
  resetsPill: {
    position: 'absolute', right: 10, bottom: 10,
    height: 26, paddingHorizontal: 10, borderRadius: 999,
    justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.7)',
  },
  // A dark grey line, edge to edge like the photo.
  rule: { height: 1, marginHorizontal: -GAME_GUTTER, backgroundColor: p.fieldEdge },
  bannerCopy: { flex: 1, minWidth: 0 },
  bannerTitle: { color: COLOR_BLACK, fontSize: 13, fontWeight: '600' },
  timePill: {
    flexDirection: 'row', alignItems: 'center', gap: 5, height: 24, paddingHorizontal: 9,
    borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.7)',
  },
  timeText: { color: COLOR_WHITE, fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  // The hint and the guess side by side, centred; the hint takes the button's height.
  footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  // The rest of the row — the full width when there's no hint.
  guessCol: { flexDirection: 'row', flex: 1 },
  pressed: { opacity: 0.8 },
  hintLine: { alignSelf: 'center', alignItems: 'flex-start' },
  hintPill: { backgroundColor: p.sunk, borderRadius: 13, paddingHorizontal: 10, paddingVertical: 5 },
  hintLineText: { color: p.inkSoft, fontSize: 12, lineHeight: 15, fontWeight: '600' },
  guesses: { gap: 8 },
  // Tucked under the photo, small: a credit, not a caption.
  photoCredit: { color: p.dim, fontSize: 11, lineHeight: 15, marginTop: -8 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  progress: { flex: 1 },
  finished: { gap: 16 },
  credit: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    borderRadius: 999, padding: 6, paddingRight: 8, backgroundColor: p.sunk,
    borderWidth: StyleSheet.hairlineWidth, borderColor: p.edge,
  },
  creditWho: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  creditLine: { flex: 1, color: p.inkSoft, fontSize: 14, lineHeight: 19 },
  creditHandle: { color: p.ink, fontWeight: '700' },
  viewCar: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 30, paddingHorizontal: 11, borderRadius: 999 },
  viewCarText: { fontSize: 12, fontWeight: '600' },
}));
