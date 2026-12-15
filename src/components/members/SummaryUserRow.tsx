import React, { useRef } from 'react';
import { View, TouchableOpacity, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from '../../theme/Text';
import type { AvatarUser } from '../ui/Avatar';
import UserByline from './UserByline';
import { measureOrigin, type SummaryOrigin } from '../ui/SummaryModal';
import { makeStyles } from 'gandini';
import { COMMON_RADIUS } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';

/**
 * One person, in a list that lives inside a summary panel — a group's members,
 * a post's likers.
 *
 * The handle alone, never a real name: in a list of people you mostly don't
 * know, a first and last name under each handle was a second name for the same
 * person, and it's the handle that's used everywhere else in the app.
 *
 * The whole row and its View button do the same thing — open that person's
 * summary over this one (see useStackedUserSummary). The button is there
 * because a bare row inside a panel doesn't look like it goes anywhere.
 */
export default function SummaryUserRow({
  userId,
  user,
  onOpen,
  avatarSize = 34,
  badge,
  style,
  at = false,
  edge = false,
  viewButton = true,
  trailing,
}: {
  userId: string;
  user?: AvatarUser;
  onOpen: (userId: string, origin: SummaryOrigin | null) => void;
  avatarSize?: number;
  /** Beside the handle — the Admin pill, say. */
  badge?: React.ReactNode;
  /** Borders and spacing, which differ with the list the row is in. */
  style?: StyleProp<ViewStyle>;
  /** The handle with its "@" — see UserByline. */
  at?: boolean;
  /** The avatar's 1pt edge — see UserByline. */
  edge?: boolean;
  /** The View button. Off where the row alone is enough of a target. */
  viewButton?: boolean;
  /** Pinned at the row's end, after the View button if there is one — an Unlike on your own row, say. */
  trailing?: React.ReactNode;
}) {
  const styles = useStyles();
  const rowRef = useRef<View>(null);
  const username = user?.username;
  // Pro members wear their ring and wheel here as they do in MemberRow.
  const accountType = (user as { accountType?: string } | undefined)?.accountType;
  const isPro = accountType === 'pro' || accountType === 'admin';

  // Measured off the row, whichever was tapped, so the stacked panel grows out
  // of the person rather than out of a small button at the row's edge.
  const open = () => measureOrigin(rowRef.current, (origin) => onOpen(userId, origin));

  return (
    <TouchableOpacity
      ref={rowRef}
      style={[styles.row, style]}
      onPress={open}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={username ? `View @${username}` : 'View member'}
    >
      <UserByline user={user} size={avatarSize} at={at} edge={edge} pro={isPro} gap={10} fill nameStyle={styles.name} style={styles.who}>
        {badge}
      </UserByline>
      {viewButton && (
      <TouchableOpacity
        style={styles.viewBtn}
        onPress={open}
        activeOpacity={0.85}
        hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
        // The row already announces itself; a second button saying the same
        // thing would be read out twice for every person in the list.
        accessible={false}
        importantForAccessibility="no"
      >
        <Text style={styles.viewText}>View</Text>
      </TouchableOpacity>
      )}
      {trailing}
    </TouchableOpacity>
  );
}

const useStyles = makeStyles((p) => StyleSheet.create({
  row:  { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9 },
  who:  { flex: 1 },
  name: { fontFamily: FONT_INTER.semibold },
  // The same grey as the summaries' other secondary buttons (Message, Follow):
  // it's something you can do to this row, not the panel's main action.
  viewBtn: {
    paddingHorizontal: 12, paddingVertical: 5,
    borderRadius: COMMON_RADIUS,
    backgroundColor: p.card,
  },
  viewText: { fontSize: 12, fontFamily: FONT_INTER.bold, color: p.ink },
}));
