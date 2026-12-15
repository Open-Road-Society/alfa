import React from 'react';
import { TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Text } from '../../theme/Text';
import { useBrandColor, useBrandTextColor } from '../../hooks/useBrandColor';
import { colors } from '../../constants/colors';
import { FONT_INTER } from '../../constants/fonts';
import {
  COLOR_BLACK,
  COLOR_CYAN,
  COLOR_PURE_RED,
  COLOR_WHITE,
} from '../../constants/config';
import { usePalette } from 'gandini';
import { withAlpha } from '../../theme/colors';

type Variant = 'primary' | 'secondary' | 'dark' | 'light' | 'outline' | 'destructive' | 'ghost' | 'link';
type Size = 'sm' | 'default' | 'lg' | 'full';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  disabled?: boolean;
  /**
   * Corner radius, when a pill is the wrong shape for its neighbours — the
   * profile's Follow sits beside a squared-off Message button. Default is the
   * pill every other button in the app wears.
   */
  radius?: number;
  /** Fill override, for one placement that needs a different shade of its variant. */
  background?: string;
  /**
   * A floor on the width, for a button whose label changes — Follow and
   * Following — so it doesn't resize the row every time it's pressed.
   */
  minWidth?: number;
}

const SIZE_STYLES: Record<Size, { py: number; px: number; fontSize: number }> = {
  sm:      { py: 6,  px: 14, fontSize: 13 },
  default: { py: 10, px: 20, fontSize: 15 },
  lg:      { py: 14, px: 28, fontSize: 16 },
  full:    { py: 12, px: 20, fontSize: 15 },
};

export default function Button({
  label, onPress, variant = 'primary', size = 'default', loading = false, disabled = false, radius, background, minWidth,
}: ButtonProps) {
  const s = SIZE_STYLES[size];
  // The brand fill, which is gold for pro members and blue for everyone else.
  // Taken from the hook rather than the static palette so the button follows
  // the account rather than being permanently blue.
  const brand = useBrandColor();
  const brandText = useBrandTextColor();
  const p = usePalette();

  const getStyles = (): { bg: string; fg: string; border?: string } => {
    switch (variant) {
      case 'primary':     return { bg: COLOR_CYAN, fg: COLOR_BLACK };
      case 'secondary':   return { bg: p.card, fg: p.ink };
      case 'dark':        return { bg: brand, fg: brandText };
      // White with black lettering — the auction's Guess.
      case 'light':       return { bg: COLOR_WHITE, fg: COLOR_BLACK };
      // The edge: the ink at 25% (COLOR_BORDER on the dark theme).
      case 'outline':     return { bg: 'transparent', fg: p.ink, border: withAlpha(p.ink, 0.25) };
      case 'destructive': return { bg: COLOR_PURE_RED, fg: COLOR_WHITE };
      case 'ghost':       return { bg: 'transparent', fg: p.muted };
      case 'link':        return { bg: 'transparent', fg: COLOR_CYAN };
    }
  };

  const v = getStyles();
  const isOutline = variant === 'outline';

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      style={[
        styles.base,
        {
          backgroundColor: background ?? v.bg,
          paddingVertical: s.py,
          paddingHorizontal: s.px,
          width: size === 'full' ? '100%' : undefined,
          ...(minWidth != null && { minWidth }),
          ...(radius != null && { borderRadius: radius }),
          borderWidth: isOutline ? 1.5 : 0,
          borderColor: isOutline ? (v.border ?? brand) : 'transparent',
          opacity: disabled ? 0.5 : 1,
        },
      ]}
      activeOpacity={0.8}
    >
      {loading ? (
        <ActivityIndicator size="small" color={v.fg} />
      ) : (
        <Text style={[styles.label, { color: v.fg, fontSize: s.fontSize }]}>
          {label}
        </Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  label: {
    fontWeight: '600',
    textAlign: 'center',
  },
});
