import React from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import MaskedView from '@react-native-masked-view/masked-view';
import { LinearGradient } from 'expo-linear-gradient';

const SOURCE = require('../../../assets/pro/pro-backdrop.jpg');

/** How strong the photo is at its top, before the fade (was 0.2 — too faint to read). */
const STRENGTH = 0.35;
/** How much of the screen's height it covers before it has faded away. */
const HEIGHT_SHARE = 0.45;

/**
 * PRO's backdrop: the three-photo strip, faint (35%) behind the page, held at
 * the top of the screen while the page scrolls over it, and fading to nothing
 * by its foot. The fade is a real alpha mask rather than a wash of the page's
 * colour, so it reads the same over the header's ground as over the page.
 *
 * Absolutely placed at its parent's top — that must be the screen's top.
 * FeedScreen puts one behind every PRO pane, under the page's content, and
 * leaves the header without a ground there so it shows up through it.
 */
export default function ProBackdrop() {
  const { height } = useWindowDimensions();
  const h = Math.round(height * HEIGHT_SHARE);
  return (
    <View pointerEvents="none" style={[styles.box, { height: h }]}>
      <MaskedView
        style={StyleSheet.absoluteFill}
        // Full strength for the top 40%, then the fade — so more of the
        // photos read before they go.
        maskElement={<LinearGradient colors={['#000', '#000', 'rgba(0,0,0,0)']} locations={[0, 0.4, 1]} style={StyleSheet.absoluteFill} />}
      >
        {/* Covering the box: on a phone that's the middle of the strip, the
            photos either side cropped in to their inner edges. */}
        <Image source={SOURCE} contentFit="cover" style={[StyleSheet.absoluteFill, { opacity: STRENGTH }]} />
      </MaskedView>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { position: 'absolute', top: 0, left: 0, right: 0 },
});
