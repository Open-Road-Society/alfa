import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useNavigation } from '@react-navigation/native';
import { ORS_PERSON, PostCard, postBadges, shortTimeAgo, type MediaItem } from 'gandini';
import { usePostLike } from '../../hooks/usePostLike';
import { useLikeState } from '../../hooks/useLikeState';
import { useBrandColor } from '../../hooks/useBrandColor';
import PostOptionsButton from '../social/PostOptionsButton';
import PostOwnerMenu from '../social/PostOwnerMenu';
import PostReactionsSummaryModal, { type PostReactionsTab } from '../social/PostReactionsSummaryModal';
import LikersSheet from '../social/LikersSheet';
import { useSummary } from '../../providers/SummaryProvider';
import { userPreview } from '../members/UserSummaryModal';
import {
  useGetUserCardQuery, useGetLikeUsersQuery, useGetPostTagsQuery,
  useGetLoggedInUserQuery, useTogglePostBookmarkMutation,
} from '../../api/apiService';
import { useAppSelector } from '../../store/store';
import { useRecordCar } from '../social/useRecordCar';
import { postMediaList } from '../../utils/postMedia';
import { stripHtml } from '../../utils/text';
import VideoLightbox from '../ui/VideoLightbox';
import { useContextTiles } from '../social/PostContextRow';
import { toPerson } from '../../utils/person';
import { usePoll } from '../social/PostPoll';
import { usePlaceLine } from '../social/PostPlaceLine';
import { sourceChip } from '../social/SourceAppChip';
import { usePeople } from '../social/LikerFaces';
import { type SummaryOrigin } from '../ui/SummaryModal';
import { useFeedCardInset } from '../feed/feedInset';
import type { Post } from '../../types/api';

/**
 * A post, as gandini's PostCard draws it — on the feed, a group, a profile,
 * a post's own page. This file is alfa's side of it: the post boiled down
 * to what's drawn, and what each tap does here.
 */
interface FeedItemCardProps {
  post: Post;
  isLiked?: boolean;
  onPress?: () => void;
  onCommentPress?: () => void;
  visible?: boolean;
  /** On a group's own page: that group's tile goes without saying. */
  omitGroupId?: string;
  /** Flush, with no card — inside a post's own page. */
  bare?: boolean;
  background?: string;
  /** The words opened out from the start. */
  fullText?: boolean;
  /** Comments are shown below, so no comment button. */
  hideComments?: boolean;
  onEdit?: () => void;
  onDeleted?: () => void;
  /** No side margin, even for a record card. */
  noInset?: boolean;
}

