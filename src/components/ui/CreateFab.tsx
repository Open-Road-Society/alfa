import React from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { CreateButton } from 'gandini';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useBrandColor } from '../../hooks/useBrandColor';
import { GUTTER, TABLET_DEVICE } from '../../constants/config';

/**
 * The + — 48, a touch over the header's 42-point buttons: it's the one thing here
 * you're most likely to reach for. (It was 46, 50, 62, 54 and 60 before that.)
 */
const FAB_SIZE = 48;
/** A full circle. */
const FAB_RADIUS = FAB_SIZE / 2;
/**
 * In from the right edge — clear of an iPhone's rounded corner, not tucked
 * into it. Android's corners are square or barely rounded, and its GUTTER is
 * wider to begin with, so there it sits just past the gutter instead.
 */
export const FAB_RIGHT = Platform.OS === 'android' ? GUTTER + 4 : 12;
/** Clear space kept around the +, inside its box. */
const FAB_PAD = 6;
/** The box: the + and its padding. */
export const FAB_BOX = FAB_SIZE + FAB_PAD * 2;
const BOX = FAB_BOX;
/**
 * Offset from the safe-area inset. With no tab row left to line up with, the
 * button sits low: on iOS a little way into the home indicator's inset (which is
 * mostly empty space above the bar itself), on Android just clear of the
 * system navigation.
 */
export const FAB_BOTTOM = Platform.OS === 'android' ? 22 : 0;
/**
 * Width the tab bar keeps clear on its right for this button.
 *
 * The button sits in the corner, over the bar rather than above it, so without
 * this the last tab would end up underneath it and unpressable.
 */
export const FAB_LANE = BOX + FAB_RIGHT + 8;
/**
 * A tablet's: half as big again (scaled, + and ring together), and further in
 * from the corner — on a big screen the phone's tuck into the corner reads as
 * cramped. `TABLET_CLEAR` is the gap from the screen's edges to the scaled
 * circle's own edge.
 */
const TABLET_SCALE = 1.5;
const TABLET_CLEAR = 28;
/** How far the scaled circle reaches past its unscaled box, each side. */
const TABLET_GROW = (BOX * (TABLET_SCALE - 1)) / 2;

/**
 * "New post", as a circle in the bottom-right corner of the screen.
 *
 * It used to be one of four equal squares in the header, where the single most
 * common thing anyone does here looked exactly as important as opening the
 * menu. Down here it's the only round thing on the screen, in the corner a
 * thumb already rests on — right at the bottom, in the tab bar's own row rather
 * than hovering above it.
 *
 * Rendered once by MainTabNavigator rather than per screen, so it stays put
 * while tabs change underneath it.
 */
export default function CreateFab() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const tint = useBrandColor();

  return (
    <View
      style={[
        styles.cluster,
        TABLET_DEVICE
          ? { right: TABLET_CLEAR + TABLET_GROW, bottom: insets.bottom + TABLET_CLEAR + TABLET_GROW, transform: [{ scale: TABLET_SCALE }] }
          : { bottom: insets.bottom + FAB_BOTTOM },
      ]}
      pointerEvents="box-none"
    >
    {/* The ring around the +: what's behind blurred, 60% black over it. */}
    <View style={styles.ring} pointerEvents="none">
      <View style={[StyleSheet.absoluteFill, styles.ringTint]} />
    </View>
    {/* gandini's create button, in the brand colour. */}
    <CreateButton accent={tint} onPress={() => navigation.navigate('Create')} />
    </View>
  );
}

const styles = StyleSheet.create({
  // The + inset by its padding, in a frosted circle.
  cluster: {
    position: 'absolute',
    right: FAB_RIGHT,
    width: BOX, height: BOX,
    alignItems: 'center', justifyContent: 'center',
    zIndex: 30,
  },
  ring: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    borderRadius: BOX / 2,
    overflow: 'hidden',
  },
  ringTint: { backgroundColor: 'rgba(0,0,0,0.8)' },
  fab: {
    width: FAB_SIZE, height: FAB_SIZE, borderRadius: FAB_RADIUS,
    alignItems: 'center', justifyContent: 'center',
  },
});
