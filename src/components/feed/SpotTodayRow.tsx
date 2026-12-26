import React, { useCallback, useState } from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { Text } from '../../theme/Text';
import { ChevronRight } from 'lucide-react-native';
import { useFocusEffect } from '@react-navigation/native';
import { DailyPlayCard, dailyChips, useLayout, usePalette, COLOR_BLACK } from 'gandini';
import { withAlpha } from '../../theme/colors';
import { toPerson } from '../../utils/person';
import RowEndSpacer from '../ui/RowEndSpacer';
import type { SummaryOrigin } from '../ui/SummaryModal';
import { HEADER_GUTTER } from '../ui/AppHeader';
import { FEED_LANE_INSET } from './FeedList';
import SpotDaySummaryModal from './SpotDaySummaryModal';
import { useColors } from '../../hooks/useColors';
import { useGetSpotFeedTodayQuery } from '../../api/apiService';
import { useDailyPlay } from '../../hooks/useDailyPlay';
import { useIsPro } from '../../hooks/useBrandColor';
import { useAppSelector } from '../../store/store';
import { openDailyGames } from '../games/openDailyGames';
import { FONT_INTER } from '../../constants/fonts';
import type { SpotFeedToday } from '../../types/api';

type Player = SpotFeedToday['players'][number];

/** "Wed, Oct 14" — the day these plays are for. */
const todayLabel = () =>
  new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

const CARD_GAP = 12;

/**
 * One member's card: gandini's, as wide as its chips, with its like and
 * comments at the foot. The comment button opens the day, where the thread is
 * — and so does the heart on your own.
 */
function PlayerCard({ player, mine, onOpen }: {
  player: Player; mine: boolean; onOpen: (origin: SummaryOrigin | null) => void;
}) {
  const open = (origin: unknown) => onOpen(origin as SummaryOrigin | null);
  const { actions } = useDailyPlay(player, { onOpenLikers: open, onComment: open });
  return (
    <DailyPlayCard
      person={toPerson(player.user as any) ?? {}}
      chips={dailyChips(player)}
      label={mine ? 'Your Daily Games today' : `${player.user.username}'s Daily Games today`}
      onPress={open}
      actions={actions}
    />
  );
}

/**
 * The top of the home feed: the Pro members who've shared today's Daily
 * Games here (Share to the home feed, under a finished game), one card each
 * with only the games they shared, opening their day against yours — yours
 * among them, first, once you've shared one (it opens your day alone).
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
  const p = usePalette();
  const isPro = useIsPro();
  const { data, refetch } = useGetSpotFeedTodayQuery(undefined, { skip: !isPro });
  const myself = useAppSelector((s) => s.auth.userInfo);
  const [open, setOpen] = useState<{ player: Player; origin: SummaryOrigin | null; self?: boolean } | null>(null);

  useFocusEffect(useCallback(() => { if (isPro) refetch(); }, [isPro, refetch]));

  // Any of today's games counts as having played.
  const played = !!(data?.me?.car || data?.me?.auction || data?.me?.hard);
  const cta = !played ? { label: 'Play', onPress: openDailyGames } : null;

  // Your card, first, once you've finished a game — every game you've
  // finished goes on it, as it does on everyone else's.
  const me = data?.me;
  const mine: Player | null = myself && me && played
    ? { ...me, user: myself, hard: me.hard ?? null, played_at: null }
    : null;
  const others = data?.players ?? [];
  const players = mine ? [mine, ...others.filter((p) => p.user.user_id !== mine.user.user_id)] : others;
  const isMine = (p: Player) => p === mine;
  if (!isPro || !players.length) return null;

  const card = (p: Player) => (
    <PlayerCard player={p} mine={isMine(p)} onOpen={(origin) => setOpen({ player: p, origin, self: isMine(p) })} />
  );

  return (
    <View style={[styles.wrap, !isPhone && styles.wrapTablet]}>
      {/* The game's name, with the day it's for in a badge beside it — these
          cards are today's only and gone at midnight. */}
      {/* A tablet: Play straight after the heading too, not off at the row's far end. */}
      {/* A tablet: in line with the posts' lanes below, not the header's buttons. */}
      <View style={[styles.sectionHead, !isPhone && styles.sectionHeadInline, !isPhone && styles.laneGutter]}>
        {/* The title with the date's pill straight after it. */}
        <View style={styles.headStart}>
          <Text style={[styles.sectionTitle, { color: colors.fg }]} numberOfLines={1}>Daily Games</Text>
          {/* No edge: black at 70% under white on dark; on light, a faint wash
              of the ink, so it still reads as a pill. */}
          <View style={[styles.dateBadge, styles.datePlain, { backgroundColor: p.name === 'dark' ? withAlpha(COLOR_BLACK, 0.7) : withAlpha(p.ink, 0.08) }]}>
            <Text style={[styles.dateText, { color: p.ink }]}>{todayLabel()}</Text>
          </View>
        </View>
        <View style={styles.headEnd}>
          {/* The date's pill, as a button: today's games, on the PRO tab.
              Gone once you've played. */}
          {cta && (
            <TouchableOpacity
              style={[styles.dateBadge, styles.ctaBadge, { borderColor: colors.border, backgroundColor: withAlpha(p.ink, 0.06) }]}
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
      {/* Each card its natural width, one or many; sideways once they overflow. */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.carousel, !isPhone && styles.carouselLanes]}
      >
        {players.map((p) => <View key={p.user.user_id}>{card(p)}</View>)}
        {/* A tablet: the lane inset at the far end too (after the cards' gap). */}
        <RowEndSpacer width={isPhone ? undefined : FEED_LANE_INSET - CARD_GAP} />
      </ScrollView>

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
  // A tablet: a little closer to the lanes of posts under it.
  wrapTablet: { paddingBottom: 8 },
  sectionHead: {
    // The title and its date on the left, Play pinned to the right edge.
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
  },
  dateText: { fontSize: 12.5, lineHeight: 16, fontFamily: FONT_INTER.bold },
  // The date alone: no edge.
  datePlain: { borderWidth: 0 },
  // The title and the date beside it; the title gives way, never the date.
  headStart: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1, minWidth: 0 },
  // Never squeezed — the title gives way instead.
  headEnd:  { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  // The date pill's look, with a chevron after the label to say it goes somewhere.
  ctaBadge:   { flexDirection: 'row', gap: 2, paddingRight: 7 },
  ctaChevron: { marginTop: 1 },
  carousel: { paddingLeft: HEADER_GUTTER, gap: CARD_GAP, alignItems: 'flex-start' },
  // A tablet: the feed's lane inset, so the cards start over the first post's edge.
  laneGutter:    { paddingHorizontal: FEED_LANE_INSET },
  carouselLanes: { paddingLeft: FEED_LANE_INSET },
});
