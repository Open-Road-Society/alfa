import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HeaderNotice } from 'gandini';
import { APP_HEADER_HEIGHT } from './AppHeader';
import { GUTTER } from '../../constants/config';

/**
 * Where gandini's header notices appear — "Following @someone" after a
 * follow, and anything else sent with `notify()` from gandini. Laid over the
 * header's button row, centred, on every screen; it takes no room and lets
 * touches through. Rendered once, in App.
 */
export default function HeaderNoticeHost() {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="none" style={[styles.wrap, { top: insets.top, height: APP_HEADER_HEIGHT }]}>
      <HeaderNotice />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute', left: GUTTER, right: GUTTER,
    alignItems: 'center', justifyContent: 'center',
    zIndex: 1000, elevation: 1000,
  },
});
