import React, { useState, useRef, useEffect } from 'react';
import {
  View, StyleSheet, FlatList, TouchableOpacity, Modal, Animated, Easing, Pressable, Alert, ActivityIndicator, Keyboard,
} from 'react-native';
import { Text } from '../../theme/Text';
import { X } from 'lucide-react-native';
import { BlurView } from 'expo-blur';
import { Dimensions } from 'react-native';
import { useCreateCommentMutation } from '../../api/apiService';
import { useCommentThread, type CommentRowItem } from '../../hooks/useCommentThread';
import { useAppSelector } from '../../store/store';
import CommentRow from './CommentRow';
import Composer, { type ComposerHandle } from './Composer';
import KeyboardAvoidingView from '../../keyboard/KeyboardAvoidingView';
import { useComposerPhotos } from '../../hooks/useComposerPhotos';
import { useColors } from '../../hooks/useColors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../constants/colors';
import UserSummaryModal from '../members/UserSummaryModal';
import { type SummaryOrigin } from '../ui/SummaryModal';
import { FONT_INTER } from '../../constants/fonts'
import {
  COLOR_BLACK,
  COLOR_GRAY_236,
  COLOR_GRAY_42,
  COLOR_WHITE,
  PANE_BG,
  PANE_OPEN_MS,
  PANE_OPEN_OVERSHOOT,
  PANE_SCRIM,
  SHEET_RADIUS, SURFACE_MID
} from '../../constants/config';

/**
 * One ground for the whole sheet — header, list and composer alike.
 *
 * It used to be three: a black header, a #161616 body and a #0B0B0B composer,
 * which read as three panels stacked rather than as one surface with comments
 * on it. The comment cards supply the only other tone. It's the pane surface
 * every sheet shares.
 */
const SHEET_BG = PANE_BG;

const SCREEN_HEIGHT = Dimensions.get('window').height;

interface CommentsSheetProps {
  postId: string;
  entryType: string;
  visible: boolean;
  onClose: () => void;
}

