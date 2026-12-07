import { useState } from 'react';
import { View, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { X } from 'lucide-react-native';
import { Text } from '../../theme/Text';
import { TextField, Dropdown } from 'gandini';
import UserByline from '../members/UserByline';
import { useSearchUsersQuery, useGetUserByIdQuery } from '../../api/apiService';
import { useDebounced } from '../../hooks/useDebounced';
import { useColors } from '../../hooks/useColors';
import { useAppSelector } from '../../store/store';
import { COMMON_RADIUS, COLOR_DARK_GREY } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';
import { toPerson } from '../../utils/person';
import type { User } from '../../types/api';

/** Below this a search matches half the club, so it doesn't run. */
const MIN_QUERY = 2;
/** How many matches the list shows — it sits over the fields above it. */
const MAX_MATCHES = 5;

/**
 * The car form's co-owner: a username field whose matches open in a list
 * above it (where the keyboard can't cover them), or — once someone's
 * picked, or the car already has one — that person, with an X to clear.
 *
 * Holds only the user_id; the person is looked up to show them (`initial`
 * saves the lookup when the car arrives with its co-owner).
 */
export default function CoOwnerField({ value, onChange, initial }: {
  value: string;
  onChange: (userId: string) => void;
  /** The co-owner as the car carries them, when it does. */
  initial?: User | null;
}) {
  const c = useColors();
  const me = useAppSelector((s) => s.auth.userInfo?.user_id);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<User | null>(null);
  const settled = useDebounced(query.trim());

  const known = [picked, initial].find((u) => u?.user_id === value) ?? null;
  const { data: fetched } = useGetUserByIdQuery(value, { skip: !value || !!known });
  const person = known ?? (fetched?.user_id === value ? fetched : null);

  // The member search, ranked (exact username first) — not the app-wide
  // search, whose alphabetical list let "Ae86Matt" crowd out "matt".
  const { data: results, isFetching } = useSearchUsersQuery(settled, { skip: !!value || settled.length < MIN_QUERY });
  const matches: User[] = ((results?.entries ?? []) as User[])
    .filter((u) => u.user_id && u.user_id !== me)
    .slice(0, MAX_MATCHES);
  const open = !value && settled.length >= MIN_QUERY && query.trim().length >= MIN_QUERY;

  const pick = (u: User) => {
    setPicked(u);
    setQuery('');
    onChange(u.user_id);
  };

  if (value) {
    return (
      <View style={styles.wrap}>
        <Text style={[styles.label, { color: c.fg }]}>Co-owner</Text>
        <View style={[styles.chosen, { borderColor: c.borderDark }]}>
          {person ? (
            <UserByline user={person} size={30} gap={10} fill nameStyle={styles.name} />
          ) : (
            <ActivityIndicator color={c.grey} style={styles.fill} />
          )}
          <TouchableOpacity
            onPress={() => onChange('')}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Remove co-owner"
          >
            <X size={18} color={c.grey} />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    // The matches open above the field (TextField's dropdown), over the
    // fields above it.
    <View style={[styles.wrap, open && styles.raised]}>
      <TextField
        value={query}
        onChange={setQuery}
        placeholder="Add a co-owner"
        icon="userPlus"
        busy={isFetching}
        autoCapitalize="none"
        autoCorrect={false}
        dropdown={open ? (
          isFetching && !matches.length ? <Dropdown message="Searching…" />
          : matches.length ? (
            <Dropdown
              rows={matches.map((u) => ({
                key: u.user_id,
                item: { id: u.user_id, label: u.username, person: toPerson(u) },
                onPress: () => pick(u),
              }))}
            />
          ) : <Dropdown message="No members match." />
        ) : null}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 16 },
  raised: { zIndex: 10, elevation: 10 },
  label: { fontSize: 13, fontFamily: FONT_INTER.bold, marginBottom: 6 },
  fill: { flex: 1 },
  name: { fontSize: 14, fontFamily: FONT_INTER.semibold },
  chosen: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: COLOR_DARK_GREY, borderRadius: COMMON_RADIUS, borderWidth: 1,
    paddingHorizontal: 12, height: 50,
  },
});
