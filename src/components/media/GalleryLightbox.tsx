import React, { useRef, useState } from 'react';
import {
  View, StyleSheet, TouchableOpacity, Modal, StatusBar, Platform,
} from 'react-native';
import { Text } from '../../theme/Text';
import { PortalHost } from '../Portal';
import { Image } from '../ui/AppImage';
import { X, MoreHorizontal } from 'lucide-react-native';
import { useSafeAreaInsets, initialWindowMetrics } from 'react-native-safe-area-context';
import { GestureHandlerRootView, FlatList as GHFlatList } from 'react-native-gesture-handler';
import PinchZoom from './PinchZoom';
import { imageUrl } from '../../utils/image';
import type { GalleryItem } from '../../types/api';
import { COLOR_BLACK, COLOR_WHITE } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';
import { useLayout } from 'gandini';
import { usePagerWidth } from '../../hooks/usePagerWidth';

/*
 * The full-screen photo viewer — the car gallery's, and anywhere else a row of
 * photos opens into one (a listing's). Swipe between them, pinch to zoom, a
 * count and an optional title up top.
 */

/**
 * One page of the car lightbox: the photo, fitted, growing under a pinch and
 * settling back on release — the home feed's PinchZoom.
 *
 * It was ZoomableImage, whose pan and double-tap held every drag on the photo
 * whether zoomed or not, so a swipe never reached the list and the gallery
 * wouldn't page. PinchZoom takes only two fingers, and is told about the list
 * (`simultaneousWith`) so the two share the screen.
 */
function LightboxPage({
  item, width, height, listRef, onPinchChange,
}: {
  item: GalleryItem;
  width: number;
  height: number;
  listRef: React.RefObject<any>;
  onPinchChange: (pinching: boolean) => void;
}) {
  return (
    <View style={{ width, height }}>
      <PinchZoom style={StyleSheet.absoluteFill} simultaneousWith={listRef} onActiveChange={onPinchChange}>
        <Image source={{ uri: imageUrl(item.filename, 'full')! }} style={StyleSheet.absoluteFill} contentFit="contain" enforceEarlyResizing={false} />
      </PinchZoom>
    </View>
  );
}

function Lightbox({
  images, initialIndex, title, onClose, onManage,
}: { images: GalleryItem[]; initialIndex: number; title?: string; onClose: () => void; onManage?: () => void }) {
  const [index, setIndex] = useState(initialIndex);
  const { width: windowWidth, height: windowHeight } = useLayout();
  const [listHeight, setListHeight] = useState(windowHeight - 80);
  // The list holds still while a photo is pinched, so a pinch that drifts
  // sideways doesn't page.
  const [pinching, setPinching] = useState(false);
  /** Gesture-handler's list, named to each photo's pinch — see LightboxPage. */
  const listRef = useRef<any>(null);
  // Pages are the list's own width, kept on the same photo through a resize.
  const pager = usePagerWidth({ ref: listRef, index });
  /**
   * The bars' room, padded by hand rather than by a SafeAreaView. In a Modal
   * one has no provider above it, so on iOS it reads the insets as it lands on
   * screen and is never told of a change: read too early they're zero, and
   * the header sat under the status bar, where the system takes the taps — an
   * X that shows but does nothing, on a screen with no other way out.
   *
   * The app's own insets reach in here through context. An upright phone's
   * never less than what it launched with, nor Android's status bar, should
   * they come through as zero.
   */
  const insets = useSafeAreaInsets();
  const upright = windowHeight > windowWidth;
  const top = Math.max(
    insets.top,
    upright ? initialWindowMetrics?.insets.top ?? 0 : 0,
    Platform.OS === 'android' ? StatusBar.currentHeight ?? 0 : 0,
  );
  const pad = Platform.OS === 'ios'
    ? { paddingBottom: insets.bottom, paddingLeft: insets.left, paddingRight: insets.right }
    : null;
  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <GestureHandlerRootView style={{ flex: 1 }}>
      {/* The pinch draws its growing copy into a portal; a Modal is its own
          window, so it needs a host of its own or the copy lands under it. */}
      <PortalHost>
      <View style={[styles.lightboxSafe, pad]}>
        <StatusBar barStyle="light-content" backgroundColor={COLOR_BLACK} />
        <View style={[styles.lightboxHeader, { paddingTop: 12 + top }]}>
          <View style={{ flex: 1 }}>
            {title ? <Text style={styles.lightboxTitle}>{title}</Text> : null}
            <Text style={styles.lightboxCount}>{index + 1} / {images.length}</Text>
          </View>
          {onManage && (
            <TouchableOpacity onPress={onManage} style={styles.lightboxClose} hitSlop={6} accessibilityRole="button" accessibilityLabel="More">
              <MoreHorizontal size={22} color={COLOR_WHITE} />
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={onClose} style={styles.lightboxClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close">
            <X size={22} color={COLOR_WHITE} />
          </TouchableOpacity>
        </View>
        <GHFlatList
          ref={listRef}
          style={{ flex: 1 }}
          onLayout={(e) => { setListHeight(e.nativeEvent.layout.height); pager.onLayout(e); }}
          data={images}
          keyExtractor={(img, i) => img.filename ?? String(i)}
          horizontal
          pagingEnabled
          scrollEnabled={!pinching}
          initialScrollIndex={initialIndex}
          showsHorizontalScrollIndicator={false}
          getItemLayout={(_, i) => ({ length: pager.width, offset: pager.width * i, index: i })}
          onMomentumScrollEnd={(e) => setIndex(pager.pageOf(e))}
          renderItem={({ item }) => (
            <LightboxPage item={item} width={pager.width} height={listHeight} listRef={listRef} onPinchChange={setPinching} />
          )}
        />
      </View>
      </PortalHost>
      </GestureHandlerRootView>
    </Modal>
  );
}

export default Lightbox;

const styles = StyleSheet.create({
  lightboxSafe:   { flex: 1, backgroundColor: COLOR_BLACK },
  lightboxHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  lightboxTitle:  { color: COLOR_WHITE, fontSize: 15, fontFamily: FONT_INTER.bold },
  lightboxCount:  { color: 'rgba(255,255,255,0.6)', fontSize: 12, marginTop: 2 },
  lightboxClose:  { padding: 8 },
});
