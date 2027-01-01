import React, { useState, useCallback, useMemo } from 'react';
import {
  View, StyleSheet, FlatList, ScrollView, TouchableOpacity,
} from 'react-native';
import RefreshControl from '../../components/ui/RefreshControl';
import { Text } from '../../theme/Text';
import { Image } from '../../components/ui/AppImage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { format } from 'date-fns';
import { useGetRallysQuery } from '../../api/apiService';
import RallyDetailSheet from '../../components/society/RallyDetailSheet';
import Spinner from '../../components/ui/Spinner';
import AppHeader, { useHeaderPad } from '../../components/ui/AppHeader';
import ScreenHeading from '../../components/ui/ScreenHeading';
import EmptyState from '../../components/ui/EmptyState';
import { colors } from '../../constants/colors';
import { useColors } from '../../hooks/useColors';
import type { Rally } from '../../types/api';
import { ss } from '../../styles/shared';
import { calendarDate, calendarTime } from '../../utils/calendarDate';
import { COMMON_RADIUS } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts'
import RallyCard, { rallyHero } from '../../components/rallys/RallyCard';
import { useCardWidth } from '../../hooks/useCardWidth';

/** A past rally in the scroller — wide enough to read, narrow enough that the
 *  next one peeks in and announces the row is scrollable. */
const usePastCardWidth = () => useCardWidth(0.58, 220);
/** Past rallys are a reference shelf, not a browsable list — one page is plenty. */
const PAST_LIMIT = 20;

/** The compact card for a past rally — an archive entry, so image and title only. */
function PastRallyCard({ rally, onPress }: { rally: Rally; onPress: () => void }) {
  const colors = useColors();
  const width = usePastCardWidth();
  const hero = rallyHero(rally);
  const eventDay = calendarDate(rally.event_date);
  const date = eventDay ? format(eventDay, 'MMM yyyy') : null;

  return (
    <TouchableOpacity style={[styles.pastCard, { width, backgroundColor: colors.card }]} onPress={onPress} activeOpacity={0.85}>
      {hero
        ? <Image source={{ uri: hero }} style={styles.pastImage} contentFit="cover" />
        : <View style={[styles.pastImage, styles.cardPlaceholder]} />
      }
      <View style={styles.pastBody}>
        {date && <Text style={[styles.pastDate, { color: colors.grey }]}>{date}</Text>}
        <Text style={[styles.pastTitle, { color: colors.fg }]} numberOfLines={2}>{rally.title}</Text>
      </View>
    </TouchableOpacity>
  );
}

export default function RallysScreen() {
  const colors = useColors();
  const pastCardWidth = usePastCardWidth();
  const headerPad = useHeaderPad();
  const [page, setPage] = useState(0);
  const [upcoming, setUpcoming] = useState<Rally[]>([]);
  const [selectedRallyId, setSelectedRallyId] = useState<string | null>(null);

  // Split at the source rather than in memory: the two halves are shown in
  // completely different shapes, and only the upcoming half is worth paging.
  const { data, isFetching, isLoading, refetch } = useGetRallysQuery({
    page, limit: 12, time_filter: 'upcoming',
  });
  const { data: pastData } = useGetRallysQuery({ page: 0, limit: PAST_LIMIT, time_filter: 'past' });

  React.useEffect(() => {
    if (data?.entries) {
      if (page === 0) setUpcoming(data.entries);
      else setUpcoming((prev) => {
        const ids = new Set(prev.map((r) => r.internal_id));
        return [...prev, ...data.entries.filter((r) => !ids.has(r.internal_id))];
      });
    }
  }, [data, page]);

  // Soonest first — the opposite of the archive below, where the most recent
  // event is the one you're most likely looking for.
  const sortedUpcoming = useMemo(
    () => [...upcoming].sort((a, b) => {
      const da = calendarTime(a.event_date, Infinity);
      const db = calendarTime(b.event_date, Infinity);
      return da - db;
    }),
    [upcoming],
  );

  const sortedPast = useMemo(
    () => [...(pastData?.entries ?? [])].sort((a, b) => {
      const da = calendarTime(a.event_date);
      const db = calendarTime(b.event_date);
      return db - da;
    }),
    [pastData],
  );

  const handleRefresh = useCallback(() => { setPage(0); setUpcoming([]); refetch(); }, [refetch]);
  const handleLoadMore = useCallback(() => {
    if (!isFetching && data && upcoming.length < data.total) setPage((p) => p + 1);
  }, [isFetching, data, upcoming.length]);

  return (
    <SafeAreaView style={ss.fill} edges={['bottom']}>
      {/* The app header floats over the content, so the heading below starts
          clear of it via useHeaderPad() — the same arrangement as Routes. */}
      <AppHeader />
      <View style={[styles.header, { paddingTop: headerPad }]}>
        <ScreenHeading title="Rallys" inline />
      </View>
      {isLoading ? <Spinner fullScreen /> : (
      <FlatList
        data={sortedUpcoming}
        keyExtractor={(item) => item.internal_id}
        renderItem={({ item }) => (
          <RallyCard rally={item} onPress={() => setSelectedRallyId(item.internal_id)} />
        )}
        ListHeaderComponent={
          sortedUpcoming.length > 0
            ? <Text style={[styles.sectionHeading, { color: colors.fg }]}>Upcoming</Text>
            : null
        }
        ListEmptyComponent={
          sortedPast.length === 0 ? <EmptyState title="No rallys yet" /> : null
        }
        ListFooterComponent={
          sortedPast.length > 0 ? (
            <View style={styles.pastSection}>
              <Text style={[styles.sectionHeading, { color: colors.fg }]}>Past Rallys</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.pastScroll}
                snapToInterval={pastCardWidth + 10}
                decelerationRate="fast"
              >
                {sortedPast.map((rally) => (
                  <PastRallyCard
                    key={rally.internal_id}
                    rally={rally}
                    onPress={() => setSelectedRallyId(rally.internal_id)}
                  />
                ))}
              </ScrollView>
            </View>
          ) : null
        }
        refreshControl={<RefreshControl refreshing={false} onRefresh={handleRefresh} />}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.3}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
      />
      )}
      <RallyDetailSheet rallyId={selectedRallyId} onClose={() => setSelectedRallyId(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header:       { paddingHorizontal: 12, paddingBottom: 2 },
  list:         { paddingBottom: 24 },
  sectionHeading: {
    fontSize: 17, fontFamily: FONT_INTER.bold,
    paddingHorizontal: 12, paddingTop: 18, paddingBottom: 2,
  },
  cardPlaceholder: { backgroundColor: colors.primaryAlt },

  pastSection:  { marginTop: 6 },
  pastScroll:   { paddingHorizontal: 12, paddingTop: 10, gap: 10 },
  pastCard:     { borderRadius: COMMON_RADIUS, overflow: 'hidden' },
  pastImage:    { width: '100%', aspectRatio: 16 / 9, borderBottomLeftRadius: COMMON_RADIUS, borderBottomRightRadius: COMMON_RADIUS },
  pastBody:     { padding: 10 },
  pastDate:     { fontSize: 11, fontFamily: FONT_INTER.bold },
  pastTitle:    { fontSize: 13, fontFamily: FONT_INTER.bold, lineHeight: 17, marginTop: 3 },
});
