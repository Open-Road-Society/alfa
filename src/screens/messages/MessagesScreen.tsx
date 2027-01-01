import React, { useCallback } from 'react';
import { withAlpha } from '../../theme/colors';
import { usePalette } from 'gandini';
import {
  View, StyleSheet, FlatList, TouchableOpacity, Alert,
} from 'react-native';
import RefreshControl from '../../components/ui/RefreshControl';
import { Text } from '../../theme/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { formatDistanceToNow } from 'date-fns';
import { Plus } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  useGetMessagesQuery,
  useDeleteMessageThreadMutation,
  useGetUserByIdQuery,
  useMarkMessageReadMutation,
} from '../../api/apiService';
import { useAppSelector } from '../../store/store';
import Avatar from '../../components/ui/Avatar';
import Spinner from '../../components/ui/Spinner';
import EmptyState from '../../components/ui/EmptyState';
import { colors } from '../../constants/colors';
import { CONFIG, COMMON_RADIUS, COLOR_BLACK, COLOR_WHITE, COLOR_ON_ALERT } from '../../constants/config';
import { useColors } from '../../hooks/useColors';
import { useIsAppActive } from '../../hooks/useIsAppActive';
import type { AppStackParamList } from '../../navigation/types';
import type { Message } from '../../types/api';
import { ss } from '../../styles/shared';
import { FONT_INTER } from '../../constants/fonts';
import { useCountBadge } from '../../hooks/useCountBadge';

type NavProp = NativeStackNavigationProp<AppStackParamList>;

type ConversationSummary = {
  otherUserId: string;
  allThreadIds: string[];
  /**
   * Newest message either way round — what the row previews and timestamps,
   * and the thread that opens when you tap it.
   */
  lastMessage: Message;
  hasUnread: boolean;
  unreadFromOtherIds: string[];
};

