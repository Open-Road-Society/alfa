import React from 'react';
import { View, StyleSheet } from 'react-native';
import { ThemeChoice, usePalette } from 'gandini';
import { useThemePref } from '../../theme/themePref';
import { useSetTheme } from '../../theme/ThemeRoot';
import { COMMON_RADIUS } from '../../theme/radius';

/**
 * The theme picker on a card: Settings and the dashboard both show it. The
 * change is immediate here and saved to the account (see useSetTheme).
 */
export default function ThemeSetting({ style }: { style?: any }) {
  const pref = useThemePref();
  const setTheme = useSetTheme();
  const p = usePalette();
  return (
    <View style={[styles.card, { backgroundColor: p.card }, style]}>
      <ThemeChoice value={pref} onChange={setTheme} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: COMMON_RADIUS, padding: 16 },
});
