import React, { useState } from 'react';
import {
  View, StyleSheet, FlatList,
} from 'react-native';
import { Text } from '../../theme/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useGetGroupMembersQuery } from '../../api/apiService';
import Spinner from '../../components/ui/Spinner';
import EmptyState from '../../components/ui/EmptyState';
import { colors, colors as palette } from '../../constants/colors';
import { useColors } from '../../hooks/useColors';
import type { GroupsScreenProps } from '../../navigation/types';
import type { GroupMember } from '../../types/api';
import { ss } from '../../styles/shared';
import { useRefreshControl } from '../../hooks/useRefreshControl';
import UserSummaryModal from '../../components/members/UserSummaryModal';
import { type SummaryOrigin } from '../../components/ui/SummaryModal';
import { PILL_RADIUS, COLOR_WHITE, GUTTER } from '../../constants/config';
import { useGridColumns, padGrid } from '../../hooks/useGridColumns';
import { FONT_INTER } from '../../constants/fonts';
import MemberRow from '../../components/members/MemberRow';
import { Badge, TextField } from 'gandini';

export default function GroupMembersScreen({ route }: GroupsScreenProps<'GroupMembers'>) {
  const { groupId } = route.params;
  const colors = useColors();
  const [query, setQuery] = useState('');
  // Tapping a member summarises them here rather than pushing their profile —
  // see UserSummaryModal. The full page is one button away inside it.
  const [userSummary, setUserSummary] = useState<{ userId: string; origin: SummaryOrigin | null } | null>(null);
  const { data: members = [], isLoading, refetch } = useGetGroupMembersQuery(groupId);
  const refreshControl = useRefreshControl(refetch);
  // A tablet's grid: 3 across upright, 4 on its side; a phone's one list.
  const cols = useGridColumns(1);
  const grid = cols > 1;

  const q = query.trim().toLowerCase();
  const active = members
    .filter((m) => m.status === 'active')
    .filter((m) => !q || (m.user?.username ?? '').toLowerCase().includes(q));

  if (isLoading) return <Spinner fullScreen />;

  return (
    <SafeAreaView style={ss.fill} edges={['bottom']}>
      <FlatList
        refreshControl={refreshControl}
        // Keyed on the count: a FlatList can't change its columns in place.
        key={cols}
        numColumns={cols}
        columnWrapperStyle={grid ? styles.gridRow : undefined}
        data={padGrid(active, cols)}
        keyExtractor={(m, i) => m?.user_id ?? `fill-${i}`}
        renderItem={({ item }) => (
          !item ? <View style={styles.gridCell} />
          : item.user ? (
            <MemberRow
              user={item.user}
              style={grid ? styles.gridCell : undefined}
              showStats={false}
              end={item.member_type === 'admin' ? <Badge label="Admin" bg={palette.primaryAlt} fg={COLOR_WHITE} /> : null}
              onPress={(origin) => item.user_id && setUserSummary({ userId: item.user_id, origin: origin ?? null })}
            />
          ) : grid ? <View style={styles.gridCell} /> : null
        )}
        ListHeaderComponent={
          <View>
            <View style={styles.searchBar}>
              <TextField
                icon="search"
                value={query}
                onChange={setQuery}
                a11yLabel="Search members by username"
                placeholder="Search by username..."
                keyboard="search"
                autoCapitalize="none"
                clearable
              />
            </View>
            <View style={[styles.listHeader, { backgroundColor: colors.segment, borderBottomColor: colors.border }]}>
              <Text style={[styles.listHeaderText, { color: colors.grey }]}>{active.length} Member{active.length !== 1 ? 's' : ''}</Text>
            </View>
          </View>
        }
        ListEmptyComponent={<EmptyState title={query ? 'No members match' : 'No members yet'} />}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.list, grid && styles.gridList]}
      />

      <UserSummaryModal
        userId={userSummary?.userId ?? null}
        origin={userSummary?.origin}
        onClose={() => setUserSummary(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  list:        { flexGrow: 1, paddingBottom: 24 },
  searchBar:   { margin: 12 },
  listHeader:  { paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1 },
  listHeaderText: { fontSize: 12, fontFamily: FONT_INTER.extrabold, textTransform: 'uppercase', letterSpacing: 0.5 },
  username:    { fontSize: 13, marginTop: 1 },
  // A tablet's grid: the screen's gutter round it, 16 between cards.
  gridList:    { paddingHorizontal: GUTTER },
  gridRow:     { gap: 16 },
  gridCell:    { flex: 1, minWidth: 0, marginBottom: 16 },
});
