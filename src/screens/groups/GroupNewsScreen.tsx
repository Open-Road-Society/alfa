import React from 'react';
import {
  View, StyleSheet, FlatList,
} from 'react-native';
import RefreshControl from '../../components/ui/RefreshControl';
import { Text } from '../../theme/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatDistanceToNow } from 'date-fns';
import { Image } from '../../components/ui/AppImage';
import { useGetGroupNewsQuery } from '../../api/apiService';
import UserByline from '../../components/members/UserByline';
import Spinner from '../../components/ui/Spinner';
import EmptyState from '../../components/ui/EmptyState';
import { useColors } from '../../hooks/useColors';
import { firstGalleryUrl } from '../../utils/image';
import type { GroupsScreenProps } from '../../navigation/types';
import type { GroupNewsPost } from '../../types/api';
import { ExpandText } from 'gandini';
import { stripHtml } from '../../utils/text';
import { ss } from '../../styles/shared';
import { COMMON_RADIUS, COLOR_BLACK } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts'
import { GUTTER } from '../../constants/config';
import { useGridColumns, padGrid } from '../../hooks/useGridColumns';

function NewsCard({ post, cell }: { post: GroupNewsPost; cell?: boolean }) {
  const colors = useColors();
  const hero = firstGalleryUrl(post.gallery);
  const timeAgo = post.created_at
    ? formatDistanceToNow(new Date(post.created_at), { addSuffix: true })
    : '';
  return (
    <View style={[styles.card, cell && styles.gridCell, { backgroundColor: colors.card }]}>
      {hero && <Image source={{ uri: hero }} style={styles.cardImage} contentFit="cover" />}
      <View style={styles.cardBody}>
        <Text style={[styles.cardTitle, { color: colors.fg }]} numberOfLines={2}>{post.title}</Text>
        {post.body && (
          <View style={styles.cardText}><ExpandText role="body" tone="muted" lines={3} text={stripHtml(post.body)} /></View>
        )}
        <UserByline user={post.user} size={20} gap={6} meta={timeAgo} color={colors.grey} nameStyle={styles.metaText} />
      </View>
    </View>
  );
}

export default function GroupNewsScreen({ route }: GroupsScreenProps<'GroupNews'>) {
  const { groupId } = route.params;
  const { data, isLoading, refetch } = useGetGroupNewsQuery({ groupId });
  const posts = data?.entries ?? [];
  // A tablet's grid: 3 across upright, 4 on its side; a phone's one list.
  const cols = useGridColumns(1);
  const grid = cols > 1;

  if (isLoading) return <Spinner fullScreen />;

  return (
    <SafeAreaView style={ss.fill} edges={['bottom']}>
      <FlatList
        keyboardShouldPersistTaps="handled"
        // Keyed on the count: a FlatList can't change its columns in place.
        key={cols}
        numColumns={cols}
        columnWrapperStyle={grid ? styles.gridRow : undefined}
        data={padGrid(posts, cols)}
        keyExtractor={(p, i) => p?.internal_id ?? `fill-${i}`}
        renderItem={({ item }) => item ? <NewsCard post={item} cell={grid} /> : <View style={styles.gridCell} />}
        ListEmptyComponent={<EmptyState title="No news yet" />}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.list, grid && styles.gridList]}
        refreshControl={<RefreshControl refreshing={false} onRefresh={refetch} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  list:      { paddingBottom: 24 },
  card:      {
    marginHorizontal: 12, marginTop: 12,
    borderRadius: COMMON_RADIUS, overflow: 'hidden',
    shadowColor: COLOR_BLACK, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
  },
  cardImage: { width: '100%', aspectRatio: 16 / 9 },
  // A tablet's grid: the screen's gutter round it, 16 between cards.
  gridList:  { paddingHorizontal: GUTTER },
  gridRow:   { gap: 16 },
  gridCell:  { flex: 1, minWidth: 0, marginHorizontal: 0, marginTop: 16 },
  cardBody:  { padding: 12 },
  cardTitle: { fontSize: 16, fontFamily: FONT_INTER.bold, marginBottom: 6, lineHeight: 22 },
  cardText:  { marginBottom: 10 },
  metaText:  { fontSize: 12, fontFamily: FONT_INTER.regular },
});
