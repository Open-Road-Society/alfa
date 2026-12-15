import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, StyleSheet, FlatList, TouchableOpacity, Alert, ActivityIndicator,
} from 'react-native';
import { Text } from '../../theme/Text';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { formatDistanceToNow } from 'date-fns';
import * as Haptics from 'expo-haptics';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import { Trash2, Check, X, Archive } from 'lucide-react-native';
import SteeringWheel from '../ui/SteeringWheel';
import { useBrandColor, contrastText } from '../../hooks/useBrandColor';
import {
  useGetNotificationsQuery,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
  useDeleteReadNotificationsMutation,
  useDeleteNotificationMutation,
  useApproveGroupMemberMutation,
  useRejectGroupMemberMutation,
  useAcceptGroupInviteMutation,
  useAcceptCarTransferMutation,
  useDeclineCarTransferMutation,
  useDeclineGroupInviteMutation,
} from '../../api/apiService';
import Avatar from '../ui/Avatar';
import Spinner from '../ui/Spinner';
import EmptyState from '../ui/EmptyState';
import { colors } from '../../constants/colors';
import { useColors } from '../../hooks/useColors';
import PanelTabs from '../ui/PanelTabs';
import { useRefreshControl } from '../../hooks/useRefreshControl';
import { notificationTarget } from '../../utils/notificationTarget';
import { stripHtml } from '../../utils/text';
import { stripMentionTokens } from '../../utils/mentions';
import type { Notification } from '../../types/api';
import type { AppStackParamList } from '../../navigation/types';
import { ss } from '../../styles/shared';
import {
  COMMON_RADIUS,
  COLOR_BLACK,
  COLOR_SUCCESS,
  COLOR_WHITE,
} from '../../constants/config';
import { makeStyles } from 'gandini';
import { FONT_INTER } from '../../constants/fonts';
import PanelEmpty from '../ui/PanelEmpty';

type NavProp = NativeStackNavigationProp<AppStackParamList>;

// Map a notification's referenced content to a navigation target. The mapping
// itself lives in utils/notificationTarget so a tapped push lands in the same
// place as a tapped row.
const targetForNotification = (n: Notification) => notificationTarget({
  type: n.type,
  content_type: n.content_type,
  content_id: n.content_id,
  senderUserId: n.sender?.user_id,
  metadata: n.metadata,
});

/**
 * A pending decision on a row, and what the two answers are called.
 *
 * Join requests and invitations are the same interaction pointing in opposite
 * directions — someone asks, you answer, the row settles into a record of what
 * you chose. Only the wording and the endpoints differ, so they share
 * everything else.
 */
type Resolution = 'approved' | 'denied' | 'accepted' | 'declined';

interface DecisionCopy {
  yes: string;
  no: string;
  yesResolution: Resolution;
  noResolution: Resolution;
  settled: Record<string, string>;
}

/** How many notifications show at first, and how many each "more" adds. */
const NOTIFICATIONS_PAGE = 5;

/**
 * A row that is still asking something — a join request, an invitation, a
 * car transfer — with no answer recorded yet. Seeing one of these isn't
 * dealing with it, so it is never marked read by being looked at; answering
 * it is what archives it.
 */
const awaitingDecision = (n: Notification): boolean =>
  (n.type === 'group_join_request' || n.type === 'group_invitation' || n.type === 'car_transfer')
  && !n.metadata?.resolution;

const JOIN_REQUEST: DecisionCopy = {
  yes: 'Approve', no: 'Deny',
  yesResolution: 'approved', noResolution: 'denied',
  settled: { approved: 'Request approved', denied: 'Request denied' },
};

const INVITATION: DecisionCopy = {
  yes: 'Join', no: 'Decline',
  yesResolution: 'accepted', noResolution: 'declined',
  settled: { accepted: 'Invitation accepted', declined: 'Invitation declined' },
};

const CAR_TRANSFER: DecisionCopy = {
  yes: 'Accept', no: 'Decline',
  yesResolution: 'accepted', noResolution: 'declined',
  settled: {
    accepted: 'Car accepted',
    declined: 'Transfer declined',
    // The owner can call the offer off from their end — see declineCarTransfer.
    cancelled: 'Transfer cancelled',
  },
};

