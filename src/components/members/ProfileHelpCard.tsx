import React, { useState } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from '../../theme/Text';
import { useNavigation } from '@react-navigation/native';
import { ChevronRight } from 'lucide-react-native';
import SummaryModal, { SummaryTouchable, useSummaryPanel, type SummaryOrigin } from '../ui/SummaryModal';
import MemberRow from './MemberRow';
import { ProfilePhotoSheet, BioSheet } from './ProfileSetupSheets';
import { CarCreateSheet } from '../../screens/garage/CarCreateScreen';
import { useGetLoggedInUserQuery, useGetUsersQuery, useGetFollowStatusesQuery } from '../../api/apiService';
import { useColors } from '../../hooks/useColors';
import { useFeedPreferences } from '../../hooks/useFeedPreferences';
import { colors as palette } from '../../constants/colors';
import { makeStyles } from 'gandini';
import { COMMON_RADIUS, COLOR_WHITE } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts'

type Step = 'photo' | 'bio' | 'car' | 'follow';

const STEPS: { key: Step; title: string }[] = [
  { key: 'photo',  title: 'Add a profile photo' },
  { key: 'bio',    title: 'Add a bio' },
  { key: 'car',    title: 'Add a car to your garage' },
  { key: 'follow', title: 'Follow some members' },
];

/** How many members the follow panel suggests. */
const SUGGESTIONS = 8;

/**
 * "Finish setting up your profile", on the profile itself — the car page's
 * setup card (CarSetupCard), for a member.
 *
 * Shown only on your own profile, and a step only while it's undone: no
 * photo, no bio, an empty garage, following nobody. Each is checked live, so
 * doing one clears it. Photo and bio open the same sheets the menu's
 * checklist uses; a car opens the add-car form in place; following opens a
 * panel of members to follow without leaving the page.
 */
