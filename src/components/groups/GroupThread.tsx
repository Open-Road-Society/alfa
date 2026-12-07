import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { ThreadRow, groupPostKind, shortTimeAgo, type BadgeSpec } from 'gandini';
import { usePostLike } from '../../hooks/usePostLike';
import { useSummary } from '../../providers/SummaryProvider';
import { userPreview } from '../members/UserSummaryModal';
import { toPerson } from '../../utils/person';
import { usePeople } from '../social/LikerFaces';
import PostReactionsSummaryModal, { type PostReactionsTab } from '../social/PostReactionsSummaryModal';
import { useAppSelector } from '../../store/store';
import { postMediaList } from '../../utils/postMedia';
import { stripHtml } from '../../utils/text';
import type { SummaryOrigin } from '../ui/SummaryModal';
import type { GroupItemKind } from './GroupItemActions';

/** A YouTube link's id, for a resource's thumbnail. */
function youtubeId(url?: string): string | null {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

/** Its first picture or video still; for a YouTube resource, the video's. */
export function threadThumb(item: any): string | null {
  const first = postMediaList(item)[0];
  if (first) return first.kind === 'image' ? first.url : first.poster;
  const yt = youtubeId(item.url);
  return yt ? `https://img.youtube.com/vi/${yt}/mqdefault.jpg` : null;
}

/**
 * A group's (or a car model's) discussion, news post or resource as gandini's
 * ThreadRow: thumbnail, title and two lines, who and when, and the like and
 * comment rail. A tap opens it (`onPress`); the like is the feed's own.
 */
export default function GroupThread({ kind, item, badge, onPress }: {
  kind: GroupItemKind;
  item: any;
  /** Over the title — its category, where the list isn't already headed by it. */
  badge?: BadgeSpec | null;
  onPress: (origin: SummaryOrigin | null) => void;
}) {
  const { openUser } = useSummary();
  const myId = useAppSelector((s) => s.auth.userInfo?.user_id);
  const entryType = groupPostKind(kind).entryType;
  const like = usePostLike({
    postId: item.internal_id,
    entryType,
    ownerId: item.user_id,
    initialLiked: item.isLiked ?? false,
    initialCount: item.like_count ?? 0,
  });
  const likers = usePeople(item.likers ?? []);
  const [reactions, setReactions] = useState<{ tab: PostReactionsTab; origin: SummaryOrigin | null } | null>(null);
  const opened = useRef(false);
  if (reactions) opened.current = true;
  const user = item.user;

  return (
    <View>
      <ThreadRow
        title={item.title || 'Untitled'}
        body={item.body ? stripHtml(item.body).trim() : null}
        thumbUri={threadThumb(item)}
        badge={badge}
        link={(kind === 'resource' || kind === 'discussion') && !!item.url}
        author={toPerson(user)}
        time={item.created_at ? shortTimeAgo(item.created_at) : undefined}
        counts={{ likes: like.count, comments: item.comment_count ?? 0 }}
        liked={like.liked}
        likers={likers.people}
        // Shown, but not saved yet: the server's bookmarks are posts only.
        bookmarked={false}
        onPress={onPress}
        onPressAuthor={(o) => user?.user_id && openUser(user.user_id, o, userPreview(user))}
        onLike={(o) => (like.mine || like.liked || item.user_id === myId ? setReactions({ tab: 'likes', origin: o }) : like.toggle())}
        onPressLikers={(o) => setReactions({ tab: 'likes', origin: o })}
        onComment={onPress}
      />
      {likers.extras}
      {/* Mounted from the first open on (and kept, so it can animate shut):
          a panel's hooks in every row of a long list made switching tabs chug. */}
      {opened.current ? <PostReactionsSummaryModal
        postId={item.internal_id}
        entryType={entryType}
        like={like}
        tab={reactions?.tab ?? null}
        origin={reactions?.origin}
        onClose={() => setReactions(null)}
      /> : null}
    </View>
  );
}
