import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import type { PickItem, TagPickerProps, DropdownRow } from 'gandini';
import {
  useSearchQuery, useGetPreviouslyTaggedUsersQuery, useGetUserGarageQuery,
  useGetRecentPostPlacesQuery, useLazySearchPlacesQuery, useLazyGetPlaceDetailsQuery,
} from '../../api/apiService';
import { useRoomAbove } from '../../keyboard/FormScrollView';
import { useAppSelector } from '../../store/store';
import { carHeroUrl, firstGalleryUrl, imageUrl } from '../../utils/image';
import { toPerson } from '../../utils/person';
import { userTag, type TagItem } from '../social/PostTagPicker';
import { garageCarTag } from '../social/GarageCarStrip';
import { postPlaceFrom } from '../social/PostLocationField';
import type { PlacePrediction, PostPlace } from '../../types/api';

/**
 * The data behind a post's TagPicker (gandini): each section's searches,
 * recents and choices, as PickItems. gandini draws; this fetches, and turns
 * each pick back into the TagItem / place / group the form keeps.
 */

type Section = TagPickerProps['sections'][number];

/** How many suggestions a search offers. */
const MAX_RESULTS = 8;
/** How many recent places, before the search is the better route. */
const RECENT_PLACES = 6;
/** Room above the keyboard a search's list asks for — see useRoomAbove. */
const LIST_ROOM = 220;
const PLACE_MIN_QUERY = 3;
const PLACE_DEBOUNCE_MS = 350;

function useDebounced(value: string, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value.trim()), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

/** A tag as gandini draws it: a member or a car by its avatar, anything else by its photo or its kind's icon. */
export function tagPick(t: TagItem): PickItem {
  if (t.kind === 'user') {
    return { id: t.id, label: t.label.replace(/^@/, ''), person: toPerson(t.avatarUser ?? { username: t.label.replace(/^@/, '') }) };
  }
  // A car: its round avatar — its photo, or the car mark.
  if (t.kind === 'car') return { id: t.id, label: t.label, car: { photoUri: t.image ?? null } };
  return { id: t.id, label: t.label, photoUri: t.image ?? null, icon: t.kind === 'event' ? 'calendar' : 'tag' };
}

/** The search box's message and rows, as every tag search shows them. */
function suggest(query: string, found: TagItem[], picked: TagItem[], onPick: (t: TagItem) => void): Pick<NonNullable<Section['search']>, 'message' | 'results'> {
  const q = query.trim();
  if (q.length === 0) return {};
  if (q.length === 1) return { message: 'Keep typing…' };
  const ids = new Set(picked.map((t) => t.id));
  const rows: DropdownRow[] = found.filter((t) => !ids.has(t.id)).slice(0, MAX_RESULTS).map((t) => ({
    key: t.id, item: tagPick(t), add: true, onPress: () => onPick(t),
  }));
  return rows.length ? { results: rows } : { message: 'No matches' };
}

