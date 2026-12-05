import React, { useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { PostCard, formatDistance, formatDuration, shortTimeAgo } from 'gandini';
import { useSummary } from '../../providers/SummaryProvider';
import { userPreview } from '../members/UserSummaryModal';
import { toPerson } from '../social/PostContextRow';
import { usePeople } from '../social/LikerFaces';
import PostOptionsButton from '../social/PostOptionsButton';
import PostReactionsSummaryModal, { type PostReactionsTab } from '../social/PostReactionsSummaryModal';
import RouteOwnerMenu from '../routes/RouteOwnerMenu';
import { useAppSelector } from '../../store/store';
import { usePostLike } from '../../hooks/usePostLike';
import { useGetUserByIdQuery, useGetLikeUsersQuery } from '../../api/apiService';
import { useBrandColor } from '../../hooks/useBrandColor';
import { useCreateRoute } from '../../hooks/useCreateRoute';
import { isPlottedRoute, type DrivingRoute } from '../../types/api';
import { routePhotoUrl } from '../../utils/routePhoto';
import type { SummaryOrigin } from '../ui/SummaryModal';

/**
 * A drive, as a post card (gandini's PostCard with a route): the driver, who
 * can see it in place of the time, the line over their photo, its name, where
 * it ran and its numbers, then like and comment. `compact`: a shelf card, a
 * smaller picture and no actions.
 */
export default function RouteCard({ route, compact = false, style, onPress }: {
  route: DrivingRoute;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
}) {
  const brand = useBrandColor();
  const navigation = useNavigation<any>();
  const { data: user } = useGetUserByIdQuery(route.user_id, { skip: !route.user_id });
  const myId = useAppSelector((s) => s.auth.userInfo?.user_id);
  const isMine = !!myId && myId === route.user_id;
  const { upsell } = useCreateRoute();
  const { openUser } = useSummary();
  const [likeTouched, setLikeTouched] = useState(false);
  const { data: likeData } = useGetLikeUsersQuery(route.internal_id, {
    skip: !route.internal_id || (!(route.like_count ?? 0) && !likeTouched),
  });
  const like = usePostLike({
    postId: route.internal_id,
    entryType: 'route',
    ownerId: route.user_id,
    initialLiked: route.has_liked ?? false,
    initialCount: likeData?.total ?? route.like_count ?? 0,
    onToggle: () => setLikeTouched(true),
  });
  const likers = usePeople(likeData?.users ?? []);
  const [reactions, setReactions] = useState<{ tab: PostReactionsTab; origin: SummaryOrigin | null } | null>(null);

  const open = onPress ?? (() => navigation.navigate('RouteDetailModal', { routeId: route.internal_id }));
  const reach = route.private ? 'Private'
    : (route.group_ids?.length && !route.also_public) ? 'Groups only'
    : undefined;
  const stats = route.stats;

  return (
    <View style={style}>
      <PostCard
        author={toPerson(user)}
        time={route.created_at ? shortTimeAgo(route.created_at) : undefined}
        reach={reach}
        menu={isMine ? (
          <RouteOwnerMenu
            routeId={route.internal_id}
            size={18}
            vertical
            onEdit={() => navigation.navigate('RouteSave', { routeId: route.internal_id })}
          />
        ) : (
          <PostOptionsButton postId={route.internal_id} author={user} size={18} reportable={false} label="Route options" />
        )}
        route={{
          title: route.title,
          polyline: route.polyline,
          speeds: route.speed_profile,
          photoUri: routePhotoUrl(route),
          from: route.start_place,
          to: route.end_place,
          distance: stats ? formatDistance(stats.distance_meters) : undefined,
          duration: stats ? formatDuration(stats.moving_ms || stats.duration_ms) : undefined,
          plotted: isPlottedRoute(route),
          small: compact,
        }}
        accent={brand}
        counts={{ comments: route.comment_count ?? 0, likes: like.count }}
        liked={like.liked}
        likers={likers.people}
        // Routes aren't bookmarked.
        hideBookmark
        hideActions={compact}
        fill={compact}
        onPress={open}
        onPressAuthor={(o) => user?.user_id && openUser(user.user_id, o, userPreview(user))}
        onLike={(o) => (like.mine || like.liked ? setReactions({ tab: 'likes', origin: o }) : like.toggle())}
        onPressLikers={(o) => setReactions({ tab: 'likes', origin: o })}
        onComment={(o) => setReactions({ tab: 'comments', origin: o })}
        onDoubleTap={compact ? undefined : () => {
          if (like.mine || like.liked) return false;
          like.like();
          return true;
        }}
      />
      {likers.extras}
      <PostReactionsSummaryModal
        postId={route.internal_id}
        entryType="route"
        like={like}
        tab={reactions?.tab ?? null}
        origin={reactions?.origin}
        onClose={() => setReactions(null)}
      />
      {upsell}
    </View>
  );
}
