import React, { createContext, useContext, useState } from 'react';
import type { PostCardProps } from 'gandini';
import PlacePostsModal from './PlacePostsModal';
import { type SummaryOrigin } from '../ui/SummaryModal';
import type { PostPlace } from '../../types/api';

/** Set by the place's own page: its posts' place lines don't open the page they're on. */
export const CurrentPlaceContext = createContext<string | null>(null);

/** Where a post was made, for gandini, and the panel of every post made there. */
export function usePlaceLine(place?: PostPlace | null) {
  const insidePlace = useContext(CurrentPlaceContext);
  const [open, setOpen] = useState<{ origin: SummaryOrigin | null } | null>(null);
  if (!place?.place_id || !place.name) return { place: undefined, extras: null };
  const line: PostCardProps['place'] = {
    name: place.name,
    onPress: insidePlace === place.place_id ? undefined : (origin) => setOpen({ origin }),
  };
  const extras = <PlacePostsModal place={open ? place : null} origin={open?.origin} onClose={() => setOpen(null)} />;
  return { place: line, extras };
}
