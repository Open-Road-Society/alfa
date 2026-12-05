import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '../../theme/Text';
import { BADGE_COLORS } from '../../constants/colors';
import { PILL_RADIUS } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';

interface BadgeProps {
  variant: string;
  label?: string;
}

// The labels live in gandini (tokens/postTypes), with their colours.
import { TYPE_LABELS, CATEGORY_LABELS } from 'gandini/tokens';
export { TYPE_LABELS, CATEGORY_LABELS };

export default function Badge({ variant, label }: BadgeProps) {
  const colors = BADGE_COLORS[variant] ?? BADGE_COLORS.default;
  const text = label ?? TYPE_LABELS[variant] ?? variant;

  return (
    <View style={[styles.badge, { backgroundColor: colors.bg }]}>
      <Text style={[styles.text, { color: colors.fg }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: PILL_RADIUS,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 11,
    fontFamily: FONT_INTER.bold
  },
});
