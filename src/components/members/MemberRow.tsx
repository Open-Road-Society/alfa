import React, { useState } from 'react';
import { Alert, View, type StyleProp, type ViewStyle } from 'react-native';
import type { ReactNode } from 'react';
import { MessageCircle, UserMinus } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { MemberRow as Row } from 'gandini';
import ActionSheet from '../ui/ActionSheet';
import type { SummaryOrigin } from '../ui/SummaryModal';
import { toPerson } from '../social/PostContextRow';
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
 */
export default function MemberRow({ user, onPress, isFollowing: known, showStats = true, compact = false, small = false, admin = false, end, extraOptions, style }: {
  user: User;
  onPress: (origin?: SummaryOrigin | null) => void;
  isFollowing?: boolean;
  showStats?: boolean;
  /** No place or counts — see gandini's MemberRow. */
  compact?: boolean;
  /** A smaller face — two rows side by side. */
  small?: boolean;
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
  const { data: carsData } = useGetCarsQuery({ user_id: user.user_id, limit: 1 }, { skip: !user.user_id || !showStats || compact });
  const { data: postsData } = useGetPostsQuery({ user_id: user.user_id, limit: 1 }, { skip: !user.user_id || !showStats || compact });
  const { data: status } = useGetFollowStatusQuery(user.username!, { skip: known !== undefined || !user.username || isMe });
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
    } catch (err: any) {
      setPending(null);
      Alert.alert(next ? "Couldn't follow" : "Couldn't unfollow", err?.data?.message ?? err?.message ?? 'Please try again.');
    }
  };

  return (
    <View style={style ?? { marginHorizontal: GUTTER, marginBottom: 8 }}>
      <Row
        person={toPerson(user)!}
        place={user.cityState}
        compact={compact}
        admin={admin}
        small={small}
        counts={showStats ? { cars: carsData?.total ?? 0, posts: postsData?.total ?? 0 } : undefined}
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
          { label: 'Message', Icon: MessageCircle, onPress: () => (navigation as any).navigate('ComposeMessage', { userId: user.user_id, username: user.username }) },
          ...(isFollowing ? [{ label: 'Unfollow', Icon: UserMinus, destructive: true, onPress: () => set(false) }] : []),
          ...(extraOptions ?? []),
        ]}
      />
    </View>
  );
}
