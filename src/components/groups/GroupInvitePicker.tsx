import React, { useState } from 'react';
import {
  View, StyleSheet, ScrollView, type StyleProp, type ViewStyle,
} from 'react-native';
import { TextField, Dropdown } from 'gandini';
import { X } from 'lucide-react-native';
import { useSearchQuery } from '../../api/apiService';
import UserByline from '../members/UserByline';
import { useRoomAbove } from '../../keyboard/FormScrollView';
import { useColors } from '../../hooks/useColors';
import { useBrandColor } from '../../hooks/useBrandColor';
import { useDebounced } from '../../hooks/useDebounced';
import { useAppSelector } from '../../store/store';
import { toPerson } from '../../utils/person';
import type { User } from '../../types/api';
import { PILL_RADIUS } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';

/** Below this a search matches half the club, so it doesn't run. */
const MIN_QUERY = 2;
/** The most the results take above the field before they scroll — PostTagPicker's. */
const SUGGEST_MAX_H = 220;

/**
 * Pick people to invite to a group that doesn't exist yet.
 *
 * GroupInviteSearch's sibling, and deliberately built the same way — the same
 * search, the same rows — but it can't *be* that one: that invites on the tap,
 * against a group id, and here there's no group to invite anyone to until the
 * form is submitted. So a tap only adds someone to the list, and the list goes
 * up with the create call, where the server invites them once the group is
 * saved (see horacio's groupController.createEntry).
 *
 * The picked set sits above the search as chips, so it survives the search
 * text changing under it: you can look for three people in turn and still see
 * all three.
 *
 * The results float over the form, on the field's top edge, the way every
 * other search field's do (PostTagPicker, AutocompleteField) — above, because
 * below is the keyboard, and floating, so they never shove the form around.
 * A tap adds the member and clears the search for the next one.
 */
export default function GroupInvitePicker({
  selected,
  onChange,
  style,
}: {
  selected: User[];
  onChange: (next: User[]) => void;
  /** Onto the wrapper — `flex: 1` sits the search at the foot of the space it's given. */
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const brand = useBrandColor();
  // On focus the field is brought down onto the keyboard, and the list gets
  // whatever's left above it, up to SUGGEST_MAX_H.
  const room = useRoomAbove(SUGGEST_MAX_H);
  const myId = useAppSelector((s) => s.auth.userInfo?.user_id);
  const [query, setQuery] = useState('');
  const debounced = useDebounced(query.trim());

  const { data: results, isFetching } = useSearchQuery(debounced, {
    skip: debounced.length < MIN_QUERY,
  });

  // You're the group's admin the moment it exists — you can't invite yourself.
  const selectedIds = new Set(selected.map((u) => u.user_id));
  // Not you, and not anyone already picked — they're in the chips.
  const users: User[] = (results?.users ?? []).filter(
    (u: User) => u.user_id !== myId && !selectedIds.has(u.user_id),
  );
  const typed = query.trim().length;
  /** The results box is up — it and the field join while it is. */
  const suggesting = typed > 0;
  /** What's on screen is for what's typed now, not a keystroke ago. */
  const settled = debounced === query.trim() && !isFetching;

  const toggle = (user: User) => {
    onChange(
      selectedIds.has(user.user_id)
        ? selected.filter((u) => u.user_id !== user.user_id)
        : [...selected, user],
    );
  };

  const add = (user: User) => {
    toggle(user);
    setQuery('');
  };

  return (
    <View style={style}>
      {selected.length > 0 && (
        <View style={styles.chips}>
          {selected.map((user) => (
            <UserByline
              key={user.user_id}
              user={user}
              size={22}
              gap={6}
              nameStyle={styles.chipText}
              style={[styles.chip, { backgroundColor: c.segment, borderColor: c.borderDark }]}
              onPress={() => toggle(user)}
              activeOpacity={0.8}
              accessibilityLabel={`Remove @${user.username}`}
            >
              <X size={13} color={c.grey} strokeWidth={2.6} />
            </UserByline>
          ))}
        </View>
      )}

      {/* Whatever room the caller gives, between the chips and the search. */}
      <View style={styles.grow} />

      <View ref={room.ref} collapsable={false} style={styles.searchWrap}>
        <TextField
          value={query}
          onChange={setQuery}
          onFocus={room.onFocus}
          onBlur={room.onBlur}
          placeholder="Search members by username…"
          icon="search"
          clearable
          keyboard="search"
          autoCapitalize="none"
          autoCorrect={false}
          dropdown={!suggesting ? null
            : typed < MIN_QUERY ? <Dropdown message="Keep typing…" />
            : users.length > 0 ? (
              <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled style={{ maxHeight: room.maxHeight }}>
                <Dropdown
                  accent={brand}
                  rows={users.map((user) => ({
                    key: user.user_id,
                    item: { id: user.user_id, label: `@${user.username}`, person: toPerson(user) },
                    add: true,
                    onPress: () => add(user),
                  }))}
                />
              </ScrollView>
            )
            : <Dropdown message={settled ? 'No members found' : 'Searching…'} />}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  chip: {
    maxWidth: '100%',
    paddingLeft: 4, paddingRight: 10, paddingVertical: 4,
    borderRadius: PILL_RADIUS, borderWidth: 1,
  },
  chipText: { fontSize: 13, fontFamily: FONT_INTER.bold },
  grow: { flexGrow: 1 },

  // Raised for good, not only while the list shows — a zIndex that changes
  // re-orders the native views and the field loses focus mid-word.
  searchWrap: { zIndex: 20, elevation: 20 },
});
