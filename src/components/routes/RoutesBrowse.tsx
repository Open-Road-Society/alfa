import React, { useCallback, useEffect, useState } from 'react';
import {
  View, StyleSheet, FlatList, type NativeScrollEvent, type NativeSyntheticEvent,
} from 'react-native';
import RefreshControl from '../ui/RefreshControl';
import { Text } from '../../theme/Text';
import { useGetRoutesQuery } from '../../api/apiService';
import RouteCard from '../cards/RouteCard';
import {
  DEFAULT_FILTERS, SORTS, buildRouteQuery,
} from '../routes/RouteFilters';
import FilterSummaryRow, { FilterChoiceRow, FilterDivider } from '../ui/FilterSummaryRow';
import SearchPill from '../ui/SearchPill';
import LocationFilterRow, { NO_ZIP_NOTE, locationPill } from '../ui/LocationFilterRow';
import { useLocationFilter, useNearFallback, isNear } from '../../hooks/useLocationFilter';
import NoResultsNear from '../ui/NoResultsNear';
import type { RouteSort } from '../../types/api';
import { useCreateRoute } from '../../hooks/useCreateRoute';
import Spinner from '../ui/Spinner';
import EmptyState from '../ui/EmptyState';
import { useColors } from '../../hooks/useColors';
import { useBrandColor } from '../../hooks/useBrandColor';
import ProScreenHeading from '../pro/ProScreenHeading';
import HeadingActionButton from '../ui/HeadingActionButton';
import { GUTTER } from '../../constants/config';

/**
 * Members' driving routes, to browse: a heading with the way to make one, a
 * search and where-to-look row, and the routes as the feed's cards. PRO ›
 * Routes and the Routes screen are both this, each under its own header.
 */
export default function RoutesBrowse({ headerPad, bottomPad, onScroll, listRef }: {
  /** The floating header's height — the list starts this far down. */
  headerPad: number;
  bottomPad: number;
  onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  listRef?: React.RefObject<FlatList<any> | null>;
}) {
  const colors = useColors();
  const brand = useBrandColor();
  // Pro gets the two ways to make one; everyone else, the pitch.
  const { create, upsell } = useCreateRoute();

  /**
   * Search on the left, the filter on the right — the members and cars
   * pattern. The filter's panel holds where (near me by default, measured
   * from your profile's zip) and the order.
   */
  const [query, setQuery] = useState('');
  // What's asked for trails the typing a beat, so a word isn't a request a letter.
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);
  const location = useLocationFilter('near');
  const [sort, setSort] = useState<RouteSort>(DEFAULT_FILTERS.sort);

  const { data, isLoading, isFetching, refetch } = useGetRoutesQuery({
    ...buildRouteQuery({ ...DEFAULT_FILTERS, sort }),
    ...(debounced ? { q: debounced } : {}),
    ...location.params,
  });
  const routes = data?.entries ?? [];

  // Near me with no zip to measure from falls back to everything, saying why.
  const { fallBack } = location;
  useEffect(() => {
    if (data?.near_unavailable) fallBack();
  }, [data?.near_unavailable, fallBack]);
  // Nothing near you: say so, then everything (still searched) under "Other
  // results". A new search asks near me again first.
  useNearFallback(location, {
    settled: !!data && !isFetching && !data.near_unavailable,
    empty: routes.length === 0,
    key: debounced,
  });

  const applyFilters = useCallback((next: { location: string; sort: RouteSort }) => {
    if (next.location !== location.choice) location.choose(next.location);
    setSort(next.sort);
  }, [location]);
  const sortLabel = SORTS.find((x) => x.key === sort)?.label ?? 'Newest';

  const onRefresh = useCallback(() => { refetch(); }, [refetch]);

  const header = (
    <>
      <ProScreenHeading
        title="Driving Routes"
        // Shown to everyone, as on the route cards: Pro gets the two ways to
        // make one (record a drive, or plot one already driven), a basic
        // member at their limit the pitch for Pro.
        action={<HeadingActionButton label="New route" onPress={create} accessibilityLabel="New route" />}
      />
      <View style={styles.toolsRow}>
        <SearchPill value={query} onChangeText={setQuery} placeholder="Search routes..." />
        <FilterSummaryRow<{ location: string; sort: RouteSort }>
          value={{ location: location.choice, sort }}
          onApply={applyFilters}
          pills={[
            locationPill(location.choice),
            // The order only when it isn't the default, so the pill stays short.
            ...(sort !== DEFAULT_FILTERS.sort ? [{ key: 'sort', label: sortLabel }] : []),
          ]}
          compact
        >
          {(draft, setDraft) => (
            <>
              <LocationFilterRow
                choice={draft.location}
                onChoose={(next) => setDraft((d) => ({ ...d, location: next }))}
                allLabel="All routes"
                allIcon="car"
              />
              {/* Unlabelled, ruled off like the location section above it. */}
              <View style={styles.sortGap}>
                <FilterChoiceRow<RouteSort>
                  options={SORTS}
                  selected={draft.sort}
                  onSelect={(next) => setDraft((d) => ({ ...d, sort: next }))}
                />
              </View>
              <FilterDivider last />
            </>
          )}
        </FilterSummaryRow>
      </View>
      {/* On the screen, not in the panel — it explains the list below. */}
      {location.fellBack && (
        <Text style={[styles.note, { color: colors.grey }]}>{NO_ZIP_NOTE}</Text>
      )}

      {location.others ? <NoResultsNear radius={location.radius} /> : null}
    </>
  );

  const empty = isLoading ? (
    <Spinner />
  ) : debounced || (location.choice !== 'all' && !location.others) ? (
    <EmptyState
      title={debounced
        ? `No routes match "${debounced}"`
        : `No routes ${isNear(location.choice)
          ? `within ${location.radius} miles`
          : `in ${locationPill(location.choice).label}`}`}
    />
  ) : (
    <EmptyState
      title="No routes yet"
      message="Record a drive, or plot one you've already done, with New route."
    />
  );

  return (
    <>
      <FlatList
        ref={listRef}
        data={routes}
        keyExtractor={(r) => r.internal_id}
        // The home feed's card, as-is: like, comment, its menu, and the
        // create button — and it opens the route the same way.
        renderItem={({ item }) => <View style={styles.card}><RouteCard route={item} /></View>}
        // An element, not a component: a component made here would remount on
        // every letter typed, and the search would lose the keyboard.
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        contentContainerStyle={{ paddingTop: headerPad, paddingBottom: bottomPad }}
        keyboardShouldPersistTaps="handled"
        onScroll={onScroll}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl refreshing={isFetching && !isLoading} onRefresh={onRefresh} progressViewOffset={headerPad} />
        }
      />
      {upsell}
    </>
  );
}

const styles = StyleSheet.create({
  sortGap: { paddingTop: 14 },

  // The search and the filter pill, side by side — MembersScreen's measures.
  toolsRow:    { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: GUTTER, marginBottom: 12 },
  note:        { fontSize: 12, lineHeight: 17, paddingHorizontal: 12, marginBottom: 6 },

  // The feed's gutter, so the cards sit exactly as they do there.
  card: { paddingHorizontal: GUTTER },
});
