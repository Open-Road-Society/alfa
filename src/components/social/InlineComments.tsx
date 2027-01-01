import React, { useCallback, useLayoutEffect, useState, useRef, useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import {
  View, StyleSheet, Alert, Keyboard, Platform, TouchableOpacity,
} from 'react-native';
import { X } from 'lucide-react-native';
import { Text } from '../../theme/Text';
import { useCreateCommentMutation, useSearchUsersQuery } from '../../api/apiService';
import { useCommentThread, type CommentRowItem } from '../../hooks/useCommentThread';
import { useAppSelector } from '../../store/store';
import Avatar from '../ui/Avatar';
import CommentRow from './CommentRow';
import { CommentThread, CommentComposer } from 'gandini';
import type { CommentComposerProps } from 'gandini';
import { toPerson } from '../../utils/person';
import { useComposerPhotos } from '../../hooks/useComposerPhotos';
import UserSummaryModal from '../members/UserSummaryModal';
import { type SummaryOrigin, useSummaryPanel } from '../ui/SummaryModal';
import { useColors } from '../../hooks/useColors';
import { usePalette } from 'gandini';
import { withAlpha } from '../../theme/colors';
import { PILL_RADIUS } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts'

interface InlineCommentsProps {
  /** internal_id of the thing being commented on. */
  documentId: string;
  /** Backend entry type, e.g. 'garagecar' or 'post'. */
  entryType: string;
  /** Section heading; pass '' to render none (a panel pins its own). */
  title?: string;
  /** Background for the section, so it can be set off from the page. */
  backgroundColor?: string;
  /**
   * Where the thread sits. Inline on a page it's a section: set off from what's
   * above by a rule and some room, and the composer leads with your avatar. In
   * a panel of its own (PostCommentsModal) it's the whole thing, so there's
   * nothing to be set off from and no one else's avatar on the panel to tell
   * yours apart from — both go.
   */
  variant?: 'inline' | 'panel';
  /** Inline, without the rule and room above it — for a host that spaces its own sections. */
  bare?: boolean;
  /**
   * In a panel, the composer pinned to the panel's foot (SummaryPanelHandle's
   * setFooter) rather than after the thread — for a panel with something above
   * the thread, where the composer would otherwise sit wherever the thread
   * happened to end.
   */
  pinComposer?: boolean;
  /**
   * The pinned composer's ground, in place of the dark shade — the panel's
   * own surface, so the box reads as part of the panel rather than a black
   * band across its foot (PostReactionsSummaryModal).
   */
  pinnedBackground?: string;
}

/** Its shade's weight: dense enough that the words passing beneath don't show through. No blur — it cost frames on tablets. */
const PINNED_TINT_ALPHA = 0.85;

/** Long enough for the keyboard, and the panel's move for it, to be done. */
const KEYBOARD_SETTLE_MS = 400;
/**
 * Room opened above the thread while the mention suggestions are up.
 *
 * The suggestions draw above the field, inside the thread's scroller, and a
 * scroller clips at its top edge: with a short thread the field is near that
 * edge and the list was cut off under the heading. This spacer makes the
 * content taller than the viewport while the list is open, and the scroller
 * is sent to the field — so what's above the field is now content, and the
 * list draws over it. Taller than the list can be (four names, four cars).
 */
const SUGGESTIONS_ROOM = 300;

/**
 * "Comments" and how many. Its own piece so a panel can pin it above the
 * scrolling thread (PostCommentsModal) while a page keeps it inline.
 */
export function CommentsHeading({ title = 'Comments', count, style }: {
  title?: string;
  count: number;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  return (
    <View style={[styles.headingRow, style]}>
      <Text style={[styles.heading, { color: c.fg }]}>{title}</Text>
      {count > 0 && (
        <View style={[styles.countBadge, { backgroundColor: c.segment }]}>
          <Text style={[styles.countText, { color: c.fg }]}>{count}</Text>
        </View>
      )}
    </View>
  );
}

/**
 * Comment thread rendered inline in a page rather than in a bottom sheet.
 *
 * Uses the same data hook as CommentsSheet, but plain Views instead of a
 * FlatList — this always sits inside a parent ScrollView, and nesting a
 * same-direction VirtualizedList inside one breaks scrolling and warns.
 */
export default function InlineComments({
  documentId, entryType, title = 'Comments', backgroundColor, variant = 'inline', pinComposer = false, pinnedBackground, bare = false,
}: InlineCommentsProps) {
  const c = useColors();
  const p = usePalette();
  const { userInfo } = useAppSelector((s) => s.auth);
  const [commentText, setCommentText] = useState('');
  const [mentionedUserIds, setMentionedUserIds] = useState<string[]>([]);
  /**
   * The comment a reply is being written to. `rowId` is the row whose button
   * was tapped (it stays lit while you write); `threadId` is the thread's
   * head, what the reply attaches to — the two differ when you reply to a
   * reply. The reply is written in the thread's own composer, full width,
   * with a banner over it saying who it's to — not in a field squeezed into
   * the comment's card.
   */
  const [replyingTo, setReplyingTo] = useState<{ rowId: string; threadId: string; username: string } | null>(null);
  const photos = useComposerPhotos();
  // Tapping a commenter summarises them in place, as it does in the sheet.
  const [userSummary, setUserSummary] = useState<{ userId: string; origin: SummaryOrigin | null } | null>(null);

  const { rows, comments, isFetching } = useCommentThread(entryType, documentId, { skip: !documentId });
  const [createComment, { isLoading: submitting }] = useCreateCommentMutation();
  // In a summary panel, the keyboard shrinks the panel and the composer at
  // its foot can end up under the fold — so the thread scrolls to its end
  // once the keyboard has had its time. On a page the FormScrollView does
  // its own keyboard work and this is null.
  const panel = useSummaryPanel();
  const [focusKey, setFocusKey] = useState(0);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const { data: mentionData } = useSearchUsersQuery(mentionQuery ?? '', { skip: !mentionQuery });
  const mentionNames = useRef(new Map<string, string>());
  /** Each row's view, by id — to scroll to the comment you just posted. */
  const rowViews = useRef(new Map<string, View | null>());
  /**
   * The rows there were before a post went up, until the post shows up in
   * the thread — whichever row is new then is yours, and the panel scrolls to
   * it. Null when nothing is waiting.
   */
  const [awaitingPost, setAwaitingPost] = useState<Set<string> | null>(null);
  /** The mention suggestions are up over the composer — see SUGGESTIONS_ROOM. */
  const [suggesting, setSuggesting] = useState(false);
  const makeRoom = variant === 'panel' && !!panel;

  const bg = backgroundColor ?? c.bg;
  const tone = { surface: bg, field: c.card, border: c.borderDark, text: c.fg };

  const handleSubmit = async () => {
    const fd = new FormData();
    fd.append('document_id', documentId);
    fd.append('document_type', entryType);
    fd.append('body', commentText.trim());
    if (replyingTo) fd.append('reply_to', replyingTo.threadId);
    photos.appendTo(fd);
    if (mentionedUserIds.length > 0) fd.append('mentioned_users', mentionedUserIds.join(','));
    const before = new Set(rows.map(rowKey));
    try {
      await createComment(fd).unwrap();
      setCommentText('');
      setMentionedUserIds([]);
      setReplyingTo(null);
      photos.clear();
      // The keyboard goes; the thread stays up, and is taken to what you
      // posted once it has come back from the server (see awaitingPost).
      Keyboard.dismiss();
      setAwaitingPost(before);
    } catch {
      Alert.alert('Error', replyingTo ? 'Could not post reply.' : 'Could not post comment.');
      // Keeps the composer open with the words still in it.
      return false;
    }
  };

  /**
   * Opening the box to write in takes the panel to its foot — the thread's
   * newest comments and the box itself — and keeps it there while the panel
   * shrinks for the keyboard (SummaryModal's scrollToEnd holds the foot).
   */
  const toFootOnOpen = (isOpen: boolean) => {
    if (!isOpen || !panel) return;
    // The panel holds its foot in view while it shrinks for the keyboard.
    panel.scrollToEnd();
    // And once more when the keyboard has finished, in case it took longer.
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      sub.remove();
      panel.scrollToEnd();
      // Android resizes the window after the keyboard settles; once more after that.
      setTimeout(() => panel.scrollToEnd(), 250);
    });
    // Not every open raises the keyboard (it may already be up).
    setTimeout(() => sub.remove(), 1500);
  };

  // Your post has landed in the thread: scroll to it, once the keyboard is
  // down and the panel has grown back to its size.
  useEffect(() => {
    if (!awaitingPost) return;
    const mine = rows.find((r) => !awaitingPost.has(rowKey(r)) && r.comment.user_id === userInfo?.user_id)
      ?? rows.find((r) => !awaitingPost.has(rowKey(r)));
    if (!mine) return;
    setAwaitingPost(null);
    if (!panel) return;
    const t = setTimeout(() => panel.scrollIntoView(rowViews.current.get(rowKey(mine)) ?? null), KEYBOARD_SETTLE_MS);
    return () => clearTimeout(t);
  }, [rows, awaitingPost, panel, userInfo?.user_id]);

  // gandini's box: your face, the field, a camera, send; who you're replying
  // to above it, and @-mentions offered as you type one.
  const composerProps: CommentComposerProps = {
        value: commentText,
        onChange: (text) => {
          setCommentText(text);
          // A mention whose @name was deleted no longer counts.
          setMentionedUserIds((ids) => ids.filter((id) => mentionNames.current.get(id) && text.includes(`@${mentionNames.current.get(id)}`)));
        },
        onSend: handleSubmit,
        sending: submitting || photos.preparing,
        me: variant === 'inline' ? toPerson(userInfo) : null,
        placeholder: replyingTo ? `Reply to @${replyingTo.username}...` : 'Write a comment...',
        focusKey: focusKey,
        onFocusChange: toFootOnOpen,
        replyTo: replyingTo ? { username: replyingTo.username, onCancel: () => setReplyingTo(null) } : null,
        photos: photos.photos.map((ph) => ph.uri),
        onAddPhoto: photos.full ? undefined : () => photos.add('library'),
        onRemovePhoto: photos.remove,
        mention: {
          results: (mentionData?.entries ?? []).map((u: any) => toPerson(u)).filter(Boolean) as any,
          onQuery: setMentionQuery,
          onPick: (person) => {
            if (!person.user_id) return;
            mentionNames.current.set(person.user_id, person.username ?? '');
            setMentionedUserIds((ids) => (ids.includes(person.user_id!) ? ids : [...ids, person.user_id!]));
          },
        },
  };
  const composerEl = <View style={styles.composer}><PinnedCommentComposer {...composerProps} /></View>;

  const pinned = pinComposer && !!panel;

  // Both kept between renders, so typing a comment doesn't redraw the thread (see ThreadItem).
  const openUser = useCallback(
    (userId: string, origin: SummaryOrigin | null) => setUserSummary({ userId, origin }), [],
  );
  const toggleReply = useCallback((rowId: string, wasOpen: boolean, threadId: string, username: string) => {
    if (wasOpen) { setReplyingTo(null); return; }
    setReplyingTo({ rowId, threadId, username });
    setFocusKey((k) => k + 1);
    if (!pinned) panel?.scrollToEnd();
  }, [pinned, panel]);
  useLayoutEffect(() => {
    if (pinned) panel!.setFooter(
      // Over the thread's foot, which scrolls on under it to the panel's edge:
      // a dark shade over what's passing beneath.
      <View style={styles.pinnedComposer}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: pinnedBackground ?? withAlpha(p.sunk, PINNED_TINT_ALPHA) }]} />
        {composerEl}
      </View>,
    );
  });
  useLayoutEffect(() => () => { if (pinned) panel!.setFooter(null); }, [pinned, panel]);

  return (
    <View style={[variant === 'inline' && !bare && styles.framed, { backgroundColor: bg, borderTopColor: c.borderDark }]}>
      {makeRoom && suggesting ? (
        // Laid out before the catch-up scroll, so the field is already at
        // the foot by the time the frame draws.
        <View style={{ height: SUGGESTIONS_ROOM }} onLayout={() => panel?.scrollToEnd(false)} />
      ) : null}
      {/* gandini's thread: the heading, the empty line, each comment, then the box. */}
      <View style={styles.thread}>
        <CommentThread
          title={title || undefined}
          loading={isFetching && comments.length === 0}
          empty={variant === 'panel' ? 'No comments yet' : 'No comments yet. Be first!'}
          comments={rows.map((item: any) => ({ id: rowKey(item), isReply: item.isReply, removed: item.comment.removed }))}
          item={(c) => {
            const item = rows.find((r) => rowKey(r) === c.id);
            return item ? (
              <ThreadItem
                item={item}
                currentUserId={userInfo?.user_id}
                replyOpen={replyingTo?.rowId === c.id}
                onOpenUser={openUser}
                onToggleReply={toggleReply}
                views={rowViews}
              />
            ) : null;
          }}
          composer={pinned ? null : composerProps}
        />
      </View>

      <UserSummaryModal
        userId={userSummary?.userId ?? null}
        origin={userSummary?.origin}
        onClose={() => setUserSummary(null)}
      />
    </View>
  );
}

