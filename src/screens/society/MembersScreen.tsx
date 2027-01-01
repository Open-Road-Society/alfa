import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  View, StyleSheet, FlatList, TouchableOpacity, ScrollView, type ViewStyle, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import RefreshControl from '../../components/ui/RefreshControl';
import { Text } from '../../theme/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import {MapPin, Users} from 'lucide-react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {useGetUsersQuery, useGetFollowStatusesQuery} from '../../api/apiService';
import FeaturedMembersRow from '../../components/members/FeaturedMembersRow';
import Avatar from '../../components/ui/Avatar';
import AppHeader, { useHeaderPad } from '../../components/ui/AppHeader';
import { useScrollTopOnBack } from '../../hooks/useScrollTopOnBack';
import { useHeaderScroll } from '../../hooks/useHeaderScroll';
import Spinner from '../../components/ui/Spinner';
import EmptyState from '../../components/ui/EmptyState';
import RowEndSpacer from '../../components/ui/RowEndSpacer';
import { useLocationFilter, useNearFallback, isNear } from '../../hooks/useLocationFilter';
import NoResultsNear from '../../components/ui/NoResultsNear';
import LocationFilterRow, { NO_ZIP_NOTE, locationPill } from '../../components/ui/LocationFilterRow';
import FilterSummaryRow from '../../components/ui/FilterSummaryRow';
import SearchPill from '../../components/ui/SearchPill';
import { useSearchToTop } from '../../hooks/useSearchToTop';
import { useColors } from '../../hooks/useColors';
import { contrastText } from '../../hooks/useBrandColor';
import { useAppSelector } from '../../store/store';
import type { AppStackParamList } from '../../navigation/types';
import type { User } from '../../types/api';
import { ss } from '../../styles/shared';
import MemberRow from '../../components/members/MemberRow';
import UserSummaryModal from '../../components/members/UserSummaryModal';
import { type SummaryOrigin } from '../../components/ui/SummaryModal';
import { FONT_INTER } from '../../constants/fonts';
import { GUTTER, MAIN_SCREEN_TOP_GAP } from '../../constants/config';
import { SkeletonPeople } from '../../components/ui/Skeleton';
import { useLayout } from 'gandini';
import { useToolsWidth } from '../../hooks/useToolsWidth';

type NavProp = NativeStackNavigationProp<AppStackParamList>;

/**
 * One row, drawn again only when something of its own changes. Unmemoised,
 * every page that loaded (and every batch of follow states after it) redrew
 * every row above it — the further down the list, the more each page cost.
 */
const ListRow = React.memo(function ListRow({ user, isFollowing, style, onOpen }: {
  user: User;
  isFollowing?: boolean | null;
  style?: ViewStyle;
  onOpen: (userId: string, origin: SummaryOrigin | null) => void;
}) {
  const press = useCallback((origin?: SummaryOrigin | null) => onOpen(user.user_id, origin ?? null), [onOpen, user.user_id]);
  // A summary first, as the home feed's suggestions do — the profile is one
  // button inside the panel. No style on a phone: the row's own margins.
  return <MemberRow user={user} isFollowing={isFollowing} onPress={press} style={style} />;
});

const LIMIT = 20;
/** Between a tablet's two columns of rows. */
const COLUMN_GAP = 16;

export default function MembersScreen() {
  const headerPad = useHeaderPad();
  const onScroll = useHeaderScroll(headerPad);
  const route = useRoute<RouteProp<{ Members: { region?: string } }, 'Members'>>();
  return (
    <SafeAreaView style={ss.fill} edges={[]}>
      <AppHeader />
      <MembersView headerPad={headerPad} onScroll={onScroll} region={route?.params?.region} />
    </SafeAreaView>
  );
}

/**
 * Everything on the Members screen below the header, for any screen that
 * brings its own — the home screen's Members tab: `headerPad` is the space
 * its header takes, `onScroll` its header's hide-on-scroll handler.
 */
