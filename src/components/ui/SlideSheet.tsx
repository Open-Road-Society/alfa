import React, { useEffect, useRef, useState } from 'react';
import { View, Modal, Pressable, Animated, Easing, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { useLayout } from 'gandini';
import { usePalette } from 'gandini';
import { PANE_OPEN_MS, PANE_OPEN_OVERSHOOT } from '../../constants/config';

/** How long the sheet takes to go back down, and the wash to fade. */
const CLOSE_MS = 240;
const SCRIM_IN_MS = 220;
const SCRIM_OUT_MS = 200;

/**
 * A pane that comes up from the bottom — the frame every hand-built sheet
 * shares, so they all arrive the same way SharedModal's do: the panes' light
 * grey wash fades in behind, and the sheet slides up over it, a touch past
 * its place and back (PANE_OPEN_OVERSHOOT). Closing runs the same in reverse,
 * and the sheet stays mounted until it has gone.
 *
 * The caller draws the sheet's own content and passes its look as
 * `sheetStyle` — corners, padding, a height; the ground is the theme's page (PANE_BG on dark) unless it
 * says otherwise. A tap on the wash calls `onClose`.
 */
export default function SlideSheet({ visible, onClose, onDismissed, sheetStyle, children }: {
  visible: boolean;
  onClose: () => void;
  /** Once it has slid away and unmounted. */
  onDismissed?: () => void;
  sheetStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  // On a tablet, either way up, a centred modal rather than a sheet off the
  // foot (as SharedModal): in the middle, rounded all round, fading and
  // lifting a little into place.
  const { height: screenH, isPhone, column } = useLayout();
  const modal = !isPhone;
  const p = usePalette();
  // Live, so it still starts and ends off-screen after a rotation or resize.
  const offscreen = modal ? MODAL_LIFT : screenH;
  const slideY = useRef(new Animated.Value(offscreen)).current;
  const scrim = useRef(new Animated.Value(0)).current;
  const [rendered, setRendered] = useState(visible);
  const mounted = useRef(false);

  useEffect(() => {
    if (visible) {
      mounted.current = true;
      setRendered(true);
      slideY.setValue(offscreen);
      scrim.setValue(0);
      Animated.parallel([
        Animated.timing(slideY, { toValue: 0, duration: PANE_OPEN_MS, easing: modal ? Easing.out(Easing.cubic) : Easing.out(Easing.back(PANE_OPEN_OVERSHOOT)), useNativeDriver: true }),
        Animated.timing(scrim, { toValue: 1, duration: SCRIM_IN_MS, useNativeDriver: true }),
      ]).start();
    } else if (mounted.current) {
      Animated.parallel([
        Animated.timing(slideY, { toValue: offscreen, duration: CLOSE_MS, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
        Animated.timing(scrim, { toValue: 0, duration: SCRIM_OUT_MS, useNativeDriver: true }),
      ]).start(() => {
        mounted.current = false;
        setRendered(false);
        onDismissed?.();
      });
    }
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!rendered) return null;

  const ground = (StyleSheet.flatten(sheetStyle)?.backgroundColor as string | undefined) ?? p.page;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: p.scrim, opacity: scrim }]} pointerEvents="none" />
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.stack, modal && styles.stackModal]} pointerEvents="box-none">
        {/* The sheet's own colour under its foot, shown only while the
            opening overshoots — so the screen doesn't show through below a
            sheet risen a little past its place. */}
        {modal ? null : (
        <Animated.View
          pointerEvents="none"
          style={[styles.overshootFill, { backgroundColor: ground, opacity: slideY.interpolate({ inputRange: [-1, 0, 1], outputRange: [1, 1, 0], extrapolate: 'clamp' }) }]}
        />
        )}
        <Animated.View style={[
          { backgroundColor: p.page },
          sheetStyle,
          modal && [styles.sheetModal, { width: Math.min(column, MODAL_MAX_W), opacity: scrim }],
          { transform: [{ translateY: slideY }] },
        ]}>
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

/** A tablet's modal: never wider than this. */
const MODAL_MAX_W = 640;
/** How far a tablet's modal lifts as it opens. */
const MODAL_LIFT = 24;

const styles = StyleSheet.create({
  stack: { flex: 1, justifyContent: 'flex-end' },
  stackModal: { justifyContent: 'center', alignItems: 'center', paddingVertical: 48 },
  sheetModal: { borderRadius: 18, overflow: 'hidden', maxHeight: '100%' },
  overshootFill: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 80 },
});
