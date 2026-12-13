import React, { useState } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { HeartOff } from 'lucide-react-native';
import SummaryModal, { type SummaryOrigin } from '../ui/SummaryModal';
import { Tabs } from 'gandini';
import InlineComments from './InlineComments';
import { SUMMARY_MODAL_BG } from '../../constants/config';
import { LikerRow } from './LikersSheet';
import { useStackedUserSummary } from '../members/useStackedUserSummary';
import { useGetLikeUsersQuery } from '../../api/apiService';
import { useLikeState } from '../../hooks/useLikeState';
import { useCommentThread } from '../../hooks/useCommentThread';
import { useColors } from '../../hooks/useColors';
import { useAppSelector } from '../../store/store';
import type { PostLike } from '../../hooks/usePostLike';
import PanelEmpty from '../ui/PanelEmpty';

export type PostReactionsTab = 'likes' | 'comments';

/**
 * A post's likes and comments in one summary, a main tab each — opened from
 * the action rail on whichever was tapped (the heart or its faces, or the
 * comment bubble); the other is a tap away along the row. The car page's
 * reactions panel (CarActivitySummaryModal) in the same dress.
 *
 * Having liked it, your own row leads the likes tab, and its ⋯ offers
 * Unlike — the rail's heart opens this rather than unliking on the spot.
 */
export default function PostReactionsSummaryModal({ postId, entryType, like, tab: openOn, origin, onClose }: {
  postId: string;
  entryType: string;
  /** The card's like — see usePostLike. */
  like: PostLike;
  /** The tab to open on; null closes the panel. */
  tab: PostReactionsTab | null;
  origin?: SummaryOrigin | null;
  onClose: () => void;
}) {
  const colors = useColors();
  const visible = openOn != null;
  const [tab, setTab] = useState<PostReactionsTab>(openOn ?? 'likes');
  // Each open lands on the tab that was tapped — set while rendering, not
  // after, so the first frame isn't the last open's tab.
  const [lastOpenOn, setLastOpenOn] = useState(openOn);
  if (openOn !== lastOpenOn) {
    setLastOpenOn(openOn);
    if (openOn) setTab(openOn);
  }

  const likes = useGetLikeUsersQuery(postId, { skip: !visible || !postId });
  // What this session knows over the fetched list, so an unlike here takes
  // you off it straight away.
  const known = useLikeState(postId);
  const fetchedIds = known?.users ?? likes.data?.users ?? [];
  const myId = useAppSelector((s) => s.auth.userInfo?.user_id);
  // Having liked it (and not being its owner, who can't), your own row leads
  // the list and carries the Unlike — added if the list hasn't caught up yet.
  const canUnlike = like.liked && !like.mine && !!myId;
  const likerIds = canUnlike
    ? [myId!, ...fetchedIds.filter((id) => id !== myId)]
    : fetchedIds;
  const { rows: commentRows } = useCommentThread(entryType, postId, { skip: !visible });
  const { openUser, stacked } = useStackedUserSummary(visible);

  const tabs = [
    { key: 'likes', label: 'Likes', icon: 'heart' as const, count: like.count },
    { key: 'comments', label: 'Comments', icon: 'comment' as const, count: commentRows.length },
  ];

  // Your own row's ⋯ — picking it from the menu is the confirmation.
  const unlike = [{ label: 'Unlike', Icon: HeartOff, destructive: true, onPress: () => { if (like.liked) like.toggle(); } }];

  const likesBody = () => (
    <>
      {likes.isLoading && !likerIds.length ? (
        <ActivityIndicator color={colors.grey} style={styles.loader} />
      ) : !likerIds.length ? (
        <PanelEmpty>No likes yet</PanelEmpty>
      ) : (
        likerIds.map((id, i) => (
          <LikerRow
            key={id}
            userId={id}
            onOpen={openUser}
            last={i === likerIds.length - 1}
            rule={false}
            dense
            options={canUnlike && id === myId ? unlike : undefined}
          />
        ))
      )}
    </>
  );

  return (
    <SummaryModal
      visible={visible}
      onClose={onClose}
      origin={origin}
      // Tall from the start, so stepping between the tabs doesn't make the
      // panel jump.
      minHeightRatio={0.6}
      stacked={stacked}
    >
      {/* In from the panel's edges, like the list under it. */}
      <View style={styles.tabs}>
        <Tabs items={tabs} value={tab} onChange={(k) => setTab(k as PostReactionsTab)} fill />
      </View>
      <View style={[styles.body, tab === 'comments' && styles.commentsBody]}>
        {tab === 'likes' ? likesBody() : (
          // No heading — the tab says "Comments" and how many — and no
          // ground of its own. The box for writing is pinned to the panel's
          // foot, so it sits at the bottom however few comments there are.
          <InlineComments documentId={postId} entryType={entryType} variant="panel" title="" backgroundColor="transparent" pinComposer pinnedBackground={SUMMARY_MODAL_BG} />
        )}
      </View>
    </SummaryModal>
  );
}

const styles = StyleSheet.create({
  tabs:     { paddingHorizontal: 16, paddingTop: 16 },
  // Clear of the tabs: the first liker or comment starts well below them.
  body:     { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 16 },
  loader:   { marginTop: 30 },
  // The thread pads its own sides (InlineComments): none here as well, so it
  // runs the panel's width rather than sitting in from it twice over.
  commentsBody: { paddingHorizontal: 0 },
});
