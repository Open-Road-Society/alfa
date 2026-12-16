import React, { useState } from 'react';
import {
  View, TouchableOpacity, StyleSheet, Modal, Pressable, ScrollView, ActivityIndicator, Linking,
  type StyleProp, type ViewStyle,
} from 'react-native';
import { Text } from '../../theme/Text';
import { Info, X, Check, Bell } from 'lucide-react-native';
import { useProPurchase } from '../../providers/ProPurchaseProvider';
import SteeringWheel from '../ui/SteeringWheel';
import { useRegisterProInterestMutation } from '../../api/apiService';
import { useAppSelector } from '../../store/store';
import { colors } from '../../constants/colors';
import {
  COMMON_RADIUS,
  COLOR_BLACK,
  COLOR_WHITE,
  COLOR_ERROR_TEXT_DARK,
  COLOR_ON_GOLD,
  CAR_LIMIT_PRO,
  POST_LIMIT_PRO,
  EVENT_LIMIT_PRO,
  GROUP_LIMIT_PRO,
  ROUTE_LIMIT_PRO,
} from '../../constants/config';
import { PHOTO_SPOT_LIMIT_PRO } from '../../photography';
import { FONT_INTER } from '../../constants/fonts'

/**
 * What Pro includes — the same list murray's membership page shows.
 *
 * Only the things Pro adds. The shared features are on the comparison table
 * where two columns make "both plans" meaningful; in a modal that exists to
 * answer "what do I get if I upgrade", a tick beside something you already have
 * is noise.
 */
export const PRO_BENEFITS = [
  `${CAR_LIMIT_PRO} cars in your garage`,
  `${POST_LIMIT_PRO} posts a month`,
  `Create up to ${EVENT_LIMIT_PRO} events`,
  '20 custom alerts — get told the moment a part for your car is listed',
  `Start up to ${GROUP_LIMIT_PRO} groups`,
  `Create up to ${ROUTE_LIMIT_PRO} driving routes`,
  'Task lists on every car',
  'Parts lists for every car — prices and where to buy',
  'Build sheets — share your car\'s spec, or email it as a PDF',
  `${PHOTO_SPOT_LIMIT_PRO} photography pins`,
  'Lists on your profile and your cars',
  'Daily games',
  'Create and view curated marketplace finds',
  'Automated diecast marketplace listings',
  'Yearly invite-only PRO rally',
  'Access to the Pro channels on Discord',
  'And more as it lands',
];

/** Ink for everything sitting on the gold. */
const ON_GOLD = COLOR_ON_GOLD;
const ON_GOLD_MUTED = 'rgba(20,17,11,0.62)';
const ON_GOLD_RULE = 'rgba(20,17,11,0.22)';

/**
 * The way in. Gold whoever is looking at it — this button is about Pro, and on
 * a basic account the brand fill is the ordinary blue.
 */
export function GetProButton({ onPress, style, dark }: {
  onPress: () => void;
  style?: any;
  /** Black with white text, for when it sits on a coloured card. */
  dark?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[styles.getProBtn, dark && styles.getProBtnDark, style]}
      onPress={onPress}
      hitSlop={8}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel="Get Pro"
    >
      <Info size={13} color={dark ? COLOR_WHITE : COLOR_BLACK} />
      <Text style={[styles.getProText, dark && styles.getProTextDark]}>Get Pro</Text>
    </TouchableOpacity>
  );
}

/**
 * The Pro pitch, as a gold card.
 *
 * The whole sheet carries the brand fill rather than a dark card with a gold
 * button in it: this is the one screen in a black app that is entirely about
 * one thing, and making it the colour of that thing says so before a word is
 * read. Everything on it is near-black, because gold is a light fill and white
 * on it is unreadable.
 *
 * The action is "get notified" until in-app purchase is switched on (see
 * providers/ProPurchaseProvider): a button that can't do what it says is worse
 * than no button. It registers interest once and then reports that it did.
 * Once the store is ready, the same place sells the subscription, with the
 * renewal terms the stores require shown under it.
 */
/**
 * The way into Pro, shared by the Pro sheet and the PRO tab's page: whether
 * you already are, the store purchase, and — before the store is ready — the
 * "get notified" list.
 */
export function useProSignup() {
  const { userInfo } = useAppSelector((st) => st.auth);
  const [registerInterest, { isLoading }] = useRegisterProInterestMutation();
  const [justRegistered, setJustRegistered] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Already on the list?
   *
   * `proInterest` comes back on the profile, so this survives closing the sheet,
   * backgrounding the app, and reinstalling it — the button doesn't come back
   * to be pressed a second time. `justRegistered` covers the moment between the
   * tap and the profile refetch landing.
   */
  const onTheList = justRegistered || userInfo?.proInterest === true;

  const purchase = useProPurchase();
  /** Bought just now, or the profile already says so. */
  const isPro = purchase.purchased || userInfo?.accountType === 'pro' || userInfo?.accountType === 'admin';

  const handleNotify = async () => {
    setError(null);
    try {
      await registerInterest().unwrap();
      setJustRegistered(true);
    } catch (err: any) {
      setError(err?.data?.error ?? "Couldn't save that. Please try again.");
    }
  };

  return { isPro, onTheList, purchase, handleNotify, isLoading, error };
}

