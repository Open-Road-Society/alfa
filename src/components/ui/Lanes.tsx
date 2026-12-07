import React, { Children } from 'react';
import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

/**
 * Side-by-side columns, the children dealt across them in turn — first to
 * the left column, second to the next… — so cards of different heights
 * stack without the gaps a row-by-row grid leaves beside the short ones.
 * One column is just the children, stacked.
 */
export function Lanes({ count, gap = 8, rowGap = gap, style, children }: {
  count: number;
  /** Between the columns. */
  gap?: number;
  /** Between the cards down each column: `gap` unless the cards bring their own space. */
  rowGap?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}) {
  const items = Children.toArray(children);
  if (count <= 1) return <View style={[{ gap: rowGap }, style]}>{items}</View>;
  return (
    <View style={[styles.row, { gap }, style]}>
      {Array.from({ length: count }, (_, lane) => (
        <View key={lane} style={[styles.lane, { gap: rowGap }]}>
          {items.filter((_c, i) => i % count === lane)}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  lane: { flex: 1, minWidth: 0 },
});
