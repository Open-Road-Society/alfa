import React, { useState } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { Text } from '../../../theme/Text';
import EventMonthCalendar from '../../society/EventMonthCalendar';
import { NO_ZIP_NOTE } from '../../ui/LocationFilterRow';
import NoResultsNear from '../../ui/NoResultsNear';
import EventDaySheet from './EventDaySheet';
import { useEventsFilter } from './useEventsFilter';
import { useEventSheet } from '../../../providers/EventSheetProvider';
import { useRefreshControl } from '../../../hooks/useRefreshControl';
import { useColors } from '../../../hooks/useColors';
import { GUTTER } from '../../../constants/config';
import { useLayout } from 'gandini';
import type { SocietyEvent } from '../../../types/api';
import type { SectionScreenProps } from '../types';

/**
 * Events › Calendar: the landing's month calendar as the whole pane, under
 * the same search and filter. A day opens its events in a pane, as on the
 * landing; an event there opens the event.
 */
export default function EventsCalendarScreen({ headerPad, onScroll, bottomPad }: SectionScreenProps) {
  const colors = useColors();
  const { openEventSheet } = useEventSheet();
  const { location, category, upcoming } = useEventsFilter();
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
        {location.fellBack && (
          <Text style={[styles.note, { color: colors.grey }]}>{NO_ZIP_NOTE}</Text>
        )}
        {location.others && <NoResultsNear radius={location.radius} style={{ marginTop: 6 }} />}

        <View style={[styles.calendar, fill && styles.calendarFill]}>
          <EventMonthCalendar
            fill={fill}
            category={category ?? undefined}
            location={location.params}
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
  note: { fontSize: 12, lineHeight: 17, paddingHorizontal: GUTTER, marginTop: 6 },
  calendar: { marginTop: 12 },
  calendarFill: { flex: 1 },
});
