import React from 'react';
import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { usePalette } from 'gandini';
import { Text } from '../../theme/Text';
import { FONT_INTER } from '../../constants/fonts';

/**
 * A Pro screen section's heading: just its title, in the theme's ink (white on
 * dark) — no icon. The home shelves' heading size (PostStrip's title), so the
 * Pro sections still read as shelves. (It was the Pro red with an icon; the
 * red is the header's PRO row's now.)
 */
export default function ProSectionTitle({ title, style }: {
  title: string;
  style?: StyleProp<ViewStyle>;
}) {
  const p = usePalette();
  return (
    <View style={[styles.row, style]}>
      <Text style={[styles.title, { color: p.ink }]} numberOfLines={1}>{title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row:   { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  title: { flexShrink: 1, fontSize: 17, fontFamily: FONT_INTER.semibold },
});
