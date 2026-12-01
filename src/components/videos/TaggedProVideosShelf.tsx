import React, { useState } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { Clapperboard } from 'lucide-react-native';
import ProSectionTitle from '../pro/ProSectionTitle';
import RowEndSpacer from '../ui/RowEndSpacer';
import ProVideoOverlay from './ProVideoOverlay';
import ProVideoTile from './ProVideoTile';
import { ProUpsellModal } from '../pro/ProUpsell';
import { useGetTaggedProVideosQuery } from '../../api/apiService';
import { useColors } from '../../hooks/useColors';
import type { ProVideo, ProVideoTaggedParams } from '../../types/proVideos';

/** The tiles here: a little narrower than the Pro screen's 160, so a third peeks in. */
const TILE_W = 150;

/**
 * "Pro Videos" on a member's, a car's or an event's page: the Pro videos
 * tagged with it — and on a member's, the ones they posted — newest first,
 * sideways, as PRO › Home's tiles. Hides itself while there are none.
 *
 * Anyone sees them; only Pro can watch. For a Pro member a tile plays the
 * video full screen (ProVideoOverlay); for anyone else the server sends them
 * locked — a blurred poster and a lock — and a tap opens the Pro pitch.
 *
 * `inset` is the page's side gutter: the heading sits in it, the row bleeds
 * past it to the screen's edge. `ruled` draws the car page's rule above.
 */
export default function TaggedProVideosShelf({ params, title = 'Pro Videos', inset = 16, bleed = 0, ruled = false }: {
  params: ProVideoTaggedParams;
  title?: string;
  /** How far in from the shelf's own edge the heading and first tile start. */
  inset?: number;
  /** How far the row reaches out past the shelf's edges — the padding of the section it's in. */
  bleed?: number;
  ruled?: boolean;
}) {
  const colors = useColors();
  const { data } = useGetTaggedProVideosQuery(params, { refetchOnMountOrArgChange: 120 });
  const videos = data?.entries ?? [];
  const [watching, setWatching] = useState<ProVideo | null>(null);
  const [pitch, setPitch] = useState(false);

  if (!videos.length) return null;

  return (
    <View style={[styles.wrap, ruled && [styles.ruled, { borderTopColor: colors.border }]]}>
      <ProSectionTitle title={title} Icon={Clapperboard} style={{ paddingHorizontal: inset }} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={bleed ? { marginHorizontal: -bleed } : undefined}
        contentContainerStyle={[styles.row, { paddingLeft: inset + bleed }]}
        snapToInterval={TILE_W + GAP}
        decelerationRate="fast"
        keyboardShouldPersistTaps="handled"
      >
        {videos.map((v) => (
          <ProVideoTile
            key={v.internal_id}
            video={v}
            width={TILE_W}
            onPress={() => (v.locked || !v.playback_id ? setPitch(true) : setWatching(v))}
          />
        ))}
        <RowEndSpacer width={inset + bleed - GAP} />
      </ScrollView>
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

const GAP = 10;

const styles = StyleSheet.create({
  // PostStrip's room between shelves.
  wrap: { paddingTop: 30, gap: 10 },
  ruled: { marginTop: 26, paddingTop: 26, borderTopWidth: 1 },
  row: { gap: GAP, paddingBottom: 4 },
});
