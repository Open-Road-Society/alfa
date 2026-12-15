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
import GroupSummaryModal from '../groups/GroupSummaryModal';
import { useAppSelector } from '../../store/store';
import { useBrandColor } from '../../hooks/useBrandColor';
import { useGetLoggedInUserQuery, useToggleGroupPostBookmarkMutation } from '../../api/apiService';
import { firstGalleryUrl } from '../../utils/image';
import { stripHtml } from '../../utils/text';
import type { SummaryOrigin } from '../ui/SummaryModal';
import type { GroupActivityItem } from '../../types/api';

/**
 * Something posted in a group you're in, on the home feed — drawn as a post
 * (gandini's PostCard), headed the way a car's mod or gallery is: "posted in
 * the group <name>" under the poster's name (the name opens the group's
 * summary), with the group's photo behind the header and the words, fading
 * down to the pictures — no second circle beside the face; the banner says
 * whose group. The header names it, so there's no group tile.
 */
export default function GroupActivityCard({ item, onPress }: {
  item: GroupActivityItem;
  onPress: (origin: SummaryOrigin | null) => void;
}) {
  const { openUser } = useSummary();
  const myId = useAppSelector((s) => s.auth.userInfo?.user_id);
  const kind = groupPostKind(item.kind);
  const brand = useBrandColor();
  const { data: me } = useGetLoggedInUserQuery();
  const bookmarked = !!me?.groupPostBookmarks?.includes(item.internal_id);
  const [toggleBookmark] = useToggleGroupPostBookmarkMutation();
  const like = usePostLike({
    postId: item.internal_id,
    entryType: kind.entryType,
    ownerId: item.user_id,
    initialLiked: item.isLiked ?? false,
    initialCount: item.like_count ?? 0,
  });
  const likers = usePeople(item.likers ?? []);
  // Its other tiles (who and what's tagged) but not the group's — the header names it.
  const { tiles, extras } = useContextTiles({ internal_id: item.internal_id, group_id: item.group_id }, item.group_id);
  const [groupOpen, setGroupOpen] = useState<SummaryOrigin | null | false>(false);
  const groupPhoto = firstGalleryUrl(item.group?.gallery);
  const [reactions, setReactions] = useState<{ tab: PostReactionsTab; origin: SummaryOrigin | null } | null>(null);

  const photo = firstGalleryUrl(item.gallery);
  const media: MediaItem[] = photo ? [{ uri: photo }] : [];
  const body = item.body ? stripHtml(item.body).trim() : '';
  const user = item.user;

  return (
    <View>
      <PostCard
        author={toPerson(user)}
        backdrop={groupPhoto}
        record={item.group?.title ? {
          parts: { lead: 'posted in the group', kind: '', join: ' ', name: item.group.title },
          onPressCar: () => setGroupOpen(null),
        } : undefined}
        time={item.created_at ? shortTimeAgo(item.created_at) : undefined}
        title={item.title || undefined}
        body={body || undefined}
        media={media}
        badges={[kind]}
        tiles={tiles}
        counts={{ comments: item.comment_count ?? 0, likes: like.count }}
        liked={like.liked}
        likers={likers.people}
        // Bookmarked to Bookmarks › Groups (horacio's groupPostBookmarks).
        bookmarked={bookmarked}
        accent={brand}
        onBookmark={() => toggleBookmark({ kind: item.kind, item_id: item.internal_id })}
        onPress={onPress}
        onPressAuthor={(o) => user?.user_id && openUser(user.user_id, o, userPreview(user as any))}
        onLike={(o) => (like.mine || like.liked || item.user_id === myId ? setReactions({ tab: 'likes', origin: o }) : like.toggle())}
        onPressLikers={(o) => setReactions({ tab: 'likes', origin: o })}
        onComment={(o) => setReactions({ tab: 'comments', origin: o })}
        onDoubleTap={() => like.like()}
      />
      {likers.extras}
      {extras}
      <GroupSummaryModal groupId={groupOpen === false ? null : item.group_id} origin={groupOpen || undefined} onClose={() => setGroupOpen(false)} />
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
