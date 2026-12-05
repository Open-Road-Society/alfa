import React from 'react';
import { SectionHeader } from 'gandini';
import { View, ScrollView, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { PostCard } from 'gandini';
import { toPerson } from '../social/PostContextRow';
import { stripHtml } from '../../utils/text';
import { Text } from '../../theme/Text';
import { ChevronRight } from 'lucide-react-native';
import type { PhotoSpot } from '../../types/ors';
import { spotTypeLabel, spotTypeColor } from '../../photography/constants';
import RowEndSpacer from '../ui/RowEndSpacer';
import { useColors } from '../../hooks/useColors';
import { imageUrl } from '../../utils/image';
import {
  COMMON_RADIUS,
  COLOR_BLACK,
  COLOR_WHITE,
  COLOR_DARK_GREY,
} from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts'

/** As many as fit before "View all" is the better answer — same as PostStrip. */
export const PHOTO_SPOT_SHELF_COUNT = 6;
/** 80% of the screen, so the next card peeks in. */
const CARD_WIDTH = Math.round(Dimensions.get('window').width * 0.8);
const CARD_GAP = 10;
const ROW_PAD_LEFT = 16;
/** A lone card: the screen less the row's two side margins. */
const SINGLE_WIDTH = Dimensions.get('window').width - ROW_PAD_LEFT * 2;
const MEDIA_RATIO = 4 / 3;
/** The profile shelves' card shade — see PostStrip and ListShelf. */
const CARD_BG = COLOR_DARK_GREY;

/**
 * The photography pins a member has dropped, as a shelf on their profile.
 *
 * The same shape as the Posts and Lists shelves beside it: a handful of cards
 * sideways, the rest behind "View all". Each card is the spot's first photo,
 * worn with its type the way the map colours its pin, and its name.
 *
 * Purely presentational, like PostStrip — the profile owns the fetch and what
 * a tap does. Renders nothing when there are none.
 */
export default function PhotoSpotShelf({ spots, total, onSpotPress, onViewAll }: {
  spots: PhotoSpot[];
  /** How many there are in all — "View all" only when there are more than shown. */
  total: number;
  onSpotPress: (spot: PhotoSpot) => void;
  onViewAll: () => void;
}) {
  const colors = useColors();
  if (spots.length === 0) return null;
  const shown = spots.slice(0, PHOTO_SPOT_SHELF_COUNT);
  const hasMore = total > shown.length;
  // Just one: the full width, and nothing to scroll.
  const single = shown.length === 1;

  return (
    <View style={styles.wrap}>
      {/* gandini's section heading: the title, how many, and View all when there's more. */}
      <SectionHeader title={'Photo spots'} count={total} onViewAll={hasMore ? onViewAll : undefined} pad={{ x: 'lg', b: 'sm' }} />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        snapToInterval={CARD_WIDTH + CARD_GAP}
        scrollEnabled={!single}
        snapToAlignment="start"
        decelerationRate="fast"
      >
        {shown.map((spot) => {
          const type = spotTypeLabel(spot.type);
          return (
            // gandini's post card: the spot's photos, its type's badge, the
            // title and words, and where it is.
            <View key={spot.internal_id} style={{ width: single ? SINGLE_WIDTH : CARD_WIDTH }}>
              <PostCard
                author={spot.user ? toPerson(spot.user as any) : null}
                title={spot.title || spot.location || 'Photo spot'}
                body={spot.body ? stripHtml(spot.body) : undefined}
                media={(spot.gallery ?? []).map((g) => ({ uri: imageUrl(g.filename, 'medium') }))}
                mediaRatio={MEDIA_RATIO}
                badges={type ? [{ label: type, bg: spotTypeColor(spot.type), fg: COLOR_BLACK }] : []}
                place={spot.location ? { name: spot.location } : undefined}
                hideActions
                fill
                onPress={() => onSpotPress(spot)}
              />
            </View>
          );
        })}
        <RowEndSpacer />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingTop: 20 },
  head: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 10,
  },
  title:       { fontSize: 17, fontFamily: FONT_INTER.bold },
  viewAll:     { flexDirection: 'row', alignItems: 'center', gap: 2 },
  viewAllText: { fontSize: 13, fontFamily: FONT_INTER.bold },

  row:  { paddingLeft: ROW_PAD_LEFT, gap: CARD_GAP },
  card: {
    width: CARD_WIDTH, borderRadius: COMMON_RADIUS, overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth, backgroundColor: CARD_BG,
  },
  // Rounded along its foot as well, so the photo reads as its own piece over
  // the name. On a frame, not the image: per-corner radii on an image can
  // stretch it rather than crop it.
  imageWrap: { borderBottomLeftRadius: COMMON_RADIUS, borderBottomRightRadius: COMMON_RADIUS, overflow: 'hidden' },
  image: { width: '100%', aspectRatio: MEDIA_RATIO, backgroundColor: COLOR_DARK_GREY },
  typeBadge: {
    position: 'absolute', left: 8, bottom: 8, maxWidth: CARD_WIDTH - 60,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999,
  },
  typeText:  { fontSize: 11, fontFamily: FONT_INTER.extrabold, color: COLOR_BLACK },
  photoBadge: {
    position: 'absolute', right: 8, bottom: 8,
    flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 7, paddingVertical: 3, borderRadius: 999,
  },
  photoText: { fontSize: 11, fontFamily: FONT_INTER.bold, color: COLOR_WHITE },
  body: { padding: 10 },
  name: { fontSize: 13, fontFamily: FONT_INTER.semibold, lineHeight: 17 },
});
