import React, { useEffect, useMemo, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, FlatList, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Search, X, ShieldCheck, ShieldOff, UserMinus } from 'lucide-react-native';
import { TextInput } from '../../theme/Text';
import {
  useGetGroupMembersQuery,
  useRemoveGroupMemberMutation,
  useUpdateGroupMemberTypeMutation,
} from '../../api/apiService';
import SharedModal, { PANE_GUTTER } from '../ui/SharedModal';
import { useInputSurface, INPUT_TEXT_STYLE } from '../ui/FormInput';
import EmptyState from '../ui/EmptyState';
import MemberRow from '../members/MemberRow';
import { useAppSelector } from '../../store/store';
import { useColors } from '../../hooks/useColors';

/**
 * Manage a group's members — admins only, from the group's ⋯. Built like
 * Invite (GroupInviteModal): the pane, a search, then the member rows — but
 * only the people in the group, admins first. Each row's ⋯ adds what an admin
 * can do to them: Make admin or Remove admin, and Remove from group.
 *
 * The last admin can't be demoted here — a group nobody can run can't be
 * fixed from inside it. The server has the last word on removals, and its
 * reason is what's shown.
 */
export default function GroupManageMembersModal({ groupId, visible, onClose }: {
  groupId: string;
  visible: boolean;
  onClose: () => void;
}) {
  const c = useColors();
  const surface = useInputSurface();
  const insets = useSafeAreaInsets();
  const myId = useAppSelector((s) => s.auth.userInfo?.user_id);
  const [query, setQuery] = useState('');
  const { data: members = [] } = useGetGroupMembersQuery(groupId, { skip: !visible });
  const [updateMemberType] = useUpdateGroupMemberTypeMutation();
  const [removeMember] = useRemoveGroupMemberMutation();

  // Reset on opening rather than on closing — clearing while it animates away is visible.
  useEffect(() => { if (visible) setQuery(''); }, [visible]);

  const active = useMemo(() => members
    .filter((m) => m.status === 'active' && m.user)
    .sort((a, b) => (a.member_type === 'admin' ? 0 : 1) - (b.member_type === 'admin' ? 0 : 1)), [members]);
  const adminCount = active.filter((m) => m.member_type === 'admin').length;
  const term = query.trim().toLowerCase();
  const rows = term
    ? active.filter((m) => [m.user?.username, (m.user as any)?.firstName, (m.user as any)?.lastName]
      .some((x) => x?.toLowerCase().includes(term)))
    : active;

  const setRole = (m: (typeof active)[number]) => {
    const demoting = m.member_type === 'admin';
    const name = `@${m.user?.username ?? 'member'}`;
    if (demoting && adminCount <= 1) {
      Alert.alert('Last admin', 'This is the only admin. Make someone else an admin first.');
      return;
    }
    Alert.alert(
      demoting ? `Remove ${name} as an admin?` : `Make ${name} an admin?`,
      demoting ? 'They stay in the group.' : 'They can edit the group and manage its members.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: demoting ? 'Remove admin' : 'Make admin',
          style: demoting ? 'destructive' : 'default',
          onPress: async () => {
            try {
              await updateMemberType({ groupId, userId: m.user_id, memberType: demoting ? 'basic' : 'admin' }).unwrap();
            } catch (err: any) {
              Alert.alert("Couldn't change that", err?.data?.error ?? 'Please try again.');
            }
          },
        },
      ],
    );
  };

  const remove = (m: (typeof active)[number]) => {
    Alert.alert(
      `Remove @${m.user?.username ?? 'member'}?`,
      'They lose access to the group and can ask to join again.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await removeMember({ groupId, userId: m.user_id }).unwrap();
            } catch (err: any) {
              Alert.alert("Couldn't remove", err?.data?.error ?? 'Please try again.');
            }
          },
        },
      ],
    );
  };

  return (
    <SharedModal visible={visible} onClose={onClose} title="Manage members" fullHeight edgeToEdge>
      {/* Outside the list, so it stays put while the names scroll under it. */}
      <View style={styles.searchWrap}>
        <View style={[styles.searchBar, surface]}>
          <Search size={16} color={c.grey} />
          <TextInput
            style={[styles.searchInput, INPUT_TEXT_STYLE, { color: c.fg }]}
            value={query}
            onChangeText={setQuery}
            placeholder="Search members…"
            placeholderTextColor={c.placeholder}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery('')} hitSlop={8}>
              <X size={16} color={c.grey} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <FlatList
        data={rows}
        keyExtractor={(m) => m.user_id}
        renderItem={({ item: m }) => (
          <View style={styles.row}>
            <MemberRow
              user={m.user as any}
              compact
              showStats={false}
              admin={m.member_type === 'admin'}
              onPress={() => {}}
              extraOptions={m.user_id === myId ? undefined : [
                m.member_type === 'admin'
                  ? { label: 'Remove admin', Icon: ShieldOff, onPress: () => setTimeout(() => setRole(m), 300) }
                  : { label: 'Make admin', Icon: ShieldCheck, onPress: () => setTimeout(() => setRole(m), 300) },
                { label: 'Remove from group', Icon: UserMinus, destructive: true, onPress: () => setTimeout(() => remove(m), 300) },
              ]}
            />
          </View>
        )}
        style={styles.list}
        contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<EmptyState title={term ? 'No members match' : 'No members yet'} />}
      />
    </SharedModal>
  );
}

const styles = StyleSheet.create({
  searchWrap: { paddingHorizontal: PANE_GUTTER, paddingTop: 12, paddingBottom: 4 },
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 12, paddingVertical: 11 },
  searchInput: { flex: 1, padding: 0 },
  list: { flex: 1 },
  // The app's member row carries its own side margin; the pane's gutter is trimmed to match.
  listContent: { paddingTop: 8 },
  row: { alignSelf: 'stretch' },
});