/** The group and member a join request refers to, or a failure the admin can read. */
const joinRequestIds = (n: Notification) => {
  const groupId = n.content_id;
  const userId = n.sender?.user_id;
  if (!groupId || !userId) {
    throw new Error("This request doesn't say which group or member it's for, so it can't be handled from here.");
  }
  return { groupId, userId };
};

/** The car a transfer offer is for, or a failure the member can read. */
const transferCarId = (n: Notification) => {
  const carId = n.content_id ?? (n.metadata?.car_id as string | undefined);
  if (!carId) {
    throw new Error("This transfer doesn't say which car it's for, so it can't be answered from here.");
  }
  return carId;
};

/** The group an invitation is for, or a failure the member can read. */
const invitationGroupId = (n: Notification) => {
  const groupId = n.content_id ?? (n.metadata?.group_id as string | undefined);
  if (!groupId) {
    throw new Error("This invitation doesn't say which group it's for, so it can't be answered from here.");
  }
  return groupId;
};

function NotificationRow({
  notification,
  onRead,
  onArchive,
  onDelete,
  onApprove,
  onDeny,
  onMessageAdmin,
}: {
  notification: Notification;
  onRead: () => void;
  /** Only passed where the row can be archived — an unread one with no decision waiting. */
  onArchive?: () => void;
  onDelete: () => void;
  onApprove: () => Promise<void>;
  onDeny: () => Promise<void>;
  /** Only passed for a refused join request that says who refused it. */
  onMessageAdmin?: () => void;
}) {
  const decision =
    notification.type === 'group_join_request' ? JOIN_REQUEST
    : notification.type === 'group_invitation' ? INVITATION
    : notification.type === 'car_transfer' ? CAR_TRANSFER
    : null;
  const colors = useColors();
  const t = useRowTheme();

  // Which button is mid-flight, and how the request ended up. The outcome is
  // held locally so the row settles the instant the call returns, but the
  // server's own stamp wins on a later launch — otherwise the buttons would
  // come back for a decision that's already been made.
  const [busy, setBusy] = useState<Resolution | null>(null);
  const [localResolution, setLocalResolution] = useState<Resolution | null>(null);
  const resolution = localResolution ?? notification.metadata?.resolution ?? null;

  const resolve = async (outcome: Resolution) => {
    if (busy || resolution) return;
    setBusy(outcome);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await (outcome === decision?.yesResolution ? onApprove() : onDeny());
      setLocalResolution(outcome);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err: any) {
      // Silence here was the old behaviour: a rejected call looked exactly like
      // a successful one, so a request that failed looked handled.
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(
        `Couldn't ${(outcome === decision?.yesResolution ? decision?.yes : decision?.no)?.toLowerCase() ?? 'do that'}`,
        err?.data?.error ?? err?.message ?? 'Something went wrong. Please try again.',
      );
    } finally {
      setBusy(null);
    }
  };

  const timeAgo = notification.createdAt
    ? formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })
    : '';

  const isUnread = !notification.read_status;
  const brand = useBrandColor();
  const username = notification.sender?.username ?? null;
  const senderName = username ? `@${username}` : null;
  // The server's line starts with the sender's name ("bucky737 liked your
  // post"); the row leads with @name already, so the second copy comes off.
  const message = username && notification.message?.toLowerCase().startsWith(username.toLowerCase())
    ? notification.message.slice(username.length).replace(/^[\s:,–—-]+/, '')
    : notification.message;
  // "liked your post: Caught a Ferrari" — the action, and the thing it was
  // done to, which the server joins with a colon. Drawn as two kinds of text
  // rather than one run, so who / what / which can be told apart at a glance.
  /**
   * From the app rather than a member — an announcement the server sends with
   * no sender ("generations are here"). The ORS mark where a face would be,
   * and the whole message: it's written to be read, not a "who did what" line
   * that two lines always hold.
   */
  const fromApp = !notification.sender && notification.type === 'system';
  /**
   * About something of Pro's — a new Pro video from someone you follow. The
   * Pro wheel, on a Pro-red disc, rides the face's corner so the row reads as
   * Pro's at a glance.
   */
  const isPro = notification.metadata?.pro === true || notification.content_type === 'provideo';
  const colon = message && !fromApp ? message.indexOf(': ') : -1;
  const action = colon > 0 ? message.slice(0, colon) : message;
  const subject = colon > 0 ? message.slice(colon + 2) : null;
  const commentPreview = notification.comment_preview
    ? stripMentionTokens(stripHtml(notification.comment_preview)).trim()
    : '';

  // Delete sits behind the card, a swipe left away — on the card itself it was
  // one more mark on every row, for the action taken least. It doesn't ask
  // first: what it destroys is a note saying something happened, not the
  // thing that happened.
  const renderDelete = () => (
    <View style={styles.swipeAction}>
      <TouchableOpacity
        style={styles.swipeDelete}
        onPress={onDelete}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel="Delete notification"
      >
        <Trash2 size={20} color={COLOR_WHITE} strokeWidth={2.2} />
      </TouchableOpacity>
    </View>
  );

  /**
   * Archive, from the other side: one swipe right archives it on release.
   * It used to take a long swipe — a short one only uncovered a button, so
   * archiving was a swipe and then a tap.
   */
  const [rowW, setRowW] = useState(0);
  const archived = useRef(false);
  const archive = () => {
    if (archived.current || !onArchive) return;
    archived.current = true;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onArchive();
  };
  const renderArchive = () => {
    return (
      <View style={styles.swipeArchiveSide}>
        {/* The blue runs on under the card, past the panel's own width, so
            a long swipe uncovers more of it rather than a gap. */}
        <View style={[styles.swipeArchiveRun, { width: Math.max(rowW - 8, 0) }]} pointerEvents="none" />
        <TouchableOpacity
          style={styles.swipeArchive}
          onPress={archive}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Archive notification"
        >
          <Archive size={20} color={COLOR_WHITE} strokeWidth={2.2} />
          <Text style={styles.swipeArchiveText}>Archive</Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <ReanimatedSwipeable
      containerStyle={styles.cardWrap}
      renderRightActions={renderDelete}
      renderLeftActions={onArchive ? renderArchive : undefined}
      onSwipeableWillOpen={(direction) => {
        if (direction === 'right') archive();
      }}
      friction={2}
      rightThreshold={40}
      leftThreshold={40}
      overshootRight={false}
      overshootLeft
    >
    <TouchableOpacity
      style={[styles.card, t.cardRead]}
      onLayout={(e) => setRowW(e.nativeEvent.layout.width)}
      onPress={onRead}
      activeOpacity={0.8}
    >
      {fromApp ? (
        <View style={[styles.appMark, { backgroundColor: brand }]}>
          <SteeringWheel size={20} color={contrastText(brand)} strokeWidth={2.4} />
        </View>
      ) : (
        <View>
          <Avatar
            user={notification.sender}
            size={38}
          />
          {isPro ? (
            <View style={[styles.proMark, t.proMark]} accessibilityLabel="Pro">
              <SteeringWheel size={11} color={COLOR_BLACK} strokeWidth={2.6} />
            </View>
          ) : null}
        </View>
      )}
      <View style={styles.rowContent}>
        <Text style={[styles.message, isUnread ? t.messageUnread : t.messageRead]} numberOfLines={fromApp ? undefined : 2}>
          {senderName ? <Text style={[styles.senderName, { color: colors.fg }]}>{senderName} </Text> : null}
          <Text style={styles.action}>{action}</Text>
        </Text>
        {subject ? (
          <Text style={[styles.subject, { color: isUnread ? colors.fg : t.subjectRead.color }]} numberOfLines={2}>
            {subject}
          </Text>
        ) : null}
        {/* A liked comment: what it said, quoted. */}
        {commentPreview ? (
          <Text style={[styles.commentPreview, t.commentPreview]} numberOfLines={2}>{commentPreview}</Text>
        ) : null}
        <Text style={[styles.time, t.time]}>{timeAgo}</Text>
        {decision && (resolution ? (
          // Settled: the row says what happened instead of offering the choice
          // again. Muted, because it's a record rather than something to press.
          <View style={styles.resolvedChip}>
            {resolution === decision.yesResolution
              ? <Check size={13} color={COLOR_SUCCESS} strokeWidth={3} />
              : <X size={13} color={colors.grey} strokeWidth={3} />}
            <Text style={[styles.resolvedText, {
              color: resolution === decision.yesResolution ? COLOR_SUCCESS : colors.grey,
            }]}>
              {decision.settled[resolution] ?? ''}
            </Text>
          </View>
        ) : (
          <View style={styles.joinReqActions}>
            <TouchableOpacity
              style={[styles.approveBtn, busy && styles.btnDisabled]}
              onPress={() => resolve(decision.yesResolution)}
              disabled={!!busy}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityState={{ disabled: !!busy, busy: busy === decision.yesResolution }}
            >
              {/* The label stays in place and turns invisible under the
                  spinner, so the button doesn't resize mid-press. */}
              <Text style={[styles.approveText, busy === decision.yesResolution && styles.labelHidden]}>
                {decision.yes}
              </Text>
              {busy === decision.yesResolution && (
                <ActivityIndicator size="small" color={COLOR_BLACK} style={StyleSheet.absoluteFill} />
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.denyBtn, t.denyBtn, busy && styles.btnDisabled]}
              onPress={() => resolve(decision.noResolution)}
              disabled={!!busy}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityState={{ disabled: !!busy, busy: busy === decision.noResolution }}
            >
              <Text style={[styles.denyText, t.denyText, busy === decision.noResolution && styles.labelHidden]}>
                {decision.no}
              </Text>
              {busy === decision.noResolution && (
                <ActivityIndicator size="small" color={t.denyText.color} style={StyleSheet.absoluteFill} />
              )}
            </TouchableOpacity>
          </View>
        ))}
        {/* A refusal has nothing to decide, but it usually leaves a question —
            why, or what would change the answer — and the admin is the one
            person who can say. Same button shape as the decisions above so the
            row reads as something you can act on, not just a record. */}
        {onMessageAdmin && (
          <View style={styles.joinReqActions}>
            <TouchableOpacity
              style={styles.approveBtn}
              onPress={onMessageAdmin}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Message the group admin"
            >
              <Text style={styles.approveText}>Message admin</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </TouchableOpacity>
    </ReanimatedSwipeable>
  );
}

/**
 * "Delete all", as a small button.
 *
 * Exported because it has two homes: the full-screen route puts it above the
 * list, and the panel puts it up in its own header beside the close button.
 *
 * It archived rather than deleted until now, which left a pile behind that only
 * ever grew — "clear these out" should clear them out. This one keeps its
 * confirmation even though a single delete no longer has one: the scope is
 * every notification you have, and there is no undo.
 */
export function DeleteAllButton({
  /**
   * Ink for the icon, label and outline. Red by default; the panel passes
   * white so it sits quietly beside the close button.
   */
  color = colors.red,
  onDone,
}: { color?: string; onDone?: () => void } = {}) {
  const [deleteRead] = useDeleteReadNotificationsMutation();

  // Only what's been read goes — and it goes from the database, not into a
  // soft-deleted pile. Unread stays whatever tab this is pressed from. Done,
  // the surface closes: an emptied tab isn't somewhere to stay.
  const confirm = () => {
    Alert.alert('Delete all archived notifications?', "They're removed for good. Unread ones stay.", [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete All',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteRead().unwrap();
            onDone?.();
          } catch (err: any) {
            Alert.alert("Couldn't delete", err?.data?.message ?? err?.data?.error ?? 'Please try again.');
          }
        },
      },
    ]);
  };

  return (
    <TouchableOpacity
      // The outline is the ink at a little under half strength.
      style={[styles.deleteAllBtn, { borderColor: `${color}73` }]}
      onPress={confirm}
      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel="Delete all archived notifications"
    >
      <Trash2 size={12} color={color} strokeWidth={2.4} />
      <Text style={[styles.deleteAllText, { color }]}>Delete all</Text>
    </TouchableOpacity>
  );
}

