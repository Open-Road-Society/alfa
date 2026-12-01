import React from 'react';
import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from '../../theme/Text';
import Avatar from '../ui/Avatar';
import { SummaryTouchable, type SummaryOrigin } from '../ui/SummaryModal';
import { useGetUserByIdQuery } from '../../api/apiService';
import { formatActionCount } from '../../utils/text';
import { COLOR_GRAY_42, COLOR_WHITE } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';

const FACE = 22;

/** One liker's face — looked up by id, and shared with the likers panel's rows. */
function Face({ userId, first, size }: { userId: string; first: boolean; size: number }) {
  const { data: user } = useGetUserByIdQuery(userId, { skip: !userId });
  return (
    <View style={[styles.face, { borderRadius: size / 2 }, !first && { marginLeft: -Math.round(size * 0.36) }]}>
      <Avatar user={user} size={size} edge={false} />
    </View>
  );
}

/**
 * The faces of the last few people to like a post, overlapping — beside the
 * heart on the post's action rail. Tapping them opens the likers panel, a row
 * per person. Past `max` of them, a "+x" circle leads the stack for the rest —
 * it sits on the left because the row reads leftward from the heart.
 */
export default function LikerFaces({ likers, total, max = 3, size = FACE, onOpen, label = 'See everyone who liked this', style }: {
  /** user_ids, most recent first. */
  likers: string[];
  /** Everyone who liked it — the "+x" is what's past the faces. */
  total: number;
  max?: number;
  /** Each face's size — the rail's 22 by default; a comment's smaller. */
  size?: number;
  onOpen: (origin: SummaryOrigin | null) => void;
  /** What a screen reader says the faces open — the rail's tagged faces reuse these. */
  label?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const faces = likers.slice(0, max);
  const rest = total - faces.length;
  // No faces and no one else: nothing to show. Likes with none of the faces
  // to hand still show as the "+x" alone, rather than vanishing.
  if (faces.length === 0 && rest <= 0) return null;
  return (
    <SummaryTouchable
      style={[styles.row, style]}
      onPress={onOpen}
      accessibilityLabel={label}
    >
      {/* Everyone past the faces shown — past `max`, or past the few the
          list happened to carry. */}
      {rest > 0 && (
        <View style={[styles.face, styles.more, { minWidth: size, height: size, borderRadius: size / 2 }]}>
          <Text style={styles.moreText}>+{formatActionCount(rest)}</Text>
        </View>
      )}
      {faces.map((id, i) => <Face key={id} userId={id} size={size} first={i === 0 && !(rest > 0)} />)}
    </SummaryTouchable>
  );
}

const styles = StyleSheet.create({
  row:     { flexDirection: 'row', alignItems: 'center' },
  // No ring: the faces sit bare, overlapping.
  face:    { borderRadius: FACE / 2 },
  overlap: { marginLeft: -8 },
  // A face-sized circle, so it reads as one more in the stack.
  more: {
    minWidth: FACE, height: FACE, paddingHorizontal: 4,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: COLOR_GRAY_42,
  },
  moreText: { color: COLOR_WHITE, fontSize: 9.5, fontFamily: FONT_INTER.extrabold },
});
