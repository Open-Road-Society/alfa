import { useCallback, useEffect, useMemo, useState } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import { useGetUpcomingEventsQuery, useGetEventRegionsQuery } from '../../../api/apiService';
import { useLocationFilter, useNearFallback } from '../../../hooks/useLocationFilter';
import { categoryFor } from '../../../constants/eventTypes';
import type { SocietyEvent } from '../../../types/api';

/** The default window, and the one the filter's own list is fetched for. */
export const UPCOMING_DAYS = 30;

/** The date ranges on offer, in days — the List's and the Map's. */
export const EVENT_RANGES = [7, 30, 90, 180] as const;

/** A range's words: "Next 30 days", "Next 6 months". */
export const rangeLabel = (days: number) => (days === 180 ? 'Next 6 months' : `Next ${days} days`);

/**
 * Events' one search, filter and date range, held by the Events section
 * (EventsSection) and shared by all three of its views — List, Map and
 * Calendar — so what's typed and chosen carries across when the view changes,
 * and each view shows only what matches. murray's EventsSection holds the
 * same.
 *
 * - `location` and `category`: the Near me filter's panel (EventFilters).
 * - `query`: the search, matched against an event's title, venue and town
 *   (`matches`) — the list and map narrow by it here, the calendar day by day.
 * - `days`: the date range, for the List and the Map; the calendar pages by
 *   month instead. The default 30 days is the filter's own list; any other
 *   range is its own fetch, a longer one asking for more.
 *
 * Near me falls back, and shows everything when nothing's near, as it does
 * everywhere else.
 */
export function useEventsFilter() {
  // Nothing near: the closest events, up to 100 miles further out — not all.
  const location = useLocationFilter('near', { othersReach: 100 });
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [days, setDays] = useState<number>(UPCOMING_DAYS);
  const { data: regionsData } = useGetEventRegionsQuery();
  // State codes with something coming up; undefined (every state) until the
  // server says, or from a server that predates states.
  const states = regionsData?.states?.map((s) => s.code);
  const upcoming = useGetUpcomingEventsQuery({ limit: 100, days: UPCOMING_DAYS, ...location.params });
  const { data, isFetching } = upcoming;
  // Another range: its own fetch (100 is the server's cap for a month; a
  // longer window asks for more).
  const ranged = useGetUpcomingEventsQuery(
    days === UPCOMING_DAYS ? skipToken : { limit: days > UPCOMING_DAYS ? 300 : 100, days, ...location.params },
  );

  const { fallBack } = location;
  useEffect(() => {
    if (data?.near_unavailable) fallBack();
  }, [data?.near_unavailable, fallBack]);
  useNearFallback(location, {
    settled: !!data && !isFetching && !data.near_unavailable,
    empty: (data?.entries?.length ?? 0) === 0,
  });

  /** The range's events, before the type and the search. */
  const all = useMemo(
    () => (days === UPCOMING_DAYS ? data?.entries : ranged.data?.entries ?? data?.entries) ?? [],
    [days, data, ranged.data],
  );
  // Only types with something in the range — EventFilters keeps the selected one.
  const presentCategories = useMemo(() => new Set(all.map((e) => categoryFor(e.category).key)), [all]);

  const term = query.trim().toLowerCase();
  /** Whether an event matches the search: its title, its venue or its town. */
  const matches = useCallback(
    (e: SocietyEvent) => !term || [e.title, e.location, e.location_city_state].some((f) => f?.toLowerCase().includes(term)),
    [term],
  );
  /** The range's events of the chosen type that match the search — what the List and Map show. */
  const shown = useMemo(
    () => all.filter((e) => (!category || categoryFor(e.category).key === category) && matches(e)),
    [all, category, matches],
  );

  const ranging = days !== UPCOMING_DAYS;
  return {
    location, category, setCategory, states, presentCategories, all, shown, upcoming,
    query, setQuery, matches, days, setDays,
    /** The range's first load — nothing to show yet. */
    isLoading: ranging ? ranged.isLoading || (!ranged.data && upcoming.isLoading) : upcoming.isLoading,
    isFetching: ranging ? ranged.isFetching : isFetching,
    refetch: () => (ranging ? Promise.all([upcoming.refetch(), ranged.refetch()]) : upcoming.refetch()),
  };
}

export type EventsFilter = ReturnType<typeof useEventsFilter>;
