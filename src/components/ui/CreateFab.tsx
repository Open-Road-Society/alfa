import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Platform, TouchableOpacity, Keyboard } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { GlassView, isLiquidGlassAvailable, isGlassEffectAPIAvailable } from 'expo-glass-effect';
import { Plus } from 'lucide-react-native';
import { usePalette, Avatar as GAvatar, COLOR_BLACK, COLOR_WHITE, COLOR_LIGHT_GREY, COLOR_GLOBAL_BG } from 'gandini';
import { useColors } from '../../hooks/useColors';
import { Text } from '../../theme/Text';
import { FONT_INTER } from '../../constants/fonts';
import { toPerson } from '../../utils/person';
import { useAppSelector } from '../../store/store';
import { withAlpha } from '../../theme/colors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { selectionHaptic } from '../../utils/haptics';
import { useProTab } from '../../navigation/homeTabs';
import { useActiveHomeTab } from '../../navigation/activeHomeTab';
import { GUTTER } from '../../constants/config';

/**
 * The whole bar's size against what it was first drawn at — everything below
 * is multiplied by it, so it grows as one: pills, circles, type and gaps.
 */
const BAR_SCALE = 1.1;
const s = (n: number) => Math.round(n * BAR_SCALE);
/** A pill's height. */
const ITEM_H = s(38);
/** The circle leading each pill, inset from its ends by its padding. */
const CIRCLE = s(28);
const CIRCLE_INSET = (ITEM_H - CIRCLE) / 2;
/** Room round the pills inside the bar. */
const BAR_PAD = s(6);
/** The bar's height. */
const BAR_H = ITEM_H + BAR_PAD * 2;
/** The fade behind the bar, up from the screen's foot. */
const FADE_H = 110;

/**
 * Up from the safe-area inset. Android draws edge to edge (SDK 57), so the
 * inset is the system's own bottom UI — the gesture pill's strip, or the
 * taller 3-button bar — and the bar sits just clear of either. On iOS it sits
 * into the home indicator's inset, which is mostly empty above the indicator.
 */
export const FAB_BOTTOM = Platform.OS === 'android' ? 8 : 0;
const ANDROID = Platform.OS === 'android';
/**
 * iOS's liquid glass for the bar's ground, where the system has it (iOS 26
 * on). Both checks: the first says the OS draws glass, the second that the
 * API is really there — some iOS 26 betas shipped without it, and a
 * GlassView there crashes. Elsewhere (Android, older iOS) the solid grey.
 */
const GLASS = Platform.OS === 'ios' && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
/** The bar's height — what sits beside or above it lines up with this. */
export const FAB_BOX = BAR_H;
/** In from the side, for what pins itself to a corner (the photo map's zoom). */
export const FAB_RIGHT = Platform.OS === 'android' ? GUTTER + 4 : 12;
/** Height the bar takes at the foot, over the inset — what floats above it clears this. */
export const BOTTOM_BAR_CLEAR = FAB_BOTTOM + BAR_H + 10;
/** The tab navigator's lane: none now — the bar is centred, not in a corner. */
export const FAB_LANE = 0;

/**
 * The bottom bar: a solid grey pill, centred low at the foot of the screen
 * over a soft fade, holding three pills — near-black with white type, each a
 * filled circle, then its name, inline. PRO (all Pro red, the app's wheel in
 * black, a touch smaller than the photo; FREE PRO's tree through December
 * without Pro), Profile (your photo) and New (a black + in white). None is
 * lit for the screen you're on.
 *
 * PRO and your photo moved here from the header; New was a circle in the corner.
 *
 * Rendered once by MainTabNavigator rather than per screen, so it stays put
 * while tabs change underneath it. (The file keeps its old name: what it
 * exports is still read by the screens that line up with it.)
 */