export default function FeedItemCard({
  post, isLiked, onPress, onCommentPress, omitGroupId, bare = false, background, fullText = false,
  hideComments = false, onEdit, onDeleted, noInset = false,
}: FeedItemCardProps) {
  const inset = useFeedCardInset();
  const nav = useNavigation<any>();
  const { openUser } = useSummary();
  const accent = useBrandColor();
  const { userInfo, isLoggedIn } = useAppSelector((s) => s.auth);
  const hiddenIds = useAppSelector((s) => (s as any).moderation?.hiddenContentIds ?? []);
  const blockedUserIds = useAppSelector((s) => (s as any).moderation?.blockedUserIds ?? []);

  const media = postMediaList(post);
  const items: MediaItem[] = media.map((m: any) => (m.kind === 'video' ? { uri: m.poster, video: true } : { uri: m.url }));
  const bodyText = post.body ? stripHtml(post.body).trim() : '';

  // Who posted it.
  const fedUser = post.user ?? post.user_objectid;
  const { data: fetchedUser } = useGetUserCardQuery(post.user_id, { skip: !post.user_id || !!fedUser?.username });
  const user = fetchedUser ?? fedUser;
  const mineToo = !!userInfo?.user_id && userInfo.user_id === post.user_id;

  // Likes: what's known locally, else the list, else what the feed carried.
  const known = useLikeState(post.internal_id);
  const fedLikers: string[] | null = Array.isArray(post.likers) ? post.likers : null;
  const { data: likeData } = useGetLikeUsersQuery(post.internal_id, { skip: !post.internal_id || !!fedLikers });
  const likerIds: string[] = known?.users ?? likeData?.users ?? fedLikers ?? [];
  const likeCount = known?.count ?? likeData?.total ?? post.like_count ?? post.likeCount ?? 0;
  const iLiked = known ? known.liked : likeData ? !!userInfo?.user_id && likerIds.includes(userInfo.user_id) : (isLiked ?? post.isLiked ?? false);
  const entryType = post.entry_type ?? post.type ?? 'post';
  const like = usePostLike({ postId: post.internal_id, entryType, ownerId: post.user_id, initialLiked: iLiked, initialCount: likeCount });
  const likers = usePeople(likerIds);

  // Who's tagged.
  const inlineTags = Array.isArray(post.tags) ? post.tags : null;
  const { data: fetchedTags } = useGetPostTagsQuery(post.internal_id, { skip: !!inlineTags || !post.internal_id });
  const taggedIds = useMemo(() => [...new Set(
    (inlineTags ?? fetchedTags ?? [])
      .filter((t: any) => t.tag_entry_type === 'user' && t.tag_internal_id)
      .map((t: any) => t.tag_internal_id as string),
  )], [inlineTags, fetchedTags]);
  const tagged = usePeople(taggedIds);
  const [taggedOrigin, setTaggedOrigin] = useState<SummaryOrigin | null | undefined>(undefined);

  // Bookmark.
  const { data: me } = useGetLoggedInUserQuery(undefined, { skip: !isLoggedIn });
  const saved = !!me?.postBookmarks?.includes(post.internal_id);
  const [toggleBookmark] = useTogglePostBookmarkMutation();
  const [bookmarkDelta, setBookmarkDelta] = useState(0);
  const bookmark = async () => {
    if (!isLoggedIn) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const step = saved ? -1 : 1;
    setBookmarkDelta((d) => d + step);
    try { await toggleBookmark({ post_id: post.internal_id }).unwrap(); } catch { setBookmarkDelta((d) => d - step); }
  };

  const [reactions, setReactions] = useState<{ tab: PostReactionsTab; origin: SummaryOrigin | null } | null>(null);
  const [video, setVideo] = useState<string | null>(null);

  const record = useRecordCar(post);
  const { tiles, extras: tileExtras } = useContextTiles(post, omitGroupId, true, record?.carId ?? null);
  const { poll, extras: pollExtras } = usePoll(post);
  const { place, extras: placeExtras } = usePlaceLine(post.place);

  if (hiddenIds.includes(post.internal_id) || (!post.admin_post && post.user_id && blockedUserIds.includes(post.user_id))) return null;

  const menu = mineToo ? (
    <PostOwnerMenu postId={post.internal_id} post={post} onEdit={onEdit} onDeleted={onDeleted} />
  ) : (
    <PostOptionsButton postId={post.internal_id} author={post.admin_post ? null : user} size={18} />
  );

  return (
    <View style={record && !bare && !noInset ? { marginHorizontal: inset } : undefined}>
      <PostCard
        author={post.admin_post ? ORS_PERSON : toPerson(user)}
        time={shortTimeAgo(post.created_at)}
        menu={menu}
        title={post.title || undefined}
        body={bodyText || undefined}
        fullText={fullText}
        media={items}
        badges={postBadges(post.type ?? post.entry_type ?? 'post', post.category)}
        record={record ? {
          photo: record.photo,
          parts: record.parts,
          onPressCar: () => nav.navigate('CarDetail', { carId: record.carId }),
        } : undefined}
        source={sourceChip(post.source_app, post.source_id)}
        poll={poll}
        tiles={tiles}
        place={place}
        counts={{ bookmarks: Math.max(0, (post.bookmark_count ?? 0) + bookmarkDelta), comments: post.comment_count ?? post.commentCount ?? 0, likes: like.count }}
        liked={like.liked}
        bookmarked={saved}
        accent={accent}
        likers={likers.people}
        tagged={tagged.people}
        hideComments={hideComments}
        background={background}
        bare={bare}
        onPress={onPress ? () => onPress() : undefined}
        onPressMedia={(i) => {
          const m: any = media[i];
          if (m?.kind === 'video') { if (m.videoId) setVideo(m.videoId); } else onPress?.();
        }}
        // ORS isn't a member: there's no profile behind an admin post.
        onPressAuthor={post.admin_post ? undefined : (o) => user?.user_id && openUser(user.user_id, o, userPreview(user))}
        onLike={(o) => (like.mine || like.liked ? setReactions({ tab: 'likes', origin: o }) : like.toggle())}
        onPressLikers={(o) => setReactions({ tab: 'likes', origin: o })}
        onComment={(o) => (onCommentPress ? onCommentPress() : setReactions({ tab: 'comments', origin: o }))}
        onBookmark={bookmark}
        onPressTagged={(o) => setTaggedOrigin(o)}
        onDoubleTap={() => like.like()}
      />
      {likers.extras}
      {tagged.extras}
      {tileExtras}
      {pollExtras}
      {placeExtras}
      <PostReactionsSummaryModal
        postId={post.internal_id}
        entryType={entryType}
        like={like}
        tab={reactions?.tab ?? null}
        origin={reactions?.origin}
        onClose={() => setReactions(null)}
      />
      <LikersSheet
        entryId={post.internal_id}
        userIds={taggedIds}
        title="Tagged"
        visible={taggedOrigin !== undefined}
        origin={taggedOrigin}
        onClose={() => setTaggedOrigin(undefined)}
      />
      <VideoLightbox videoId={video} onClose={() => setVideo(null)} />
    </View>
  );
}
