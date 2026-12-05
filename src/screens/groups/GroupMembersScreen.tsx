import React, { useState } from 'react';
import {
  View, StyleSheet, FlatList,
} from 'react-native';
import { Text, TextInput } from '../../theme/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Search } from 'lucide-react-native';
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
import { PILL_RADIUS, COLOR_WHITE } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';
import { useInputSurface, INPUT_TEXT_STYLE } from '../../components/ui/FormInput';
import MemberRow from '../../components/members/MemberRow';
import { Badge } from 'gandini';

export default function GroupMembersScreen({ route }: GroupsScreenProps<'GroupMembers'>) {
  const { groupId } = route.params;
  const colors = useColors();
  const inputSurface = useInputSurface();
  const [query, setQuery] = useState('');
  // Tapping a member summarises them here rather than pushing their profile —
  // see UserSummaryModal. The full page is one button away inside it.
  const [userSummary, setUserSummary] = useState<{ userId: string; origin: SummaryOrigin | null } | null>(null);
  const { data: members = [], isLoading, refetch } = useGetGroupMembersQuery(groupId);
  const refreshControl = useRefreshControl(refetch);

  const q = query.trim().toLowerCase();
  const active = members
    .filter((m) => m.status === 'active')
    .filter((m) => !q || (m.user?.username ?? '').toLowerCase().includes(q));

  if (isLoading) return <Spinner fullScreen />;

  return (
    <SafeAreaView style={ss.fill} edges={['bottom']}>
      <FlatList
        refreshControl={refreshControl}
        data={active}
        keyExtractor={(m) => m.user_id}
        renderItem={({ item }) => (
          item.user ? (
            <MemberRow
              user={item.user}
              showStats={false}
              end={item.member_type === 'admin' ? <Badge label="Admin" bg={palette.primaryAlt} fg={COLOR_WHITE} /> : null}
              onPress={(origin) => item.user_id && setUserSummary({ userId: item.user_id, origin: origin ?? null })}
            />
          ) : null
        )}
        ListHeaderComponent={
          <View>
            <View style={[styles.searchBar, inputSurface]}>
              <Search size={15} color={colors.grey} />
              <TextInput
                style={[styles.searchInput, { color: colors.fg }]}
                value={query}
                onChangeText={setQuery}
                placeholder="Search by username..."
                placeholderTextColor={colors.placeholder}
                autoCapitalize="none"
              />
            </View>
            <View style={[styles.listHeader, { backgroundColor: colors.segment, borderBottomColor: colors.border }]}>
              <Text style={[styles.listHeaderText, { color: colors.grey }]}>{active.length} Member{active.length !== 1 ? 's' : ''}</Text>
            </View>
          </View>
        }
        ListEmptyComponent={<EmptyState title={query ? 'No members match' : 'No members yet'} />}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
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
  searchBar:   {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    margin: 12, paddingHorizontal: 12, paddingVertical: 9,
  },
  searchInput: { ...INPUT_TEXT_STYLE, flex: 1 },
  listHeader:  { paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1 },
  listHeaderText: { fontSize: 12, fontFamily: FONT_INTER.extrabold, textTransform: 'uppercase', letterSpacing: 0.5 },
  username:    { fontSize: 13, marginTop: 1 },
});
