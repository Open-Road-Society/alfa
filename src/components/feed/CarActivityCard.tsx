import React, { useState } from 'react';
import { View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useNavigation } from '@react-navigation/native';
import { CarFeedCard, shortTimeAgo } from 'gandini';
import { useGetUserByIdQuery, useGetLikeUsersQuery, useGetLoggedInUserQuery, useToggleCarBookmarkMutation } from '../../api/apiService';
import { usePostLike } from '../../hooks/usePostLike';
import { useLikeState } from '../../hooks/useLikeState';
import { useBrandColor } from '../../hooks/useBrandColor';
import { useSummary } from '../../providers/SummaryProvider';
import { userPreview } from '../members/UserSummaryModal';
import { toPerson } from '../../utils/person';
import { usePeople } from '../social/LikerFaces';
import PostReactionsSummaryModal, { type PostReactionsTab } from '../social/PostReactionsSummaryModal';
import CarItemSummaryModal from '../cars/CarItemSummaryModal';
import ReportButton from '../ui/ReportButton';
import { useAppSelector } from '../../store/store';
import { firstGalleryUrl, carHeroUrl } from '../../utils/image';
import { stripHtml } from '../../utils/text';
import type { SummaryOrigin } from '../ui/SummaryModal';
import type { CarActivityItem } from '../../types/api';
import { useFeedCardInset } from './feedInset';

/**
 * Something added to a car you follow — a mod, or a set of photos — as
 * gandini's CarFeedCard draws it (the same card as a new car). This file is
 * alfa's side: the item boiled down to what's drawn, and what each tap does.
 */
export default function CarActivityCard({ item }: { item: CarActivityItem }) {
  const inset = useFeedCardInset();
  const nav = useNavigation<any>();
  const { openUser } = useSummary();
  const accent = useBrandColor();
  const { userInfo, isLoggedIn } = useAppSelector((st) => st.auth);
  const car = item.car;
  // The byline's person: whoever added it — a co-owner's gallery is theirs,
  // not the primary owner's. Older items don't say, and fall back to the owner.
  const posterId = item.user_id || car?.user_id;
  const { data: poster } = useGetUserByIdQuery(posterId ?? '', { skip: !posterId });

  const isMod = item.kind === 'mod';
  // What likes and comments attach to: the stored type, else the same values derived.
  const entryType = item.entry_type ?? (isMod ? 'mod' : 'cargallery');
  const known = useLikeState(item.internal_id);
  const { data: likeData } = useGetLikeUsersQuery(item.internal_id, { skip: !item.internal_id || !!known });
  const like = usePostLike({
    postId: item.internal_id,
    entryType,
    // A mod or a gallery belongs to whoever owns the car.
    ownerId: car?.user_id,
    initialLiked: known ? known.liked : (likeData && userInfo?.user_id ? likeData.users.includes(userInfo.user_id) : item.isLiked ?? false),
    initialCount: known?.count ?? likeData?.total ?? item.like_count ?? 0,
  });

  const likers = usePeople(known?.users ?? likeData?.users ?? []);

  const { data: me } = useGetLoggedInUserQuery(undefined, { skip: !isLoggedIn });
  const [toggleBookmark] = useToggleCarBookmarkMutation();

  const [detail, setDetail] = useState<SummaryOrigin | null | undefined>(undefined);
  const [reactions, setReactions] = useState<{ tab: PostReactionsTab; origin: SummaryOrigin | null } | null>(null);

  if (!car) return null;

  const carName = car.title || [car.year, car.make, car.model].filter(Boolean).join(' ') || 'their car';
  const isOwner = userInfo?.user_id === car.user_id;
  // Theirs to report or not: the car's owner, or whoever added this.
  const isMine = isOwner || (!!posterId && userInfo?.user_id === posterId);
  // "their car" only when the poster owns it, co-owner included; else just its name.
  const posterOwnsCar = posterId === car.user_id || (!!car.coowner_id && posterId === car.coowner_id);
  // A mod keeps its write-up; a gallery is its photos, so the card leaves its description out.
  const description = isMod && item.body ? stripHtml(item.body).trim() : '';

  return (
    <View style={{ marginHorizontal: inset }}>
      <CarFeedCard
        kind={isMod ? 'mod' : 'gallery'}
        owner={toPerson(poster)}
        time={item.created_at ? shortTimeAgo(item.created_at) : undefined}
        menu={isMine ? null : <ReportButton contentType={isMod ? 'mod' : 'cargallery'} contentId={item.internal_id} size={18} />}
        onPressOwner={(o) => poster && openUser(poster.user_id, o, userPreview(poster))}
        car={{
          title: carName,
          // A car with no name to give stops at "their car" rather than repeating it.
          whose: carName === 'their car' || !posterOwnsCar ? '' : undefined,
          photoUri: carHeroUrl(car, 'thumb'),
          onPress: () => nav.navigate('CarDetail', { carId: car.internal_id }),
        }}
        added={{
          title: item.title || undefined,
          body: description || undefined,
          photoUri: firstGalleryUrl(item.gallery),
          count: item.gallery?.length ?? 0,
        }}
        counts={{ comments: item.comment_count ?? 0, likes: like.count }}
        liked={like.liked}
        likers={likers.people}
        onPressLikers={(o) => setReactions({ tab: 'likes', origin: o })}
        bookmarked={!!me?.carBookmarks?.includes(car.internal_id)}
        accent={accent}
        isOwn={isOwner}
        // The card opens what was added, not the car's page — the chip is the way to the car.
        onPress={(o) => setDetail(o)}
        onComments={(o) => setReactions({ tab: 'comments', origin: o })}
        onLike={(o) => (like.mine || like.liked ? setReactions({ tab: 'likes', origin: o }) : like.toggle())}
        onBookmark={() => {
          if (!isLoggedIn) return;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          toggleBookmark({ car_id: car.internal_id });
        }}
      />
      {likers.extras}
      <CarItemSummaryModal
        item={detail === undefined ? null : {
          internal_id: item.internal_id,
          kind: item.kind,
          entryType,
          title: item.title,
          body: item.body,
          type: item.type,
          gallery: item.gallery,
          carId: car.internal_id,
          carName,
          ownerId: car.user_id,
          like_count: item.like_count,
          isLiked: item.isLiked,
          comment_count: item.comment_count,
        }}
        origin={detail ?? null}
        onClose={() => setDetail(undefined)}
      />
      <PostReactionsSummaryModal
        postId={item.internal_id}
        entryType={entryType}
        like={like}
        tab={reactions?.tab ?? null}
        origin={reactions?.origin}
        onClose={() => setReactions(null)}
      />
    </View>
  );
}
