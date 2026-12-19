import React, { useState } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import EventMonthCalendar from '../../society/EventMonthCalendar';
import NoResultsNear from '../../ui/NoResultsNear';
import EventDaySheet from './EventDaySheet';
import type { EventsFilter } from './useEventsFilter';
import { useEventSheet } from '../../../providers/EventSheetProvider';
import { useRefreshControl } from '../../../hooks/useRefreshControl';
import { useLayout } from 'gandini';
import type { SocietyEvent } from '../../../types/api';

/**
 * Events › Calendar: the month calendar as the whole pane, under Events'
 * heading and shared tools (`top`). What it shows is Events' own filter
 * (`filter`) — the location and type from the same Near me panel, and each
 * day's events narrowed by the same search — so it agrees with the List and
 * the Map. No date range: it pages by month. A day opens its events in a
 * pane; an event there opens the event.
 */
export default function EventsCalendarScreen({ headerPad, onScroll, bottomPad, top, filter }: {
  headerPad: number;
  onScroll?: (e: any) => void;
  bottomPad: number;
  /** First in the scroll: Events' heading and view switch, then its tools. */
  top?: React.ReactNode;
  filter: EventsFilter;
}) {
  const { openEventSheet } = useEventSheet();
  const { location, category, upcoming, matches } = filter;
  const [day, setDay] = useState<{ date: Date; events: SocietyEvent[] } | null>(null);
  // The calendar holds its own month query; a pull refreshes the filter's
  // list, and the calendar's goes with it (both provide 'SocietyEvent').
  const refreshControl = useRefreshControl(upcoming.refetch, headerPad);
  // A tablet's month fills the pane, edge to edge less a gutter, top to bottom.
  const { isPhone } = useLayout();
  const fill = !isPhone;

  return (
    <>
      <ScrollView
        refreshControl={refreshControl}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[{ paddingTop: headerPad, paddingBottom: bottomPad }, fill && { flexGrow: 1, paddingBottom: bottomPad + 16 }]}
      >
        {top}
        {location.others && <NoResultsNear radius={location.radius} heading={null} style={{ marginTop: 24 }} />}

        <View style={[styles.calendar, fill && styles.calendarFill]}>
          <EventMonthCalendar
            fill={fill}
            category={category ?? undefined}
            location={location.params}
            matches={matches}
            onSelectDay={(date, events) => setDay({ date, events })}
          />
        </View>
      </ScrollView>

      <EventDaySheet
        day={day}
        onClose={() => setDay(null)}
        onOpenEvent={(e) => openEventSheet({ eventId: e.internal_id, occurrenceDate: e.occurrence_date })}
      />
    </>
  );
}

const styles = StyleSheet.create({
  calendar: { marginTop: 12 },
  calendarFill: { flex: 1 },
});