export function MembersView({ headerPad, onScroll, scrollRef: givenRef, region }: {
  headerPad: number;
  onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /** For a host that needs to move the scroll itself — the home screen's jump to the top. */
  scrollRef?: React.RefObject<FlatList<any> | null>;
  /** Start filtered to this region — a region tile on a member's profile. */
  region?: string;
}) {
  const toolsWidth = useToolsWidth();
  // The header's back button lands here at the top — see useScrollTopOnBack.
  const ownRef = useRef<FlatList<any>>(null);
  const scrollRef = givenRef ?? ownRef;
  useScrollTopOnBack(scrollRef);
  const navigation = useNavigation<NavProp>();
  const colors = useColors();
  // Two columns of rows on a tablet, either way up; one on a phone, as before.
  const { isPhone } = useLayout();
  const columns = isPhone ? 1 : 2;
  const onAccent = contrastText(colors.primaryAlt);
  const [query, setQuery] = useState('');
  // Near me by default — measured from the zip on your profile. A region tile
  // on a member's profile opens this preset to that region instead.
  const location = useLocationFilter(region ?? 'near');
  const [page, setPage] = useState(0);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  /** Bumped by every restart, so the list refills even when the answer is one already held. */
  const [run, setRun] = useState(0);
  const [summary, setSummary] = useState<{ userId: string; origin: SummaryOrigin | null } | null>(null);

  const { data, currentData, isFetching, refetch } = useGetUsersQuery({
    page, limit: LIMIT, q: query || undefined, counts: 1, ...location.params,
  });

  // Near me with no zip to measure from falls back to everyone, saying why.
  const { fallBack } = location;
  useEffect(() => {
    if (data?.near_unavailable) fallBack();
  }, [data?.near_unavailable, fallBack]);
  // Nobody near you: say so, then everyone (still searched) under "Other
  // results". A new search asks near me again first.
  useNearFallback(location, {
    settled: !!data && !isFetching && !data.near_unavailable,
    empty: (data?.entries?.length ?? 0) === 0,
    key: query,
  });

  /**
   * Start the list again from the top. The new question can be the one already
   * answered — near me came back empty and widened to everyone, then "All
   * members" asks for everyone — and the same data coming back wouldn't re-run
   * the effect that refills the list. `run` does.
   */
  const restart = useCallback(() => {
    setPage(0);
    setAllUsers([]);
    setRun((n) => n + 1);
  }, []);

  /**
   * Any filter change starts the list again — page 2 of the old filter isn't
   * page 2 of the new one.
   */
  const applyLocation = useCallback((next: string) => {
    if (next === location.choice) return;
    location.choose(next);
    restart();
  }, [location, restart]);

  // currentData, not data: while a new question loads, data is still the old
  // one's answer.
  React.useEffect(() => {
    if (currentData?.entries) {
      if (page === 0) setAllUsers(currentData.entries);
      else setAllUsers((prev) => {
        const ids = new Set(prev.map((u) => u.user_id));
        return [...prev, ...currentData.entries.filter((u) => !ids.has(u.user_id))];
      });
    }
  }, [currentData, page, run]);

  /**
   * Follow state for everyone on screen, in one request.
   *
   * Each row used to ask for its own, so a page of twenty fired twenty of these
   * alongside the two per-row queries they already make — sixty requests at
   * once, and any that failed left their button reading "Follow" for someone
   * you follow. Refetches as the list grows, and the mutations invalidate it.
   */
  const usernames = useMemo(
    () => allUsers.map((u) => u.username).filter(Boolean) as string[],
    [allUsers],
  );
  const { data: followData, isError: followFailed } = useGetFollowStatusesQuery(usernames, { skip: usernames.length === 0 });
  const followStatuses = followData?.statuses;

  const handleQueryChange = useCallback((text: string) => {
    setQuery(text);
    restart();
  }, [restart]);

  const handleLoadMore = useCallback(() => {
    // Not from an empty list: one that's just been cleared counts as scrolled
    // to its end, and asked for page after page past the last — left blank.
    if (!allUsers.length || isFetching || !currentData || allUsers.length >= currentData.total) return;
    // The page after this answer's, not one more than the last ask: a burst of
    // these asks once.
    setPage(page + 1);
  }, [isFetching, currentData, allUsers.length, page]);

  /**
   * Pulled to refresh: back to the first page and asked for again, the rows
   * staying up until the new ones land. Asked once the page is the first —
   * `refetch` is whichever page's it was made for.
   */
  const wantFresh = useRef(false);
  const handleRefresh = useCallback(() => {
    wantFresh.current = true;
    setPage(0);
    setRun((n) => n + 1);
  }, []);
  useEffect(() => {
    if (!wantFresh.current || page !== 0) return;
    wantFresh.current = false;
    refetch();
  }, [run, page, refetch]);

  const openSummary = useCallback((userId: string, origin: SummaryOrigin | null) => setSummary({ userId, origin }), []);
  const renderItem = useCallback(({ item, index }: { item: User; index: number }) => (
    <>
      <ListRow
        user={item}
        // Waits for the list's one answer (null); asks for itself only if that failed.
        isFollowing={item.username ? followStatuses?.[item.username] ?? (followFailed ? undefined : null) : undefined}
        style={columns > 1 ? styles.cell : undefined}
        onOpen={openSummary}
      />
      {/* A lone last row keeps to its column rather than stretching across both. */}
      {columns > 1 && index === allUsers.length - 1 && allUsers.length % columns !== 0 && (
        <View style={styles.cell} />
      )}
    </>
  ), [followStatuses, followFailed, columns, allUsers.length, openSummary]);

  const toTop = useSearchToTop(scrollRef, headerPad + MAIN_SCREEN_TOP_GAP);

  const ListHeader = (
    <>
      {/* No title — the active tab already says where you are. */}
      <FeaturedMembersRow
        // The same summary a row opens — a preview first, with the profile
        // one button inside it.
        onMemberPress={(userId, _username, origin) => setSummary({ userId, origin })}
      />
      {/* Search on the left, the filter on the right — the pattern events,
          the marketplace, groups and cars share. */}
      <View style={[styles.toolsRow, toolsWidth]} onLayout={toTop.onToolsLayout}>
        {/* Focused, it scrolls up to the top — room for the results over the keyboard. */}
        <SearchPill value={query} onChangeText={handleQueryChange} placeholder="Search members..." onFocus={toTop.onSearchFocus} onBlur={toTop.onSearchBlur} />
        <FilterSummaryRow<string>
          value={location.choice}
          onApply={applyLocation}
          pills={[locationPill(location.choice)]}
          compact
        >
          {(choice, setDraft) => (
            <LocationFilterRow choice={choice} onChoose={setDraft} allLabel="All members" allIcon="users" allChoice />
          )}
        </FilterSummaryRow>
      </View>
      {/* Stays on the screen rather than in the panel: it explains the list
          you're looking at, not an option you're choosing. */}
      {location.fellBack && (
        <Text style={[styles.note, { color: colors.grey }]}>{NO_ZIP_NOTE}</Text>
      )}
      {location.others && <NoResultsNear radius={location.radius} />}
    </>
  );

  return (
    <>
      <View style={styles.content}>
      <FlatList
        // numColumns can't change on a mounted list — a new one when it does.
        key={`members-${columns}`}
        ref={scrollRef}
        data={allUsers}
        keyExtractor={(u) => u.user_id}
        ListHeaderComponent={ListHeader}
        numColumns={columns}
        // About three screens of rows either side, not the default ten: a fling
        // was mounting a hundred rows it had already passed.
        windowSize={7}
        initialNumToRender={10}
        maxToRenderPerBatch={6}
        columnWrapperStyle={columns > 1 ? styles.columnRow : undefined}
        renderItem={renderItem}
        ListEmptyComponent={
          // Any load, not only the first: a new filter isn't "No members found" yet.
          isFetching ? (
            columns > 1 ? (
              <View style={styles.skeletonColumns}>
                <SkeletonPeople count={8} style={styles.cell} />
                <SkeletonPeople count={8} style={styles.cell} />
              </View>
            ) : <SkeletonPeople count={8} style={{ paddingHorizontal: GUTTER }} />
          ) : (
            <EmptyState
              title={location.choice !== 'all' && !location.others
                ? `No members ${isNear(location.choice) ? `within ${location.radius} miles` : `in ${locationPill(location.choice).label}`}`
                : 'No members found'}
            />
          )
        }
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.3}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.list, { paddingTop: headerPad + MAIN_SCREEN_TOP_GAP }, toTop.contentMinHeight]}
        keyboardShouldPersistTaps="handled"
        onScroll={onScroll}
        scrollEventThrottle={16}
        refreshControl={<RefreshControl refreshing={false} onRefresh={handleRefresh} />}
      />
      </View>

      <UserSummaryModal
        userId={summary?.userId ?? null}
        origin={summary?.origin}
        onClose={() => setSummary(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content:     { flex: 1 },
  // The search and the filter pill, side by side.
  // On the gutter, and nudged up a little under the header.
  toolsRow:    { flexDirection: 'row', alignItems: 'center', gap: 8, margin: GUTTER },
  note:        { fontSize: 12, lineHeight: 17, paddingHorizontal: 12, marginBottom: 10 },

  regionRow:  { paddingHorizontal: 12, paddingBottom: 12, gap: 8 },
  regionChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: 999, borderWidth: 1,
  },
  regionChipText: { fontSize: 13, fontFamily: FONT_INTER.bold },
  list:        { paddingBottom: 80, flexGrow: 1 },
  // A tablet's two columns: on the gutter, COLUMN_GAP between them.
  columnRow:   { paddingHorizontal: GUTTER, gap: COLUMN_GAP },
  cell:        { flex: 1, marginBottom: 8 },
  skeletonColumns: { flexDirection: 'row', paddingHorizontal: GUTTER, gap: COLUMN_GAP },
});
