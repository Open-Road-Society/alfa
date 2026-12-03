import React, { useRef, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { Text } from '../../theme/Text';
import { Image } from '../ui/AppImage';
import { MoreHorizontal, Trash2 } from 'lucide-react-native';
import { shortTimeAgo } from '../../utils/shortTimeAgo';
import Avatar from '../ui/Avatar';
import MentionText from '../ui/MentionText';
import ReportButton from '../ui/ReportButton';
import ActionSheet from '../ui/ActionSheet';
import { useGetUserByIdQuery, useDeleteCommentMutation, useGetLikeInfoQuery, useGetLikeUsersQuery } from '../../api/apiService';
import LikerFaces from './LikerFaces';
import LikersSheet from './LikersSheet';
import { useLikeState } from '../../hooks/useLikeState';
import LikeButton from './LikeButton';
import { useAppSelector } from '../../store/store';
import { useColors } from '../../hooks/useColors';
import { measureOrigin, type SummaryOrigin } from '../ui/SummaryModal';
import ImageLightbox from '../ui/ImageLightbox';
import { usePosterRatio } from '../../hooks/usePosterRatio';
import { imageUrl } from '../../utils/image';
import type { GalleryItem } from '../../types/api';
import { FONT_INTER } from '../../constants/fonts';
import { COLOR_GRAY_208, COLOR_WHITE } from '../../constants/config';

/**
 * Everything after the name on a comment's top line — the time, the ⋯, the
 * likers, the heart and Reply — at one text size, one icon size, one grey and
 * one gap, so the line reads as one row of footnotes.
 */
const META_TEXT = 12;
const META_ICON = 14;
const META_GAP = 10;
/** The likers' faces, a touch bigger than the icons so they read as faces. */
const META_FACE = 16;

/** Between photos in a comment's strip. */
const PHOTO_GAP = 8;
/** A row's side padding — a little, so the photo and ⋮ aren't on the edge. */
const ROW_PAD_X = 6;
/** The compact bubble's own padding, inside its fill. */
const COMPACT_PAD_X = 12;
/** The commenter's photo, and the room between it and the name and words. */
const AVATAR = 32;
const AVATAR_REPLY = 26;
const AVATAR_COMPACT = 24;
const AVATAR_GAP = 10;
/** A reply steps in by the photo's column, so its photo sits under the words it answers. */
const REPLY_PAD_L = ROW_PAD_X + AVATAR + AVATAR_GAP;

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
  isThreadStart = true, isThreadEnd = true, threadId, onOpenUser, backgroundColor,
  onDeleted, replyOpen = false, below, flush = false, compact = false,
}: CommentRowProps) {
  const colors = useColors();
  const hiddenIds = useAppSelector((s) => (s as any).moderation?.hiddenContentIds ?? []);
  const { data: user } = useGetUserByIdQuery(comment.user_id, { skip: !comment.user_id });

  const [deleteComment, { isLoading: deleting }] = useDeleteCommentMutation();
  const [menuOpen, setMenuOpen] = useState(false);
  // Which attached photo is open full-screen, if any.
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  // The width the words have, which is what the photo strip is sized from.
  const [contentW, setContentW] = useState(0);
  const avatarRef = useRef<View>(null);

  const photos = (comment.gallery ?? [])
    .map((g) => imageUrl(g.filename))
    .filter((u): u is string => !!u);

  const commentId = comment.internal_id ?? comment._id ?? '';
  /**
   * Its like count and whether you're in it. Asked per row rather than in one
   * batch for the thread: a thread is a page of at most fifty short rows, the
   * query is cached by id, and the Like tag the like/unlike mutations
   * invalidate refetches exactly this one — so the heart follows the server
   * without the host having to assemble anything. Every host (sheet, panel,
   * post detail, listing, group item) gets the heart for free.
   */
  const { data: likeInfo } = useGetLikeInfoQuery(commentId, { skip: !commentId || !!comment.removed });
  /**
   * Who liked it, as small faces beside the heart — tapping them opens the
   * list. Asked only once there's a like to show: most comments have none,
   * and a thread is many rows. A like made here (useLikeState) over both.
   */
  const knownLike = useLikeState(commentId);
  const likeTotal = knownLike?.count ?? likeInfo?.total ?? likeInfo?.count ?? 0;
  const { data: likeUsers } = useGetLikeUsersQuery(commentId, { skip: !commentId || !!comment.removed || likeTotal === 0 });
  const likers = likeTotal > 0 ? (knownLike?.users ?? likeUsers?.users ?? []) : [];
  /** Non-undefined while the likers panel is open: the faces it grew out of. */
  const [likersOrigin, setLikersOrigin] = useState<SummaryOrigin | null | undefined>(undefined);
  if (hiddenIds.includes(commentId)) return null;

  /**
   * Deletes straight away. The ⋮ and then "Delete Comment" are already two
   * deliberate taps, and a third — an "are you sure?" — only asked the same
   * question again.
   */
  const deleteNow = async () => {
    try {
      await deleteComment({
        id: commentId,
        documentId: comment.document_id,
        documentType: comment.document_entry_type,
      }).unwrap();
      onDeleted?.();
    } catch {
      // Nothing closes on a failure — the comment is still there, and
      // shutting the sheet would be the one thing that makes it look like it
      // worked.
      Alert.alert("Couldn't delete", 'Please try again.');
    }
  };

  const displayName = user?.username || '…';
  const timeAgo = comment.created_at ? shortTimeAgo(comment.created_at) : '';

  const isOwn = currentUserId && currentUserId === comment.user_id;
  const avatarSize = compact ? AVATAR_COMPACT : isReply ? AVATAR_REPLY : AVATAR;
  const canOpenUser = !!onOpenUser && !!comment.user_id;
  /** The summary grows out of the photo, whether it or the name was tapped. */
  const openUser = () => {
    measureOrigin(avatarRef.current, (origin) => onOpenUser?.(comment.user_id, origin));
  };

  // Kept only so its replies still have something to hang off, so it carries
  // none of a comment's furniture — no avatar, no name, nothing to press.
  if (comment.removed) {
    return (
      <View style={[
        styles.container,
        flush && styles.flush,
        compact && styles.containerCompact,
        styles.removed,
        { backgroundColor: backgroundColor ?? (compact ? colors.card : 'transparent') },
        isThreadStart && styles.threadStart,
        isThreadEnd && styles.threadEnd,
        compact && isThreadStart && styles.threadStartCompact,
        compact && isThreadEnd && styles.threadEndCompact,
        isReply && styles.replyContainer,
      ]}>
        <Text style={[styles.removedText, { color: colors.greyDark }]}>Comment removed</Text>
      </View>
    );
  }

  /**
   * On a row of their own under the comment (and its photos), so the words get
   * the card's full width: "Reply" in grey on the left, the heart on the right.
   */
  const reply = onReply ? (
    <TouchableOpacity
      onPress={() => onReply(threadId ?? commentId!, user?.username ?? displayName ?? '')}
      hitSlop={8}
      style={styles.replyBtn}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={replyOpen ? 'Cancel reply' : `Reply to @${displayName}`}
      accessibilityState={{ expanded: replyOpen }}
    >
      {/* In the brand colour while its reply is being written, so the open one stands out. */}
      <Text style={[styles.metaText, { color: replyOpen ? colors.primaryAlt : colors.greyDark }]}>Reply</Text>
    </TouchableOpacity>
  ) : null;
  const actions = commentId ? (
    <View style={styles.actions}>
      {/* Who liked it — tap for everyone. */}
      {likers.length > 0 ? (
        <LikerFaces likers={likers} total={likeTotal} size={META_FACE} onOpen={setLikersOrigin} />
      ) : null}
      <LikeButton
        documentId={commentId}
        entryType="comment"
        ownerId={comment.user_id}
        initialLiked={likeInfo?.hasLiked ?? likeInfo?.liked ?? false}
        initialCount={likeInfo?.total ?? likeInfo?.count ?? 0}
        size={META_ICON}
        color={colors.greyDark}
        // Solid white once anyone has liked it, the count before the heart.
        litOnAny
        litColor={COLOR_WHITE}
        countFirst
        style={styles.likeBtn}
        hitSlop={8}
        countStyle={styles.metaText}
      />
      {reply}
    </View>
  ) : null;

  return (
    <View style={[
      styles.container,
      flush && styles.flush,
      compact && styles.containerCompact,
      { backgroundColor: backgroundColor ?? (compact ? colors.card : 'transparent') },
      isThreadStart && styles.threadStart,
      isThreadEnd && styles.threadEnd,
      compact && isThreadStart && styles.threadStartCompact,
      compact && isThreadEnd && styles.threadEndCompact,
      isReply && styles.replyContainer,
    ]}>
      {/* The photo in a column of its own, and everything else — name, time,
          words, photos, Reply and the heart — in a column beside it, so the
          words start under the name rather than under the photo.

          Initials come from the username, not the first name: the label beside
          it is the username, and two people whose first names start with the
          same letter produced identical circles — which reads as one person's
          photo repeated rather than as two people. */}
      <TouchableOpacity
        ref={avatarRef}
        onPress={openUser}
        disabled={!canOpenUser}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`View ${displayName}`}
        style={styles.avatar}
      >
        <Avatar user={user} name={displayName} size={avatarSize} edge={false} />
      </TouchableOpacity>
      <View style={styles.column}>
        <View style={styles.byline}>
          {/* Name, then when — the name pure white, brighter than the words. */}
          <View style={styles.bylineLeft}>
            <TouchableOpacity
              onPress={openUser}
              disabled={!canOpenUser}
              activeOpacity={0.7}
              style={styles.nameBtn}
              accessibilityRole="button"
              accessibilityLabel={`View ${displayName}`}
            >
              <Text style={[styles.name, { color: COLOR_WHITE }]} numberOfLines={1}>{displayName}</Text>
            </TouchableOpacity>
            {timeAgo ? <Text style={[styles.metaText, { color: colors.greyDark }]}>{timeAgo}</Text> : null}
          </View>
          {/* The heart and Reply, after the time. */}
          {actions}
          {/* Yours to delete, anyone else's to report — one dim ⋯ either way, last on the line. */}
          {commentId ? (
            <View style={styles.bylineRight}>
              {isOwn ? (
                <>
                  <TouchableOpacity
                    onPress={() => setMenuOpen(true)}
                    hitSlop={8}
                    style={styles.menuBtn}
                    disabled={deleting}
                    accessibilityRole="button"
                    accessibilityLabel="Comment options"
                  >
                    <MoreHorizontal size={META_ICON} color={colors.greyDark} strokeWidth={2.4} />
                  </TouchableOpacity>
                  <ActionSheet
                    visible={menuOpen}
                    onClose={() => setMenuOpen(false)}
                    title="Your comment"
                    options={[
                      { label: 'Delete Comment', Icon: Trash2, destructive: true, onPress: deleteNow },
                    ]}
                  />
                </>
              ) : (
                <ReportButton contentType="comment" contentId={commentId} size={META_ICON} color={colors.greyDark} horizontal flush />
              )}
            </View>
          ) : null}
        </View>

        <View style={styles.content} onLayout={(e) => setContentW(e.nativeEvent.layout.width)}>
          {comment.body ? (
            <MentionText
              text={comment.body}
              style={[styles.text, compact && styles.textCompact, isSingleEmoji(comment.body) && (compact ? styles.emojiCompact : styles.emoji)]}
            />
          ) : null}

          {/* Each photo a third of the words' width at its own shape, three
              to a row; tapping one opens it whole, with the others to swipe.
              Sized in points from the measured column. */}
          {photos.length > 0 && contentW > 0 && (
            <View style={[styles.photoRow, { gap: PHOTO_GAP }]}>
              {photos.map((uri, i) => (
                <CommentPhoto
                  key={`${uri}_${i}`}
                  uri={uri}
                  // A third of the words' width, the gaps shared out, so three sit to a row.
                  width={Math.floor((contentW - PHOTO_GAP * 2) / 3)}
                  borderColor={colors.borderDark}
                  label={photos.length > 1 ? `View photo ${i + 1} of ${photos.length}` : 'View photo'}
                  onPress={() => setLightboxIndex(i)}
                />
              ))}
            </View>
          )}
        </View>

        {below}
      </View>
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
  // No padding and no outline: the words sit straight on the surface, and
  // the room between threads is what groups a comment with its replies.
  container: {
    marginHorizontal: 12,
    paddingHorizontal: ROW_PAD_X,
    flexDirection: 'row', alignItems: 'flex-start', gap: AVATAR_GAP,
    // Between the rows of a thread; threadEnd adds more between threads.
    marginBottom: 16,
  },
  flush: { marginHorizontal: 0 },
  // The compact form keeps its filled bubble, padded inside it.
  containerCompact: { paddingHorizontal: COMPACT_PAD_X, paddingVertical: 11 },
  threadStart: {
    borderTopLeftRadius: 14, borderTopRightRadius: 14,
  },
  threadEnd: {
    borderBottomLeftRadius: 14, borderBottomRightRadius: 14,
    // The bigger gap goes between threads.
    marginBottom: 28,
  },
  // The compact caps: closer in, and rounder.
  threadStartCompact: { paddingTop: 13, borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  threadEndCompact:   { paddingBottom: 13, borderBottomLeftRadius: 18, borderBottomRightRadius: 18 },
  // Half the old inset: a reply is a step in, not a column of its own.
  replyContainer: {
    paddingLeft: REPLY_PAD_L,
    position: 'relative',
  },
  // The tombstone is a single line, so it centres rather than sitting where an
  // avatar would have put it.
  removed:     { alignItems: 'center', justifyContent: 'center', paddingVertical: 14 },
  removedText: { fontSize: 12.5, fontStyle: 'italic' },
  menuBtn:  { padding: 0 },

  avatar:      { flexShrink: 0 },
  // Everything beside the photo.
  column:      { flex: 1, minWidth: 0 },
  // Name, time, then the ⋯ straight after the time.
  byline:      { flexDirection: 'row', alignItems: 'center', gap: META_GAP, marginBottom: 6 },
  bylineLeft:  { flexDirection: 'row', alignItems: 'center', gap: META_GAP, flexShrink: 1, minWidth: 0 },
  nameBtn:     { flexShrink: 1, minWidth: 0 },
  bylineRight: { flexDirection: 'row', alignItems: 'center', flexShrink: 0 },
  content:     { alignSelf: 'stretch' },
  // In the byline, after the ⋯: who liked it, the heart, then Reply.
  actions:     { flexDirection: 'row', alignItems: 'center', gap: META_GAP, flexShrink: 0 },
  replyBtn:    { justifyContent: 'center' },
  // The one face for everything after the name: the time, the count, Reply.
  metaText:    { fontSize: META_TEXT, lineHeight: 16, fontFamily: FONT_INTER.medium },
  // The comment is the thing being read; the name is a label on it and the
  // time is a footnote. The weights say so.
  name:     { fontSize: 13, fontFamily: FONT_INTER.medium },
  // A shade under white, so the name above it leads.
  text:     { fontSize: 14, lineHeight: 20, fontFamily: FONT_INTER.semibold, color: COLOR_GRAY_208 },
  textCompact: { fontSize: 13, lineHeight: 18, color: COLOR_GRAY_208 },
  // A lone emoji, three times the words' size.
  emoji:        { fontSize: 14 * 3, lineHeight: 20 * 3 },
  emojiCompact: { fontSize: 13 * 3, lineHeight: 18 * 3 },
  // `alignItems: flex-start` so the row doesn't stretch its children on the
  // cross axis, which is the default and fights an aspect ratio.
  photoRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', paddingTop: 8 },
  photoFrame: {
    borderRadius: 10, overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
  },
  photo: { width: '100%', height: '100%' },
  // No padding of its own: the row's gap spaces it like the rest.
  likeBtn: { padding: 0, gap: 4 },
});

/** The tallest and widest a comment photo's frame goes — a panorama or a long screenshot is cropped to these. */
const PHOTO_MIN_RATIO = 1 / 2;
const PHOTO_MAX_RATIO = 3;

/**
 * One photo on a comment: a third of the words' width, at the photo's own
 * shape (from its load; square until then), held between 1:2 and 3:1. A tap
 * opens it full screen with the comment's others.
 */
function CommentPhoto({ uri, width, borderColor, label, onPress }: {
  uri: string;
  width: number;
  borderColor: string;
  label: string;
  onPress: () => void;
}) {
  const { ratio, onLoad } = usePosterRatio(1, undefined, true, uri);
  const shape = Math.min(PHOTO_MAX_RATIO, Math.max(PHOTO_MIN_RATIO, ratio));
  return (
    <TouchableOpacity
      style={[styles.photoFrame, { width, height: Math.round(width / shape), borderColor }]}
      onPress={onPress}
      activeOpacity={0.9}
      accessibilityRole="imagebutton"
      accessibilityLabel={label}
    >
      <Image source={{ uri }} style={styles.photo} contentFit="cover" transition={150} onLoad={onLoad} />
    </TouchableOpacity>
  );
}