/** Google places, as AddressField finds them: debounced, one billable session per pick. */
function usePlaceSearch(onPicked: (p: PostPlace) => void) {
  const [query, setQuery] = useState('');
  const [predictions, setPredictions] = useState<PlacePrediction[]>([]);
  const [search, { isFetching }] = useLazySearchPlacesQuery();
  const [fetchDetails] = useLazyGetPlaceDetailsQuery();
  const newSession = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const session = useRef(newSession());

  useEffect(() => {
    const q = query.trim();
    if (q.length < PLACE_MIN_QUERY) { setPredictions([]); return undefined; }
    const t = setTimeout(async () => {
      try {
        const result = await search({ q, session: session.current }).unwrap();
        setPredictions(result.predictions ?? []);
      } catch {
        setPredictions([]);
      }
    }, PLACE_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = useCallback(async (p: PlacePrediction) => {
    setPredictions([]);
    try {
      const { place } = await fetchDetails({ place_id: p.place_id, session: session.current }).unwrap();
      // No coordinate: the field keeps the text for another go.
      const found = place ? postPlaceFrom(place, p.primary) : null;
      if (found) { setQuery(''); onPicked(found); }
    } catch {
      /* the field keeps the text; try again */
    } finally {
      session.current = newSession();
    }
  }, [fetchDetails, onPicked]);

  return { query, setQuery, predictions, busy: isFetching, pick };
}

export function usePostPickSections({
  users, cars, events, onToggleTag,
  place, onPlaceChange,
  isPublic, onTogglePublic, groups, selectedGroupIds, onToggleGroup,
}: {
  users: TagItem[];
  cars: TagItem[];
  events: TagItem[];
  onToggleTag: (t: TagItem) => void;
  place: PostPlace | null;
  onPlaceChange: (p: PostPlace | null) => void;
  isPublic: boolean;
  onTogglePublic: () => void;
  groups: { internal_id: string; title?: string }[];
  selectedGroupIds: string[];
  onToggleGroup: (id: string) => void;
}): Section[] {
  const myId = useAppSelector((s) => s.auth.userInfo?.user_id);

  // ── Searches ──
  const [userQ, setUserQ] = useState('');
  const [carQ, setCarQ] = useState('');
  const [eventQ, setEventQ] = useState('');
  const dUser = useDebounced(userQ);
  const dCar = useDebounced(carQ);
  const dEvent = useDebounced(eventQ);
  const { data: userSearch, isFetching: userBusy } = useSearchQuery(dUser, { skip: dUser.length < 2 });
  const { data: carSearch, isFetching: carBusy } = useSearchQuery(dCar, { skip: dCar.length < 2 });
  const { data: eventSearch, isFetching: eventBusy } = useSearchQuery(dEvent, { skip: dEvent.length < 2 });

  const toCar = (c: any): TagItem => ({
    id: c.internal_id,
    label: [c.year, c.make, c.model].filter(Boolean).join(' ') || c.title || 'Car',
    kind: 'car',
    image: carHeroUrl(c, 'thumb'),
  });
  const toEvent = (e: any): TagItem => ({
    id: e.internal_id,
    label: e.title || 'Event',
    kind: 'event',
    image: firstGalleryUrl(e.gallery, 'thumb') ?? (e.hero_image ? imageUrl(e.hero_image, 'thumb') : null),
  });

  // ── Tiles: who you've tagged lately (never yourself), your own cars ──
  const { data: recentUsers } = useGetPreviouslyTaggedUsersQuery();
  const recentTags: TagItem[] = (recentUsers?.users ?? []).filter((u: any) => !myId || u.user_id !== myId).map(userTag);
  const { data: garage } = useGetUserGarageQuery();
  const garageTags: TagItem[] = (garage?.entries ?? []).map((car: any) => ({ ...garageCarTag(car), image: carHeroUrl(car, 'thumb') }));

  // ── Places ──
  const signedIn = !!myId;
  const { data: recentPlaces } = useGetRecentPostPlacesQuery(undefined, { skip: !signedIn });
  const places = useMemoPlaces(place, (recentPlaces?.places ?? []).slice(0, RECENT_PLACES));
  const placeSearch = usePlaceSearch(onPlaceChange);

  // ── The keyboard: each search is brought down onto it, its list given the room above ──
  const rooms = [useRoomAbove(LIST_ROOM), useRoomAbove(LIST_ROOM), useRoomAbove(LIST_ROOM), useRoomAbove(LIST_ROOM)];
  const wrap = (i: number) => (field: React.ReactNode) => (
    <View ref={rooms[i].ref} collapsable={false}>{field}</View>
  );

  /** Tiles for these tags, each ticked if it's picked; a tap toggles the tag. */
  const tagTiles = (tags: TagItem[], picked: TagItem[]) => {
    const ids = new Set(picked.map((t) => t.id));
    return tags.map((t) => ({ item: tagPick(t), on: ids.has(t.id) }));
  };
  const byId = (lists: TagItem[][]) => (item: PickItem) => {
    for (const list of lists) {
      const t = list.find((x) => x.id === item.id);
      if (t) { onToggleTag(t); return; }
    }
  };

  const tagSearch = (i: number, value: string, setValue: (s: string) => void, placeholder: string, busy: boolean, found: TagItem[], picked: TagItem[]) => ({
    value,
    onChange: setValue,
    placeholder,
    busy,
    onFocus: rooms[i].onFocus,
    onBlur: rooms[i].onBlur,
    ...suggest(value, found, picked, (t) => { onToggleTag(t); setValue(''); }),
  });

  return [
    {
      key: 'people',
      title: 'Tag People',
      icon: 'user',
      chips: users.map(tagPick),
      onRemoveChip: byId([users]),
      tiles: tagTiles(recentTags, users),
      // Faces and names; one you pick leaves the row for the pills above it.
      // Never tagged anyone: no row at all.
      tileVariant: 'face',
      onPressTile: byId([recentTags]),
      search: tagSearch(0, userQ, setUserQ, 'Search members…', userBusy, (userSearch?.users ?? []).map(userTag), users),
      wrapSearch: wrap(0),
    },
    {
      key: 'cars',
      title: 'Tag Cars',
      icon: 'car',
      chips: cars.map(tagPick),
      onRemoveChip: byId([cars]),
      tiles: tagTiles(garageTags, cars),
      // Faces and names, as the people row; one you pick leaves the row for
      // the pills above it. No cars in your garage: no row at all.
      tileVariant: 'face',
      onPressTile: byId([garageTags]),
      // The field is for cars that aren't yours; yours are the tiles.
      search: tagSearch(1, carQ, setCarQ, 'Search other cars…', carBusy, (carSearch?.cars ?? []).map(toCar), cars),
      wrapSearch: wrap(1),
    },
    {
      key: 'events',
      title: 'Tag Events',
      icon: 'calendar',
      chips: events.map(tagPick),
      onRemoveChip: byId([events]),
      search: tagSearch(2, eventQ, setEventQ, 'Search events…', eventBusy, (eventSearch?.events ?? []).map(toEvent), events),
      wrapSearch: wrap(2),
    },
    {
      key: 'location',
      title: 'Add a Location',
      icon: 'pin',
      // One place per post: its tile is ticked, and tapping it again takes it off.
      tiles: places.map((p) => ({ item: { id: p.place_id, label: p.name, icon: 'pin' }, on: place?.place_id === p.place_id })),
      tileVariant: 'pill',
      onPressTile: (item) => {
        if (place?.place_id === item.id) { onPlaceChange(null); return; }
        const p = places.find((x) => x.place_id === item.id);
        if (p) onPlaceChange(p);
      },
      // Picked, the search goes.
      search: place ? null : {
        value: placeSearch.query,
        onChange: placeSearch.setQuery,
        placeholder: 'Search for a place…',
        busy: placeSearch.busy,
        onFocus: rooms[3].onFocus,
        onBlur: rooms[3].onBlur,
        results: placeSearch.predictions.map((p) => ({
          key: p.place_id,
          item: { id: p.place_id, label: p.primary, icon: 'pin' },
          sub: p.secondary,
          onPress: () => { void placeSearch.pick(p); },
        })),
      },
      wrapSearch: wrap(3),
    },
    {
      key: 'postTo',
      title: 'Post To',
      icon: 'send',
      // Public first: it's the default, the one every post decides for or against.
      tiles: [
        { item: { id: '__public', label: 'Public', icon: 'globe' }, on: isPublic },
        ...groups.map((g) => ({ item: { id: g.internal_id, label: g.title ?? 'Group', icon: 'users' as const }, on: selectedGroupIds.includes(g.internal_id) })),
      ],
      tileVariant: 'pill',
      onPressTile: (item) => (item.id === '__public' ? onTogglePublic() : onToggleGroup(item.id)),
      note: groups.length === 0 ? "You're not a member of any groups yet." : null,
    },
  ];
}

/** The recent places, with the picked one at the front if search found it — so it has a tile too. */
function useMemoPlaces(picked: PostPlace | null, recents: { place_id: string; name: string; address?: string | null; lat: number; lng: number }[]): PostPlace[] {
  const list: PostPlace[] = recents.map((p) => ({ place_id: p.place_id, name: p.name, address: p.address ?? null, lat: p.lat, lng: p.lng }));
  return picked && !list.some((p) => p.place_id === picked.place_id) ? [picked, ...list] : list;
}
