import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, Animated, Easing, PanResponder } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { RotateCcw, Pencil, Trash2 } from 'lucide-react-native';
import { NoticeBar, RADIUS } from 'gandini';
import ActionSheet from '../ui/ActionSheet';
import {
  usePostUploads, retryPostUpload, discardPostUpload, type PostUpload,
} from '../../utils/postUpload';
import { FAB_BOTTOM, FAB_BOX, FAB_LANE } from '../ui/CreateFab';

/** How far down a drag has to go (or how fast) before the bar is put away. */
const DISMISS_DY = 40;
const DISMISS_VY = 0.5;

/** An upload's key for hiding: its status too, so one that fails after you hid it comes back. */
const hideKey = (u: PostUpload) => `${u.id}:${u.status}`;

/**
 * The posts on their way up, fixed to the bottom of the screen beside the +
 * — over whatever you've gone on to look at. One bar each: what it's doing,
 * and how far.
 *
 * Swipe it down to put it away; the post keeps going up regardless. A failed
 * one comes back (in red) even if you'd hidden it, and a tap offers to try it
 * again, to put it back in the form, or to throw it away.
 *
 * Rendered once by MainTabNavigator, beside CreateFab.
 */
export default function PostUploadBanner() {
  const uploads = usePostUploads();
  const insets = useSafeAreaInsets();
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const navigation = useNavigation<any>();

  const visible = uploads.filter((u) => !hidden.has(hideKey(u)));
  const visibleRef = useRef(visible);
  visibleRef.current = visible;

  // Drag down to dismiss; anything short of that settles back.
  const drag = useRef(new Animated.Value(0)).current;
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
    onPanResponderRelease: (_, g) => {
      if (g.dy > DISMISS_DY || g.vy > DISMISS_VY) {
        Animated.timing(drag, { toValue: 200, duration: 180, easing: Easing.in(Easing.cubic), useNativeDriver: true })
          .start(() => {
            const keys = visibleRef.current.map(hideKey);
            setHidden((prev) => new Set([...prev, ...keys]));
          });
      } else {
        Animated.spring(drag, { toValue: 0, useNativeDriver: true, bounciness: 6 }).start();
      }
    },
    onPanResponderTerminate: () => {
      Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start();
    },
  }), [drag]);

  // Back in place for whatever shows next.
  const showing = visible.length > 0;
  useEffect(() => { if (showing) drag.setValue(0); }, [showing, drag]);

  // Forget hidden ones once they've finished.
  useEffect(() => {
    setHidden((prev) => {
      const live = new Set(uploads.map(hideKey));
      const next = new Set([...prev].filter((k) => live.has(k)));
      return next.size === prev.size ? prev : next;
    });
  }, [uploads]);

  return (
    <>
      {showing ? (
        <Animated.View
          {...pan.panHandlers}
          style={[styles.wrap, { bottom: insets.bottom + FAB_BOTTOM, transform: [{ translateY: drag }] }]}
        >
          {visible.map((u) => (
            <UploadBar key={u.id} upload={u} onPress={() => u.status === 'failed' && setMenuFor(u.id)} />
          ))}
        </Animated.View>
      ) : null}
      <ActionSheet
        visible={menuFor !== null}
        onClose={() => setMenuFor(null)}
        title="Your post didn't go up"
        message={uploads.find((u) => u.id === menuFor)?.error}
        options={[
          { label: 'Try again', Icon: RotateCcw, onPress: () => { if (menuFor) retryPostUpload(menuFor); } },
          { label: 'Edit post', Icon: Pencil, onPress: () => { if (menuFor) navigation.navigate('Create', { draftId: menuFor }); } },
          { label: 'Discard', Icon: Trash2, destructive: true, onPress: () => { if (menuFor) discardPostUpload(menuFor); } },
        ]}
      />
    </>
  );
}

/** One upload: gandini's NoticeBar — the header's notices are the same card. */
function UploadBar({ upload, onPress }: { upload: PostUpload; onPress: () => void }) {
  const failed = upload.status === 'failed';
  return (
    <View style={styles.card}>
      <NoticeBar
        wide
        thumbUri={upload.thumb || undefined}
        message={failed ? "Couldn't post" : upload.label}
        // While it's going up the bar says how far — no number beside it.
        detail={failed ? 'Tap to try again or edit' : undefined}
        tone={failed ? 'error' : 'working'}
        progress={upload.progress}
        onPress={failed ? onPress : undefined}
        label={failed ? 'Post failed. Tap to retry or edit.' : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // Fixed along the bottom, in the + button's row and clear of it on the
  // right. At least the button's height, so a single bar centres on it; more
  // stack upward.
  wrap: {
    position: 'absolute', left: 12, right: FAB_LANE,
    minHeight: FAB_BOX, justifyContent: 'center',
    gap: 8, zIndex: 29,
  },
  // The card's shadow, round gandini's NoticeBar (which clips its own corners).
  card: { borderRadius: RADIUS.soft, boxShadow: '0px 4px 14px rgba(0, 0, 0, 0.35)' },
});
