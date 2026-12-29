import React, { useState } from 'react';
import { CommentRow as GCommentRow, CommentComposer, usePalette } from 'gandini';
import { toPerson } from '../../utils/person';
import { usePostLike } from '../../hooks/usePostLike';
import { View, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { Text } from '../../theme/Text';
import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react-native';
import { shortTimeAgo } from '../../utils/shortTimeAgo';
import MentionText from '../ui/MentionText';
import ReportButton from '../ui/ReportButton';
import ActionSheet from '../ui/ActionSheet';
import { useGetUserCardQuery, useDeleteCommentMutation, useUpdateCommentMutation, useGetLikeInfoQuery } from '../../api/apiService';
import LikersSheet from './LikersSheet';
import { useAppSelector } from '../../store/store';
import { useColors } from '../../hooks/useColors';
import ImageLightbox from '../ui/ImageLightbox';
import type { SummaryOrigin } from '../ui/SummaryModal';
import { imageUrl } from '../../utils/image';
import type { GalleryItem } from '../../types/api';
import { FONT_INTER } from '../../constants/fonts';

const META_ICON = 14;

/**
 * One emoji and nothing else — flags, skin tones and ZWJ families included
 * (one grapheme, several code points). Set three times the size: a lone
 * emoji is the whole comment, and at text size it reads as a stray glyph.
 */
const SINGLE_EMOJI = /^(?:\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}]?(?:\u200D\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}]?)*)$/u;
const isSingleEmoji = (s: string) => SINGLE_EMOJI.test(s.trim());

export interface CommentData {
  internal_id?: string;
  _id?: string;
  user_id: string;
  /** What the comment is on — used to refresh that thing's count on delete. */
  document_id?: string;
  document_entry_type?: string;
  body?: string;
  created_at?: string;
  /**
   * The author deleted it, but replies hang off it — so the row stays and the
   * words go. See the server's deleteEntry.
   */
  removed?: boolean;
  /**
   * Photos attached to the comment. A comment can be words, a photo, or both —
   * the composer only requires one of the two.
   */
  gallery?: GalleryItem[];
}

interface CommentRowProps {
  comment: CommentData;
  currentUserId?: string;
  onReply?: (commentId: string, username: string) => void;
  isReply?: boolean;
  /**
   * Where this row sits in its thread. A thread — a comment and its replies —
   * is drawn as one card: the first row caps it, the last closes it, and the
   * rows between share its sides. Left unset, a row is a card on its own.
   */
  isThreadStart?: boolean;
  isThreadEnd?: boolean;
  /**
   * The top-level comment of this row's thread. Replies attach to it rather
   * than to each other, so answering a reply lands in the same thread instead
   * of starting a new level of indentation.
   */
  threadId?: string;
  /**
   * Open a summary of whoever wrote this. Passed up rather than owned here:
   * one panel for a list of comments, not one per row.
   */
  onOpenUser?: (userId: string, origin: SummaryOrigin | null) => void;
  /** Override the row background, e.g. to set comments off from a post body. */
  backgroundColor?: string;
  /**
   * Run once the server has confirmed this comment is gone.
   *
   * Opt-in, because what should happen next is the host's business: a full
   * screen of comments stays where it is and simply loses a row, while a sheet
   * opened to deal with one comment has nothing left to be open for. Not called
   * when the delete fails, and not called for a comment that isn't yours —
   * there's no delete on those to begin with.
   */
  onDeleted?: () => void;
  /** The reply field is open under this row — the button shows it. */
  replyOpen?: boolean;
  /**
   * Rendered inside the card, under the comment — the reply field, when it's
   * open here. Inside rather than after, so a thread's one outline still
   * encloses it.
   */
  below?: React.ReactNode;
  /** No side margin — for a host that already insets its content. */
  flush?: boolean;
  /**
   * The quieter form — smaller text, the name without its @, the short time —
   * for a pane where the comments sit under a post's own body.
   */
  compact?: boolean;
}

