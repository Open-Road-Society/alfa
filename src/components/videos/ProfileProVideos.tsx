import React, { useState } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import { SectionHeader } from 'gandini';
import ProVideoOverlay from './ProVideoOverlay';
import ProVideoTile from './ProVideoTile';
import { ProUpsellModal } from '../pro/ProUpsell';
import { useGetTaggedProVideosQuery } from '../../api/apiService';
import type { ProVideo } from '../../types/proVideos';

/** Cards to a row, and the room between them. */
const COLUMNS = 2;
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
  const { width } = useWindowDimensions();
  const { data } = useGetTaggedProVideosQuery({ user_id: userId, limit: 24 }, { refetchOnMountOrArgChange: 120 });
  const videos = data?.entries ?? [];
  const [watching, setWatching] = useState<ProVideo | null>(null);
  const [pitch, setPitch] = useState(false);
  if (!videos.length) return null;

  const tileW = Math.floor((width - INSET * 2 - GAP * (COLUMNS - 1)) / COLUMNS);
  return (
    <View style={styles.wrap}>
      <SectionHeader title="Pro videos" count={data?.total ?? videos.length} pad={{ x: 'lg', b: 'sm' }} />
      <View style={styles.grid}>
        {videos.map((v) => (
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
