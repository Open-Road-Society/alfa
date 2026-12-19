import React, { memo } from 'react';
import { EventCard, COLOR_BLACK, shortTimeRange } from 'gandini';
import { useBrandColor } from '../../hooks/useBrandColor';
import { firstGalleryUrl } from '../../utils/image';
import {
  categoryFor, occurrenceDate, formatEventRange, ORS_EVENT_COLOR, orsBadgeLabel, eventCityState,
} from '../../constants/eventTypes';
import { calendarDate } from '../../utils/calendarDate';
import type { SocietyEvent } from '../../types/api';
import { useEventInterest } from './eventInterest';
import { useAppSelector } from '../../store/store';
import { useGetLoggedInUserQuery, useToggleEventBookmarkMutation } from '../../api/apiService';

/** An event — gandini's event card, with Attend and the bookmark. Every event card in the app. */
function EventGridCard({ event, onPress, interested, busy, onToggleInterest }: {
  event: SocietyEvent;
  onPress: (event: SocietyEvent) => void;
  /** Given by a list that tracks attending itself; otherwise the card does. */
  interested?: boolean;
  busy?: boolean;
  onToggleInterest?: (event: SocietyEvent) => void;
}) {
  const brand = useBrandColor();
  const own = useEventInterest(event, (event as any).day ?? null);
  const isLoggedIn = useAppSelector((st) => st.auth.isLoggedIn);
  const { data: me } = useGetLoggedInUserQuery(undefined, { skip: !isLoggedIn });
  const [toggleBookmark] = useToggleEventBookmarkMutation();
  const category = categoryFor(event.category);
  const badge = orsBadgeLabel(event);
  return (
    <>
    <EventCard
      title={event.title || 'Event'}
      photoUri={firstGalleryUrl(event.gallery, 'small')}
      badges={[
        { label: category.label, bg: category.color, fg: COLOR_BLACK },
        ...(badge ? [{ label: badge, bg: ORS_EVENT_COLOR, fg: COLOR_BLACK }] : []),
      ]}
      place={eventCityState(event) || undefined}
      date={calendarDate(occurrenceDate(event))}
      // The start time on the calendar tile; under the town, only a run of days.
      time={shortTimeRange(event.start_time)}
      when={formatEventRange(event) ?? undefined}
      attend={{
        on: interested ?? own.interested,
        busy: busy ?? own.busy,
        onPress: () => (onToggleInterest ? onToggleInterest(event) : own.onToggle()),
      }}
      bookmarked={!!(me as any)?.eventBookmarks?.includes(event.internal_id)}
      accent={brand}
      onBookmark={isLoggedIn ? () => { void toggleBookmark({ event_id: event.internal_id }); } : undefined}
      onPress={() => onPress(event)}
    />
    {onToggleInterest ? null : own.sheet}
    </>
  );
}

export default memo(EventGridCard);
