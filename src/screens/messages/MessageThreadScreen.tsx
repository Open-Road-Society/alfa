import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { withAlpha } from '../../theme/colors';
import { usePalette } from 'gandini';
import { StackActions } from '@react-navigation/native';
import {
  View, StyleSheet, FlatList, useWindowDimensions, TouchableOpacity, Alert,
} from 'react-native';
import { MoreHorizontal } from 'lucide-react-native';
import {
  useGetMessageThreadQuery,
  useSendMessageMutation,
  useMarkMessageReadMutation,
  useGetUserByIdQuery,
  useGetMessagesQuery,
  useDeleteMessageThreadMutation,
  type SendMessageArgs,
} from '../../api/apiService';
import { useAppSelector } from '../../store/store';
import UserByline from '../../components/members/UserByline';
import { isProUser } from '../../components/ui/ProAvatar';
import Spinner from '../../components/ui/Spinner';
import SummaryModal, { useSummaryPanel } from '../../components/ui/SummaryModal';
import { useScrollToNewestOnType } from '../../hooks/useScrollToNewestOnType';
import ThreadBubble from '../../components/messages/ThreadBubble';
import Composer from '../../components/social/Composer';
import { useComposerPhotos, appendPhotosTo } from '../../hooks/useComposerPhotos';
import { CONFIG, COLOR_BLACK, COLOR_WHITE } from '../../constants/config';
import { useColors } from '../../hooks/useColors';
import { useIsAppActive } from '../../hooks/useIsAppActive';
import type { AppScreenProps } from '../../navigation/types';
import { useRefreshControl } from '../../hooks/useRefreshControl';
import { FONT_INTER } from '../../constants/fonts'

/** The server's ceiling for photos on one message — see uploadMessageGallery. */
const MAX_PHOTOS = 4;
/**
 * The conversation's height, as a share of the screen. A summary sizes to its
 * contents; a chat has to be a set height so its own list scrolls (and opens on
 * the newest message) with the reply bar fixed under it.
 */
const THREAD_HEIGHT_RATIO = 0.68;