export default function CommentRow({
  comment, currentUserId, onReply, isReply,
  isThreadEnd = true, threadId, onOpenUser,
  onDeleted, replyOpen = false, below,
}: CommentRowProps) {
  const colors = useColors();
  const p = usePalette();
  const hiddenIds = useAppSelector((s) => (s as any).moderation?.hiddenContentIds ?? []);
  const { data: user } = useGetUserCardQuery(comment.user_id, { skip: !comment.user_id });
  const [deleteComment, { isLoading: deleting }] = useDeleteCommentMutation();
  const [menuOpen, setMenuOpen] = useState(false);
  // Editing your own: the words in gandini's box under the comment, Save and
  // Cancel in place of send. What was saved shows at once, ahead of the refetch.
  const [updateComment, { isLoading: saving }] = useUpdateCommentMutation();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [savedBody, setSavedBody] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const photos = (comment.gallery ?? [])
    .map((g) => imageUrl(g.filename))
    .filter((u): u is string => !!u);
  const commentId = comment.internal_id ?? comment._id ?? '';
  const { data: likeInfo } = useGetLikeInfoQuery(commentId, { skip: !commentId || !!comment.removed });
  const like = usePostLike({
    postId: commentId,
    entryType: 'comment',
    ownerId: comment.user_id,
    initialLiked: likeInfo?.hasLiked ?? likeInfo?.liked ?? false,
    initialCount: likeInfo?.total ?? likeInfo?.count ?? 0,
  });
  const [likersOrigin, setLikersOrigin] = useState<SummaryOrigin | null | undefined>(undefined);
  if (hiddenIds.includes(commentId)) return null;

  const deleteNow = async () => {
    try {
      await deleteComment({
        id: commentId,
        documentId: comment.document_id,
        documentType: comment.document_entry_type,
      }).unwrap();
      onDeleted?.();
    } catch {
      Alert.alert("Couldn't delete", 'Please try again.');
    }
  };

  const shownBody = savedBody ?? comment.body;

  const startEdit = () => {
    setDraft(shownBody ?? '');
    setEditing(true);
  };
  const saveEdit = async () => {
    const text = draft.trim();
    if (!text || saving) return;
    if (text === (shownBody ?? '').trim()) { setEditing(false); return; }
    try {
      await updateComment({ id: commentId, body: text }).unwrap();
      setSavedBody(text);
      setEditing(false);
    } catch {
      Alert.alert("Couldn't save", 'Please try again.');
    }
  };

  const isOwn = !!currentUserId && currentUserId === comment.user_id;
  const username = user?.username ?? '';
  // Yours to edit or delete, anyone else's to report — one dim ⋯ either way.
  const menu = commentId ? (isOwn ? (
    <>
      <TouchableOpacity onPress={() => setMenuOpen(true)} hitSlop={8} disabled={deleting} accessibilityRole="button" accessibilityLabel="Comment options">
        <MoreHorizontal size={META_ICON} color={colors.greyDark} strokeWidth={2.4} />
      </TouchableOpacity>
      <ActionSheet
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        title="Your comment"
        options={[
          // Words only: a comment that's just photos has nothing to edit here.
          ...(shownBody && !comment.removed ? [{ label: 'Edit Comment', Icon: Pencil, onPress: startEdit }] : []),
          { label: 'Delete Comment', Icon: Trash2, destructive: true, onPress: deleteNow },
        ]}
      />
    </>
  ) : (
    <ReportButton contentType="comment" contentId={commentId} size={META_ICON} color={colors.greyDark} horizontal flush />
  )) : null;

  return (
    <View style={isThreadEnd ? styles.threadEnd : styles.row}>
      {/* gandini's comment: the face, name, time, heart, Reply and the ⋯, then the words and photos. */}
      <GCommentRow
        c={{
          id: commentId,
          person: toPerson(user),
          time: comment.created_at ? shortTimeAgo(comment.created_at) : '',
          body: editing ? undefined : shownBody ? (isSingleEmoji(shownBody) ? shownBody : <MentionText text={shownBody} selectable style={[styles.text, { color: p.inkSoft }]} />) : undefined,
          photos,
          removed: comment.removed,
          isReply,
          likes: { count: like.count, liked: like.liked },
        }}
        replyOpen={replyOpen}
        menu={menu}
        onPressPerson={onOpenUser && comment.user_id ? (o) => onOpenUser(comment.user_id, o) : undefined}
        onLike={commentId && !like.mine ? () => like.toggle() : undefined}
        onPressLikes={(o) => setLikersOrigin(o)}
        onReply={onReply ? () => onReply(threadId ?? commentId, username) : undefined}
        onPressPhoto={(i) => setLightboxIndex(i)}
      />
      {editing ? (
        <View style={styles.editBox}>
          <CommentComposer
            value={draft}
            onChange={setDraft}
            onSend={saveEdit}
            sending={saving}
            autoFocus
            placeholder="Edit your comment..."
            sendLabel="Save"
            onCancel={() => setEditing(false)}
          />
        </View>
      ) : null}
      {below}
      {commentId ? (
        <LikersSheet
          entryId={commentId}
          visible={likersOrigin !== undefined}
          origin={likersOrigin}
          onClose={() => setLikersOrigin(undefined)}
        />
      ) : null}
      <ImageLightbox
        images={photos}
        initialIndex={lightboxIndex ?? 0}
        visible={lightboxIndex !== null}
        onClose={() => setLightboxIndex(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // In line with the comment's words, under its face.
  editBox: { marginTop: 6 },
  row: { marginBottom: 16 },
  threadEnd: { marginBottom: 28 },
  text: { fontSize: 14, lineHeight: 20, fontFamily: FONT_INTER.semibold },
});
