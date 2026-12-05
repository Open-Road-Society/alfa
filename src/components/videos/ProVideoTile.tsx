import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { ProVideoCard } from 'gandini';
import { muxPoster, formatDuration, formatViewCount, type ProVideo } from '../../types/proVideos';
import { authorName } from './ProVideoCard';
import { toPerson } from '../social/PostContextRow';
import { CONFIG } from '../../constants/config';

/** The Pro screen's videos row card: 160 wide, 3:4. */
export const TILE_W = 160;
/** Height over width — 3:4, a portrait frame. */
export const TILE_RATIO = 4 / 3;

/**
 * A ready Pro video — gandini's ProVideoCard — as the Pro screen's "New Pro Videos" row draws it, and
 * PRO › Videos too: the poster covering a 3:4 card in a thin grey frame, a
 * play disc in the middle, who posted it as just their photo top-left in a
 * dark ring, and its length and views over the title along the foot.
 *
 * `width` sizes it (the height follows, 3:4); the row's 160 by default.
 *
 * Locked — on a member's, car's or event's page, for someone who isn't Pro —
 * the poster comes blurred from the API (there's no playback id to ask Mux
 * with), a lock where the play button was, and "Sign up for Pro to view"
 * under the title.
 */
export default function ProVideoTile({ video, onPress, width = TILE_W, style }: {
  video: ProVideo;
  onPress: () => void;
  width?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const duration = formatDuration(video.duration);
  // Hidden at none, as the other cards' counts are.
  const views = video.views > 0 ? formatViewCount(video.views) : null;
  const viewsLabel = views ? `${video.views} ${video.views === 1 ? 'view' : 'views'}` : null;
  const locked = !!video.locked;
  const poster = video.playback_id
    ? muxPoster(video.playback_id, 480)
    : video.poster_path ? `${CONFIG.API_BASE_URL}/${video.poster_path}?width=320` : null;
  // gandini's Pro video card: the poster in a Pro-red edge, the poster's
  // face top left, length and views over the title.
  return (
    <View style={[{ width }, style]}>
      <ProVideoCard
        title={video.title}
        posterUri={poster}
        person={toPerson(video.user)}
        duration={duration || null}
        views={views}
        locked={locked}
        label={[`${video.title}, by ${authorName(video.user)}`, duration, viewsLabel, locked ? 'Pro only' : null].filter(Boolean).join(', ')}
        onPress={() => onPress()}
      />
    </View>
  );
}
