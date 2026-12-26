import React, { useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import type { ReactNode } from 'react';
import { MessageCircle, UserMinus } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { MemberRow as Row, notify } from 'gandini';
import ActionSheet from '../ui/ActionSheet';
import type { SummaryOrigin } from '../ui/SummaryModal';
import { toPerson } from '../../utils/person';
import {
  useGetCarsQuery, useGetPostsQuery, useGetFollowStatusQuery, useFollowUserMutation, useUnfollowUserMutation,
} from '../../api/apiService';
import { useAppSelector } from '../../store/store';
import { useBrandColor } from '../../hooks/useBrandColor';
import { GUTTER } from '../../constants/config';
import type { User } from '../../types/api';

/**
 * A member in a list — gandini's MemberRow, which murray's members page
 * draws too. Here: the counts and follow state, and what each tap does.
 * The round follow button follows; the ⋯ beside it offers Message, and Unfollow once followed.
 * A follow that goes through says so in the header (gandini's notify); one that fails says that.
 */
export default function MemberRow({ user, onPress, isFollowing: known, showStats = true, compact = false, small = false, dense = false, admin = false, end, extraOptions, style }: {
  user: User;
  onPress: (origin?: SummaryOrigin | null) => void;
  /** Null: the list is asking for everyone at once, and hasn't heard yet — the row waits rather than asks. */
  isFollowing?: boolean | null;
  showStats?: boolean;
  /** No place or counts — see gandini's MemberRow. */
  compact?: boolean;
  /** A smaller face — two rows side by side. */
  small?: boolean;
  /** Tighter, with a smaller face — a long list in a panel (who liked something). */
  dense?: boolean;
  /** In place of the row's own side margins — a grid cell. */
  style?: StyleProp<ViewStyle>;
  /** A group admin — the Admin pill. */
  admin?: boolean;
  /** After the follow control: a group's role. */
  end?: ReactNode;
  /** More for the ⋯ after Message and Unfollow — a group admin's Make admin, Remove admin, Remove. */
  extraOptions?: { label: string; Icon?: any; destructive?: boolean; onPress: () => void }[];
}) {
  const accent = useBrandColor();
  const navigation = useNavigation();
  const myId = useAppSelector((s: any) => s.auth.userInfo?.user_id);
  const isMe = !!myId && user.user_id === myId;
  // The list usually sends the counts along; a row only asks for its own when it didn't.
  const counted = user.cars_count != null && user.posts_count != null;
  const askCounts = !!user.user_id && showStats && !compact && !counted;
  const { data: carsData, isLoading: carsLoading } = useGetCarsQuery({ user_id: user.user_id, limit: 1 }, { skip: !askCounts });
  const { data: postsData, isLoading: postsLoading } = useGetPostsQuery({ user_id: user.user_id, limit: 1 }, { skip: !askCounts });
  const { data: status, isLoading: statusLoading } = useGetFollowStatusQuery(user.username!, { skip: known !== undefined || !user.username || isMe });
  /**
   * Held back until its follow state and counts are in: drawn straight away,
   * every row showed the round follow button and no counts, then switched a
   * beat later. Kept in place, invisible, rather than left out, so the list
   * doesn't reflow as rows arrive. A lookup that fails ends the wait too.
   */
  const ready = known !== null && !statusLoading && !carsLoading && !postsLoading;
  const [follow, { isLoading: following }] = useFollowUserMutation();
  const [unfollow, { isLoading: unfollowing }] = useUnfollowUserMutation();
  const [pending, setPending] = useState<boolean | null>(null);
  const [menu, setMenu] = useState(false);
  const isFollowing = pending ?? known ?? status?.isFollowing ?? false;

  const set = async (next: boolean) => {
    if (!user.username) return;
    setPending(next);
    try {
      await (next ? follow(user.username) : unfollow(user.username)).unwrap();
      // The round button goes as soon as it's tapped; this says it worked.
      if (next) notify(`Following @${user.username}`);
    } catch (err: any) {
      setPending(null);
      notify({
        tone: 'error',
        message: next ? `Couldn't follow @${user.username}` : `Couldn't unfollow @${user.username}`,
        detail: err?.data?.message ?? err?.message ?? 'Please try again.',
      });
    }
  };

  return (
    <View
      style={[style ?? { marginHorizontal: GUTTER, marginBottom: 8 }, !ready && { opacity: 0 }]}
      pointerEvents={ready ? 'auto' : 'none'}
      accessibilityElementsHidden={!ready}
      importantForAccessibility={ready ? 'auto' : 'no-hide-descendants'}
    >
      <Row
        person={toPerson(user)!}
        place={user.cityState}
        compact={compact}
        admin={admin}
        small={small}
        dense={dense}
        // Your own row has no follow control; its ⋯ carries what you can do to it (Unlike).
        onMenu={isMe && extraOptions?.length ? () => setMenu(true) : undefined}
        counts={showStats ? { cars: user.cars_count ?? carsData?.total ?? 0, posts: user.posts_count ?? postsData?.total ?? 0 } : undefined}
        follow={isMe || !user.username ? undefined : {
          following: isFollowing,
          accent,
          busy: following || unfollowing,
          onFollow: () => set(true),
          onMenu: () => setMenu(true),
        }}
        end={end as any}
        onPress={(o) => onPress(o)}
      />
      <ActionSheet
        visible={menu}
        onClose={() => setMenu(false)}
        title={`@${user.username}`}
        options={[
          ...(isMe ? [] : [
            { label: 'Message', Icon: MessageCircle, onPress: () => (navigation as any).navigate('ComposeMessage', { userId: user.user_id, username: user.username }) },
            ...(isFollowing ? [{ label: 'Unfollow', Icon: UserMinus, destructive: true, onPress: () => set(false) }] : []),
          ]),
          ...(extraOptions ?? []),
        ]}
      />
    </View>
  );
}
