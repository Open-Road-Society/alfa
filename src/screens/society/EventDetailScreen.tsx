import React, { useState, useCallback } from 'react';
import {
  View, StyleSheet, ScrollView, TouchableOpacity, FlatList, Linking,
} from 'react-native';
import { Text } from '../../theme/Text';
import { Image } from '../../components/ui/AppImage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { format } from 'date-fns';
import { MapPin, Clock, Check, X } from 'lucide-react-native';
import {
  useGetEventQuery,
  useAttendEventMutation,
  useDeclineEventMutation,
  useGetPostsQuery,
} from '../../api/apiService';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import FeedItemCard from '../../components/cards/FeedItemCard';
import Spinner from '../../components/ui/Spinner';
import EmptyState from '../../components/ui/EmptyState';
import { colors } from '../../constants/colors';
import { useColors } from '../../hooks/useColors';
import { firstGalleryUrl, imageUrl } from '../../utils/image';
import type { AppStackParamList } from '../../navigation/types';
import type { Post } from '../../types/api';
import { stripHtml } from '../../utils/text';
import { ss } from '../../styles/shared';
import { calendarDate } from '../../utils/calendarDate';
import { useRefreshControl } from '../../hooks/useRefreshControl';
import { useViewableIds } from '../../hooks/useViewableIds';
import { COMMON_RADIUS, COLOR_WHITE } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts'
import { openInMaps } from '../../utils/openInMaps';
import { usePagerWidth } from '../../hooks/usePagerWidth';

type Tab = 'info' | 'posts';

// Reached only as the root "EventDetailModal" route now — the society stack's
// own EventDetail entry went with the old events screen.
export default function EventDetailScreen({ route }: { route: { params: { eventId: string } } }) {
  const { eventId } = route.params;
  const appNav = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const colors = useColors();
  const [tab, setTab] = useState<Tab>('info');
  const [galleryIndex, setGalleryIndex] = useState(0);
  // The gallery pages by its own measured width.
  const pager = usePagerWidth();

  const { data: event, isLoading, refetch } = useGetEventQuery(eventId);
  const refreshControl = useRefreshControl(refetch);
  const [attendEvent, { isLoading: attending }] = useAttendEventMutation();
  const [declineEvent, { isLoading: declining }] = useDeclineEventMutation();
  // So a post's video stops when its card scrolls off the Posts tab.
  const { listProps: viewability, isVisible } = useViewableIds<Post>((p) => p.internal_id);
  const { data: postsData } = useGetPostsQuery(
    { event_id: eventId, limit: 20 },
    { skip: tab !== 'posts' }
  );

  const handleOpenMaps = useCallback(() => {
    if (!event) return;
    openInMaps(event);
  }, [event]);

  if (isLoading || !event) return <Spinner fullScreen />;

  const gallery = event.gallery ?? [];
  const eventDay = calendarDate(event.event_date);
  const date = eventDay ? format(eventDay, 'EEEE, MMMM d, yyyy') : null;
  const posts = postsData?.entries ?? [];

  const header = (
    <View>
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
            onMomentumScrollEnd={(e) => {
              setGalleryIndex(pager.pageOf(e));
            }}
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
                <View key={i} style={[styles.dot, i === galleryIndex && styles.dotActive]} />
              ))}
            </View>
          )}
        </View>
      ) : (
        <View style={[{ width: pager.width, aspectRatio: 16 / 9 }, styles.imagePlaceholder]} />
      )}

      {/* Title + meta */}
      <View style={[styles.infoBlock, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.fg }]}>{event.title}</Text>

        {date && (
          <View style={styles.metaRow}>
            <Clock size={15} color={colors.grey} />
            <Text style={[styles.metaText, { color: colors.grey }]}>{date}{event.event_time ? ` · ${event.event_time}` : ''}</Text>
          </View>
        )}

        {event.location ? (
          <TouchableOpacity style={styles.metaRow} onPress={handleOpenMaps}>
            <MapPin size={15} color={colors.primaryAlt} />
            <Text style={[styles.metaText, styles.metaLink]}>{event.location}</Text>
          </TouchableOpacity>
        ) : null}

        {/* RSVP buttons */}
        <View style={styles.rsvpRow}>
          <TouchableOpacity
            style={[styles.rsvpBtn, styles.rsvpAttend]}
            onPress={() => attendEvent({ event_id: eventId })}
            disabled={attending}
          >
            <Check size={16} color={COLOR_WHITE} />
            <Text style={styles.rsvpBtnText}>Attend</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.rsvpBtn, { backgroundColor: colors.segment, borderWidth: 1, borderColor: colors.border }]}
            onPress={() => declineEvent({ event_id: eventId })}
            disabled={declining}
          >
            <X size={16} color={colors.fg} />
            <Text style={[styles.rsvpBtnText, { color: colors.fg }]}>Decline</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Tabs */}
      <View style={[ss.tabBar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        {(['info', 'posts'] as Tab[]).map((t) => (
          <TouchableOpacity
            key={t}
            style={[ss.tabItem, tab === t && styles.tabItemActive]}
            onPress={() => setTab(t)}
          >
            <Text style={[ss.tabText, { color: colors.grey }, tab === t && styles.tabTextActive]}>
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Info tab content */}
      {tab === 'info' && (
        <View style={[styles.bodyBlock, { backgroundColor: colors.card }]}>
          {event.body ? (
            <Text style={[styles.body, { color: colors.fg }]}>{stripHtml(event.body)}</Text>
          ) : (
            <Text style={[styles.muted, { color: colors.grey }]}>No description provided.</Text>
          )}
        </View>
      )}
    </View>
  );

  if (tab === 'posts') {
    return (
      <SafeAreaView style={ss.fill} edges={['bottom']}>
        <FlatList
          data={posts}
          keyExtractor={(p) => p.internal_id}
          ListHeaderComponent={header}
          {...viewability}
          renderItem={({ item }) => (
            <FeedItemCard
              post={item}
              onPress={() => appNav.navigate('PostDetailModal', { postId: item.internal_id })}
              visible={isVisible(item.internal_id)}
            />
          )}
          ListEmptyComponent={<EmptyState title="No posts yet" />}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={ss.fill} edges={['bottom']}>
      <ScrollView refreshControl={refreshControl} showsVerticalScrollIndicator={false} contentContainerStyle={styles.list}>
        {header}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  list:            { paddingBottom: 32 },
  imagePlaceholder:{ backgroundColor: colors.primaryAlt },
  dotRow:          { flexDirection: 'row', justifyContent: 'center', gap: 5, paddingVertical: 8 },
  dot:             { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.greyLight },
  dotActive:       { backgroundColor: colors.primaryAlt },
  infoBlock:       { padding: 16, borderBottomWidth: 1 },
  title:           { fontSize: 22, fontFamily: FONT_INTER.bold, marginBottom: 10 },
  metaRow:         { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  metaText:        { fontSize: 14 },
  metaLink:        { color: colors.primaryAlt, fontWeight: '600' },
  rsvpRow:         { flexDirection: 'row', gap: 10, marginTop: 14 },
  rsvpBtn:         { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 11, borderRadius: COMMON_RADIUS },
  rsvpAttend:      { backgroundColor: colors.primaryAlt },
  rsvpBtnText:     { fontSize: 15, fontFamily: FONT_INTER.bold, color: COLOR_WHITE },
  tabItemActive:   { borderBottomColor: colors.primaryAlt },
  tabTextActive:   { color: colors.primaryAlt },
  bodyBlock:       { padding: 16 },
  body:            { fontSize: 15, lineHeight: 22 },
  muted:           { fontSize: 15, fontStyle: 'italic' },
});