/**
 * "Archive all", as a small button — the Unread tab's counterpart to Delete
 * all. Moves every row on the tab to Archived except requests still waiting
 * on an answer, which only answering archives (see awaitingDecision). No
 * confirmation: nothing is lost, it's all one tab over.
 */
function ArchiveAllButton({ onPress }: { onPress: () => void }) {
  const brand = useBrandColor();
  return (
    <TouchableOpacity
      style={[styles.deleteAllBtn, { borderColor: `${brand}73` }]}
      onPress={onPress}
      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel="Archive all notifications"
    >
      <Archive size={12} color={brand} strokeWidth={2.4} />
      <Text style={[styles.deleteAllText, { color: brand }]}>Archive all</Text>
    </TouchableOpacity>
  );
}

/**
 * Close the surface this list is in, and — if the tap was on a notification —
 * go where it points. The navigation is passed rather than performed so the
 * host can order the two.
 */
export type DismissHandler = (navigateAfter?: () => void) => void;

/**
 * The notifications list — toolbar and rows, with no chrome of its own.
 *
 * Lives apart from the screen because it now has two homes: the full-screen
 * modal route, and the summary panel the header's bell opens. Both need the same
 * list; only what "close this" means differs, which is `onDismiss`.
 */
export default React.memo(NotificationsList);

