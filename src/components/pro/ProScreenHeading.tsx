import React from 'react';
import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { usePalette } from 'gandini';
import { Text } from '../../theme/Text';
import { FONT_INTER } from '../../constants/fonts';
import { PAGE_EDGE } from '../ui/headerMetrics';

/**
 * A PRO screen's title, at the top of its page under the header's PRO row —
 * "Marketplace finds", "Pro videos", "Daily Games": large, in the theme's
 * ink, on the page's one left edge (PAGE_EDGE) — the header's logo, Pro
 * Home's headings. One for every PRO tab, so they read as a set.
 */
export default function ProScreenHeading({ title, action, style }: {
  title: string;
  /** On the right, level with the title — Marketplace's Add listing. */
  action?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const p = usePalette();
  return (
    <View style={[styles.row, style]}>
      <Text style={[styles.heading, { color: p.ink }]} numberOfLines={1} accessibilityRole="header">{title}</Text>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: PAGE_EDGE, paddingTop: 12, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  heading: { flexShrink: 1, fontSize: 24, fontFamily: FONT_INTER.semibold, letterSpacing: -0.3 },
});
