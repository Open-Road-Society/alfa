import React from 'react';
import { StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useLayout } from 'gandini';
import type { AppleMaps, GoogleMaps } from 'expo-maps';
import { COLOR_BLACK } from '../../constants/config';
import { withAlpha } from '../../constants/colors';

/**
 * The look every full-bleed map shares — Photography's and Events' — so the
 * two read as one place. Mostly grey: colour is drained to a hint, water a
 * touch further and a shade darker, and the shops and restaurants Google
 * scatters everywhere are off — the pins are the only thing meant to pop.
 * The same rules as murray's MAP_LOOK (components/photography/constants.js);
 * change both together.
 */
export const MAP_LOOK = [
  { stylers: [{ saturation: -60 }] },
  { featureType: 'water', stylers: [{ saturation: -40 }, { lightness: -5 }] },
  { featureType: 'poi.business', stylers: [{ visibility: 'off' }] },
];

/**
 * MAP_LOOK for Google Maps (Android). expo-maps takes the styler JSON as a
 * string, in `properties.mapStyleOptions`.
 */
export const GOOGLE_MAP_LOOK: GoogleMaps.MapProperties = {
  mapStyleOptions: { json: JSON.stringify(MAP_LOOK) },
};

/**
 * Apple Maps (iOS) has no styler JSON — MapKit doesn't take one — so the
 * nearest it offers: the muted emphasis, which greys and softens the
 * imagery much as the saturation rule does on Google's. The enum isn't a
 * runtime export of expo-maps, hence its string value.
 */
export const APPLE_MAP_LOOK: AppleMaps.MapProperties = {
  emphasis: 'MUTED' as AppleMaps.MapProperties['emphasis'],
};

/** The fade's stops: black/80 at the top, black/45 at 55%, then nothing — murray's MapFade. */
const FADE_COLORS = [withAlpha(COLOR_BLACK, 0.8), withAlpha(COLOR_BLACK, 0.45), withAlpha(COLOR_BLACK, 0)] as const;
const FADE_STOPS = [0, 0.55, 1] as const;

/**
 * The dark fade over a full-bleed map's top. The map runs up behind the
 * header and the main tabs, which drop their solid ground there; this is
 * what keeps the white header glyphs, the heading and the search readable
 * over whatever tiles happen to be under them. 300 tall on a phone, a little
 * more on a tablet, where the header and its rows are taller (murray: 360).
 */
export function MapTopFade() {
  const { isPhone } = useLayout();
  return (
    <LinearGradient
      pointerEvents="none"
      colors={FADE_COLORS as unknown as [string, string, string]}
      locations={FADE_STOPS as unknown as [number, number, number]}
      style={[styles.fade, { height: isPhone ? 300 : 360 }]}
    />
  );
}

const styles = StyleSheet.create({
  fade: { position: 'absolute', left: 0, right: 0, top: 0 },
});
