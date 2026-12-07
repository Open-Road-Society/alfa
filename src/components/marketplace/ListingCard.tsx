import React, { useState } from 'react';
import { View } from 'react-native';
import { ListingCard as GListingCard, WANT_AD_BADGE, shortTimeAgo } from 'gandini';
import type { SummaryOrigin } from '../ui/SummaryModal';
import { firstGalleryUrl } from '../../utils/image';
import CommentsSheet from '../social/CommentsSheet';
import { toPerson } from '../../utils/person';
import { useSummary } from '../../providers/SummaryProvider';
import { userPreview } from '../members/UserSummaryModal';
import {
  distanceLabel, matchLabel,
  previousPriceLabel, priceLabel,
} from './listingFormat';
import type { Listing } from '../../types/api';
import { GUTTER } from '../../constants/config';

/**
 * A listing — gandini's ListingCard: the photo with its price on it in a
 * green bubble (a cut struck through), Sold over it; under it the title, the
 * car it fits or is for, how far it is; the seller at the
 * foot with the bookmark and comments.
 */
export default function ListingCard({ listing, onPress, conditions, natural, fill }: {
  listing: Listing;
  /** The rect the summary panel grows out of — see SummaryTouchable. */
  onPress: (origin: SummaryOrigin | null) => void;
  /** No longer shown — still accepted from the screens that pass it. */
  conditions?: string[];
  /** The photo at a taller shape (a mosaic column) rather than 4:3. */
  natural?: boolean;
  /** Stretch to its slot — a shelf's row, its cards one height. */
  fill?: boolean;
  /** No longer used — the card keeps its own ground. */
  background?: string;
}) {
  const [comments, setComments] = useState(false);
  const { openUser } = useSummary();
  const hero = firstGalleryUrl(listing.gallery, 'medium');
  const isWant = listing.kind === 'want';
  const carLine = [listing.year, listing.make, listing.model].filter(Boolean).join(' ');
  const fits = matchLabel(listing) ? ([listing.make, listing.model].filter(Boolean).join(' ') || 'garage') : undefined;
  const seller = listing.user;
  return (
    <View style={fill ? { flex: 1 } : undefined}>
      <GListingCard
        title={listing.title || 'Untitled listing'}
        photoUri={hero}
        ratio={natural ? 4 / 5 : 4 / 3}
        badges={isWant ? [WANT_AD_BADGE] : []}
        price={priceLabel(listing) || undefined}
        was={previousPriceLabel(listing) || undefined}
        sold={!!listing.sold}
        fits={listing.sold ? undefined : fits}
        // A diecast is the car, not a part for one: no "For:".
        carLine={!carLine ? undefined : isWant ? `Looking for: ${carLine}` : listing.category === 'diecast' ? carLine : `For: ${carLine}`}
        distance={distanceLabel(listing.distance_miles) || undefined}
        seller={toPerson(seller)}
        time={listing.created_at ? shortTimeAgo(listing.created_at) : undefined}
        counts={{ comments: listing.comment_count }}
        fill={fill}
        // No bookmarks for listings on the server yet: the bookmark shows, but does nothing.
        onComment={() => setComments(true)}
        onPress={onPress}
        onPressSeller={(o) => seller?.user_id && openUser(seller.user_id, o, userPreview(seller))}
      />
      {comments ? (
        <CommentsSheet postId={listing.internal_id} entryType="listing" visible onClose={() => setComments(false)} />
      ) : null}
    </View>
  );
}

/** A grid of listing cards' row: the gap between them and the page's gutter. */
export const LISTING_GRID_ROW = { gap: 10, paddingHorizontal: GUTTER, marginBottom: 10 } as const;