/**
 * The composer for a panel's pinned foot, holding the words being typed itself.
 *
 * A pinned composer is handed up to the panel (setFooter) from a layout effect,
 * so its props arrive one render late. With the text among them, the field drew
 * once per letter with the text from before that letter, and React Native wrote
 * that back into the native field, then the new text after it. On Android that
 * dropped the keyboard's hold on the word in progress — corrections were added
 * after the word instead of replacing it ("hayeshated") — and put the cursor
 * back a letter mid-sentence, so words came out backwards. Kept here, the text
 * is already right on the first render; the thread's copy is still what sends.
 */
function PinnedCommentComposer(props: CommentComposerProps) {
  const { value, onChange } = props;
  const [text, setText] = useState(value);
  // The thread changed the words itself (cleared after a send): take those.
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    setText(value);
  }
  return <CommentComposer {...props} value={text} onChange={(next) => { setText(next); onChange(next); }} />;
}

/**
 * One comment in the thread. Memoised: the comment being written lives in
 * InlineComments, so every letter typed renders it, and without this redrew
 * every comment too — slow enough on Android to feel in the keyboard.
 */
const ThreadItem = React.memo(function ThreadItem({ item, currentUserId, replyOpen, onOpenUser, onToggleReply, views }: {
  item: CommentRowItem;
  currentUserId?: string;
  replyOpen: boolean;
  onOpenUser: (userId: string, origin: SummaryOrigin | null) => void;
  onToggleReply: (rowId: string, wasOpen: boolean, threadId: string, username: string) => void;
  /** Where its view is kept, for scrolling to it. */
  views: React.RefObject<Map<string, View | null>>;
}) {
  const id = rowKey(item);
  return (
    <View ref={(v) => { views.current.set(id, v); }} collapsable={false}>
      <CommentRow
        comment={item.comment}
        currentUserId={currentUserId}
        isReply={item.isReply}
        isThreadStart={item.isThreadStart}
        isThreadEnd={item.isThreadEnd}
        threadId={item.threadId}
        onOpenUser={onOpenUser}
        replyOpen={replyOpen}
        onReply={(threadId, username) => onToggleReply(id, replyOpen, threadId, username)}
      />
    </View>
  );
});

