import React, { useEffect, useMemo, useState } from 'react';
import {
  View, StyleSheet, TouchableOpacity, ActivityIndicator, Alert,
} from 'react-native';
import { Text } from '../../theme/Text';
import { TextField } from 'gandini';
import { Check, UserPlus } from 'lucide-react-native';
import {
  useSearchQuery,
  useGetGroupMembersQuery,
  useInviteGroupMemberMutation,
} from '../../api/apiService';
import UserByline from '../members/UserByline';
import EmptyState from '../ui/EmptyState';
import { useColors } from '../../hooks/useColors';
import type { User } from '../../types/api';
import { COMMON_RADIUS, COLOR_WHITE } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';

/** Long enough that each keystroke doesn't fire a search, short enough to feel live. */
const DEBOUNCE_MS = 300;
/** Below this a search matches half the club, so it doesn't run. */
const MIN_QUERY = 2;

/**
 * "Invite someone" for a group — type a name, pick from the matches, done.
 *
 * No shell of its own, so it can be dropped straight into whatever is already
 * on screen. That matters: this used to live only in a sheet, which meant
 * inviting from inside the roster panel had to close one modal and open
 * another, and a modal presented while its predecessor is still dismissing
 * simply never appears.
 *
 * People already in the group are shown as such rather than hidden, so an admin
 * looking for someone they think they invited gets an answer instead of an
 * empty list.
 */
export default function GroupInviteSearch({
  groupId,
  active = true,
  autoFocus = false,
  compact = false,
}: {
  groupId: string;
  /** Paused when off screen — stops the search and roster queries running. */
  active?: boolean;
  autoFocus?: boolean;
  /** Tighter metrics for sitting inside another panel. */
  compact?: boolean;
}) {
  const c = useColors();
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  /** Who's been invited in this sitting, so their row can say so. */
  const [invited, setInvited] = useState<string[]>([]);
  const [pending, setPending] = useState<string | null>(null);

  const [inviteMember] = useInviteGroupMemberMutation();
  const { data: members = [] } = useGetGroupMembersQuery(groupId, { skip: !active });
  const { data: results, isFetching } = useSearchQuery(debounced, {
    skip: !active || debounced.length < MIN_QUERY,
  });

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [query]);

  // Cleared on becoming active rather than on leaving — resetting while it
  // animates away is visible.
  useEffect(() => {
    if (active) { setQuery(''); setDebounced(''); setInvited([]); }
  }, [active]);

  /** user_id → what the group already thinks of them. */
  const existing = useMemo(() => {
    const map = new Map<string, string>();
    members.forEach((m) => { if (m.user_id) map.set(m.user_id, m.status ?? 'active'); });
    return map;
  }, [members]);

  const users: User[] = results?.users ?? [];

  const invite = async (user: User) => {
    if (pending) return;
    setPending(user.user_id);
    try {
      await inviteMember({ groupId, userId: user.user_id }).unwrap();
      setInvited((prev) => [...prev, user.user_id]);
    } catch (err: any) {
      Alert.alert(
        "Couldn't invite",
        err?.data?.error ?? 'Something went wrong. Please try again.',
      );
    } finally {
      setPending(null);
    }
  };

  const statusFor = (user: User): string | null => {
    if (invited.includes(user.user_id)) return 'Invited';
    const status = existing.get(user.user_id);
    if (status === 'active') return 'Member';
    if (status === 'invited') return 'Invited';
    if (status === 'pending') return 'Requested';
    return null;
  };

  return (
    <View style={compact ? styles.bodyCompact : styles.body}>
      <TextField
        value={query}
        onChange={setQuery}
        placeholder="Search members by username…"
        icon="search"
        clearable
        keyboard="search"
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus={autoFocus}
      />

      {debounced.length < MIN_QUERY ? (
        <Text style={[styles.hint, { color: c.grey }]}>
          Type at least {MIN_QUERY} characters to find someone.
        </Text>
      ) : isFetching ? (
        <ActivityIndicator color={c.primaryAlt} style={styles.loader} />
      ) : users.length === 0 ? (
        <EmptyState title="No members found" message="Try a different username." />
      ) : (
        // A short list, mapped rather than virtualised: the search caps well
        // below the point where a FlatList would earn its keep, and this always
        // sits inside something that scrolls itself.
        users.map((user) => {
          const status = statusFor(user);
          const busy = pending === user.user_id;
          return (
            <UserByline
              key={user.user_id}
              user={user}
              size={compact ? 32 : 38}
              gap={12}
              fill
              nameStyle={styles.username}
              style={[styles.row, { borderBottomColor: c.borderDark }]}
            >
              {status ? (
                <View style={[styles.statusPill, { backgroundColor: c.segment }]}>
                  <Check size={12} color={c.grey} strokeWidth={3} />
                  <Text style={[styles.statusText, { color: c.grey }]}>{status}</Text>
                </View>
              ) : (
                <TouchableOpacity
                  style={[
                    styles.inviteBtn,
                    compact && styles.inviteBtnCompact,
                    { backgroundColor: c.primaryAlt },
                    busy && styles.inviteBtnBusy,
                  ]}
                  onPress={() => invite(user)}
                  disabled={busy}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel={`Invite @${user.username}`}
                >
                  {busy
                    ? <ActivityIndicator size="small" color={COLOR_WHITE} />
                    : (
                      <>
                        <UserPlus size={14} color={COLOR_WHITE} strokeWidth={2.6} />
                        <Text style={styles.inviteText}>Invite</Text>
                      </>
                    )}
                </TouchableOpacity>
              )}
            </UserByline>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  body:        { padding: 16, paddingBottom: 40 },
  bodyCompact: { paddingTop: 4 },
  hint:   { fontSize: 13, marginTop: 16, textAlign: 'center' },
  loader: { marginTop: 24 },

  row: { paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  username: { fontSize: 15, fontFamily: FONT_INTER.extrabold },

  inviteBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    minWidth: 92, paddingHorizontal: 14, paddingVertical: 9, borderRadius: COMMON_RADIUS,
  },
  inviteBtnCompact: { minWidth: 0, paddingHorizontal: 11, paddingVertical: 7 },
  inviteBtnBusy: { opacity: 0.7 },
  inviteText: { fontSize: 13, fontFamily: FONT_INTER.extrabold, color: COLOR_WHITE },

  statusPill: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999,
  },
  statusText: { fontSize: 12, fontFamily: FONT_INTER.bold },
});
