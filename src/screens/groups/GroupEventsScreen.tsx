import React from 'react';
import {
  View, StyleSheet, FlatList, TouchableOpacity,
} from 'react-native';
import { Text } from '../../theme/Text';
import { Image } from '../../components/ui/AppImage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { format } from 'date-fns';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useGetEventsQuery } from '../../api/apiService';
import Spinner from '../../components/ui/Spinner';
import EmptyState from '../../components/ui/EmptyState';
import { colors } from '../../constants/colors';
import { useColors } from '../../hooks/useColors';
import { firstGalleryUrl } from '../../utils/image';
import type { GroupsScreenProps, AppStackParamList } from '../../navigation/types';
import type { Event } from '../../types/api';
import { ss } from '../../styles/shared';
import { calendarDate } from '../../utils/calendarDate';
import { useRefreshControl } from '../../hooks/useRefreshControl';
import { FONT_INTER } from '../../constants/fonts';

type AppNav = NativeStackNavigationProp<AppStackParamList>;

function EventRow({ event, onPress }: { event: Event; onPress: () => void }) {
  const colors = useColors();
  const hero = firstGalleryUrl(event.gallery);
  const eventDay = calendarDate(event.event_date);
  const date = eventDay ? format(eventDay, 'MMM d') : null;
  return (
    <TouchableOpacity style={[ss.listRow, { backgroundColor: colors.card, borderBottomColor: colors.border }]} onPress={onPress} activeOpacity={0.8}>
      {hero
        ? <Image source={{ uri: hero }} style={styles.thumb} contentFit="cover" />
        : <View style={[styles.thumb, styles.thumbPlaceholder]} />
      }
      <View style={styles.info}>
        {date && <Text style={styles.date}>{date}</Text>}
        <Text style={[styles.title, { color: colors.fg }]} numberOfLines={2}>{event.title}</Text>
        {event.location && <Text style={[styles.location, { color: colors.grey }]} numberOfLines={1}>{event.location}</Text>}
      </View>
    </TouchableOpacity>
  );
}

export default function GroupEventsScreen({ route }: GroupsScreenProps<'GroupEvents'>) {
  const { groupId } = route.params;
  const navigation = useNavigation<AppNav>();
  const { data, isLoading, refetch } = useGetEventsQuery({ group_id: groupId, limit: 20 });
  const refreshControl = useRefreshControl(refetch);
  const events = data?.entries ?? [];

  if (isLoading) return <Spinner fullScreen />;

  return (
    <SafeAreaView style={ss.fill} edges={['bottom']}>
      <FlatList
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
        data={events}
        keyExtractor={(e) => e.internal_id}
        renderItem={({ item }) => (
          <EventRow
            event={item}
            onPress={() => navigation.navigate('EventDetailModal', { eventId: item.internal_id })}
          />
        )}
        ListEmptyComponent={<EmptyState title="No events for this group" />}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  list:             { flexGrow: 1, paddingBottom: 24 },
  thumb:            { width: 72, height: 54, borderRadius: 8 },
  thumbPlaceholder: { backgroundColor: colors.primaryAlt },
  info:             { flex: 1 },
  date:             { fontSize: 11, fontFamily: FONT_INTER.bold, color: colors.primaryAlt, marginBottom: 2 },
  title:            { fontSize: 14, fontFamily: FONT_INTER.bold, lineHeight: 20 },
  location:         { fontSize: 12, marginTop: 2 },
});
