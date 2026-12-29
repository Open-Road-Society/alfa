import React, { useCallback, useRef } from 'react';
import { ActivityIndicator, View, ScrollView, StyleSheet, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useScrollTopOnBack } from '../../hooks/useScrollTopOnBack';
import EmptyState from '../../components/ui/EmptyState';
import EventGridCard from './EventGridCard';
import { useGridInterest } from './useGridInterest';
import NoResultsNear from '../ui/NoResultsNear';
import { collapseMultiDay } from '../../constants/eventTypes';
import { EventCardGhost, GHOST_RATIOS, useLayout } from 'gandini';
import { useEventSheet } from '../../providers/EventSheetProvider';
import type { SocietyEvent } from '../../types/api';
import { useRefreshControl } from '../../hooks/useRefreshControl';
import { useGridColumns } from '../../hooks/useGridColumns';
import { rangeLabel, type EventsFilter } from '../sections/events/useEventsFilter';
import { GUTTER } from '../../constants/config';

/** Cards in the grid, once filtered — All events goes on as you scroll. */
const UPCOMING_SHOWN = 20;

/**
 * Events › List, the tab's default view: Events' heading and shared tools
 * (`top`, from EventsSection), then the range's events as a two-column grid —
 * the type, the location and the search all Events' own (`filter`), shared
 * with the map and the calendar, so they carry across when the view changes.
 * No title or type chips of its own: the heading names it, and the type is
 * in the Near me filter's panel.
 *
 * Shown under the home screen's header: `headerPad` is the space the header
 * takes (content starts under it), and `onScroll` is the header's
 * hide-on-scroll handler.
 */
export function EventsView({ headerPad, onScroll, scrollRef: givenRef, top, filter }: {
  headerPad: number;
  /** First in the scroll: Events' heading and view switch, then its tools. */
  top?: React.ReactNode;
  filter: EventsFilter;
  onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /** For a host that needs to move the scroll itself — the home screen's jump to the top. */
  scrollRef?: React.RefObject<ScrollView | null>;
}) {
  // A tablet's page has more room at its edges than a phone's.
  const { isPhone } = useLayout();
  const edge = isPhone ? null : { paddingHorizontal: TABLET_GUTTER };
  // The header's back button lands here at the top — see useScrollTopOnBack.
  const ownRef = useRef<ScrollView>(null);
  const scrollRef = givenRef ?? ownRef;
  useScrollTopOnBack(scrollRef);
  const insets = useSafeAreaInsets();
  // Two on a phone; a tablet's width takes the feed's 3 or 4, further apart.
  const cols = useGridColumns(2);
  const lanes = Array.from({ length: cols }, (_, i) => i);
  const laneGap = cols > 2 ? { gap: 16 } : null;

  const { openEventSheet } = useEventSheet();
  const { location, shown, query, days, isLoading, isFetching, refetch, everywhere, loadMore, loadingMore } = filter;
  const refreshControl = useRefreshControl(refetch, headerPad);
  const upcoming = everywhere ? shown : collapseMultiDay(shown).slice(0, UPCOMING_SHOWN);
  // Asked as the finger lifts or the scroll settles, not on every frame of it.
  const nearEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    if (contentSize.height - contentOffset.y - layoutMeasurement.height < layoutMeasurement.height * 2) loadMore();
  };
  const term = query.trim();

  // Stable, so the memoised cards don't all re-render with every change here.
  const openEvent = useCallback((event: SocietyEvent) =>
    openEventSheet({ eventId: event.internal_id, occurrenceDate: event.occurrence_date }), [openEventSheet]);
  // Attend for every card at once — one set of subscriptions, one car picker.
  const interest = useGridInterest();

  return (
    <>
    <ScrollView
      ref={scrollRef}
      refreshControl={refreshControl}
      contentContainerStyle={{ paddingTop: headerPad, paddingBottom: 88 + insets.bottom + 24 }}
      showsVerticalScrollIndicator={false}
      onScroll={onScroll}
      scrollEventThrottle={16}
      onScrollEndDrag={nearEnd}
      onMomentumScrollEnd={nearEnd}
    >
      {top}
      {/* Nothing near you: said once, then everything, wherever it is. */}
      {location.others && <NoResultsNear radius={location.radius} heading={null} style={styles.nearEmpty} />}

      {isLoading ? (
        <View style={[styles.mosaic, laneGap, edge]}>
          {lanes.map((col) => (
            <View key={col} style={styles.column}>
              {/* The cards' shapes in grey, so the list reads as about to fill. */}
              {GHOST_RATIOS.filter((_, i) => i % cols === col).map((r, i) => <EventCardGhost key={i} ratio={r} />)}
            </View>
          ))}
        </View>
      ) : upcoming.length === 0 ? (
        <EmptyState title={term ? `No events match “${term}”` : `Nothing in the ${rangeLabel(days).toLowerCase()}`} />
      ) : (
        // The cars mosaic's columns: alternating left and right, each card
        // its photo's shape (a card's height is only known once it loads).
        <View style={[styles.mosaic, laneGap, edge, isFetching && { opacity: 0.5 }]}>
          {lanes.map((col) => (
            <View key={col} style={styles.column}>
              {upcoming.filter((_, i) => i % cols === col).map((event, i) => (
                <EventGridCard
                  key={`${event.internal_id}-${event.day}-${col}-${i}`}
                  event={event}
                  onPress={openEvent}
                  interested={interest.isInterested(event)}
                  busy={interest.isBusy(event)}
                  onToggleInterest={interest.onToggle}
                />
              ))}
            </View>
          ))}
        </View>
      )}
      {loadingMore ? <ActivityIndicator style={styles.more} /> : null}
    </ScrollView>
    {interest.sheet}
    </>
  );
}

/** A tablet's page edge: the grid's own gap between cards, so the outer columns aren't tighter than the inner. */
const TABLET_GUTTER = 16;

const styles = StyleSheet.create({
  more: { marginTop: 20 },
  nearEmpty: { paddingHorizontal: GUTTER - 8, marginTop: 24 },
  // Top-aligned, so a card is never stretched to a neighbour's height.
  // The cars mosaic's spacing (CarColumns), a little room under the tools.
  mosaic: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 8, marginTop: 12 },
  column: { flex: 1, gap: 8 },
});
