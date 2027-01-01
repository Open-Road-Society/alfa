/**
 * alfa's adapters for gandini's feed cards — the shared design system in
 * ../gandini, which murray renders too.
 *
 * gandini draws; alfa supplies. This boils a GarageCar down to the props
 * gandini's card takes, and hands over alfa's own behaviour for each tap.
 * A post's adapter is cards/FeedItemCard.
 */
import React, { useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { skipToken } from '@reduxjs/toolkit/query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { selectionHaptic } from '../../utils/haptics';
import { CarFeedCard, carCardActions, ActionRail, configureGandini, carBadges, SPACE } from 'gandini';
import type { CarFeedCardProps } from 'gandini';
import { toPerson } from '../../utils/person';
import { Text, headingFor } from '../../theme/Text';
import { Image } from '../ui/AppImage';
import { carHeroUrl } from '../../utils/image';
import { shortTimeAgo } from '../../utils/shortTimeAgo';
import { usePostLike } from '../../hooks/usePostLike';
import { useSummary } from '../../providers/SummaryProvider';
import { userPreview } from '../members/UserSummaryModal';
import { carPreview } from '../../utils/carPreview';
import { useAppSelector } from '../../store/store';
import type { GarageCar } from '../../types/api';
import { useBrandColor } from '../../hooks/useBrandColor';
import {
  apiService, useGetUserCardQuery, useGetCarFollowerCountQuery, useGetCommentCountQuery,
  useGetLoggedInUserQuery, useToggleCarBookmarkMutation, useGetLikeUsersQuery,
} from '../../api/apiService';
import { useLikeState } from '../../hooks/useLikeState';
import { useOpenMention } from '../../hooks/useOpenMention';
import { usePeople } from '../social/LikerFaces';
import CarActivitySummaryModal, { type CarActivityTab } from '../cars/CarActivitySummaryModal';
import ReportButton from '../ui/ReportButton';
import type { SummaryOrigin } from '../ui/SummaryModal';
import { useFeedCardInset } from '../feed/feedInset';
import PinchZoom from '../media/PinchZoom';

/**
 * Inter by weight, alfa's cached image component, and its pinch-to-zoom
 * (drawn above everything while held, through the app's portal), in
 * gandini's cards.
 */
// useBottomInset: the phone's bar at the foot, for a pane's PaneScroll body.
// haptic: the tick of a tab picked in gandini's Tabs — the same one alfa's own tab rows give.
configureGandini({ Text, headingFamily: headingFor, Image, Zoom: PinchZoom, useBottomInset: () => useSafeAreaInsets().bottom, haptic: selectionHaptic, useOpenMention });

/** The car's activity panels a feed card opens: followers, comments, likes. */
const FEED_ACTIVITY_TABS: CarActivityTab[] = ['followers', 'comments', 'likes'];

/**
 * "@someone added a car to their garage" in the home feed — gandini's
 * CarFeedCard, which murray's feed draws too. Here: the car's data, and
 * alfa's behaviour for each tap — the summary panels grown from where you
 * tapped, the like, the bookmark, reporting.
 */
export function GandiniGarageCarCard({ car, hideByline, stats = 'card', onPress, onActivity, style }: {
  car: GarageCar;
  /** A car in a garage: no "@someone added…" line. */
  hideByline?: boolean;
  /**
   * The stats: down the photo (the feed), none (a garage list), in a row under
   * the card (a summary), or the row alone with no card (the summary's tablet
   * two-column layout, where the photo is drawn in a column of its own).
   */
  stats?: 'card' | 'none' | 'below' | 'only';
  /** Where a tap goes; left out, the car's summary grows from it. */
  onPress?: () => void;
  /** Inside a panel already: hand the counts' taps to it, to stack its own activity panel. */
  onActivity?: (tab: CarActivityTab, origin: SummaryOrigin | null) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const inset = useFeedCardInset();
  const { openCar, openUser } = useSummary();
  const accent = useBrandColor();
  const isLoggedIn = useAppSelector((s) => s.auth.isLoggedIn);
  const myId = useAppSelector((s) => s.auth.userInfo?.user_id);
  const hiddenIds = useAppSelector((s) => (s as any).moderation?.hiddenContentIds ?? []);
  const blockedUserIds = useAppSelector((s) => (s as any).moderation?.blockedUserIds ?? []);
  const carId = car.internal_id;

  const { data: fetchedOwner } = useGetUserCardQuery(car.user_id, { skip: !car.user_id || !!car.user?.username });
  const owner: any = car.user?.username ? car.user : fetchedOwner;

  // A shared car is the co-owner's too: theirs to see the likes of, not to like.
  const isOwn = !!myId && (myId === car.user_id || myId === car.coowner_id);
  const like = usePostLike({
    postId: carId,
    entryType: 'garagecar',
    ownerId: myId && myId === car.coowner_id ? car.coowner_id : car.user_id,
    initialLiked: car.isLiked ?? false,
    initialCount: car.like_count ?? 0,
  });

  // Who liked it: what's known locally, else the list.
  const known = useLikeState(carId);
  const { data: likeData } = useGetLikeUsersQuery(carId, { skip: !carId || !!known });
  const likers = usePeople(known?.users ?? likeData?.users ?? []);

  const inlineFollowers = (car as any).followersCount as number | undefined;
  const { data: fetchedFollowers } = useGetCarFollowerCountQuery(carId, { skip: inlineFollowers != null || !carId });
  // The live comment count once a comment's been posted or deleted here, over the payload's snapshot.
  const countArg = carId ? { id: carId } : skipToken;
  const { data: liveComments } = apiService.endpoints.getCommentCount.useQueryState(countArg);
  useGetCommentCountQuery(countArg, { skip: liveComments === undefined });

  const { data: me } = useGetLoggedInUserQuery(undefined, { skip: !isLoggedIn });
  const [toggleBookmark] = useToggleCarBookmarkMutation();

  const [activity, setActivity] = useState<{ tab: CarActivityTab; origin: SummaryOrigin | null } | null>(null);
  const open = (tab: CarActivityTab) => (origin: SummaryOrigin | null) => (onActivity ? onActivity(tab, origin) : setActivity({ tab, origin }));

  if (hiddenIds.includes(carId) || (car.user_id && blockedUserIds.includes(car.user_id))) return null;

  const carTitle = [car.year, car.make, car.model].filter(Boolean).join(' ');
  const cardProps: CarFeedCardProps = {
    hideByline,
    owner: toPerson(owner),
    time: shortTimeAgo(car.created_at),
    car: {
      title: car.title || carTitle || 'a car',
      subtitle: (car.title ? [car.year, car.make, car.model, car.trim].filter(Boolean).join(' ') : car.trim) || undefined,
      badges: carBadges(car.type, car.category),
      photoUri: carHeroUrl(car),
    },
    counts: { followers: inlineFollowers ?? fetchedFollowers ?? 0, comments: liveComments ?? car.comment_count ?? 0, likes: like.count },
    liked: like.liked,
    likers: likers.people,
    onPressLikers: open('likes'),
    bookmarked: !!me?.carBookmarks?.includes(carId),
    accent,
    isOwn,
    onPress: (o) => (onPress ? onPress() : openCar(carId, o, carPreview(car))),
    onPressOwner: (o) => { if (owner?.user_id) openUser(owner.user_id, o, userPreview(owner)); },
    onFollowers: open('followers'),
    onComments: open('comments'),
    // Yours, or already liked: the heart shows who liked it. Otherwise it likes.
    onLike: (o) => (like.mine || like.liked ? open('likes')(o) : like.toggle()),
    onBookmark: () => {
      if (!isLoggedIn || !carId) return;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      toggleBookmark({ car_id: carId });
    },
    menu: isOwn ? null : <ReportButton contentType="garagecar" contentId={carId} size={18} />,
  };

  if (stats === 'only') {
    return (
      <View style={style}>
        <ActionRail actions={carCardActions(cardProps)} />
        {likers.extras}
        {onActivity ? null : <CarActivitySummaryModal
          car={car}
          only={FEED_ACTIVITY_TABS}
          tab={activity?.tab ?? null}
          origin={activity?.origin}
          onClose={() => setActivity(null)}
        />}
      </View>
    );
  }

  return (
    <View style={style ?? { marginHorizontal: inset }}>
      {/* 'below': the counts in a row under the card, the year, make and model on a row above them (CarFeedCard's railBelow, wordsAbove). */}
      <CarFeedCard {...cardProps} hideActions={stats === 'none'} railBelow={stats === 'below'} wordsAbove />
      {likers.extras}
      {onActivity ? null : <CarActivitySummaryModal
        car={car}
        only={FEED_ACTIVITY_TABS}
        tab={activity?.tab ?? null}
        origin={activity?.origin}
        onClose={() => setActivity(null)}
      />}
    </View>
  );
}