export default function ProfileHelpCard({ carCount, followingCount }: {
  carCount: number;
  followingCount: number;
}) {
  const styles = useStyles();
  // The live profile rather than the page's copy, so a photo or bio saved in
  // a sheet clears its step the moment the profile refetches.
  const { data: me } = useGetLoggedInUserQuery();
  const [sheet, setSheet] = useState<'photo' | 'bio' | 'car' | null>(null);
  const [follow, setFollow] = useState<{ origin: SummaryOrigin | null } | null>(null);
  const { dismissedSetupPrompts, dismissSetupPrompt } = useFeedPreferences();

  if (!me) return null;

  const done: Record<Step, boolean> = {
    photo: !!me.gallery?.length || !!(me as any).profilePicture,
    bio: !!me.bio?.trim(),
    car: carCount > 0,
    follow: followingCount > 0,
  };
  const remaining = STEPS.filter((s) => !done[s.key]);

  const panels = (
    <>
      <ProfilePhotoSheet visible={sheet === 'photo'} onClose={() => setSheet(null)} />
      <BioSheet visible={sheet === 'bio'} onClose={() => setSheet(null)} />
      {/* Mounted to open, like the menu's — it runs its own close. */}
      {sheet === 'car' && <CarCreateSheet onDismissed={() => setSheet(null)} />}
      <SummaryModal visible={!!follow} origin={follow?.origin} onClose={() => setFollow(null)}>
        <FollowSuggestions myId={me.user_id} />
      </SummaryModal>
    </>
  );

  // Whatever finished the last step is still closing — it outlives the card.
  // Dismissed: gone for good, whatever's left undone.
  if (!remaining.length || dismissedSetupPrompts.includes('profileCard')) return panels;

  return (
    <View style={styles.card}>
      {/* The heading, and a way to be done with the card for good — it's a
          nudge, not a requirement. */}
      <View style={styles.headRow}>
        <Text style={[styles.heading, styles.headingInRow]}>Finish setting up your profile</Text>
        <TouchableOpacity onPress={() => dismissSetupPrompt('profileCard')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Dismiss">
          <Text style={styles.dismiss}>Dismiss</Text>
        </TouchableOpacity>
      </View>
      {remaining.map((step, i) => (
        <SummaryTouchable
          key={step.key}
          style={[styles.row, i > 0 && styles.rowDivided]}
          onPress={(origin) => (step.key === 'follow' ? setFollow({ origin }) : setSheet(step.key))}
          activeOpacity={0.7}
          accessibilityLabel={step.title}
        >
          <View style={styles.bubble}>
            <Text style={styles.bubbleText}>{i + 1}</Text>
          </View>
          <View style={styles.rowText}>
            <Text style={styles.rowTitle}>{step.title}</Text>
          </View>
        </SummaryTouchable>
      ))}
      {panels}
    </View>
  );
}

/**
 * Members to follow, in the panel. The members list's own rows, with their
 * follow buttons, so following is done right here; a row opens that member,
 * and the foot goes to everyone.
 */
function FollowSuggestions({ myId }: { myId: string }) {
  const styles = useStyles();
  const colors = useColors();
  const nav = useNavigation<any>();
  const panel = useSummaryPanel();
  const { data } = useGetUsersQuery({ page: 0, limit: SUGGESTIONS + 1 });
  const members = (data?.entries ?? []).filter((u) => u.user_id !== myId).slice(0, SUGGESTIONS);
  const usernames = members.map((u) => u.username).filter(Boolean) as string[];
  const { data: followData } = useGetFollowStatusesQuery(usernames, { skip: usernames.length === 0 });

  const go = (name: string, params?: object) => {
    const run = () => nav.navigate(name, params);
    if (panel) panel.closeThen(run); else run();
  };

  return (
    <View style={styles.follow}>
      <View style={styles.followHead}>
        <Text style={[styles.followTitle, { color: colors.fg }]}>Follow some members</Text>
        <Text style={[styles.followHint, { color: colors.grey }]}>
          Their posts and cars show up in your feed.
        </Text>
      </View>
      {members.map((u) => (
        <MemberRow
          key={u.user_id}
          user={u}
          showStats={false}
          isFollowing={u.username ? followData?.statuses?.[u.username] : undefined}
          onPress={() => go('UserDetail', { userId: u.user_id, username: u.username })}
        />
      ))}
      <TouchableOpacity style={styles.allBtn} onPress={() => go('Members')} activeOpacity={0.8}>
        <Text style={[styles.allText, { color: colors.primaryAlt }]}>See all members</Text>
        <ChevronRight size={15} color={colors.primaryAlt} />
      </TouchableOpacity>
    </View>
  );
}

/** The help prompts' ground — shared look with CarSetupCard. */
// Solid black on dark, as every setup prompt is, so it reads as a card on the
// page — the theme's sunk ground, a step below the page, on light.
const useStyles = makeStyles((p) => StyleSheet.create({
  // CarSetupCard's look, which is the menu checklist's.
  card: {
    marginVertical: 20,
    paddingHorizontal: 13, paddingTop: 12, paddingBottom: 4,
    borderRadius: COMMON_RADIUS,
    backgroundColor: p.sunk,
  },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 4 },
  headingInRow: { flexShrink: 1, marginBottom: 0 },
  dismiss: { fontSize: 12, fontFamily: FONT_INTER.semibold, color: p.muted },
  heading: { fontSize: 14, fontFamily: FONT_INTER.extrabold, color: p.ink, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 10 },
  rowDivided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.faint },
  bubble: {
    width: 22, height: 22, borderRadius: 11,
    backgroundColor: palette.red,
    alignItems: 'center', justifyContent: 'center',
  },
  bubbleText: { fontSize: 11.5, fontFamily: FONT_INTER.extrabold, color: COLOR_WHITE },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 13.5, fontFamily: FONT_INTER.bold, color: p.ink },

  follow: { paddingTop: 18, paddingBottom: 8 },
  followHead: { paddingHorizontal: 16, paddingBottom: 8, gap: 4 },
  followTitle: { fontSize: 20, fontFamily: FONT_INTER.bold, letterSpacing: -0.3 },
  followHint: { fontSize: 13, lineHeight: 18 },
  allBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: 14 },
  allText: { fontSize: 14, fontFamily: FONT_INTER.bold },
}));
