import React, { useMemo } from 'react';
import { View } from 'react-native';
import { EventsMapView, mappableEvents } from '../../society/EventsMap';
import EmptyState from '../../ui/EmptyState';
import { MapTopFade } from '../../ui/mapLook';
import { useEventSheet } from '../../../providers/EventSheetProvider';
import { collapseMultiDay } from '../../../constants/eventTypes';
import { ss } from '../../../styles/shared';
import type { EventsFilter } from './useEventsFilter';

/**
 * Events › Map: the map as the whole pane, laid out as Photography's — it
 * runs full-bleed up to the screen's top, behind the header and the main
 * tabs (which drop their ground over it), with the shared map look and a
 * dark fade over its top (mapLook) so the header, the heading and the tools
 * read over any tiles. `top` — the heading with its view switch, then the
 * shared search, filter and date range — sits just below the header; a
 * tapped pin's cards just above the tab bar. What's pinned is Events' own
 * filter (`filter`), the same the List and Calendar show. Nothing scrolls,
 * so the header stays put.
 */
export default function EventsMapScreen({ headerPad, bottomPad, top, filter }: {
  headerPad: number;
  bottomPad: number;
  top?: React.ReactNode;
  filter: EventsFilter;
}) {
  const { openEventSheet } = useEventSheet();
  const { location, shown, isFetching } = filter;
  const mapped = useMemo(() => mappableEvents(collapseMultiDay(shown)), [shown]);

  return (
    <View style={ss.fill}>
      <EventsMapView
        events={mapped}
        // Near me from the phone's position: start on the member, the near-me circle filling the map.
        center={location.params.near_lat != null && location.params.near_lng != null
          ? { lat: Number(location.params.near_lat), lng: Number(location.params.near_lng), miles: location.radius }
          : null}
        // No sheet to close first here: straight to the event.
        onOpenEvent={(e) => openEventSheet({ eventId: e.internal_id, occurrenceDate: e.occurrence_date })}
        // The heading row brings its own room above it, as Photography's does.
        topInset={headerPad}
        bottomInset={bottomPad + 8}
        overlay={<MapTopFade />}
        style={ss.fill}
        tools={(
          <>
            {top}
            {/* The map draws nothing without a pin to frame. */}
            {mapped.length === 0 && !isFetching && (
              <EmptyState title="No events to map" message="Nothing with an address in this range." />
            )}
          </>
        )}
      />
    </View>
  );
}