/**
 * The pitch itself: the wheel, the title, what Pro includes, and the way in —
 * subscribe (or get notified, before the store is ready), or "You're PRO" if
 * you already are. In the Pro sheet (ProUpsellModal), and on its own on the
 * home header's PRO tab. With no `onClose` it has no X and no "Not now".
 */
export function ProPitchCard({ title, message, onClose, style }: {
  title: string;
  message?: string;
  onClose?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { isPro, onTheList, purchase, handleNotify, isLoading, error } = useProSignup();

  return (
    <View style={[styles.card, style]}>
      {onClose ? <TouchableOpacity
        style={styles.close}
        onPress={onClose}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Close"
      >
        <X size={17} color={ON_GOLD} />
      </TouchableOpacity> : null}

      <View style={styles.head}>
        <View style={styles.wheel}>
          <SteeringWheel size={19} color={colors.pro} strokeWidth={2.4} />
        </View>
        <Text style={styles.eyebrow}>Open Road Society</Text>
      </View>

      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.body}>{message}</Text> : null}

      {/* The whole list shows; only on a phone too short for it does it
          scroll, rather than pushing the action off the card. */}
      <ScrollView
        style={styles.listScroll}
        // Shown, on a short phone where it's cut off, so it reads as one to scroll.
        showsVerticalScrollIndicator
        nestedScrollEnabled
      >
        {PRO_BENEFITS.map((line, i) => (
          <View key={line} style={[styles.listRow, i > 0 && styles.listRowRule]}>
            <View style={styles.tick}>
              <Check size={9} color={colors.pro} strokeWidth={3.5} />
            </View>
            <Text style={styles.listText}>{line}</Text>
          </View>
        ))}
      </ScrollView>

      {purchase.ready ? (
        isPro ? (
          <View style={styles.done}>
            <Check size={16} color={ON_GOLD} strokeWidth={3} />
            <Text style={styles.doneText}>You're PRO. Thanks for supporting the society.</Text>
          </View>
        ) : (
          <>
            <TouchableOpacity
              style={[styles.cta, purchase.busy && styles.ctaBusy]}
              onPress={purchase.subscribe}
              disabled={purchase.busy}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={purchase.price ? `Subscribe to Pro for ${purchase.price} a month` : 'Subscribe to Pro'}
            >
              {purchase.busy ? (
                <ActivityIndicator size="small" color={colors.pro} />
              ) : (
                <>
                  <SteeringWheel size={15} color={colors.pro} strokeWidth={2.4} />
                  <Text style={styles.ctaText}>
                    {purchase.price ? `Get PRO · ${purchase.price}/month` : 'Get PRO'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
            {purchase.error ? <Text style={styles.error}>{purchase.error}</Text> : null}
            {/* What the stores require beside a subscription: the length,
                the price, that it renews, how to stop it, and the terms. */}
            <Text style={styles.fine}>
              Monthly subscription{purchase.price ? ` at ${purchase.price}` : ''}, renewing automatically
              until you cancel. Cancel anytime in your {purchase.storeName} settings.{' '}
              <Text style={styles.fineLink} onPress={() => Linking.openURL('https://openroadsociety.co/terms-of-service')}>
                Terms
              </Text>
              {' · '}
              <Text style={styles.fineLink} onPress={() => Linking.openURL('https://openroadsociety.co/privacy-policy')}>
                Privacy
              </Text>
            </Text>
            <TouchableOpacity onPress={purchase.restore} disabled={purchase.busy} hitSlop={8} style={styles.restore}>
              <Text style={styles.dismissText}>Restore purchase</Text>
            </TouchableOpacity>
          </>
        )
      ) : onTheList ? (
        <View style={styles.done}>
          <Check size={16} color={ON_GOLD} strokeWidth={3} />
          <Text style={styles.doneText}>
            We'll reach out to you when PRO is available.
          </Text>
        </View>
      ) : (
        <>
          <TouchableOpacity
            style={[styles.cta, isLoading && styles.ctaBusy]}
            onPress={handleNotify}
            disabled={isLoading}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Get notified when Pro is available"
          >
            {isLoading ? (
              <ActivityIndicator size="small" color={colors.pro} />
            ) : (
              <>
                <Bell size={15} color={colors.pro} strokeWidth={2.4} />
                <Text style={styles.ctaText}>Get notified when available</Text>
              </>
            )}
          </TouchableOpacity>
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </>
      )}

      {onClose ? (
        <TouchableOpacity onPress={onClose} hitSlop={8} style={styles.dismiss}>
          <Text style={styles.dismissText}>{onTheList || isPro ? 'Close' : 'Not now'}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export function ProUpsellModal({
  visible,
  onClose,
  title,
  message,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  /** The specific limit that prompted this — the rest is the same every time. Omit for none (the menu's Pro sheet). */
  message?: string;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        {/* The dismiss target sits behind the card rather than around it. A
            Pressable card (to swallow taps) also claimed every drag, so the
            benefits list inside it never scrolled. */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <ProPitchCard title={title} message={message} onClose={onClose} style={styles.cardInModal} />
      </View>
    </Modal>
  );
}

/** Button and modal together, for the common case. */
export function ProUpsell({ title, message, style, dark }: {
  title: string;
  message: string;
  style?: any;
  dark?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <GetProButton onPress={() => setOpen(true)} style={style} dark={dark} />
      <ProUpsellModal
        visible={open}
        onClose={() => setOpen(false)}
        title={title}
        message={message}
      />
    </>
  );
}

const styles = StyleSheet.create({
  getProBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 11, paddingVertical: 5,
    // Matches the garage's Add Car button, which it sits directly above.
    borderRadius: COMMON_RADIUS,
    backgroundColor: colors.pro,
  },
  getProText: { fontSize: 12, fontFamily: FONT_INTER.extrabold, color: COLOR_BLACK, letterSpacing: 0.2 },
  getProBtnDark: { backgroundColor: COLOR_BLACK },
  getProTextDark: { color: COLOR_WHITE },

  backdrop: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.78)',
    alignItems: 'center', justifyContent: 'center', padding: 24,
  },
  card: {
    width: '100%', maxWidth: 380,
    borderRadius: COMMON_RADIUS, padding: 22,
    backgroundColor: colors.pro,
  },
  // In the sheet: no taller than the screen allows, the list giving up room first.
  cardInModal: { maxHeight: '92%' },
  close: { position: 'absolute', top: 14, right: 14, padding: 4, zIndex: 1 },

  head:    { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 14 },
  wheel: {
    width: 30, height: 30, borderRadius: 15,
    backgroundColor: ON_GOLD,
    alignItems: 'center', justifyContent: 'center',
  },
  eyebrow: {
    fontSize: 11, fontFamily: FONT_INTER.extrabold, letterSpacing: 1.1,
    textTransform: 'uppercase', color: ON_GOLD_MUTED,
  },

  title: { fontSize: 24, fontFamily: FONT_INTER.bold, color: ON_GOLD, letterSpacing: -0.3, paddingRight: 20 },
  body:  { fontSize: 14, lineHeight: 20, color: ON_GOLD_MUTED, marginTop: 7 },

  // The whole list, no cap of its own, so on most phones it shows in full and
  // doesn't scroll. Free to shrink: on a phone too short for the card
  // (maxHeight 92%), it gives up room and scrolls rather than pushing the
  // button off the card — a ScrollView that can't shrink grows to its content.
  listScroll: {
    flexShrink: 1, flexGrow: 0,
    marginTop: 16, marginBottom: 4,
    borderRadius: 12, overflow: 'hidden',
    borderWidth: 1, borderColor: ON_GOLD_RULE,
  },
  listRow:     { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 8, paddingHorizontal: 11 },
  listRowRule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: ON_GOLD_RULE },
  tick: {
    width: 15, height: 15, borderRadius: 7.5,
    backgroundColor: ON_GOLD,
    alignItems: 'center', justifyContent: 'center',
  },
  listText: { flex: 1, fontSize: 12, fontFamily: FONT_INTER.semibold, color: ON_GOLD },

  cta: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginTop: 16, paddingVertical: 14, borderRadius: 999,
    backgroundColor: ON_GOLD,
  },
  ctaBusy:  { opacity: 0.75 },
  ctaText:  { fontSize: 15, fontFamily: FONT_INTER.extrabold, color: colors.pro },
  error:    { fontSize: 12, fontFamily: FONT_INTER.semibold, color: COLOR_ERROR_TEXT_DARK, textAlign: 'center', marginTop: 8 },

  done: {
    flexDirection: 'row', alignItems: 'center', gap: 9,
    marginTop: 16, paddingVertical: 13, paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1.5, borderColor: ON_GOLD,
  },
  doneText: { flex: 1, fontSize: 13, fontFamily: FONT_INTER.bold, color: ON_GOLD, lineHeight: 18 },

  fine:     { fontSize: 11, lineHeight: 15, color: ON_GOLD_MUTED, textAlign: 'center', marginTop: 10 },
  fineLink: { fontFamily: FONT_INTER.bold, color: ON_GOLD, textDecorationLine: 'underline' },
  restore:  { alignSelf: 'center', marginTop: 10, paddingVertical: 4 },

  dismiss:     { alignSelf: 'center', marginTop: 12, paddingVertical: 4 },
  dismissText: { fontSize: 13, fontFamily: FONT_INTER.bold, color: ON_GOLD_MUTED },
});
