import React, { useState } from 'react';
import { TouchableOpacity, Alert, StyleSheet } from 'react-native';
import { MenuDots } from 'gandini';
import { useCreateReportMutation } from '../../api/apiService';
import { useAppDispatch } from '../../store/store';
import { hideContent } from '../../store/moderationSlice';
import type { ReportableType } from '../../types/api';
import ActionSheet from './ActionSheet';

interface ReportButtonProps {
  contentType: ReportableType;
  contentId: string;
  size?: number;
  /** ⋯ rather than ⋮ — a comment's, beside its time. */
  horizontal?: boolean;
  /** No padding of its own — in a row whose gap does the spacing. */
  flush?: boolean;
  color?: string;
}

/** Why it's being reported — what horacio's /api/reports/create takes as `reason`. */
export type ReportReason = 'inappropriate' | 'ai_generated' | 'off_topic';

/** Posts and comments ask why; anything else (a car, a photo) is only ever "inappropriate". */
const ASKS_WHY: ReportableType[] = ['post', 'comment'];

/**
 * Report something. The whole flow, for anywhere that offers "Report" — this
 * button, and menus that list it among other options (PostOptionsButton).
 *
 * A post or comment opens a sheet asking why:
 *   - Inappropriate — hidden for you straight away and sent to moderation.
 *   - AI generated / Off-topic or unhelpful — stays up (for you too); the
 *     author gets one friendly email about it, however many people report it.
 * Anything else goes straight to the "Report as inappropriate?" question.
 *
 * Returns `open`, to call from a press, and `sheet`, to render alongside.
 */
export function useReportContent(contentType: ReportableType, contentId: string) {
  const dispatch = useAppDispatch();
  const [createReport] = useCreateReportMutation();
  const [choosing, setChoosing] = useState(false);

  const send = async (reason: ReportReason) => {
    const inappropriate = reason === 'inappropriate';
    // Inappropriate: hide immediately for the reporter, then send the report.
    if (inappropriate) dispatch(hideContent(contentId));
    try {
      await createReport({ content_type: contentType, content_id: contentId, reason }).unwrap();
      Alert.alert(
        'Reported',
        inappropriate
          ? 'Content reported successfully.'
          : "Thanks — we'll let the author know.",
      );
    } catch {
      Alert.alert('Report failed', 'Could not send the report. Please try again.');
    }
  };

  const confirmInappropriate = () => {
    Alert.alert(
      'Report as inappropriate?',
      'This content will be hidden and sent to our moderation team.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Report', style: 'destructive', onPress: () => send('inappropriate') },
      ]
    );
  };

  const open = () => {
    if (ASKS_WHY.includes(contentType)) setChoosing(true);
    else confirmInappropriate();
  };

  const noun = contentType === 'comment' ? 'comment' : 'post';
  const sheet = (
    <ActionSheet
      visible={choosing}
      onClose={() => setChoosing(false)}
      title={`Report ${noun}`}
      message="Why are you reporting this?"
      options={[
        { label: 'Inappropriate', destructive: true, onPress: () => send('inappropriate') },
        { label: 'AI generated', onPress: () => send('ai_generated') },
        { label: 'Off-topic / unhelpful', onPress: () => send('off_topic') },
      ]}
    />
  );

  return { open, sheet };
}

export default function ReportButton({ contentType, contentId, size = 20, color, horizontal = false, flush = false }: ReportButtonProps) {
  const report = useReportContent(contentType, contentId);

  return (
    <>
      <TouchableOpacity onPress={report.open} hitSlop={8} style={flush ? null : styles.btn}>
        {/* Vertical, and dim: it's a way out of trouble rather than something to
            reach for, so it shouldn't compete with the words beside it. */}
        <MenuDots horizontal={horizontal} size={size} color={color} />
      </TouchableOpacity>
      {report.sheet}
    </>
  );
}

const styles = StyleSheet.create({
  btn: { padding: 4 },
});