function ConversationRow({
  summary,
  myUserId,
  onPress,
  onDelete,
}: {
  summary: ConversationSummary;
  myUserId: string;
  onPress: () => void;
  onDelete: () => void;
}) {
  const badge = useCountBadge();
  const colors = useColors();
  const { lastMessage, hasUnread, unreadFromOtherIds } = summary;

  const lastIsMine = lastMessage.sender_id === myUserId;
  const otherId = summary.otherUserId;
  const populated = lastIsMine ? lastMessage.recipient : lastMessage.sender;
  const { data: fetched } = useGetUserByIdQuery(otherId, { skip: !otherId || !!populated });
  const other = populated ?? fetched;
  const name = other?.username || 'Unknown';

  // Timestamp and preview both describe the newest message, so they agree —
  // showing "4 months ago" beside a line someone sent you last week doesn't.
  const timeAgo = lastMessage.created_at
    ? formatDistanceToNow(new Date(lastMessage.created_at), { addSuffix: true })
    : '';
  const unreadCount = unreadFromOtherIds.length;
  // The server supplies `preview` for a row — the text, or "📷 Photo" when
  // there is none — and the fallback here covers a row from before it did.
  const preview = lastMessage.preview
    ?? (lastMessage.body || (lastMessage.gallery?.length ? '📷 Photo' : ''));

  // Two steps: the menu names what you're acting on, the confirm covers the
  // fact that a mis-tap here isn't recoverable.
  const openMenu = () => {
    Alert.alert(name, undefined, [
      {
        text: 'Delete conversation',
        style: 'destructive',
        onPress: () => Alert.alert(
          'Delete conversation?',
          `Your whole history with ${name} will be removed. This cannot be undone.`,
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: onDelete },
          ],
        ),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  return (
    <TouchableOpacity
      style={[styles.row, { backgroundColor: colors.card }]}
      onPress={onPress}
      // The "…" is gone; deleting is a long press on the row.
      onLongPress={openMenu}
      delayLongPress={350}
      activeOpacity={0.8}
      accessibilityHint="Long press for options"
    >
      {/* Square, flush with the row's left edge (the row's corners round it
          there); its right corners rounded to match. No ring. */}
      <View style={styles.face}>
        <Avatar user={other} size={ROW_FACE} radius={0} edge={false} />
      </View>
      {hasUnread && <View style={[styles.unreadBar, { backgroundColor: colors.primaryAlt }]} />}
      <View style={styles.rowContent}>
        <View style={styles.rowHeader}>
          <Text style={[styles.name, { color: colors.fg }, hasUnread && styles.nameBold]} numberOfLines={1}>
            {name}
          </Text>
          <Text style={[styles.time, { color: colors.grey }]}>{timeAgo}</Text>
        </View>
        {/* Subject dropped: it duplicates the preview more often than it adds
            anything, and a row reads faster as handle + last line. */}
        <Text
          style={[
            styles.preview,
            { color: hasUnread && !lastIsMine ? colors.fg : colors.grey },
            hasUnread && !lastIsMine && styles.previewBold,
          ]}
          numberOfLines={1}
        >
          {lastIsMine ? `You: ${preview}` : preview}
        </Text>
      </View>
      {hasUnread && (
        <View
          style={[styles.unreadBadge, { backgroundColor: badge.bg }]}
          accessibilityLabel={`${unreadCount} unread`}
        >
          <Text style={[styles.unreadBadgeText, { color: badge.fg }]}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

export default function MessagesScreen() {
  const navigation = useNavigation<NavProp>();
  const { userInfo } = useAppSelector((s) => s.auth);
  const myId = userInfo?.user_id ?? '';

  // The inbox refreshes on its own so a new conversation appears without
  // reopening the app — slower than an open thread, since this only needs to be
  // roughly current rather than conversational.
  const appActive = useIsAppActive();
  const { data, isLoading, refetch } = useGetMessagesQuery({ limit: 50 }, {
    pollingInterval: appActive ? CONFIG.MESSAGE_POLL_INTERVAL : 0,
  });
  const [deleteThread] = useDeleteMessageThreadMutation();
  const [markRead] = useMarkMessageReadMutation();

  // Refetch when returning from a thread so read status is always current
  useFocusEffect(useCallback(() => { refetch(); }, [refetch]));

  const messages = data?.entries ?? [];

  // Build one summary per other-user (collapses multiple threads with the same person)
  const conversations = React.useMemo<ConversationSummary[]>(() => {
    // Group all messages by the other person's user_id (API returns newest-first)
    const byUser = new Map<string, Message[]>();
    for (const m of messages) {
      const otherId = m.sender_id === myId ? m.recipient_id : m.sender_id;
      const arr = byUser.get(otherId) ?? [];
      arr.push(m);
      byUser.set(otherId, arr);
    }

    const summaries = Array.from(byUser.entries())
      .map(([otherId, userMsgs]) => {
        // Sorted explicitly rather than trusting the API's newest-first order,
        // since this collapses several threads into one conversation and their
        // messages interleave.
        const newestFirst = [...userMsgs].sort(
          (a, b) => new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime(),
        );
        const unreadFromOther = userMsgs.filter((m) => m.sender_id !== myId && !m.read);
        const allThreadIds = [...new Set(userMsgs.map((m) => m.thread_id))];
        return {
          otherUserId: otherId,
          allThreadIds,
          lastMessage: newestFirst[0],
          hasUnread: unreadFromOther.length > 0,
          unreadFromOtherIds: unreadFromOther.map((m) => m.internal_id),
        };
      });

    /**
     * Unread conversations first, then most recently active.
     *
     * Unread floats to the top so nothing waiting on you sits below something
     * you've already dealt with. Within each half the order is by recency, and
     * opening a conversation marks it read — so it drops back into the read
     * half exactly where its newest message puts it, and over time the whole
     * list settles into plain most-recent-first.
     *
     * The order used to be whatever order the rows came out of `messages` in —
     * each conversation landing where its first-seen message happened to sit —
     * which is only "newest first" for as long as the endpoint returns messages
     * in that order. It doesn't reliably, and the effect is the one that gets
     * noticed: a reply arrives and the thread stays wherever it was, so the new
     * message is somewhere down the list rather than at the top.
     *
     * Sorted on `lastMessage`, which is already the newest message across every
     * thread with that person — the same value the row prints as the preview,
     * so the list's order and what each row says can't disagree.
     */
    return summaries.sort(
      (a, b) =>
        Number(b.hasUnread) - Number(a.hasUnread) ||
        new Date(b.lastMessage.created_at ?? 0).getTime() -
        new Date(a.lastMessage.created_at ?? 0).getTime(),
    );
  }, [messages, myId]);

  const handlePress = useCallback((summary: ConversationSummary) => {
    summary.unreadFromOtherIds.forEach((id) => markRead(id));
    // The newest thread is the one that opens — it's the one the row previews.
    const { lastMessage: msg } = summary;
    navigation.navigate('MessageThread', {
      threadId: msg.thread_id,
      recipientId: summary.otherUserId,
      subject: msg.subject,
    });
  }, [navigation, markRead]);

  const handleDelete = useCallback((summary: ConversationSummary) => {
    summary.allThreadIds.forEach((tid) => deleteThread(tid));
  }, [deleteThread]);

  const p = usePalette();
  if (isLoading) return <Spinner fullScreen />;

  return (
    // The standard pane's look: its grey, and a grabber where the header was —
    // tap it (or swipe the sheet down) to close.
    <SafeAreaView style={[ss.fill, { backgroundColor: p.page }]} edges={['bottom']}>
      <TouchableOpacity
        style={styles.grabberHit}
        onPress={() => navigation.goBack()}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel="Close messages"
      >
        <View style={[styles.grabber, { backgroundColor: withAlpha(p.ink, 0.5) }]} />
      </TouchableOpacity>
      <FlatList
        data={conversations}
        keyExtractor={(item) => item.otherUserId}
        renderItem={({ item }) => (
          <ConversationRow
            summary={item}
            myUserId={myId}
            onPress={() => handlePress(item)}
            onDelete={() => handleDelete(item)}
          />
        )}
        ListEmptyComponent={
          <EmptyState title="No messages" message="Start a conversation." />
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={false} onRefresh={refetch} />}
      />

      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('ComposeMessage', {})}
      >
        <Plus size={24} color={COLOR_WHITE} />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

/** A row's photo — square, the row's full height. */
const ROW_FACE = 64;
const ROW_RADIUS = 14;

const styles = StyleSheet.create({
  // SharedModal's grabber: 44×5 at half white, in a strip easy to hit.
  grabberHit:  { alignItems: 'center', paddingTop: 10, paddingBottom: 6 },
  grabber:     { width: 44, height: 5, borderRadius: 2.5 },
  list:        { flexGrow: 1, paddingTop: 8, paddingBottom: 80 },
  // Each conversation is its own card, set apart by the gap between them —
  // no border.
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    height: ROW_FACE, paddingRight: 14,
    marginHorizontal: 12, marginBottom: 10,
    borderRadius: ROW_RADIUS,
    overflow: 'hidden',
  },
  face: {
    width: ROW_FACE, height: ROW_FACE, overflow: 'hidden',
    borderTopRightRadius: ROW_RADIUS, borderBottomRightRadius: ROW_RADIUS,
  },
  rowContent:  { flex: 1, minWidth: 0 },
  rowHeader:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name:        { flex: 1, fontSize: 15, fontFamily: FONT_INTER.semibold },
  nameBold:    { fontWeight: '800' },
  time:        { fontSize: 10, marginLeft: 8 },
  preview:     { fontSize: 13, marginTop: 2 },
  previewBold: { fontWeight: '600' },
  // Full-height stripe rather than a dot: it doesn't need to know how tall the
  // card grew, and it reads at a glance down a list of them.
  unreadBar:   { position: 'absolute', left: 0, top: 0, bottom: 0, width: 3 },
  unreadBadge: {
    minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6,
    alignItems: 'center', justifyContent: 'center',
  },
  unreadBadgeText: { color: COLOR_ON_ALERT, fontSize: 11, fontFamily: FONT_INTER.extrabold },
  fab: {
    position: 'absolute', bottom: 24, right: 20,
    width: 56, height: 56, borderRadius: COMMON_RADIUS,
    backgroundColor: colors.primaryAlt,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: COLOR_BLACK, shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2, shadowRadius: 6, elevation: 6,
  },
});
