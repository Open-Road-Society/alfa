import React, { useState } from 'react';
import { View, StyleSheet, FlatList } from 'react-native';
import RefreshControl from '../../components/ui/RefreshControl';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useGetGroupDiscussionQuery } from '../../api/apiService';
import GroupThread from '../../components/groups/GroupThread';
import GroupItemDetailModal from '../../components/groups/GroupItemDetailModal';
import Spinner from '../../components/ui/Spinner';
import EmptyState from '../../components/ui/EmptyState';
import type { GroupsScreenProps } from '../../navigation/types';
import { ss } from '../../styles/shared';
import { GUTTER } from '../../constants/config';
import { useGridColumns, padGrid } from '../../hooks/useGridColumns';

/**
 * A group's discussion on a screen of its own (from a notification or the feed):
 * each as gandini's ThreadRow — thumbnail, title, two lines, who and when,
 * and the like / comment rail. A tap opens it.
 */
export default function GroupDiscussionScreen({ route }: GroupsScreenProps<'GroupDiscussion'>) {
  const { groupId } = route.params;
  const { data, isLoading, refetch } = useGetGroupDiscussionQuery({ groupId });
  const items = data?.entries ?? [];
  const [open, setOpen] = useState<any | null>(null);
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
        data={padGrid(items, cols)}
        keyExtractor={(p: any, i) => p?.internal_id ?? `fill-${i}`}
        renderItem={({ item }) => !item ? <View style={styles.gridCell} /> : (
          <View style={[styles.item, grid && styles.gridCell]}>
            <GroupThread kind="discussion" item={item} onPress={() => setOpen(item)} />
          </View>
        )}
        ListEmptyComponent={<EmptyState title="No discussion posts yet" />}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.list, grid && styles.gridList]}
        refreshControl={<RefreshControl refreshing={false} onRefresh={refetch} />}
      />
      <GroupItemDetailModal
        item={open}
        kind={open ? 'discussion' : null}
        visible={!!open}
        onClose={() => setOpen(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  list: { flexGrow: 1, paddingTop: 12, paddingBottom: 24 },
  item: { marginHorizontal: 12, marginBottom: 10 },
  // A tablet's grid: the screen's gutter round it, 16 between cards.
  gridList: { paddingHorizontal: GUTTER },
  gridRow: { gap: 16 },
  gridCell: { flex: 1, minWidth: 0, marginHorizontal: 0, marginBottom: 16 },
});
