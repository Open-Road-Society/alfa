import React, { useState, useCallback, useEffect } from 'react';
import {
  View, StyleSheet, ScrollView, TouchableOpacity, FlatList,
} from 'react-native';
import { Text } from '../../theme/Text';
import { Image } from '../ui/AppImage';
import SharedModal from '../ui/SharedModal';
import { format } from 'date-fns';
import { MapPin, Clock, Check, X } from 'lucide-react-native';
import {
  useGetEventQuery,
  useAttendEventMutation,
  useDeclineEventMutation,
} from '../../api/apiService';
import Spinner from '../ui/Spinner';
import { useColors } from '../../hooks/useColors';
import { imageUrl } from '../../utils/image';
import { stripHtml } from '../../utils/text';
import { calendarDate } from '../../utils/calendarDate';
import { COMMON_RADIUS, COLOR_BLACK } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts'
import { openInMaps } from '../../utils/openInMaps';
import { usePagerWidth } from '../../hooks/usePagerWidth';


interface Props {
  eventId: string | null;
  onClose: () => void;
}

/**
 * Shared event-detail modal — used from the Society feed (featured + upcoming)
 * and the calendar, instead of pushing a sub-screen.
 */
export default function EventDetailSheet({ eventId, onClose }: Props) {
  const colors = useColors();
  const [galleryIndex, setGalleryIndex] = useState(0);
  // The gallery pages by its own measured width.
  const pager = usePagerWidth();

  // The last event shown, kept through the close slide so the pane doesn't
  // drop to a spinner on its way down.
  const [shownId, setShownId] = useState(eventId);
  useEffect(() => { if (eventId) setShownId(eventId); }, [eventId]);
  const { data: event, isLoading } = useGetEventQuery(shownId!, { skip: !shownId });
  const [attendEvent, { isLoading: attending }] = useAttendEventMutation();
  const [declineEvent, { isLoading: declining }] = useDeclineEventMutation();

  const handleOpenMaps = useCallback(() => {
    if (!event) return;
    openInMaps(event);
  }, [event]);

  const gallery = event?.gallery ?? [];
  const eventDay = calendarDate(event?.event_date);
  const date = eventDay ? format(eventDay, 'EEEE, MMMM d, yyyy') : null;

  return (
    // The app's one pane, filling the screen as the page sheet did, with its
    // X kept.
    <SharedModal
      visible={!!eventId}
      onClose={onClose}
      title={event?.title ?? 'Event'}
      fullHeight
      showClose
    >
        {isLoading || !event ? (
          <Spinner fullScreen />
        ) : (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
            {/* Gallery */}
            {gallery.length > 0 ? (
              <View>
                <FlatList
                  data={gallery}
                  keyExtractor={(g, i) => g.internal_id ?? g.filename ?? String(i)}
                  horizontal
                  pagingEnabled
                  onLayout={pager.onLayout}
                  showsHorizontalScrollIndicator={false}
                  onMomentumScrollEnd={(e) => setGalleryIndex(pager.pageOf(e))}
                  renderItem={({ item }) => (
                    <Image
                      source={{ uri: imageUrl(item.filename) ?? undefined }}
                      style={{ width: pager.width, aspectRatio: 16 / 9 }}
                      contentFit="cover"
                    />
                  )}
                />
                {gallery.length > 1 && (
                  <View style={styles.dotRow}>
                    {gallery.map((_, i) => (
                      <View key={i} style={[styles.dot, { backgroundColor: colors.greyLight }, i === galleryIndex && { backgroundColor: colors.primaryAlt }]} />
                    ))}
                  </View>
                )}
              </View>
            ) : (
              <View style={[{ width: pager.width, aspectRatio: 16 / 9 }, { backgroundColor: colors.primaryAlt }]} />
            )}

            {/* Title + meta */}
            <View style={[styles.infoBlock, { borderBottomColor: colors.border }]}>
              <Text style={[styles.title, { color: colors.fg }]}>{event.title}</Text>

              {date && (
                <View style={styles.metaRow}>
                  <Clock size={15} color={colors.grey} />
                  <Text style={[styles.metaText, { color: colors.grey }]}>
                    {date}{event.event_time ? ` · ${event.event_time}` : ''}
                  </Text>
                </View>
              )}

              {event.location ? (
                <TouchableOpacity style={styles.metaRow} onPress={handleOpenMaps}>
                  <MapPin size={15} color={colors.primaryAlt} />
                  <Text style={[styles.metaText, { color: colors.primaryAlt, fontWeight: '600' }]}>{event.location}</Text>
                </TouchableOpacity>
              ) : null}

              {/* RSVP */}
              <View style={styles.rsvpRow}>
                <TouchableOpacity
                  style={[styles.rsvpBtn, { backgroundColor: colors.primaryAlt }]}
                  onPress={() => attendEvent({ event_id: event.internal_id })}
                  disabled={attending}
                >
                  <Check size={16} color={COLOR_BLACK} />
                  <Text style={[styles.rsvpBtnText, { color: COLOR_BLACK }]}>Attend</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.rsvpBtn, { backgroundColor: colors.segment, borderWidth: 1, borderColor: colors.border }]}
                  onPress={() => declineEvent({ event_id: event.internal_id })}
                  disabled={declining}
                >
                  <X size={16} color={colors.fg} />
                  <Text style={[styles.rsvpBtnText, { color: colors.fg }]}>Decline</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Description */}
            <View style={styles.bodyBlock}>
              {event.body ? (
                <Text style={[styles.body, { color: colors.fg }]}>{stripHtml(event.body)}</Text>
              ) : (
                <Text style={[styles.muted, { color: colors.grey }]}>No description provided.</Text>
              )}
            </View>
          </ScrollView>
        )}
    </SharedModal>
  );
}

const styles = StyleSheet.create({
  scroll:  { paddingBottom: 40 },
  dotRow:  { flexDirection: 'row', justifyContent: 'center', gap: 5, paddingVertical: 8 },
  dot:     { width: 6, height: 6, borderRadius: 3 },
  infoBlock: { padding: 16, borderBottomWidth: 1 },
  title:   { fontSize: 22, fontFamily: FONT_INTER.bold, marginBottom: 10 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  metaText:{ fontSize: 14 },
  rsvpRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  rsvpBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 11, borderRadius: COMMON_RADIUS },
  rsvpBtnText: { fontSize: 15, fontFamily: FONT_INTER.bold },
  bodyBlock: { padding: 16 },
  body:    { fontSize: 15, lineHeight: 22 },
  muted:   { fontSize: 15, fontStyle: 'italic' },
});