export default function CreateFab() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const p = usePalette();
  // On the light theme Profile and New are white with black words (PRO keeps its red).
  const light = p.name === 'light';
  const plainPill = light ? { fill: COLOR_WHITE, ink: COLOR_BLACK } : {};
  const pro = useProTab();
  const active = useActiveHomeTab();
  const proLit = active === pro.key;
  const profileLit = active === 'profile';
  const userInfo = useAppSelector((st) => st.auth.userInfo);
  const ProIcon = pro.Icon;
  const dark = p.name === 'dark';
  const brandPro = useColors().pro;

  // Android resizes the window for the keyboard, which would float the bar
  // up on top of it: off while the keyboard's up, as the tab bar would be.
  const [keyboard, setKeyboard] = useState(false);
  useEffect(() => {
    if (!ANDROID) return undefined;
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  const openProfile = () => navigation.navigate('MainTabs', { screen: 'FeedTab', params: { screen: 'Profile' } });
  const openPro = () => navigation.navigate('MainTabs', {
    screen: 'FeedTab',
    params: { screen: 'Feed', params: { tab: pro.key, at: Date.now() } },
  });

  if (keyboard) return null;

  return (
    <>
      {/* The content fading into the page under the bar, so it never sits on
          a busy photo edge to edge. */}
      <LinearGradient
        pointerEvents="none"
        // Half as strong on the light theme, where a pale wash reads heavier.
        colors={[withAlpha(p.page, 0), withAlpha(p.page, light ? 0.42 : 0.85)]}
        style={[styles.fade, { height: FADE_H + insets.bottom }]}
      />
      <View style={[styles.anchor, { bottom: insets.bottom + FAB_BOTTOM }]} pointerEvents="box-none">
        {/* Glass carries its own edge and depth, so no drop shadow under it. */}
        <View style={[styles.bar, GLASS ? styles.barGlass : { shadowColor: p.shadow }]}>
          {GLASS ? (
            // iOS: the system's liquid glass, the page bending through it,
            // over a light scrim so a bright photo under it doesn't wash the
            // pills out. Interactive, so it answers a press as the system's own bars do.
            <>
              <View style={[styles.barGround, { backgroundColor: light ? withAlpha(COLOR_WHITE, 0.3) : withAlpha(COLOR_BLACK, 0.35) }]} pointerEvents="none" />
              <GlassView style={styles.barGround} glassEffectStyle="regular" isInteractive pointerEvents="none" />
            </>
          ) : (
            // Solid, a grey a step up from the page: the page's own ground
            // with the light grey washed over it.
            <View style={[styles.barGround, { backgroundColor: p.page }]} pointerEvents="none">
              <View style={[StyleSheet.absoluteFill, { backgroundColor: dark ? withAlpha(COLOR_LIGHT_GREY, 0.3) : withAlpha(p.ink, 0.12) }]} />
            </View>
          )}
          <BarPill label={pro.label} strong lit={proLit} onPress={openPro} role="tab" circle="transparent" fill={brandPro} ink={COLOR_BLACK} snug={pro.key !== 'pro'}>
            {/* The app's own wheel; FREE PRO keeps its tree through December. */}
            {pro.key === 'pro'
              ? <Image source={require('../../../assets/logo.png')} style={styles.logo} tintColor={COLOR_BLACK} />
              : ProIcon ? <ProIcon size={s(16)} color={COLOR_BLACK} /> : null}
          </BarPill>
          {userInfo ? (
            <BarPill label="Profile" a11y="Your profile" circle={COLOR_BLACK} ring={p.fieldEdge} lit={profileLit} onPress={openProfile} role="tab" {...plainPill}>
              {/* Your face plain — no Pro ring or wheel, which crowd it at this
                  size and repeat the PRO pill beside it — in a thin grey edge. */}
              <GAvatar person={{ ...toPerson(userInfo as any), pro: false }} size="list" />
            </BarPill>
          ) : null}
          {/* Inverted: a black + on a white circle, so it stands out of the
              near-black pill — and the other way about on the light theme's
              white pill. */}
          <BarPill label="New" a11y="New post" circle={light ? COLOR_BLACK : COLOR_WHITE} onPress={() => navigation.navigate('Create')} {...plainPill}>
            <Plus size={s(20)} color={light ? COLOR_WHITE : COLOR_BLACK} strokeWidth={2.8} />
          </BarPill>
        </View>
      </View>
    </>
  );
}

/**
 * One of the bar's pills, near-black with white type (PRO: the Pro red, black
 * type): a filled circle leading it (`circle`, with `children` in it), then
 * the name, inline. None is lit for the screen you're on — the same in both
 * themes.
 *
 * Plain styles on a TouchableOpacity, not a Pressable's style function:
 * NativeWind's wrapper can drop that function's result, which left the pills
 * with no ground or row — the circle stacked over the name.
 */
function BarPill({ label, a11y, lit = false, strong = false, role = 'button', circle, ring, fill = COLOR_GLOBAL_BG, ink = COLOR_WHITE, snug = false, onPress, children }: {
  label: string;
  /**
   * The circle only as wide as what's in it — FREE PRO's tree, which draws
   * narrower than the circle and left a wide gap before its label.
   */
  snug?: boolean;
  /** For a screen reader, when the name on the pill says less. */
  a11y?: string;
  lit?: boolean;
  /** The name in heavy type — PRO. */
  strong?: boolean;
  role?: 'tab' | 'button';
  /** The circle's fill. */
  circle: string;
  /** A 1pt edge round the circle, in this colour. */
  ring?: string;
  /** The pill's own fill, if not the near-black — PRO's red. */
  fill?: string;
  /** Its type's colour, if not white. */
  ink?: string;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <TouchableOpacity
      // A tick you can feel, as every tab row gives.
      onPress={() => { selectionHaptic(); onPress(); }}
      activeOpacity={0.7}
      style={[styles.item, { backgroundColor: fill }]}
      accessibilityRole={role}
      accessibilityState={role === 'tab' ? { selected: lit } : undefined}
      accessibilityLabel={a11y ?? label}
      hitSlop={4}
    >
      <View style={[styles.circle, snug && styles.circleSnug, { backgroundColor: circle }, ring ? { borderWidth: 1, borderColor: ring } : null]}>{children}</View>
      <Text style={[styles.itemText, strong && styles.itemStrong, { color: ink }]} numberOfLines={1}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 29 },
  // Full width at the foot, the bar centred in it; taps either side go through.
  anchor: {
    position: 'absolute', left: 0, right: 0,
    alignItems: 'center',
    zIndex: 30,
  },
  bar: {
    height: BAR_H, padding: BAR_PAD, borderRadius: BAR_H / 2,
    flexDirection: 'row', alignItems: 'center', gap: s(6),
    shadowOffset: { width: 0, height: 6 }, shadowOpacity: 1, shadowRadius: 16,
    // Solid, so Android's elevation shadow draws cleanly round it.
    elevation: 8,
  },
  barGlass: { shadowOpacity: 0, elevation: 0 },
  barGround: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: BAR_H / 2, overflow: 'hidden' },
  // A pill: the circle flush to its left end, then the name, inline.
  item: {
    height: ITEM_H, paddingLeft: CIRCLE_INSET, paddingRight: s(13), borderRadius: ITEM_H / 2,
    flexDirection: 'row', alignItems: 'center', gap: s(7),
  },
  // Round, and clipping what's in it — the photo fills it.
  circle: {
    width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center',
  },
  // Sized to its content, with a hair of room — see BarPill's `snug`.
  // The emoji carries its own side bearing, so it's pulled in past the pill's gap.
  circleSnug: { width: undefined, paddingLeft: s(6), marginRight: -s(5), overflow: 'visible' },
  itemText: { fontSize: 14 * BAR_SCALE, fontFamily: FONT_INTER.medium },
  itemStrong: { fontFamily: FONT_INTER.extrabold },
  // No circle behind it: the wheel stands in the circle's room, a touch smaller than the photo.
  logo: { width: CIRCLE - 4, height: CIRCLE - 4 },
});
