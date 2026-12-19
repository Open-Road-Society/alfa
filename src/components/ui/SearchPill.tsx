import React from 'react';
import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { SearchField, COLOR_FIELD_EDGE as SEARCH_PILL_BORDER } from 'gandini';

/**
 * The search field's edge, gandini's COLOR_FIELD_EDGE. Still exported for
 * callers; the field itself draws the theme's fieldEdge.
 */
export { SEARCH_PILL_BORDER };

/**
 * The search that sits beside a filter button — Cars, Members, Groups,
 * Routes, the marketplace, events. gandini's SearchField, so every list's
 * search looks as the Events screen's does, on the web too; this only maps
 * alfa's TextInput-style props onto it.
 *
 * `onClear` runs when the field is emptied — the × or deleting the last
 * letter — in place of `onChangeText('')`, so a screen that re-runs its
 * search on clearing does so either way.
 */
export default function SearchPill({
  value, onChangeText, onClear, style, placeholder, onFocus, onBlur, onSubmitEditing, autoFocus, autoCorrect, accessibilityLabel,
}: {
  value: string;
  onChangeText: (text: string) => void;
  onClear?: () => void;
  /** Its place in the row — a flex share, a margin. */
  style?: StyleProp<ViewStyle>;
  placeholder?: string;
  onFocus?: () => void;
  onBlur?: () => void;
  onSubmitEditing?: () => void;
  autoFocus?: boolean;
  autoCorrect?: boolean;
  accessibilityLabel?: string;
  /** TextInput's, still passed by some callers: the field always shows the search key, uncapitalised. */
  returnKeyType?: string;
  autoCapitalize?: string;
}) {
  return (
    <View style={[styles.wrap, style]}>
      <SearchField
        value={value}
        onChange={(text) => (!text && onClear ? onClear() : onChangeText(text))}
        placeholder={placeholder}
        onFocus={onFocus}
        onBlur={onBlur}
        onSubmit={onSubmitEditing}
        autoFocus={autoFocus}
        autoCorrect={autoCorrect}
        a11yLabel={accessibilityLabel}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // A share of its row, as the old pill took.
  wrap: { flex: 1, minWidth: 0 },
});