export default function MessageThreadScreen({ route, navigation }: AppScreenProps<'MessageThread'>) {
  const { threadId, recipientId: routeRecipientId, subject } = route.params;
  const colors = useColors();
  const p = usePalette();
  const { userInfo } = useAppSelector((s) => s.auth);
  const myId = userInfo?.user_id ?? '';

  const [body, setBody] = useState('');
  /** The reply bar's height — it floats over the list's foot, which is padded by it. */
  const [footH, setFootH] = useState(0);
  const photos = useComposerPhotos(MAX_PHOTOS);
  const listRef = useRef<FlatList>(null);

  // An open thread polls so replies land without reopening the app. A push
  // arriving invalidates the cache too (see RootNavigator), which is the fast
  // path — this is the fallback for when notifications are declined or dropped.
  const appActive = useIsAppActive();
  const { data: messages = [], isLoading, refetch } = useGetMessageThreadQuery(threadId, {
    pollingInterval: appActive ? CONFIG.THREAD_POLL_INTERVAL : 0,
  });
  const refreshControl = useRefreshControl(refetch);
  const [sendMessage, { isLoading: sending }] = useSendMessageMutation();
  const [markRead] = useMarkMessageReadMutation();

  // Coming back from the background, catch up immediately rather than waiting
  // out a poll interval. The ref keeps this from firing on the initial mount,
  // where it would only duplicate the query's own first fetch.
  const wasActive = useRef(appActive);
  useEffect(() => {
    if (appActive && !wasActive.current) refetch();
    wasActive.current = appActive;
  }, [appActive, refetch]);

  // Mark their unread messages read — each one once. Every mark invalidates
  // the whole Message cache, which refetches this thread; the refetch can
  // still say "unread" while the marks are in flight, and re-marking on that
  // fed itself — a storm of requests and refetches that slowed the app until
  // it fell over.
  const marked = useRef(new Set<string>());
  useEffect(() => {
    messages.forEach((m) => {
      if (!m.read && m.sender_id !== myId && !marked.current.has(m.internal_id)) {
        marked.current.add(m.internal_id);
        markRead(m.internal_id);
      }
    });
  }, [messages, myId, markRead]);

  // Derive the other participant's ID from messages if not provided in route
  const recipientId = routeRecipientId ?? messages.find((m) => m.sender_id !== myId)?.sender_id;

  // Fetch other user's profile to get their avatar (thread messages may not populate sender.gallery)
  const populatedSender = messages.find((m) => m.sender_id !== myId)?.sender;
  const { data: fetchedOtherUser } = useGetUserByIdQuery(recipientId ?? '', {
    skip: !recipientId || !!populatedSender?.gallery?.length,
  });
  const otherUser = populatedSender ?? fetchedOtherUser;

  // The panel owns its visibility so it can animate out before the route unmounts.
  const [visible, setVisible] = useState(true);
  const { height: screenH } = useWindowDimensions();
  const otherIsPro = isProUser(otherUser as { accountType?: string } | undefined);
  const pendingNav = useRef<(() => void) | null>(null);

  // Once: the panel's close can report more than once (a re-close, a
  // remount), and a second goBack — or one with nothing behind the thread,
  // when it was opened straight from a link — is an unhandled GO_BACK.
  const left = useRef(false);
  const handleDismissed = () => {
    const go = pendingNav.current;
    pendingNav.current = null;
    if (!left.current) {
      left.current = true;
      if (go) {
        // Going to their profile: close all of Messages — the thread and the
        // inbox under it — back to the app, and open the profile as a screen
        // of its own. Just going back left the inbox up, and the profile
        // opened over it, inside the Messages sheet.
        navigation.dispatch(StackActions.popToTop());
        go();
        return;
      }
      if (navigation.canGoBack()) navigation.goBack();
    }
    go?.();
  };

  // Header shows who you're talking to — their avatar and handle — rather than
  // the thread's subject line.
  // Deleting the conversation — the inbox's long-press menu, here too: all of
  // your history with them (every thread, as the inbox collapses them), then
  // the thread closes. The inbox's list is already cached; same arguments.
  const { data: inbox } = useGetMessagesQuery({ limit: 50 });
  const [deleteThread] = useDeleteMessageThreadMutation();
  const deleteConversation = () => {
    const ids = new Set<string>([threadId]);
    (inbox?.entries ?? []).forEach((m) => {
      if (m.sender_id === recipientId || m.recipient_id === recipientId) ids.add(m.thread_id);
    });
    ids.forEach((id) => deleteThread(id));
    setVisible(false);
  };
  const name = otherUser?.username ?? 'them';
  const openMenu = () => Alert.alert(otherUser?.username ?? 'Conversation', undefined, [
    {
      text: 'Delete conversation',
      style: 'destructive',
      onPress: () => Alert.alert(
        'Delete conversation?',
        `Your whole history with ${name} will be removed. This cannot be undone.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: deleteConversation },
        ],
      ),
    },
    { text: 'Cancel', style: 'cancel' },
  ]);

  const headerContent = (
    <View style={styles.headerRow}>
    <UserByline
      user={otherUser}
      size={44}
      edge={false}
      fallback=""
      gap={8}
      pro={otherIsPro}
      color={p.ink}
      nameStyle={styles.headerTitleText}
      style={styles.header}
      disabled={!otherUser?.user_id}
      onPress={() => {
        // Close first: pushing while the RN Modal is mounted would render the
        // profile behind it.
        pendingNav.current = () =>
          (navigation as any).navigate('UserDetail', {
            userId: otherUser!.user_id,
            username: otherUser!.username,
          });
        setVisible(false);
      }}
    />
      {/* Options — just left of the panel's close button. */}
      <TouchableOpacity
        onPress={openMenu}
        style={styles.more}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={`Options for conversation with ${name}`}
      >
        <MoreHorizontal size={20} color={p.ink} />
      </TouchableOpacity>
    </View>
  );

  // Sort oldest first for display. Kept between renders: typing a reply
  // renders this screen on every letter.
  const sorted = useMemo(() => [...messages].sort(
    (a, b) => new Date(a.created_at ?? 0).getTime() - new Date(b.created_at ?? 0).getTime(),
  ), [messages]);

  // Only the newest message from each side carries a timestamp. Stamping every
  // bubble turns a quick back-and-forth into a column of "about 15 hours ago";
  // these two are the ones that answer when each of you last wrote.
  const stampedIds = new Set<string>();
  let haveMine = false;
  let haveTheirs = false;
  for (let i = sorted.length - 1; i >= 0 && !(haveMine && haveTheirs); i--) {
    const mine = sorted[i].sender_id === myId;
    if (mine && !haveMine) { stampedIds.add(sorted[i].internal_id); haveMine = true; }
    if (!mine && !haveTheirs) { stampedIds.add(sorted[i].internal_id); haveTheirs = true; }
  }

  // The first message's internal_id is used as parent_message_id to link replies to the thread
  const parentMessageId = sorted[0]?.internal_id ?? threadId;

  const handleSend = useCallback(async () => {
    const trimmed = body.trim();
    const sentPhotos = photos.photos;
    if ((!trimmed && sentPhotos.length === 0) || !recipientId) return false;
    setBody('');
    photos.clear();
    try {
      const fields: SendMessageArgs = {
        recipient_id: recipientId,
        // The route param is optional — a thread reached from anywhere but the
        // inbox list arrives without it — so fall back to the thread's own
        // first message, which is where the subject lives. The server derives
        // it from the parent too; this just stops us sending nothing.
        subject: subject ?? sorted[0]?.subject ?? '',
        body: trimmed,
        parent_message_id: parentMessageId,
      };
      // Multipart only when there's a file — see sendMessage.
      let payload: SendMessageArgs | FormData = fields;
      if (sentPhotos.length > 0) {
        const fd = new FormData();
        (Object.keys(fields) as (keyof SendMessageArgs)[]).forEach((key) => {
          const v = fields[key];
          if (v != null) fd.append(key, v);
        });
        appendPhotosTo(fd, sentPhotos);
        payload = fd;
      }
      await sendMessage(payload).unwrap();
      refetch();
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 150);
    } catch {
      // Give the message back rather than losing what they typed.
      setBody(trimmed);
      photos.restore(sentPhotos);
      return false;
    }
  }, [body, photos, recipientId, sendMessage, subject, sorted, parentMessageId, refetch]);

  return (
    // The global summary panel, as every other "about this" view is: who
    // you're talking to pinned at its head, the conversation under it at a set
    // height with its own scroll, and the reply bar at its foot. The route
    // stays (transparent, un-animated) so the thread can still be navigated
    // to; the panel runs its own open and close.
    <SummaryModal
      visible={visible}
      onClose={() => setVisible(false)}
      onClosed={handleDismissed}
      header={headerContent}
    >
      <View style={[styles.thread, { height: Math.round(screenH * THREAD_HEIGHT_RATIO) }]}>
      {isLoading ? <Spinner /> : (
      <>
      <FlatList
        // Inside the panel's own scroller: this one does the scrolling.
        nestedScrollEnabled
        refreshControl={refreshControl}
        ref={listRef}
        data={sorted}
        keyExtractor={(item) => item.internal_id}
        renderItem={({ item }) => (
          <ThreadBubble
            body={item.body}
            gallery={item.gallery}
            createdAt={item.created_at}
            isMe={item.sender_id === myId}
            sender={item.sender ?? otherUser}
            showTime={stampedIds.has(item.internal_id)}
          />
        )}
        // Runs to the bottom, under the reply bar — padded by its height so the newest message clears it.
        contentContainerStyle={[styles.list, { paddingBottom: 12 + footH }]}
        showsVerticalScrollIndicator={false}
        // A thread opens on its newest message, and stays there as messages
        // arrive or the keyboard resizes the list out from under it.
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        onLayout={() => listRef.current?.scrollToEnd({ animated: false })}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      />

      {/* Reply bar. The panel rises for the keyboard, so the bar needs no
          keyboard handling of its own; the list stays on the newest message
          (its onLayout). On the panel's ground rather than a card of its own. */}
      <View style={[styles.foot, { backgroundColor: p.name === 'dark' ? FOOT_DARK : withAlpha(p.raised, 0.8) }]} onLayout={(e) => setFootH(e.nativeEvent.layout.height)}>
      <ThreadFoot listRef={listRef}>{(onOpenChange) => (
      <Composer
        value={body}
        onChangeText={setBody}
        onOpenChange={onOpenChange}
        placeholder="Message..."
        photos={photos}
        onSend={handleSend}
        sending={sending}
        sendLabel="Send"
        sendIcon
        maxLength={2000}
        // Almost-black field; a white send button with a black arrow. No rule over the bar.
        // On the light theme: a sunk field, and the button in ink with a pale arrow.
        tone={{
          surface: 'transparent',
          field: p.name === 'dark' ? '#0C0C0C' : p.sunk,
          border: p.name === 'dark' ? '#2A2A2A' : p.line,
          text: colors.fg, accent: p.ink, onAccent: p.sunk,
        }}
      />
      )}</ThreadFoot>
      </View>
      </>
      )}
      </View>
    </SummaryModal>
  );
}

/**
 * The reply bar's focus handler: the conversation to its newest message, and
 * the panel to its foot (which the bar is on), as you start typing. Its own
 * component so it's inside the panel, where useSummaryPanel finds it.
 */
function ThreadFoot({ listRef, children }: {
  listRef: React.RefObject<FlatList | null>;
  children: (onOpenChange: (isOpen: boolean) => void) => React.ReactNode;
}) {
  const panel = useSummaryPanel();
  const toEnd = useCallback(() => {
    listRef.current?.scrollToEnd({ animated: true });
    panel?.scrollToEnd();
  }, [listRef, panel]);
  return <>{children(useScrollToNewestOnType(toEnd))}</>;
}

/** The reply bar's ground on the dark theme: the pane's grey at 80%. */
const FOOT_DARK = 'rgba(22,22,22,0.8)';

const styles = StyleSheet.create({
  // The conversation's box — its height set at render (THREAD_HEIGHT_RATIO).
  thread:   { width: '100%' },
  list:     { paddingHorizontal: 12, paddingTop: 12, flexGrow: 1 },
  // Over the conversation's foot, on the pane's grey at 80% — the messages show faintly under it.
  foot:     { position: 'absolute', left: 0, right: 0, bottom: 0 },

  // Clear of the panel's close button in the top-right corner — the "…" sits just left of it.
  headerRow: { flexDirection: 'row', alignItems: 'center', paddingRight: 52 },
  header:   { flex: 1, paddingTop: 16, paddingBottom: 10, paddingLeft: 16, paddingRight: 8 },
  more:     { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  headerTitleText: { fontSize: 16, fontFamily: FONT_INTER.bold, maxWidth: 180 },
});
