import React, { useState } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from '../../theme/Text';
import { X } from 'lucide-react-native';
import { useGetLoggedInUserQuery, useGetUserGarageQuery, useGetPostsQuery } from '../../api/apiService';
import { useFeedPreferences } from '../../hooks/useFeedPreferences';
import { ProfilePhotoSheet, BioSheet } from './ProfileSetupSheets';
import { colors } from '../../constants/colors';
import type { SetupPrompt } from '../../types/api';
import { makeStyles } from 'gandini';
import { COMMON_RADIUS, COLOR_ON_ALERT } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';
import { useCountBadge } from '../../hooks/useCountBadge';

/** The card's own steps — 'username' is AccountPrompt's alone. */
type SetupStep = Exclude<SetupPrompt, 'username' | 'profileCard' | 'menuCard' | 'carCard'>;

/** In the order they're asked: a face, a line about you, your car, then a first post. */
const STEPS: { key: SetupStep; title: string }[] = [
  { key: 'photo', title: 'Add a profile photo' },
  { key: 'bio',   title: 'Add a bio' },
  { key: 'car',   title: 'Add a car to your garage' },
  { key: 'post',  title: 'Create your first post' },
];

/**
 * "Finish setting up your profile" — what's still missing, as a short list.
 *
 * A step shows only while it's both undone and not dismissed. Doing the thing
 * clears it on its own (the checks read the live profile and garage), and the
 * ✕ clears it for good whether or not it was done — some people don't want a
 * photo up, and being asked every time they open the menu is nagging.
 * Dismissals live on the account, so they hold on every device. Once nothing
 * is left, the card is gone.
 *
 * The numbers are red notification bubbles on purpose: each one is a thing
 * waiting on you, the same as a count on the bell.
 */
export default function ProfileSetupCard({ onGo }: {
  /**
   * Take the member elsewhere for the steps that need a whole screen — a car's
   * form has too many fields for a sheet, and a post has its own composer.
   * Photo and bio are finished right here, in sheets over the menu.
   */
  onGo: (step: 'car' | 'post') => void;
}) {
  const styles = useStyles();
  const badge = useCountBadge();
  const [sheet, setSheet] = useState<'photo' | 'bio' | null>(null);
  // The live profile rather than the auth slice's copy, which is written at
  // sign-in and wouldn't see a photo or bio added since.
  const { data: user } = useGetLoggedInUserQuery();
  const { data: garage, isLoading: garageLoading } = useGetUserGarageQuery();
  // One post is all it takes to know. The posts list rather than the profile
  // stats, because publishing invalidates this and not those — the step clears
  // the moment the first post goes up, not on the next stats refresh.
  const { data: myPosts, isLoading: postsLoading } = useGetPostsQuery(
    { user_id: user?.user_id ?? '', limit: 1 },
    { skip: !user?.user_id },
  );
  const { dismissedSetupPrompts, dismissSetupPrompt } = useFeedPreferences();

  // Nothing until every check has an answer, or a step would flash up and
  // vanish as its query landed.
  if (!user || garageLoading || postsLoading) return null;

  const done: Record<SetupStep, boolean> = {
    // Either field: an upload writes `gallery`, a Google sign-up `profilePicture`.
    photo: !!user.gallery?.length || !!user.profilePicture,
    bio: !!user.bio?.trim(),
    car: (garage?.entries?.length ?? 0) > 0,
    post: (myPosts?.entries?.length ?? 0) > 0,
  };

  const remaining = STEPS.filter((s) => !done[s.key] && !dismissedSetupPrompts.includes(s.key));

  const sheets = (
    <>
      <ProfilePhotoSheet visible={sheet === 'photo'} onClose={() => setSheet(null)} />
      <BioSheet visible={sheet === 'bio'} onClose={() => setSheet(null)} />
    </>
  );

  // The card goes when the last step does — but a sheet that just finished
  // that step is still animating away, so it outlives the card rather than
  // vanishing mid-slide.
  if (!remaining.length || dismissedSetupPrompts.includes('menuCard')) return sheets;

  return (
    <View style={styles.card}>
      {/* The heading, and a way to be done with the card for good — it's a
          nudge, not a requirement. */}
      <View style={styles.headRow}>
        <Text style={[styles.heading, styles.headingInRow]}>Finish setting up your profile</Text>
        <TouchableOpacity onPress={() => dismissSetupPrompt('menuCard')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Dismiss">
          <Text style={styles.dismissText}>Dismiss</Text>
        </TouchableOpacity>
      </View>

      {remaining.map((step, i) => (
        <View key={step.key} style={[styles.row, i > 0 && styles.rowDivided]}>
          <TouchableOpacity
            style={styles.rowMain}
            onPress={() => (
              step.key === 'photo' || step.key === 'bio' ? setSheet(step.key) : onGo(step.key)
            )}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={step.title}
          >
            {/* Counted over what's left, so the list always reads 1, 2, 3
                rather than skipping the steps already done. */}
            <View style={[styles.bubble, { backgroundColor: badge.bg }]}>
              <Text style={[styles.bubbleText, { color: badge.fg }]}>{i + 1}</Text>
            </View>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>{step.title}</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.dismiss}
            onPress={() => dismissSetupPrompt(step.key)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Dismiss: ${step.title}`}
          >
            <X size={12} color={styles.dismissText.color} strokeWidth={2.6} />
          </TouchableOpacity>
        </View>
      ))}

      {sheets}
    </View>
  );
}

const useStyles = makeStyles((p) => StyleSheet.create({
  // The drawer's own tile grey, so it sits with the rest of the menu rather
  // than competing with the gold callout above it.
  card: {
    marginTop: 6, marginBottom: 16,
    paddingHorizontal: 13, paddingTop: 12, paddingBottom: 4,
    borderRadius: COMMON_RADIUS,
    // Darker, matching the page prompts (CarSetupCard, ProfileHelpCard).
    // Solid black on dark, as every setup prompt is: the theme's sunk ground.
    backgroundColor: p.sunk,
  },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 4 },
  headingInRow: { flexShrink: 1, marginBottom: 0 },
  dismissText: { fontSize: 12, fontFamily: FONT_INTER.semibold, color: p.muted },
  heading: { fontSize: 14, fontFamily: FONT_INTER.extrabold, color: p.ink, marginBottom: 4 },

  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowDivided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.faint },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 10 },
  bubble: {
    width: 22, height: 22, borderRadius: 11,
    backgroundColor: colors.countBadge,
    alignItems: 'center', justifyContent: 'center',
  },
  bubbleText: { fontSize: 11.5, fontFamily: FONT_INTER.extrabold, color: COLOR_ON_ALERT },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 13.5, fontFamily: FONT_INTER.bold, color: p.ink },
  dismiss: {
    width: 24, height: 24, borderRadius: 12,
    backgroundColor: p.faint,
    alignItems: 'center', justifyContent: 'center',
  },
}));
