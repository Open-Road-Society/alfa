/**
 * alfa's adapter for gandini's PhotoSpotCard — the shared design system in
 * ../gandini, which murray renders too.
 *
 * gandini draws; alfa supplies. This boils a PhotoSpot down to the card's
 * props, and hands over alfa's behaviour for a tap: the spot's summary (its
 * photos, map, like and comments), or whatever the host asks for instead.
 */
import React, { useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { PhotoSpotCard, COLOR_BLACK, shortTimeAgo, staticMapUrl } from 'gandini';
import Constants from 'expo-constants';
import type { PhotoSpotCardProps } from 'gandini';
import { toPerson } from '../../utils/person';
import { stripHtml } from '../../utils/text';
import { imageUrl } from '../../utils/image';
import { spotTypeLabel, spotTypeColor } from '../../photography/constants';
import { PhotoSpotSummaryModal } from '../../photography';
import SpotActions from '../photography/SpotActions';
import { useSummary } from '../../providers/SummaryProvider';
import { usePostLike } from '../../hooks/usePostLike';
import { useNavigation } from '@react-navigation/native';
import { useLikeState } from '../../hooks/useLikeState';
import { usePeople } from '../social/LikerFaces';
import { userPreview } from '../members/UserSummaryModal';
import type { PhotoSpot } from '../../types/ors';

/**
 * The Google Maps key, for the static map on a spot that has no photos yet:
 * app.json's `extra.googleMapsKey` (the same key as android.config's). It's
 * in `extra` because that reaches the app on every platform — on iOS the
 * android section doesn't. Missing, the card keeps its camera well.
 */
const config = Constants.expoConfig as any;
const MAPS_KEY: string | undefined = config?.extra?.googleMapsKey ?? config?.android?.config?.googleMaps?.apiKey;

/** A spot's card props, from the spot — shared by the feed and the profile shelf. */
export function photoSpotCardProps(spot: PhotoSpot): Omit<PhotoSpotCardProps, 'onPress'> {
  const type = spotTypeLabel(spot.type);
  return {
    author: spot.user ? toPerson(spot.user as any) : null,
    time: spot.created_at ? shortTimeAgo(spot.created_at) : undefined,
    title: spot.title || spot.location || 'Photo spot',
    body: spot.body ? stripHtml(spot.body) : undefined,
    photos: (spot.gallery ?? []).map((g) => ({ uri: imageUrl(g.filename, 'medium') })),
    badge: type ? { label: type, bg: spotTypeColor(spot.type), fg: COLOR_BLACK } : null,
    place: spot.location || undefined,
    // No photos yet: a map of where it is instead of the empty camera well.
    mapUri: !spot.gallery?.length && MAPS_KEY && spot.lat != null && spot.lng != null
      ? staticMapUrl({ lat: spot.lat, lng: spot.lng, key: MAPS_KEY })
      : null,
  };
}

/**
 * "@someone added a photography spot" — gandini's PhotoSpotCard. A tap opens the
 * spot's summary (where its like and comments are), unless `onPress` takes it.
 */
export function GandiniPhotoSpotCard({ spot, onPress, shelf = false, style }: {
  spot: PhotoSpot;
  /** Where a tap goes; left out, the spot's summary opens. */
  onPress?: () => void;
  /** A card on a shelf: no "added a photography spot" line, stretched to the row. */
  shelf?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { openUser } = useSummary();
  const navigation = useNavigation<any>();
  const [open, setOpen] = useState(false);
  /**
   * View (and a tap on the map): the Photography tab, centred on the spot
   * with it open — the same way in as a notification about a spot
   * (utils/notificationTarget). `at` makes a second View go again.
   */
  const viewOnMap = () => navigation.navigate('MainTabs', {
    screen: 'FeedTab',
    params: { screen: 'Feed', params: { tab: 'photography', spotId: spot.internal_id, at: Date.now() } },
  });
  const author = spot.user as any;
  const s = spot as PhotoSpot & { like_count?: number; comment_count?: number; isLiked?: boolean; likers?: string[] };
  /**
   * The like and comment rail: only when the list sent counts (the home
   * feed asks for them — horacio's `counts=1`); a list without them would
   * read zero, so those cards go without. The like is the same one the
   * spot's summary toggles, through the shared like store, so the two agree.
   */
  const hasCounts = s.like_count !== undefined;
  const like = usePostLike({
    postId: spot.internal_id,
    entryType: 'photospot',
    ownerId: spot.user_id,
    initialLiked: s.isLiked ?? false,
    initialCount: s.like_count ?? 0,
  });
  const known = useLikeState(spot.internal_id);
  const likers = usePeople(known?.users ?? s.likers ?? []);

  return (
    <View style={style}>
      <PhotoSpotCard
        {...photoSpotCardProps(spot)}
        hideActions={!hasCounts}
        counts={{ likes: like.count, comments: s.comment_count ?? 0 }}
        liked={like.liked}
        likers={likers.people}
        // Your own spot can't be liked: the heart opens the summary instead.
        onLike={() => (like.mine ? setOpen(true) : like.toggle())}
        // Comments are on the spot's summary.
        onComment={() => setOpen(true)}
        onPressLikers={() => setOpen(true)}
        onView={viewOnMap}
        hideKicker={shelf}
        fill={shelf}
        onPress={() => (onPress ? onPress() : setOpen(true))}
        onPressAuthor={(o) => { if (author?.user_id) openUser(author.user_id, o, userPreview(author)); }}
      />
      {onPress ? null : (
        <PhotoSpotSummaryModal
          spotId={open ? spot.internal_id : null}
          onClose={() => setOpen(false)}
          renderContext={(spotId: string) => <SpotActions spotId={spotId} />}
        />
      )}
    </View>
  );
}
