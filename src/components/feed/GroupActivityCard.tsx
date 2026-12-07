import React, { useState } from 'react';
import { View } from 'react-native';
import { PostCard, groupPostKind, shortTimeAgo, type MediaItem } from 'gandini';
import { usePostLike } from '../../hooks/usePostLike';
import { useSummary } from '../../providers/SummaryProvider';
import { userPreview } from '../members/UserSummaryModal';
import { useContextTiles } from '../social/PostContextRow';
import { toPerson } from '../../utils/person';
import { usePeople } from '../social/LikerFaces';
import PostReactionsSummaryModal, { type PostReactionsTab } from '../social/PostReactionsSummaryModal';
import { useAppSelector } from '../../store/store';
import { firstGalleryUrl } from '../../utils/image';
import { stripHtml } from '../../utils/text';
import type { SummaryOrigin } from '../ui/SummaryModal';
import type { GroupActivityItem } from '../../types/api';

/**
 * Something posted in a group you're in, on the home feed — drawn as a post
 * (gandini's PostCard): who, its kind's badge, the words and pictures, and the
 * group as a tile. Tapping opens its summary, where the group is a tap away.
 */
export default function GroupActivityCard({ item, onPress }: {
  item: GroupActivityItem;
  onPress: (origin: SummaryOrigin | null) => void;
}) {
  const { openUser } = useSummary();
  const myId = useAppSelector((s) => s.auth.userInfo?.user_id);
  const kind = groupPostKind(item.kind);
  const like = usePostLike({
    postId: item.internal_id,
    entryType: kind.entryType,
    ownerId: item.user_id,
    initialLiked: item.isLiked ?? false,
    initialCount: item.like_count ?? 0,
  });
  const likers = usePeople(item.likers ?? []);
  const { tiles, extras } = useContextTiles({ internal_id: item.internal_id, group_id: item.group_id });
  const [reactions, setReactions] = useState<{ tab: PostReactionsTab; origin: SummaryOrigin | null } | null>(null);

  const photo = firstGalleryUrl(item.gallery);
  const media: MediaItem[] = photo ? [{ uri: photo }] : [];
  const body = item.body ? stripHtml(item.body).trim() : '';
  const user = item.user;

  return (
    <View>
      <PostCard
        author={toPerson(user)}
        time={item.created_at ? shortTimeAgo(item.created_at) : undefined}
        title={item.title || undefined}
        body={body || undefined}
        media={media}
        badges={[kind]}
        tiles={tiles}
        counts={{ comments: item.comment_count ?? 0, likes: like.count }}
        liked={like.liked}
        likers={likers.people}
        // Group posts aren't bookmarked.
        hideBookmark
        onPress={onPress}
        onPressAuthor={(o) => user?.user_id && openUser(user.user_id, o, userPreview(user as any))}
        onLike={(o) => (like.mine || like.liked || item.user_id === myId ? setReactions({ tab: 'likes', origin: o }) : like.toggle())}
        onPressLikers={(o) => setReactions({ tab: 'likes', origin: o })}
        onComment={(o) => setReactions({ tab: 'comments', origin: o })}
        onDoubleTap={() => like.like()}
      />
      {likers.extras}
      {extras}
      <PostReactionsSummaryModal
        postId={item.internal_id}
        entryType={kind.entryType}
        like={like}
        tab={reactions?.tab ?? null}
        origin={reactions?.origin}
        onClose={() => setReactions(null)}
      />
    </View>
  );
}
