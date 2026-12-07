import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { SectionHeader, useLayout } from 'gandini';
import ProVideoOverlay from './ProVideoOverlay';
import ProVideoTile from './ProVideoTile';
import { ProUpsellModal } from '../pro/ProUpsell';
import { useGetTaggedProVideosQuery } from '../../api/apiService';
import type { ProVideo } from '../../types/proVideos';

/** The room between cards. */
const GAP = 10;
/** The profile's side padding. */
const INSET = 16;

/**
 * A member's "Pro videos" section: the ones they posted and the ones they're
 * tagged in, two to a row as gandini's Pro video card, under gandini's section
 * heading. Hides itself while there are none.
 *
 * A Pro viewer plays one full screen; anyone else gets them locked (the server
 * blurs the poster) and a tap opens the Pro pitch.
 */
export default function ProfileProVideos({ userId }: { userId: string }) {
  // Two to a row — on a tablet on its side three, as the profile's Activity.
  const { isPhone, landscape } = useLayout();
  const columns = !isPhone && landscape ? 3 : 2;
  // The grid's own width: in a tablet's split it's the right column, not the window.
  const [gridW, setGridW] = useState(0);
  const { data } = useGetTaggedProVideosQuery({ user_id: userId, limit: 24 }, { refetchOnMountOrArgChange: 120 });
  const videos = data?.entries ?? [];
  const [watching, setWatching] = useState<ProVideo | null>(null);
  const [pitch, setPitch] = useState(false);
  if (!videos.length) return null;

  const tileW = Math.floor((gridW - INSET * 2 - GAP * (columns - 1)) / columns);
  return (
    <View style={styles.wrap}>
      <SectionHeader title="Pro videos" count={data?.total ?? videos.length} pad={{ x: 'lg', b: 'sm' }} />
      <View style={styles.grid} onLayout={(e) => setGridW(e.nativeEvent.layout.width)}>
        {gridW > 0 && videos.map((v) => (
          <ProVideoTile
            key={v.internal_id}
            video={v}
            width={tileW}
            onPress={() => (v.locked || !v.playback_id ? setPitch(true) : setWatching(v))}
          />
        ))}
      </View>
      <ProVideoOverlay video={watching} onClose={() => setWatching(null)} />
      <ProUpsellModal
        visible={pitch}
        onClose={() => setPitch(false)}
        title="Pro Videos"
        message="Sign up for Pro to view the video — and every Pro video, from members' drives, builds and track days."
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingTop: 30 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP, paddingHorizontal: INSET },
});