export default function CommentsSheet({ postId, entryType, visible, onClose }: CommentsSheetProps) {
  const c = useColors();
  const { userInfo } = useAppSelector((s) => s.auth);
  const [commentText, setCommentText] = useState('');
  const [mentionedUserIds, setMentionedUserIds] = useState<string[]>([]);
  const [replyingTo, setReplyingTo] = useState<{ commentId: string; username: string } | null>(null);
  const photos = useComposerPhotos();
  // Whose summary is open, and the row it grew out of.
  const [userSummary, setUserSummary] = useState<{ userId: string; origin: SummaryOrigin | null } | null>(null);

  const { rows, comments, isFetching } = useCommentThread(entryType, postId, { skip: !visible });

  const [createComment, { isLoading: submitting }] = useCreateCommentMutation();

  const insets = useSafeAreaInsets();

  /**
   * The gap above the sheet — 12% of the screen, and never under the status
   * bar. The sheet fills everything below it, so when the keyboard comes up
   * and the avoiding view pads its foot, the sheet shrinks rather than slides:
   * the composer lands on the keyboard and the comment list gives up the room.
   */
  const topGap = Math.max(SCREEN_HEIGHT * 0.12, insets.top + 8);
  const composerRef = useRef<ComposerHandle>(null);
  const listRef = useRef<FlatList<CommentRowItem>>(null);
  /**
   * The row ids there were before a post went up, until it shows up in the
   * thread — whichever row is new then is yours, and the list scrolls to it.
   */
  const [awaitingPost, setAwaitingPost] = useState<Set<string> | null>(null);

  // Starts a screen's height down, so even this near-full-height sheet comes
  // up from below the edge rather than appearing part-way up.
  const slideY = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
  const overlayOpacity = useRef(new Animated.Value(0)).current;
  const mountedRef = useRef(false);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    if (visible) {
      mountedRef.current = true;
      setRendered(true);
      slideY.setValue(SCREEN_HEIGHT);
      overlayOpacity.setValue(0);
      Animated.parallel([
        // Out, with a slight overshoot — the way every pane arrives (SlideSheet).
        Animated.timing(slideY, { toValue: 0, duration: PANE_OPEN_MS, easing: Easing.out(Easing.back(PANE_OPEN_OVERSHOOT)), useNativeDriver: true }),
        Animated.timing(overlayOpacity, { toValue: 1, duration: 220, useNativeDriver: true }),
      ]).start();
    } else if (mountedRef.current) {
      Animated.parallel([
        Animated.timing(slideY, { toValue: SCREEN_HEIGHT, duration: 240, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
        Animated.timing(overlayOpacity, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]).start(() => {
        mountedRef.current = false;
        setRendered(false);
        setCommentText('');
        setMentionedUserIds([]);
        setReplyingTo(null);
        photos.clear();
      });
    }
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  // Your post has landed in the thread: scroll the list to it, once the
  // keyboard is down and the sheet has grown back to full height.
  useEffect(() => {
    if (!awaitingPost) return;
    const key = (r: CommentRowItem) => r.comment.internal_id ?? r.comment._id;
    let index = rows.findIndex((r) => !awaitingPost.has(key(r)) && r.comment.user_id === userInfo?.user_id);
    if (index < 0) index = rows.findIndex((r) => !awaitingPost.has(key(r)));
    if (index < 0) return;
    setAwaitingPost(null);
    const t = setTimeout(() => listRef.current?.scrollToIndex({ index, viewPosition: 0.5, animated: true }), 400);
    return () => clearTimeout(t);
  }, [rows, awaitingPost, userInfo?.user_id]);

  if (!rendered) return null;

  const handleSubmit = async () => {
    const fd = new FormData();
    fd.append('document_id', postId);
    fd.append('document_type', entryType);
    fd.append('body', commentText.trim());
    photos.appendTo(fd);
    // A reply is a comment whose reply_to is the parent's internal_id. The backend
    // returns these separately (getReplies) and we nest them under the parent.
    if (replyingTo) fd.append('reply_to', replyingTo.commentId);
    if (mentionedUserIds.length > 0) fd.append('mentioned_users', mentionedUserIds.join(','));
    const before = new Set(rows.map((r) => r.comment.internal_id ?? r.comment._id));
    try {
      await createComment(fd).unwrap();
      // The keyboard goes, the sheet stays: cleared for the next one, and
      // taken to what you posted once it's back from the server.
      setCommentText('');
      setMentionedUserIds([]);
      setReplyingTo(null);
      photos.clear();
      Keyboard.dismiss();
      setAwaitingPost(before);
    } catch {
      Alert.alert('Error', 'Could not post comment.');
      // Keeps the composer open with the words still in it.
      return false;
    }
  };

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Animated.View
        style={[StyleSheet.absoluteFill, { opacity: overlayOpacity }]}
        pointerEvents="none"
      >
        <BlurView tint="dark" intensity={28} style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: PANE_SCRIM }]} />
      </Animated.View>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <KeyboardAvoidingView style={[styles.stack, { paddingTop: topGap }]} pointerEvents="box-none">
        {/* The sheet's own colour under its foot, shown only while the opening
            overshoots — so the screen doesn't show through below a sheet that
            has risen a little past its place. */}
        <Animated.View
          pointerEvents="none"
          style={[styles.overshootFill, { opacity: slideY.interpolate({ inputRange: [-1, 0, 1], outputRange: [1, 1, 0], extrapolate: 'clamp' }) }]}
        />
        <Animated.View
          style={[
            styles.sheet,
            {
              backgroundColor: SHEET_BG,
              transform: [{ translateY: slideY }],
            },
          ]}
        >
          {/* Header */}
          <View style={[styles.header, { backgroundColor: SHEET_BG }]}>
            <Text style={[styles.headerTitle, { color: COLOR_WHITE }]}>Comments</Text>
            <TouchableOpacity onPress={onClose} hitSlop={8}>
              <X size={22} color="rgba(255,255,255,0.7)" />
            </TouchableOpacity>
          </View>

          {/* Comments list */}
          {isFetching && comments.length === 0 ? (
            <ActivityIndicator size="large" color={c.primaryAlt} style={{ marginVertical: 40 }} />
          ) : (
            <FlatList
              ref={listRef}
              data={rows}
              // Rows vary in height, so a far jump lands short first; this
              // finishes it once the rows on the way are laid out.
              onScrollToIndexFailed={({ index, averageItemLength }) => {
                listRef.current?.scrollToOffset({ offset: index * averageItemLength, animated: false });
                setTimeout(() => listRef.current?.scrollToIndex({ index, viewPosition: 0.5, animated: true }), 100);
              }}
              keyExtractor={(item: any) => item.comment.internal_id ?? item.comment._id}
              style={{ flex: 1 }}
              contentContainerStyle={styles.list}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }: { item: CommentRowItem }) => (
                <CommentRow
                  comment={item.comment}
                  currentUserId={userInfo?.user_id}
                  isReply={item.isReply}
                  isThreadStart={item.isThreadStart}
                  isThreadEnd={item.isThreadEnd}
                  threadId={item.threadId}
                  onOpenUser={(userId, origin) => setUserSummary({ userId, origin })}
                  onReply={(commentId, username) => {
                    setReplyingTo({ commentId, username });
                    setCommentText(`@${username} `);
                    composerRef.current?.open();
                  }}
                  // Opening the sheet to delete one comment and being left
                  // staring at the thread with a gap in it is a second step
                  // you'd take anyway. The post underneath keeps its count in
                  // step through the mutation's invalidation, so there's
                  // nothing behind here that needs the sheet to stay up.
                  onDeleted={onClose}
                />
              )}
              ListEmptyComponent={
                <Text style={[styles.empty, { color: c.grey }]}>No comments yet. Be first!</Text>
              }
            />
          )}

          {/* Composer, on the keyboard while typing — the sheet shrinks to
              put it there (see topGap). */}
          <Composer
            ref={composerRef}
            value={commentText}
            onChangeText={(text, ids) => { setCommentText(text); setMentionedUserIds(ids); }}
            placeholder={replyingTo ? `Reply to @${replyingTo.username}...` : 'Write a comment...'}
            photos={photos}
            onSend={handleSubmit}
            sending={submitting}
            mentions
            sendLabel="Post"
            tone={{ surface: SHEET_BG, field: SHEET_BG, border: COLOR_GRAY_42, text: COLOR_GRAY_236 }}
            barStyle={{ paddingHorizontal: 4, paddingTop: 4 }}
            bottomInset={Math.max(insets.bottom, 12)}
            banner={replyingTo ? (
              <View style={[styles.replyBanner, { backgroundColor: SURFACE_MID, borderBottomColor: COLOR_BLACK }]}>
                <Text style={[styles.replyText, { color: 'rgba(255,255,255,0.7)' }]}>
                  Replying to <Text style={{ fontWeight: '700', color: COLOR_WHITE }}>@{replyingTo.username}</Text>
                </Text>
                <TouchableOpacity
                  onPress={() => { setReplyingTo(null); setCommentText(''); }}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Stop replying"
                >
                  <X size={14} color="rgba(255,255,255,0.7)" />
                </TouchableOpacity>
              </View>
            ) : null}
          />

          {/* Inside the sheet's own tree, so it presents over it rather than
              needing the sheet closed first. */}
          <UserSummaryModal
            userId={userSummary?.userId ?? null}
            origin={userSummary?.origin}
            onClose={() => setUserSummary(null)}
          />
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  // Comments are a place you settle into, not a peek — it opens near
  // full-height rather than growing into it as the thread gets long.
  stack:       { flex: 1, justifyContent: 'flex-end' },
  overshootFill: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 80, backgroundColor: SHEET_BG },
  sheet:       { flex: 1, borderTopLeftRadius: SHEET_RADIUS, borderTopRightRadius: SHEET_RADIUS, overflow: 'hidden' },
  // No rules against the list: header, comments and composer are one surface,
  // and a line across it made them read as separate panels again.
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14 },
  headerTitle: { fontSize: 17, fontFamily: FONT_INTER.bold },
  list:        { paddingTop: 4, paddingBottom: 16 },
  empty:       { textAlign: 'center', padding: 32, fontSize: 14 },
  replyBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 7, borderBottomWidth: 1 },
  replyText:   { fontSize: 13 },
});
