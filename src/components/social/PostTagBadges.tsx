import React, { useState } from 'react';
import { View, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { Text } from '../../theme/Text';
import { Image } from '../ui/AppImage';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Calendar, MapPin, User as UserIcon, Car as CarIcon } from 'lucide-react-native';
import {
  useGetPostTagsQuery, useGetUserCardQuery, useGetCarQuery, useGetEventQuery,
} from '../../api/apiService';
import UserByline from '../members/UserByline';
import BottomSheet from '../ui/SharedModal';
import { imageUrl, firstGalleryUrl } from '../../utils/image';
import { stripHtml } from '../../utils/text';
import { useColors } from '../../hooks/useColors';
import { format } from 'date-fns';
import type { AppStackParamList } from '../../navigation/types';
import type { Event } from '../../types/api';
import { calendarDate } from '../../utils/calendarDate';
import { COMMON_RADIUS, PILL_RADIUS, COLOR_WHITE } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';

type Nav = NativeStackNavigationProp<AppStackParamList>;

function kindFromEntryType(t: string): 'user' | 'car' | 'event' | null {
  if (t === 'user') return 'user';
  if (t === 'garagecar' || t === 'car') return 'car';
  if (t === 'event') return 'event';
  return null;
}

// ── Section wrapper (labeled, full-width card block) ──────────────────────────

/**
 * A labelled group of tags.
 *
 * No background of its own: the tags are already cards, and painting a card
 * behind a row of cards was two surfaces doing one job. The label and the gap
 * above it are what separate one group from the next.
 *
 * `stacked` is the half-width form used when cars and people sit beside each
 * other — its items run down the column one per row, since there is no room
 * for two across half a screen.
 */
function TagSection({ label, stacked, children }: {
  label: string;
  stacked?: boolean;
  children: React.ReactNode;
}) {
  const colors = useColors();
  return (
    <View style={stacked ? styles.column : styles.section}>
      <Text style={[styles.sectionLabel, { color: colors.grey }]}>{label}</Text>
      <View style={stacked ? styles.stack : styles.grid}>{children}</View>
    </View>
  );
}

// ── Individual rows (each resolves its own entity) ────────────────────────────

type Go = (fn: (nav: Nav) => void) => void;

/** `marked` leads the badge with a car mark — the car's half of a route's who-and-what row. */
function CarTagRow({ id, go, stacked, marked }: { id: string; go: Go; stacked?: boolean; marked?: boolean }) {
  const colors = useColors();
  const { data: car } = useGetCarQuery(id, { skip: !id });
  if (!car) return null;
  const img = car.profile_image ? imageUrl(car.profile_image, 'thumb') : firstGalleryUrl(car.gallery, 'thumb');
  const name = car.title || [car.year, car.make, car.model].filter(Boolean).join(' ') || 'Car';
  return (
    <TouchableOpacity
      style={[styles.badge, stacked ? styles.badgeStacked : styles.gridItem, { backgroundColor: colors.inputBg, borderColor: colors.border }]}
      onPress={() => go((n) => n.navigate('CarDetail', { carId: car.internal_id }))}
      activeOpacity={0.75}
    >
      {marked ? <CarIcon size={15} color={colors.grey} /> : null}
      {img
        ? <Image small source={{ uri: img }} style={styles.badgeThumb} contentFit="cover" />
        : <View style={[styles.badgeThumb, { backgroundColor: colors.segment }]} />}
      <Text style={[styles.badgeName, { color: colors.fg }]} numberOfLines={1}>{name}</Text>
    </TouchableOpacity>
  );
}

/** `marked` leads the badge with a person mark — the creator's half of a route's who-and-what row. */
function UserTagRow({ id, go, stacked, marked }: { id: string; go: Go; stacked?: boolean; marked?: boolean }) {
  const colors = useColors();
  const { data: user } = useGetUserCardQuery(id, { skip: !id });
  if (!user) return null;
  return (
    <TouchableOpacity
      style={[styles.badge, stacked ? styles.badgeStacked : styles.gridItem, { backgroundColor: colors.inputBg, borderColor: colors.border }]}
      onPress={() => go((n) => n.navigate('UserDetail', { userId: user.user_id, username: user.username }))}
      activeOpacity={0.75}
    >
      {marked ? <UserIcon size={15} color={colors.grey} /> : null}
      <UserByline user={user} size={28} gap={8} fill nameStyle={styles.byName} style={styles.by} />
    </TouchableOpacity>
  );
}

function EventTagRow({ id, onOpen, stacked }: { id: string; onOpen: (e: Event) => void; stacked?: boolean }) {
  const colors = useColors();
  const { data: event } = useGetEventQuery(id, { skip: !id });
  if (!event) return null;
  const img = firstGalleryUrl(event.gallery, 'thumb');
  return (
    <TouchableOpacity
      style={[styles.badge, stacked ? styles.badgeStacked : styles.gridItem, { backgroundColor: colors.inputBg, borderColor: colors.border }]}
      onPress={() => onOpen(event)}
      activeOpacity={0.75}
    >
      {img
        ? <Image small source={{ uri: img }} style={styles.badgeThumb} contentFit="cover" />
        : <View style={[styles.badgeThumb, styles.badgeThumbFallback, { backgroundColor: colors.segment }]}>
            <Calendar size={14} color={colors.grey} />
          </View>}
      <Text style={[styles.badgeName, { color: colors.fg }]} numberOfLines={1}>{event.title || 'Event'}</Text>
    </TouchableOpacity>
  );
}

