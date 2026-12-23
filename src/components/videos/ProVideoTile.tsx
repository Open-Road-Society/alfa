import React, { useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { skipToken } from '@reduxjs/toolkit/query';
import { ProVideoCard, shortTimeAgo } from 'gandini';
import { muxPoster, formatDuration, formatViewCount, type ProVideo } from '../../types/proVideos';
import { authorName } from './ProVideoCard';
import { toPerson } from '../../utils/person';
import { CONFIG } from '../../constants/config';
import { store } from '../../store/store';
import { usePostLike } from '../../hooks/usePostLike';
import { useLikeState } from '../../hooks/useLikeState';
import { useBrandColor } from '../../hooks/useBrandColor';
import { usePeople } from '../social/LikerFaces';
import PostReactionsSummaryModal, { type PostReactionsTab } from '../social/PostReactionsSummaryModal';
import type { SummaryOrigin } from '../ui/SummaryModal';
import {
  apiService, patchProVideoCaches, useGetCommentCountQuery, useToggleProVideoBookmarkMutation,
} from '../../api/apiService';

/** What a video's likes and comments are filed under — horacio's contentRef. */
const ENTRY_TYPE = 'provideo';
/** From this width the card has room for the bigger title. */
const ROOMY_W = 220;

/** The Pro screen's videos row card: 180 wide, 3:4 — room for the title beside the rail. */
export const TILE_W = 180;
/** Height over width — 3:4, a portrait frame. */
export const TILE_RATIO = 4 / 3;

/**
 * A ready Pro video — gandini's ProVideoCard — as the Pro screen's "New Pro Videos" row draws it, and
 * PRO › Videos too: the poster covering a 3:4 card, a play disc in the
 * middle, who posted it as just their photo top-left, its age, length and
 * views over the title along the foot — and beside it a post card's rail:
 * save it, its comments, like it. Likes and comments are the app's
 * ordinary ones, opening the same panel a post's do.
 *
 * `width` sizes it (the height follows, 3:4); the row's by default. `wide`:
 * it fills its slot instead (the feed). `rail` off for one tucked under
 * another in a row, where a tap is meant to lift it.
 *
 * Locked — on a member's, car's or event's page, for someone who isn't Pro —
 * the poster comes blurred from the API (there's no playback id to ask Mux
 * with), a lock where the play button was, and "Sign up for Pro to view"
 * under the title.
 */
export default function ProVideoTile({ video, onPress, width = TILE_W, wide = false, rail = true, style }: {
  video: ProVideo;
  onPress: () => void;
  width?: number;
  wide?: boolean;
  rail?: boolean;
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
  const roomy = wide || width >= ROOMY_W;
  const time = shortTimeAgo(video.created_at);

  const accent = useBrandColor();
  const like = usePostLike({
    postId: video.internal_id,
    entryType: ENTRY_TYPE,
    ownerId: video.user_id,
    initialLiked: !!video.has_liked,
    initialCount: video.like_count ?? 0,
    // The lists' own copies follow, so the player opens on the same answer.
    onToggle: (liked) => patchProVideoCaches(store.dispatch, store.getState, video.internal_id, (v) => {
      v.has_liked = liked;
      v.like_count = Math.max(0, (v.like_count ?? 0) + (liked ? 1 : -1));
    }),
  });
  const known = useLikeState(video.internal_id);
  // The faces only where there's room beside the title; the count opens the same list.
  const likers = usePeople(wide && !locked ? (known?.users ? [...known.users].reverse() : video.likers ?? []) : []);
  const [toggleBookmark] = useToggleProVideoBookmarkMutation();
  // The live comment count once one's been posted or deleted here, over the list's snapshot.
  const countArg = locked ? skipToken : { id: video.internal_id };
  const { data: liveComments } = apiService.endpoints.getCommentCount.useQueryState(countArg);
  useGetCommentCountQuery(countArg, { skip: liveComments === undefined });
  const [reactions, setReactions] = useState<{ tab: PostReactionsTab; origin: SummaryOrigin | null } | null>(null);
  /** The panel's mounted from the first time it's opened — a grid of these shouldn't each carry one. */
  const [opened, setOpened] = useState(false);
  const openOn = (tab: PostReactionsTab) => (origin: SummaryOrigin | null) => { setOpened(true); setReactions({ tab, origin }); };

  return (
    <View style={[{ width: wide ? '100%' : width }, style]}>
      <ProVideoCard
        title={video.title}
        posterUri={poster}
        person={toPerson(video.user)}
        duration={duration || null}
        views={views}
        time={time || null}
        large={roomy}
        locked={locked}
        label={[`${video.title}, by ${authorName(video.user)}`, time ? `${time} ago` : null, duration, viewsLabel, locked ? 'Pro only' : null].filter(Boolean).join(', ')}
        onPress={() => onPress()}
        actions={rail && !locked ? {
          bookmarks: video.bookmark_count,
          comments: liveComments ?? video.comment_count,
          likes: like.count,
          bookmarked: video.bookmarked,
          liked: like.liked,
          accent,
          likers: likers.people,
          onBookmark: () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); toggleBookmark(video.internal_id); },
          onComment: openOn('comments'),
          // Yours can't be liked: its heart shows who did.
          onLike: (o) => (like.mine ? openOn('likes')(o) : like.toggle()),
          onPressLikers: openOn('likes'),
        } : undefined}
      />
      {likers.extras}
      {opened ? (
        <PostReactionsSummaryModal
          postId={video.internal_id}
          entryType={ENTRY_TYPE}
          like={like}
          tab={reactions?.tab ?? null}
          origin={reactions?.origin}
          onClose={() => setReactions(null)}
        />
      ) : null}
    </View>
  );
}
