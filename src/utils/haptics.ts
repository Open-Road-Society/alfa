import * as Haptics from 'expo-haptics';

/**
 * The app's taps you can feel — one place, so every control of a kind feels
 * the same. Fire-and-forget: no permissions or native setup behind them, and a
 * no-op on a device without a haptic engine.
 */

/** Switching between tabs or segments — the light "tick" of a picker. */
export function selectionHaptic(): void {
  Haptics.selectionAsync().catch(() => {});
}

/** Opening something — a menu, a drawer. A touch firmer than a selection. */
export function openHaptic(): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/**
 * A task ticked off or back on — every task list's box, so the pane and the
 * full list feel the same. Done lands with a firm tap and then the success
 * buzz as the box ticks; undone is a light tap.
 */
export function taskToggleHaptic(completing: boolean): void {
  if (completing) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setTimeout(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}), 110);
  } else {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }
}