// ── Event detail shown in the shared bottom-sheet modal ───────────────────────

function EventModalContent({ event, onViewFull }: { event: Event; onViewFull: () => void }) {
  const colors = useColors();
  const hero = firstGalleryUrl(event.gallery);
  let date: string | null = null;
  const eventDay = calendarDate(event.event_date);
  if (eventDay) {
    try { date = format(eventDay, 'EEEE, MMMM d, yyyy'); } catch { date = null; }
  }
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }}>
      {hero && <Image source={{ uri: hero }} style={styles.eventHero} contentFit="cover" />}
      {date && (
        <View style={styles.eventRow}>
          <Calendar size={16} color={colors.primaryAlt} />
          <Text style={[styles.eventRowText, { color: colors.fg }]}>
            {date}{event.event_time ? ` · ${event.event_time}` : ''}
          </Text>
        </View>
      )}
      {event.location && (
        <View style={styles.eventRow}>
          <MapPin size={16} color={colors.primaryAlt} />
          <Text style={[styles.eventRowText, { color: colors.fg }]}>{event.location}</Text>
        </View>
      )}
      {event.body ? <Text style={[styles.eventBody, { color: colors.muted }]}>{stripHtml(event.body)}</Text> : null}
      <TouchableOpacity style={[styles.viewBtn, { backgroundColor: colors.primaryAlt }]} onPress={onViewFull} activeOpacity={0.85}>
        <Text style={styles.viewBtnText}>View full event</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────

const uniq = (arr: string[]) => Array.from(new Set(arr));

interface PostTagBadgesProps {
  postId: string;
  /**
   * Lets the host dismiss itself before the target screen loads — a tagged
   * user or car opened from inside a modal should replace it, not stack on
   * top of it. Defaults to navigating straight away.
   */
  onNavigate?: (go: (nav: Nav) => void) => void;
  /**
   * Section headings, for a host whose tags mean something more particular
   * than "tagged" — on a route, the people are who drove it and the car is the
   * one it was driven in. Posts leave these alone.
   */
  labels?: { creator?: string; cars?: string; users?: string; events?: string };
  /**
   * The author, as a badge of its own ahead of the tags. A route shows who
   * recorded it in the same row style as who drove it, rather than as a
   * different kind of byline beside a list of people.
   */
  creatorId?: string;
  /**
   * Cars that belong with the entry whether or not they were tagged — a
   * route's own `car_id`, which routes saved before car tagging carry alone.
   * Merged with the tagged cars, so one car is never listed twice.
   */
  extraCarIds?: string[];
  /**
   * The creator and the car(s) as one unlabelled row, half each — each badge
   * led by a mark (a person, a car) — instead of a "Created
   * By" section and a cars section with headings. A route's detail uses it.
   */
  pairCreatorWithCars?: boolean;
}

