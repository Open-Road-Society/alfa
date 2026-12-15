import React from 'react';
import { View, TouchableOpacity, StyleSheet, type StyleProp, type ViewStyle, type TextInputProps } from 'react-native';
import { TextInput } from '../../theme/Text';
import { Search, X } from 'lucide-react-native';
import { COMPACT_FILTER_HEIGHT } from './FilterSummaryRow';
import { useColors } from '../../hooks/useColors';
import { PILL_RADIUS } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';

/**
 * The search field's edge: gandini's COLOR_FIELD_EDGE, which every filter
 * button beside it (FilterSummaryRow) has too, so the pair read as one row.
 * Still exported for callers; the pill itself draws the theme's fieldEdge
 * (the same #3C3C3C on the dark theme).
 */
import { COLOR_FIELD_EDGE as SEARCH_PILL_BORDER, usePalette } from 'gandini';
export { SEARCH_PILL_BORDER };

/**
 * The search field that sits beside a filter pill — Cars, Members, Groups,
 * Routes, the marketplace, events.
 *
 * Drawn as the filter pill is: a pill of the same height, on the same fill,
 * edged in the same grey, its words in the same white and weight, and a
 * search glyph as heavy as the pill's own icon. Each screen used to build its
 * own from the form field's squarer box, and the pair never quite matched.
 *
 * `onClear` adds the ✕ once something's typed.
 */
export default function SearchPill({ value, onChangeText, onClear, style, ...input }: Omit<TextInputProps, 'style'> & {
  value: string;
  onChangeText: (text: string) => void;
  onClear?: () => void;
  /** The pill — a flex share in its row, say. */
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const p = usePalette();
  return (
    <View style={[styles.pill, { backgroundColor: colors.inputBg, borderColor: p.fieldEdge }, style]}>
      <Search size={16} color={p.ink} strokeWidth={2.6} />
      <TextInput
        style={[styles.input, { color: p.ink }]}
        value={value}
        onChangeText={onChangeText}
        placeholderTextColor={colors.placeholder}
        autoCapitalize="none"
        returnKeyType="search"
        {...input}
      />
      {onClear && value.length > 0 && (
        <TouchableOpacity onPress={onClear} hitSlop={8} accessibilityRole="button" accessibilityLabel="Clear search">
          <X size={15} color={p.ink} strokeWidth={2.6} />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flex: 1, minWidth: 0, height: COMPACT_FILTER_HEIGHT,
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 14,
    borderRadius: PILL_RADIUS, borderWidth: 1,
  },
  // The filter pill's words: 14, semibold, white.
  input: {
    flex: 1, padding: 0,
    fontSize: 14, fontFamily: FONT_INTER.semibold,
  },
});
