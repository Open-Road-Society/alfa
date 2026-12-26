import type { ReactNode } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import type { Action, Origin } from 'gandini';
import { apiService, useGetCommentCountQuery } from '../api/apiService';
import { usePostLike } from './usePostLike';
import { useLikeState } from './useLikeState';
import { usePeople } from '../components/social/LikerFaces';
import type { SpotFeedToday } from '../types/api';

type Player = SpotFeedToday['players'][number];

/** What likes and comments on a member's Daily Games day are filed under — horacio's contentRef. */
export const DAILY_PLAY_TYPE = 'dailyplay';

/**
 * The like and comments on one member's Daily Games day, as gandini actions —
 * for its card in the home feed's row and for the panel the card opens. Both
 * read the session's like record (useLikeState) and the live comment count, so
 * a like or a comment made in one shows in the other.
 *
 * `actions` is empty from a server that doesn't name the day yet: no row,
 * rather than a heart with nothing to like.
 */
export function useDailyPlay(player: Player | null, { onOpenLikers, onComment, faces = false }: {
  /** Your own day's heart, which can't be liked — and, with `faces`, a tap on them. */
  onOpenLikers: (origin: Origin | null) => void;
  /** Left out, there's no comment button — the thread is already on screen. */
  onComment?: (origin: Origin | null) => void;
  /** The last few to like it, beside the heart. The card has no room for them. */
  faces?: boolean;
}): { actions: Action[]; extras: ReactNode } {
  const id = player?.internal_id;
  const like = usePostLike({
    postId: id ?? '',
    entryType: DAILY_PLAY_TYPE,
    ownerId: player?.user.user_id,
    initialLiked: player?.isLiked ?? false,
    initialCount: player?.like_count ?? 0,
  });
  const known = useLikeState(id);
  const { people, extras } = usePeople(faces ? known?.users ?? player?.likers ?? [] : []);

  // The count since a comment was added or deleted here; the row's own until then (see CommentButton).
  const arg = id ? { id } : skipToken;
  const { data: live } = apiService.endpoints.getCommentCount.useQueryState(arg);
  useGetCommentCountQuery(arg, { skip: live === undefined });

  if (!id) return { actions: [], extras: null };
  const actions: Action[] = [
    ...(onComment ? [{
      key: 'comment', icon: 'comment' as const, count: live ?? player?.comment_count ?? 0, label: 'Comments', onPress: onComment,
    }] : []),
    {
      key: 'like', icon: 'heart', count: like.count, on: like.liked,
      label: like.mine ? 'See who liked this' : like.liked ? 'Unlike' : 'Like',
      onPress: (origin) => (like.mine ? onOpenLikers(origin) : like.toggle()),
      ...(faces && people.length
        ? { faces: { people, total: like.count, label: 'See everyone who liked this', onPress: onOpenLikers } } : null),
    },
  ];
  return { actions, extras };
}