/** A row's id — the comment's, whichever key the server used. */
function rowKey(item: { comment: any }): string {
  return item.comment.internal_id ?? item.comment._id;
}

const styles = StyleSheet.create({
  thread: { paddingHorizontal: 20 },
  // Set apart from the shelves above it: more room, and a rule you can see.
  // Comments are the page's conversation, not another row of its content.
  framed:     { marginTop: 28, paddingTop: 20, borderTopWidth: 1 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, marginBottom: 10 },
  // The same heading every shelf on the page wears — see PostStrip, ListShelf.
  heading:    { fontSize: 17, fontFamily: FONT_INTER.bold },
  // A tally beside the heading, not a second heading: small enough to read as
  // a footnote to the word.
  countBadge: {
    minWidth: 18, height: 18, borderRadius: PILL_RADIUS, paddingHorizontal: 5,
    alignItems: 'center', justifyContent: 'center',
  },
  countText:  { fontSize: 10, fontFamily: FONT_INTER.extrabold },

  empty:      { fontSize: 13, fontStyle: 'italic', textAlign: 'center', paddingVertical: 20 },

  // Overridden by the composer's own keyboard padding (useKeyboardPadding
  // sets paddingBottom), so room under the bar goes on its wrapper instead.
  composer:  { paddingBottom: 6 },
  // Pinned to a panel's foot: 8 here plus the bar's own 10 under the field
  // makes 18 — the same as above the panel's tabs (PostReactionsSummaryModal).
  // Its sides in line with the thread's (styles.thread), so the box and the
  // comments above it share one edge.
  pinnedComposer: { paddingTop: 8, paddingBottom: 8, paddingHorizontal: 20 },
  // Android draws the panel's foot tighter under the bar than iOS does —
  // the Post button sat nearly on the edge — so it gets more room there.
  panelComposer: { paddingBottom: Platform.OS === 'android' ? 16 : 6 },
  // Over the composer while replying: who to, and a way out of it.
  replyBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10,
    marginHorizontal: 12, marginTop: 8, paddingHorizontal: 12, paddingVertical: 8,
    borderWidth: StyleSheet.hairlineWidth, borderRadius: PILL_RADIUS,
  },
  replyText: { flex: 1, fontSize: 13, fontFamily: FONT_INTER.medium },
  replyName: { fontFamily: FONT_INTER.bold },
  avatarBox: { width: 30, height: 30, flexGrow: 0, flexShrink: 0 },
});