function NotificationsList({
  onDismiss,
  /**
   * Inside a summary panel (the bell's), which brings its own scroller and
   * sizes itself to what's in it — so the rows are laid out plainly rather
   * than in a list of their own, which would nest one scroller in another.
   */
  inPanel = false,
  onOpenPost,
}: {
  onDismiss: DismissHandler;
  inPanel?: boolean;
  /**
   * Open a post over the list, leaving the list where it is — the bell's
   * panel stays up under the post's pane. Without it, a post is gone to like
   * anywhere else: the list closes and the route opens.
   */
  onOpenPost?: (postId: string) => void;
}) {
  const colors = useColors();
  const navigation = useNavigation<NavProp>();
  const { data, isLoading, refetch } = useGetNotificationsQuery({ limit: 50 });
  const refreshControl = useRefreshControl(refetch);
  const [markRead] = useMarkNotificationReadMutation();

  // Tapping a notification is what reads it: it's marked read — which is
  // what moves it to Archived and takes one off the badge — and the host is
  // handed both the "close" and where to go. The host decides when to run the
  // second: iOS won't present a screen while a modal is still on its way out,
  // so the panel version waits for its own animation before navigating.
  const handlePress = useCallback((n: Notification) => {
    if (!n.read_status && !awaitingDecision(n)) { markRead(n.internal_id); openedUnread.current.delete(n.internal_id); }
    const target = targetForNotification(n);
    const postId = target?.name === 'PostDetailModal' ? (target.params as any)?.postId : null;
    if (postId && onOpenPost) { onOpenPost(postId); return; }
    onDismiss(target ? () => navigation.navigate(target.name as any, target.params) : undefined);
  }, [markRead, navigation, onDismiss, onOpenPost]);
  const [deleteNotif] = useDeleteNotificationMutation();
  /** Read without opening — off the Unread tab, into Archived, staying put. */
  const archiveNotif = useCallback((n: Notification) => {
    openedUnread.current.delete(n.internal_id);
    markRead(n.internal_id);
  }, [markRead]);
  const [approveMember] = useApproveGroupMemberMutation();
  const [rejectMember] = useRejectGroupMemberMutation();
  const [acceptInvite] = useAcceptGroupInviteMutation();
  const [acceptCarTransfer] = useAcceptCarTransferMutation();
  const [declineCarTransfer] = useDeclineCarTransferMutation();
  const [declineInvite] = useDeclineGroupInviteMutation();

  /**
   * Approve / deny a group join request straight from the notification.
   *
   * These throw rather than swallow: the row awaits them to decide between
   * showing a settled request and putting the buttons back with an alert, and a
   * request missing the ids it needs is a failure the admin should see, not a
   * press that quietly does nothing.
   */
  const handleApprove = useCallback(async (n: Notification) => {
    if (n.type === 'car_transfer') {
      await acceptCarTransfer({ internal_id: transferCarId(n) }).unwrap();
    } else if (n.type === 'group_invitation') {
      // An invitation's "yes" is a join — the server takes an invited member
      // straight to active.
      await acceptInvite(invitationGroupId(n)).unwrap();
    } else {
      await approveMember(joinRequestIds(n)).unwrap();
    }
    markRead(n.internal_id);
  }, [approveMember, acceptInvite, acceptCarTransfer, markRead]);

  const handleDeny = useCallback(async (n: Notification) => {
    if (n.type === 'car_transfer') {
      await declineCarTransfer({ internal_id: transferCarId(n) }).unwrap();
    } else if (n.type === 'group_invitation') {
      await declineInvite(invitationGroupId(n)).unwrap();
    } else {
      await rejectMember(joinRequestIds(n)).unwrap();
    }
    markRead(n.internal_id);
  }, [rejectMember, declineInvite, declineCarTransfer, markRead]);

  /**
   * Who to write to about a refused join request, if the notification says.
   *
   * The metadata is the server's explicit answer; the populated sender is the
   * same person and covers a row whose metadata is missing the id.
   */
  const refusingAdmin = (n: Notification) => {
    if (n.type !== 'group_join_denied') return null;
    const userId = n.metadata?.admin_user_id ?? n.sender?.user_id;
    if (!userId) return null;
    return { userId, username: n.metadata?.admin_username ?? n.sender?.username };
  };

  /**
   * "Message admin": read, close, then compose. Same order as a row tap — the
   * host closes its surface before the navigation runs (see handlePress).
   * ComposeMessage picks up an existing thread with the admin if there is one.
   */
  const handleMessageAdmin = useCallback((n: Notification, admin: { userId: string; username?: string }) => {
    if (!n.read_status) markRead(n.internal_id);
    onDismiss(() => navigation.navigate('ComposeMessage', {
      userId: admin.userId,
      username: admin.username,
    }));
  }, [markRead, navigation, onDismiss]);

  const all = data?.notifications ?? [];
  /**
   * Two tabs: what you haven't tapped, and what you have.
   *
   * "Unread" is decided when the list opens: whatever was unread then stays
   * on the tab while it's open — a request settled in place shouldn't vanish
   * under the finger that settled it. A tapped row is the exception: that is
   * the one act that reads a notification, and it closes the list anyway.
   * Next time the list opens a read row is in
   * Archived. Anything new that arrives while it's open joins Unread.
   */
  const [tab, setTab] = useState<'unread' | 'archived'>('unread');
  /**
   * Seeing is not reading. Opening the panel and closing it again leaves
   * every unread notification unread; only a tap on one reads it (see
   * handlePress), and that one alone moves to Archived. Rows unread when the
   * list opened stay on the Unread tab until tapped, so a request settled in
   * place doesn't jump tabs under your finger.
   */
  const openedUnread = useRef<Set<string>>(new Set());
  all.forEach((n) => { if (!n.read_status) openedUnread.current.add(n.internal_id); });
  const unread = all.filter((n) => openedUnread.current.has(n.internal_id));
  const archived = all.filter((n) => !openedUnread.current.has(n.internal_id));
  const onTab = tab === 'unread' ? unread : archived;
  const [markAllRead] = useMarkAllNotificationsReadMutation();
  /** Everything on Unread that Archive all moves — see ArchiveAllButton. */
  const archivable = unread.filter((n) => !awaitingDecision(n));
  // A beat to see the tab empty out, then the surface closes — like Delete
  // all, an emptied tab isn't somewhere to stay. Dropped if it closes first.
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(closeTimer.current), []);
  const archiveAll = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      await markAllRead({ keepPending: true }).unwrap();
      archivable.forEach((n) => openedUnread.current.delete(n.internal_id));
      setShown(NOTIFICATIONS_PAGE);
      closeTimer.current = setTimeout(() => onDismiss(), 1000);
    } catch (err: any) {
      Alert.alert("Couldn't archive", err?.data?.message ?? err?.data?.error ?? 'Please try again.');
    }
  };
  /**
   * The newest few, then more on request. Fifty rows with their stagger and
   * their avatars made the panel stutter as it opened; five is what fits in
   * view, and a button under them is the rest. Back to five on a tab change.
   */
  const [shown, setShown] = useState(NOTIFICATIONS_PAGE);
  const notifications = onTab.slice(0, shown);
  const remaining = onTab.length - notifications.length;
  if (isLoading) return inPanel ? <ActivityIndicator color={colors.grey} style={styles.panelLoader} /> : <Spinner fullScreen />;

  const renderRow = (item: Notification) => {
    const admin = refusingAdmin(item);
    return (
      <NotificationRow
          notification={item}
          onRead={() => handlePress(item)}
          onArchive={tab === 'unread' && !awaitingDecision(item) ? () => archiveNotif(item) : undefined}
          onDelete={() => deleteNotif(item.internal_id)}
          onApprove={() => handleApprove(item)}
          onDeny={() => handleDeny(item)}
          onMessageAdmin={admin ? () => handleMessageAdmin(item, admin) : undefined}
        />
    );
  };
  // In the bell's panel, every summary panel's empty line; on the screen, the app's.
  const empty = inPanel
    ? <PanelEmpty>{tab === 'unread' ? 'Nothing unread' : 'Nothing archived'}</PanelEmpty>
    : tab === 'unread'
    ? <EmptyState title="Nothing unread" message="You're all caught up." />
    : <EmptyState title="Nothing archived" message="Notifications you've read will be kept here." />;
  const more = remaining > 0 ? (
    <TouchableOpacity
      style={[styles.moreBtn, { borderColor: colors.borderDark }]}
      onPress={() => setShown((n) => n + NOTIFICATIONS_PAGE)}
      activeOpacity={0.8}
      accessibilityRole="button"
    >
      <Text style={[styles.moreText, { color: colors.fg }]}>
        Show {Math.min(remaining, NOTIFICATIONS_PAGE)} more{remaining > NOTIFICATIONS_PAGE ? ` of ${remaining}` : ''}
      </Text>
    </TouchableOpacity>
  ) : null;

  // Its own gesture root: the bell's panel is a Modal, which on Android is a
  // window the app root's doesn't reach, and the rows' swipe needs one.
  return (
    <GestureHandlerRootView style={inPanel ? undefined : ss.fill}>
      {/* Unread or Archived — every summary panel's tabs. Reading a
          notification is what archives it; clearing the archive is the one
          bulk action, and it lives on that tab. */}
      {/* Archive all in the header, over the tabs at the right — under the
          panel's close — so the tabs keep the full width. Only on Unread,
          and only when there's something it would move. */}
      {tab === 'unread' && archivable.length > 0 && (
        <View style={styles.headRow}>
          <ArchiveAllButton onPress={archiveAll} />
        </View>
      )}
      <PanelTabs
        tabs={[
          { key: 'unread', label: 'Unread', count: unread.length },
          { key: 'archived', label: 'Archived', count: archived.length },
        ]}
        value={tab}
        onChange={(t) => { setTab(t); setShown(NOTIFICATIONS_PAGE); }}
        style={tab === 'unread' && archivable.length > 0 ? styles.tabsUnderHead : undefined}
      />
      {tab === 'archived' && archived.length > 0 && (
        <View style={styles.deleteAllRow}>
          <DeleteAllButton onDone={() => onDismiss()} />
        </View>
      )}

      {inPanel ? (
        <View style={styles.listFit}>
          {notifications.length === 0 ? empty : notifications.map((item) => (
            <React.Fragment key={item.internal_id}>{renderRow(item)}</React.Fragment>
          ))}
          {more}
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.internal_id}
          renderItem={({ item }) => renderRow(item)}
          ListEmptyComponent={empty}
          ListFooterComponent={more}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}
          refreshControl={refreshControl}
        />
      )}
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  deleteAllRow: { alignItems: 'flex-end', paddingHorizontal: 18, paddingTop: 6 },
  deleteAllBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 10, paddingVertical: 5,
    borderRadius: COMMON_RADIUS, borderWidth: 1,
  },
  deleteAllText: { fontSize: 12, fontFamily: FONT_INTER.bold },
  // The panel's header: Archive all at its right, over the tabs.
  headRow:       { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 16, paddingTop: 14 },
  // Closer up under the header than PanelTabs' own room from the panel's edge.
  tabsUnderHead: { marginTop: 10 },
  list:        { flexGrow: 1, paddingTop: 8, paddingBottom: 24 },
  listFit:     { paddingTop: 8, paddingBottom: 16 },

  /**
   * Each notification is its own card.
   *
   * Full-bleed rows divided by hairlines made the list read as one long
   * surface that happened to have lines drawn across it — you had to work out
   * where one notification ended. Inset cards make each one an object, which
   * is what it is: a separate thing that arrived, and that you can delete on
   * its own.
   */
  // The swipe's container carries the inset, so the delete behind the card
  // lines up with the card rather than with the screen's edge.
  cardWrap: { marginHorizontal: 12, marginVertical: 5 },
  // The avatar at the top, beside the first line, however long the message.
  // Unread shows in the words alone, which stay heavier (messageUnread).
  card: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 12,
    paddingHorizontal: 14, paddingVertical: 12,
    borderRadius: COMMON_RADIUS,
    overflow: 'hidden',
  },
  swipeAction: { width: 80, paddingLeft: 8 },
  // The panel behind the card; the run behind it covers a long swipe.
  swipeArchiveSide: { width: 80, marginRight: 8 },
  swipeArchiveRun: {
    position: 'absolute', top: 0, bottom: 0, left: 0,
    borderRadius: COMMON_RADIUS, backgroundColor: 'rgb(54, 178, 226)',
  },
  swipeArchive: { flex: 1, gap: 3, alignItems: 'center', justifyContent: 'center' },
  swipeArchiveText: { fontSize: 11, fontFamily: FONT_INTER.bold, color: COLOR_WHITE },
  swipeDelete: {
    flex: 1, borderRadius: COMMON_RADIUS, backgroundColor: colors.red,
    alignItems: 'center', justifyContent: 'center',
  },
  panelLoader: { marginVertical: 40 },
  moreBtn: {
    marginHorizontal: 12, marginTop: 6, height: 40,
    borderRadius: COMMON_RADIUS, borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center', justifyContent: 'center',
  },
  moreText: { fontSize: 13, fontFamily: FONT_INTER.bold },

  rowContent:  { flex: 1 },
  // The Avatar's size and shape, for a notice from the app itself.
  appMark:     { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  // The Pro wheel on the face's bottom-right corner, ringed in the card's own grey.
  proMark: {
    position: 'absolute', right: -4, bottom: -4,
    width: 20, height: 20, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.pro, borderWidth: 2,
  },
  message:     { fontSize: 13, lineHeight: 18 },
  senderName:  { fontFamily: FONT_INTER.extrabold },
  action:      { fontFamily: FONT_INTER.medium },
  // What it was done to, on its own line: the title is what you scan for.
  subject:     { fontSize: 13, lineHeight: 18, fontFamily: FONT_INTER.semibold, marginTop: 1 },
  commentPreview: {
    fontSize: 13, lineHeight: 18, fontStyle: 'italic', marginTop: 4,
    borderLeftWidth: 2, paddingLeft: 8,
  },
  time:        { fontSize: 11, marginTop: 3 },
  joinReqActions: { flexDirection: 'row', gap: 8, marginTop: 10 },
  approveBtn:  { backgroundColor: 'rgb(54, 178, 226)', borderRadius: COMMON_RADIUS, paddingHorizontal: 16, paddingVertical: 7, justifyContent: 'center' },
  approveText: { color: COLOR_BLACK, fontSize: 13, fontFamily: FONT_INTER.extrabold },
  denyBtn:     { borderRadius: COMMON_RADIUS, paddingHorizontal: 16, paddingVertical: 7, justifyContent: 'center' },
  denyText:    { fontSize: 13, fontFamily: FONT_INTER.bold },
  btnDisabled: { opacity: 0.55 },
  labelHidden: { opacity: 0 },
  resolvedChip: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10 },
  resolvedText: { fontSize: 13, fontFamily: FONT_INTER.bold },
});

/** A row's theme-dependent colours, laid over the static layout above. */
const useRowTheme = makeStyles((p) => StyleSheet.create({
  cardRead:      { backgroundColor: p.card, borderColor: p.faint },
  // The Pro wheel's ring: the card's own ground.
  proMark:       { borderColor: p.card },
  // The action's ink: a step back from the name either way, further on read rows.
  messageUnread: { color: p.inkSoft },
  messageRead:   { color: p.muted },
  subjectRead:   { color: p.inkSoft },
  commentPreview: { color: p.muted, borderLeftColor: p.edge },
  time:          { color: p.dim },
  denyBtn:       { backgroundColor: p.card },
  denyText:      { color: p.ink },
}));
