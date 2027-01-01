import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Grain, useLayout, usePalette } from 'gandini';
import { Image } from '../ui/AppImage';
import { LinearGradient } from 'expo-linear-gradient';
import { Car } from 'lucide-react-native';
import { useColors } from '../../hooks/useColors';
import { withAlpha } from '../../theme/colors';

/**
 * The banner's height as a share of the screen's width: a model's page (and a
 * group's, which matches it), and the taller make page.
 */
export const PAGE_BANNER_RATIO = 0.85;
const PAGE_BANNER_RATIO_TALL = 1.15;

/** The most of the window's height a banner takes — on a tablet, width alone would run it off the screen. */
const PAGE_BANNER_MAX_SHARE = 0.6;

/**
 * The banner photo's height — behind the status bar and the header's buttons
 * too: a share of the width, but never more than 60% of the window's height.
 */
export function usePageBannerHeight(tall?: boolean) {
  const { width, height } = useLayout();
  return Math.round(Math.min(width * (tall ? PAGE_BANNER_RATIO_TALL : PAGE_BANNER_RATIO), height * PAGE_BANNER_MAX_SHARE));
}

/**
 * How far a page's content is pulled up over the banner — the title and what
 * follows it sit on the photo, not under it: half the banner, and at least
 * 200. Give the content `marginTop: -overlap`.
 */
export function usePageBannerOverlap(tall?: boolean) {
  return Math.max(200, Math.round(usePageBannerHeight(tall) * 0.5));
}

/**
 * The top of a make's or a model's page: one photo from a member's car of it,
 * shaded back so it reads as a backdrop, dark at the top for the header and
 * the status bar, and fading into the page's own ground at the foot — where
 * the page's content floats over it (PAGE_BANNER_OVERLAP).
 *
 * `overlay` is laid over the top of the photo and scrolls away with it — the
 * Cars tab's breadcrumb trail.
 */
export default function PageBanner({ photo, overlay, ground, tall, placeholder = false, center }: {
  photo?: string | null;
  /** Taller: a make's page, which has its own screen's whole top to fill. */
  tall?: boolean;
  overlay?: React.ReactNode;
  /**
   * No photo: the profile's stand-in — a car on an open road, blurred and
   * dimmed — rather than a grey slab with a car icon. A car's page.
   */
  placeholder?: boolean;
  /**
   * Centred in the part of the banner the page's content doesn't cover
   * (above PAGE_BANNER_OVERLAP) — a car owner's "Add banner".
   */
  center?: React.ReactNode;
  /** The page's ground, which the foot fades into. The app's own by default. */
  ground?: string;
}) {
  const colors = useColors();
  // On the light theme the photo sits back under white, not black.
  const light = usePalette().name === 'light';
  const height = usePageBannerHeight(tall);
  const overlap = usePageBannerOverlap(tall);
  const foot = ground ?? colors.cream;
  // From the ground's own colour at nothing, so the fade doesn't pass through grey.
  const footFrom = /^#[0-9a-f]{6}$/i.test(foot) ? withAlpha(foot, 0) : 'rgba(10,10,10,0)';
  return (
    <View style={[styles.banner, { height, backgroundColor: colors.card }]}>
      {photo ? (
        <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
      ) : placeholder ? (
        <>
          <Image source={require('../../../assets/profile-banner-placeholder.jpg')} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={7} />
          {/* Dimmed further: a stand-in, not the brightest thing on the page. */}
          <View style={[StyleSheet.absoluteFill, styles.dim]} pointerEvents="none" />
        </>
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.blank]}>
          <Car size={44} color={colors.grey} />
        </View>
      )}
      {/* A shade over the whole photo, so it sits back as a backdrop and the
          page's words read wherever they land on it. */}
      <View style={[StyleSheet.absoluteFill, light ? styles.shadeLight : styles.shade]} pointerEvents="none" />
      <Grain />
      {/* Dark at the top, for the back button and the status bar — on the
          light theme, white instead… */}
      <LinearGradient
        colors={light ? ['rgba(255,255,255,0.6)', 'rgba(255,255,255,0)'] : ['rgba(0,0,0,0.55)', 'rgba(0,0,0,0)']}
        style={styles.top}
        pointerEvents="none"
      />
      {/* …and into the page's own ground at the foot. */}
      <LinearGradient
        colors={[footFrom, foot]}
        style={styles.foot}
        pointerEvents="none"
      />
      {overlay ? <View style={styles.overlay}>{overlay}</View> : null}
      {center ? <View style={[styles.center, { height: height - overlap }]} pointerEvents="box-none">{center}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner:  { width: '100%' },
  blank:   { alignItems: 'center', justifyContent: 'center' },
  dim:     { backgroundColor: 'rgba(0,0,0,0.3)' },
  center:  { position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center', justifyContent: 'center' },
  overlay: { position: 'absolute', left: 0, right: 0, top: 0 },
  top:     { position: 'absolute', left: 0, right: 0, top: 0, height: 130 },
  shade:   { backgroundColor: 'rgba(0,0,0,0.5)' },
  shadeLight: { backgroundColor: 'rgba(255,255,255,0.55)' },
  // A point past the foot, so no hairline of photo shows under it. Tall
  // enough to sit under all of the content that overlaps the photo.
  foot:    { position: 'absolute', left: 0, right: 0, bottom: -1, height: '80%' },
});
