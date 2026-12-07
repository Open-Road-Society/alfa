import React, { useCallback, useState } from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { Text } from '../../theme/Text';
import { ChevronRight } from 'lucide-react-native';
import { useFocusEffect } from '@react-navigation/native';
import { DailyPlayCard, dailyChips, useLayout, type DailyChip } from 'gandini';
import { toPerson } from '../../utils/person';
import RowEndSpacer from '../ui/RowEndSpacer';
import type { SummaryOrigin } from '../ui/SummaryModal';
import { HEADER_GUTTER } from '../ui/AppHeader';
import SpotDaySummaryModal from './SpotDaySummaryModal';
import { useColors } from '../../hooks/useColors';
import { useGetSpotFeedTodayQuery } from '../../api/apiService';
import { useIsPro } from '../../hooks/useBrandColor';
import { useAppSelector } from '../../store/store';
import { openDailyGames } from '../games/openDailyGames';
import { FONT_INTER } from '../../constants/fonts';
import { COLOR_GREEN, COLOR_SHEEN_GOLD } from '../../constants/config';
import type { SpotFeedToday } from '../../types/api';

type Player = SpotFeedToday['players'][number];

/** "Wed, Oct 14" — the day these plays are for. */
const todayLabel = () =>
  new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

const CARD_GAP = 12;

/**
 * A day's chips: gandini's (the car and the auction), then Guess the Car
 * Hard's, which gandini doesn't know yet — its colours (green for a win,
 * gold otherwise), on the wheel so it isn't taken for the car's.
 */
function chipsOf(p: Player): DailyChip[] {
  const chips = dailyChips(p);
  if (p.hard) {
    chips.push({ key: 'hard', icon: 'wheel', color: p.hard.won ? COLOR_GREEN : COLOR_SHEEN_GOLD, text: `in ${p.hard.attempts}` });
  }
  return chips;
}

/**
 * The top of the home feed: the Pro members who've played the PRO tab's
 * Daily Games today, one card each, opening their day against yours —
 * yours among them, first, once you've played (it opens your day alone).
 * The server leaves you out of `players` and sends your day as `me`, so
 * your card is made here from that and your own profile.
 *
 * Pro members only, like the games — nothing at all for anyone else, and the
 * server only answers a Pro member. Today only (yesterday's players are gone
 * at midnight), and nothing until someone has played. Refetched on focus,
 * since it fills up through the day.
 */
export default function SpotTodayRow() {
  const { isPhone } = useLayout();
  const colors = useColors();
  const isPro = useIsPro();
  const { data, refetch } = useGetSpotFeedTodayQuery(undefined, { skip: !isPro });
  const myself = useAppSelector((s) => s.auth.userInfo);
  const [open, setOpen] = useState<{ player: Player; origin: SummaryOrigin | null; self?: boolean } | null>(null);

  useFocusEffect(useCallback(() => { if (isPro) refetch(); }, [isPro, refetch]));

  // Any of today's games counts as having played.
  const played = !!(data?.me?.car || data?.me?.auction || data?.me?.hard);
  const cta = !played ? { label: 'Play', onPress: openDailyGames } : null;

  // Your card, first, once you've played — the others' day is what they
  // played, and yours belongs in the row with it.
  const mine: Player | null = played && myself && data?.me
    ? { user: myself, ...data.me, played_at: null }
    : null;
  const others = data?.players ?? [];
  const players = mine ? [mine, ...others.filter((p) => p.user.user_id !== mine.user.user_id)] : others;
  const isMine = (p: Player) => p === mine;
  if (!isPro || !players.length) return null;

  // gandini's card: as wide as its chips and name, or across the row alone.
  const card = (p: Player, full = false) => (
    <DailyPlayCard
      full={full}
      person={toPerson(p.user as any) ?? {}}
      chips={chipsOf(p)}
      label={isMine(p) ? 'You played the Daily Games today' : `${p.user.username} played the Daily Games today`}
      onPress={(origin) => setOpen({ player: p, origin: origin as SummaryOrigin | null, self: isMine(p) })}
    />
  );

  return (
    <View style={styles.wrap}>
      {/* The game's name, with the day it's for in a badge beside it — these
          cards are today's only and gone at midnight. */}
      {/* A tablet: the date and Play straight after the heading, not off at the row's far end. */}
      <View style={[styles.sectionHead, !isPhone && styles.sectionHeadInline]}>
        <Text style={[styles.sectionTitle, { color: colors.fg }]} numberOfLines={1}>Daily Games</Text>
        <View style={styles.headEnd}>
          <View style={[styles.dateBadge, { borderColor: colors.border }]}>
            <Text style={[styles.dateText, { color: colors.fg }]}>{todayLabel()}</Text>
          </View>
          {/* The date's pill, as a button: today's games, on the PRO tab.
              Gone once you've played. */}
          {cta && (
            <TouchableOpacity
              style={[styles.dateBadge, styles.ctaBadge, { borderColor: colors.border }]}
              onPress={cta.onPress}
              activeOpacity={0.8}
              hitSlop={6}
              accessibilityRole="button"
            >
              <Text style={[styles.dateText, { color: colors.fg }]}>{cta.label}</Text>
              <ChevronRight size={14} color={colors.fg} strokeWidth={2.6} style={styles.ctaChevron} />
            </TouchableOpacity>
          )}
        </View>
      </View>
      {/* One player is one card across the row — a lone carousel card left
          most of the row empty beside it, and nothing to scroll to. */}
      {players.length === 1 ? (
        <View style={styles.single}>
          {card(players[0], true)}
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.carousel}
        >
          {players.map((p) => <View key={p.user.user_id}>{card(p)}</View>)}
          <RowEndSpacer />
        </ScrollView>
      )}

      <SpotDaySummaryModal
        player={open?.player ?? null}
        me={data?.me ?? null}
        self={!!open?.self}
        origin={open?.origin}
        onClose={() => setOpen(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // A little clear of the header's tabs above.
  wrap: { paddingTop: 4, paddingBottom: 14 },
  sectionHead: {
    // The title on the left, the date pinned to the right edge.
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8,
    paddingHorizontal: HEADER_GUTTER, paddingBottom: 10,
  },
  sectionHeadInline: { justifyContent: 'flex-start', gap: 12 },
  sectionTitle: { flexShrink: 1, fontSize: 16, fontFamily: FONT_INTER.bold },
  // A set height, not padding around the text: the date and the button
  // beside it share this, and padding left them a hair apart.
  dateBadge: {
    height: 26, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  dateText: { fontSize: 12.5, lineHeight: 16, fontFamily: FONT_INTER.bold },
  // Never squeezed — the title gives way instead.
  headEnd:  { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  // The date pill's look, with a chevron after the label to say it goes somewhere.
  ctaBadge:   { flexDirection: 'row', gap: 2, paddingRight: 7 },
  ctaChevron: { marginTop: 1 },
  carousel: { paddingLeft: HEADER_GUTTER, gap: CARD_GAP, alignItems: 'flex-start' },
  // The lone card: the carousel's start gutter, and the same on the right.
  single:   { paddingHorizontal: HEADER_GUTTER },
});
