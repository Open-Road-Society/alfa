import React, { useState } from 'react';
import { View, StyleSheet, FlatList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useGetGroupDiscussionQuery } from '../../api/apiService';
import GroupThread from '../../components/groups/GroupThread';
import GroupItemDetailModal from '../../components/groups/GroupItemDetailModal';
import Spinner from '../../components/ui/Spinner';
import EmptyState from '../../components/ui/EmptyState';
import type { GroupsScreenProps } from '../../navigation/types';
import { ss } from '../../styles/shared';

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

  if (isLoading) return <Spinner fullScreen />;

  return (
    <SafeAreaView style={ss.fill} edges={['bottom']}>
      <FlatList
        keyboardShouldPersistTaps="handled"
        data={items}
        keyExtractor={(p: any) => p.internal_id}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <GroupThread kind="discussion" item={item} onPress={() => setOpen(item)} />
          </View>
        )}
        ListEmptyComponent={<EmptyState title="No discussion posts yet" />}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        onRefresh={refetch}
        refreshing={false}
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
});
