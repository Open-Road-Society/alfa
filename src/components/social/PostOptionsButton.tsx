import React, { useState } from 'react';
import { TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { MenuDots } from 'gandini';
import ActionSheet from '../ui/ActionSheet';
import { useReportContent } from '../ui/ReportButton';

/**
 * The ⋮ on someone else's post: a short menu rather than a straight jump to
 * reporting.
 *
 * It used to go directly to "Report as inappropriate?" — the one thing the
 * dots could do, so the dots were only ever a report button in disguise. Now
 * the first thing offered is the author's profile, and reporting is the
 * second, red, as it is everywhere else. (Your own posts get PostOwnerMenu.)
 */
export default function PostOptionsButton({ postId, author, size = 18, color, reportable = true, label = 'Post options' }: {
  postId: string;
  author?: { user_id?: string; username?: string } | null;
  size?: number;
  color?: string;
  /**
   * Offer "Report". Off for content the server can't take a report on yet —
   * a route — so the option isn't there to fail.
   */
  reportable?: boolean;
  label?: string;
}) {
  const navigation = useNavigation<any>();
  const [open, setOpen] = useState(false);
  const report = useReportContent('post', postId);

  const options = [
    ...(author?.user_id
      ? [{
          label: author.username ? `View @${author.username}'s profile` : 'View profile',
          onPress: () => navigation.navigate('UserDetail', { userId: author.user_id, username: author.username }),
        }]
      : []),
    // Opens the "why?" sheet once this menu has slid away (ActionSheet runs a
    // choice after it's dismissed, so the second sheet can present).
    ...(reportable ? [{ label: 'Report', destructive: true, onPress: report.open }] : []),
  ];

  return (
    <>
      <TouchableOpacity
        onPress={() => setOpen(true)}
        hitSlop={8}
        style={styles.btn}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        {/* Vertical, and dim, like the report button it replaces: a way to do
            something with the post, not part of reading it. */}
        <MenuDots size={size} color={color} />
      </TouchableOpacity>
      <ActionSheet visible={open} onClose={() => setOpen(false)} options={options} />
      {report.sheet}
    </>
  );
}

const styles = StyleSheet.create({
  btn: { padding: 4 },
});
