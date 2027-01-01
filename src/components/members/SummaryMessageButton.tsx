import React from 'react';
import { TouchableOpacity, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Button as GButton, makeStyles } from 'gandini';
import { Text } from '../../theme/Text';
import { useNavigation } from '@react-navigation/native';
import { Mail } from 'lucide-react-native';
import { useSummaryPanel } from '../ui/SummaryModal';
import { COMMON_RADIUS } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';

/**
 * "Message" from inside a summary panel — a person's own, or a group's admin.
 *
 * Only for use inside a SummaryModal's contents: it needs the panel to close
 * (and any panel under it, when it's stacked) before the compose screen opens,
 * since iOS won't present a screen over a modal that's still up. Compose picks
 * up an existing thread with that person if there is one.
 */
export default function SummaryMessageButton({
  userId,
  username,
  label = 'Message',
  style,
  outlined = false,
  grow,
}: {
  userId: string;
  /** gandini's outlined Button at its natural width — the user summary's pair with Follow. */
  outlined?: boolean;
  /** Outlined, and taking its share of the row. */
  grow?: boolean;
  username?: string;
  label?: string;
  /** Onto the button — a host matching it to a neighbour's height. */
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  const nav = useNavigation<any>();
  const panel = useSummaryPanel();

  const compose = () => nav.navigate('ComposeMessage', { userId, username });
  const onPress = () => (panel ? panel.closeThen(compose) : compose());

  if (outlined) return <GButton label={label} icon="message" variant="outlined" size="sm" grow={grow} onPress={onPress} />;

  return (
    <TouchableOpacity
      style={[styles.btn, style]}
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
    >
      <Mail size={14} color={styles.text.color} />
      <Text style={styles.text}>{label}</Text>
    </TouchableOpacity>
  );
}

const useStyles = makeStyles((p) => StyleSheet.create({
  // Matched to Button's `secondary` at size `sm`, which is what Follow beside
  // it renders as — same fill, radius, padding, size and weight. Two buttons
  // that do the same kind of thing shouldn't be two different shapes.
  btn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, paddingVertical: 6,
    borderRadius: COMMON_RADIUS,
    backgroundColor: p.card,
  },
  text: { fontSize: 13, fontFamily: FONT_INTER.semibold, color: p.ink },
}));
