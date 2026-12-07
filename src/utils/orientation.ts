import { Dimensions } from 'react-native';
import * as ScreenOrientation from 'expo-screen-orientation';
import { isTabletScreen } from 'gandini';

/**
 * Phones are held upright; tablets turn. iOS gets this from Info.plist
 * (plugins/withPhonePortrait.js); Android can't tell the two apart in its
 * manifest, so the app applies it here — at launch, and again whenever a
 * screen that locked the orientation for itself (the story camera) lets go.
 *
 * By the screen, not the window: a tablet in split view is still a tablet.
 */
export function applyOrientationRule(): void {
  const { width, height } = Dimensions.get('screen');
  const done = isTabletScreen(width, height)
    ? ScreenOrientation.unlockAsync()
    : ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
  done.catch(() => {});
}
