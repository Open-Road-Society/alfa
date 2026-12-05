import React from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { GandiniGarageCarCard } from '../gandini/feedCards';
import type { GarageCar } from '../../types/api';

/**
 * A car as a garage shows it — the header's garage pane and a profile's
 * garage alike: gandini's car card (the feed's), without the "@someone
 * added…" line. `onPress` sends a tap somewhere; left out, the car's summary
 * opens.
 */
export default function GarageCarCard({ car, stats, onPress, style }: {
  car: GarageCar;
  /** 'none' — no stats rail (the header's garage panel). */
  stats?: 'card' | 'none';
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return <GandiniGarageCarCard car={car} hideByline stats={stats} onPress={onPress} style={style ?? {}} />;
}
