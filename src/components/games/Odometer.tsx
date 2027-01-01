import { COLOR_WHITE } from 'gandini';
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '../../theme/Text';

/** How many wheels — enough for 999,999 miles. */
const WHEELS = 6;

/**
 * "38k Miles Shown" → 38000, "Mileage: 112,450" → 112450 — the first number
 * that reads as miles, or null. A "k" multiplies by a thousand.
 */
export function milesIn(text: string, labelled = false): number | null {
  const m = labelled
    ? text.match(/(\d[\d,]*(?:\.\d+)?)\s*(k)?/i)
    : text.match(/(\d[\d,]*(?:\.\d+)?)\s*(k)?\s*(?:miles|mi\b)/i);
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, '')) * (m[2] ? 1000 : 1);
  return Number.isFinite(n) && n >= 0 && n < 10 ** WHEELS ? Math.round(n) : null;
}

/**
 * Miles as an odometer: six black wheels with white figures, leading zeros
 * and all, and "MILES" after them.
 */
export default function Odometer({ miles }: { miles: number }) {
  const digits = String(miles).padStart(WHEELS, '0').split('');
  return (
    <View style={styles.row} accessible accessibilityLabel={`${miles.toLocaleString('en-US')} miles`}>
      <View style={styles.case}>
        {digits.map((d, i) => (
          <View key={i} style={[styles.wheel, i > 0 && styles.wheelNext]}>
            <Text style={styles.digit}>{d}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.unit}>MILES</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  // The wheels in a frame, like the dash's window.
  case: {
    flexDirection: 'row', borderRadius: 5, overflow: 'hidden',
    borderWidth: 1.5, borderColor: '#4A4A4A', backgroundColor: '#000000',
  },
  wheel: { width: 18, height: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0A0A0A' },
  wheelNext: { borderLeftWidth: 1, borderLeftColor: '#2A2A2A' },
  digit: { color: COLOR_WHITE, fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  unit: { color: '#A0A0A0', fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
});