export default function PostTagBadges({
  postId, onNavigate, labels, creatorId, extraCarIds, pairCreatorWithCars,
}: PostTagBadgesProps) {
  const nav = useNavigation<Nav>();
  const go = (fn: (n: Nav) => void) => (onNavigate ? onNavigate(fn) : fn(nav));
  const { data: tags } = useGetPostTagsQuery(postId, { skip: !postId });
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);

  const carIds: string[] = [];
  const userIds: string[] = [];
  const eventIds: string[] = [];
  (tags ?? []).forEach((t) => {
    const kind = kindFromEntryType(t.tag_entry_type);
    if (kind === 'car') carIds.push(t.tag_internal_id);
    else if (kind === 'user') userIds.push(t.tag_internal_id);
    else if (kind === 'event') eventIds.push(t.tag_internal_id);
  });

  const cars = uniq([...carIds, ...(extraCarIds ?? []).filter(Boolean)]);
  const users = uniq(userIds);
  const events = uniq(eventIds);

  const carsLabel = labels?.cars ?? 'Tagged Cars';
  const usersLabel = labels?.users ?? 'Tagged People';
  const eventsLabel = labels?.events ?? 'Tagged Events';

  if (!creatorId && cars.length + users.length + events.length === 0) return null;

  // Tagged-event detail modal
  const eventSheet = (
    <BottomSheet
      visible={!!selectedEvent}
      onClose={() => setSelectedEvent(null)}
      title={selectedEvent?.title || 'Event'}
    >
      {selectedEvent && (
        <EventModalContent
          event={selectedEvent}
          onViewFull={() => {
            const eventId = selectedEvent.internal_id;
            setSelectedEvent(null);
            go((n) => n.navigate('EventDetailModal', { eventId }));
          }}
        />
      )}
    </BottomSheet>
  );

  if (pairCreatorWithCars && creatorId) {
    return (
      <>
        <View style={styles.columns}>
          <View style={[styles.column, styles.stack]}>
            <UserTagRow id={creatorId} go={go} stacked marked />
          </View>
          <View style={[styles.column, styles.stack]}>
            {cars.map((id, i) => <CarTagRow key={`c-${id}-${i}`} id={id} go={go} stacked marked />)}
          </View>
        </View>
        {users.length > 0 && (
          <TagSection label={usersLabel}>
            {users.map((id, i) => <UserTagRow key={`u-${id}-${i}`} id={id} go={go} />)}
          </TagSection>
        )}
        {events.length > 0 && (
          <TagSection label={eventsLabel}>
            {events.map((id, i) => <EventTagRow key={`e-${id}-${i}`} id={id} onOpen={setSelectedEvent} />)}
          </TagSection>
        )}
        {eventSheet}
      </>
    );
  }

  return (
    <>
      {creatorId ? (
        <TagSection label={labels?.creator ?? 'Created By'}>
          <UserTagRow id={creatorId} go={go} />
        </TagSection>
      ) : null}
      {/* Cars on the left, people on the right — but only when there are both.
          One of them alone in a half-width column would leave the other half
          empty, so a lone section takes the full width and lays its own items
          out two across instead. */}
      {cars.length > 0 && users.length > 0 ? (
        <View style={styles.columns}>
          <TagSection label={carsLabel} stacked>
            {cars.map((id, i) => <CarTagRow key={`c-${id}-${i}`} id={id} go={go} stacked />)}
          </TagSection>
          <TagSection label={usersLabel} stacked>
            {users.map((id, i) => <UserTagRow key={`u-${id}-${i}`} id={id} go={go} stacked />)}
          </TagSection>
        </View>
      ) : (
        <>
          {cars.length > 0 && (
            <TagSection label={carsLabel}>
              {cars.map((id, i) => <CarTagRow key={`c-${id}-${i}`} id={id} go={go} />)}
            </TagSection>
          )}
          {users.length > 0 && (
            <TagSection label={usersLabel}>
              {users.map((id, i) => <UserTagRow key={`u-${id}-${i}`} id={id} go={go} />)}
            </TagSection>
          )}
        </>
      )}
      {events.length > 0 && (
        <TagSection label={eventsLabel}>
          {events.map((id, i) => <EventTagRow key={`e-${id}-${i}`} id={id} onOpen={setSelectedEvent} />)}
        </TagSection>
      )}

      {eventSheet}
    </>
  );
}

const styles = StyleSheet.create({
  // Matches the card inset either side of it, so the tags line up with the
  // sections above and below rather than sitting in their own margin.
  section:      { paddingHorizontal: 12, paddingTop: 16 },
  sectionLabel: { fontSize: 12, fontFamily: FONT_INTER.bold, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 8 },
  /**
   * Two columns, always.
   *
   * `space-between` with a width just under half is what fixes the count: a
   * gap-based row can fit three narrow items or one wide one depending on the
   * screen, so the grid changed shape between devices. This can only ever be
   * two, and the leftover 3% is the gutter.
   */
  grid:         { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  gridItem:     { width: '48.5%' },
  badgeStacked: { width: '100%' },

  // The two side-by-side sections, and one of them.
  columns:      { flexDirection: 'row', paddingHorizontal: 12, paddingTop: 16, gap: 10 },
  // `minWidth: 0` so a long car name shrinks its column rather than pushing
  // the other one off the screen.
  column:       { flex: 1, minWidth: 0 },
  // One per row: half a screen has no room for two across.
  stack:        { gap: 8 },

  // Fills whichever container it lands in — half of `grid`, all of `stack`.
  badge:        { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7, paddingLeft: 7, paddingRight: 10, borderRadius: PILL_RADIUS, borderWidth: 1 },
  badgeThumb:   { width: 28, height: 28, borderRadius: PILL_RADIUS },
  badgeThumbFallback: { alignItems: 'center', justifyContent: 'center' },
  badgeName:    { flex: 1, fontSize: 13, fontFamily: FONT_INTER.semibold },
  // The badge already carries the tap and, when marked, the leading icon —
  // the byline is just the photo and name filling the rest of it.
  by:           { flex: 1 },
  byName:       { fontSize: 13, fontFamily: FONT_INTER.semibold },

  eventHero:    { width: '100%', height: 160, borderRadius: 12, marginBottom: 14 },
  eventRow:     { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  eventRowText: { flex: 1, fontSize: 14, fontFamily: FONT_INTER.semibold },
  eventBody:    { fontSize: 14, lineHeight: 21, marginTop: 4, marginBottom: 16 },
  viewBtn:      { paddingVertical: 13, borderRadius: COMMON_RADIUS, alignItems: 'center', marginTop: 4 },
  viewBtnText:  { color: COLOR_WHITE, fontSize: 15, fontFamily: FONT_INTER.bold },
});
