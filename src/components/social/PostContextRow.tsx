import React from 'react';
import {
  View, StyleSheet, ScrollView, Dimensions, type DimensionValue,
} from 'react-native';
import { Text } from '../../theme/Text';
import { Image } from '../ui/AppImage';
import UserSummaryModal from '../members/UserSummaryModal';
import Avatar from '../ui/Avatar';
import CarSummaryModal from '../cars/CarSummaryModal';
import GroupSummaryModal from '../groups/GroupSummaryModal';
import EventSummaryModal from '../society/EventSummaryModal';
import { Users, Car as CarIcon, User as UserIcon, Calendar, MapPin } from 'lucide-react-native';
import { useGetPhotoSpotQuery } from '../../api/orsApi';
import { PhotoSpotSummaryModal } from '../../photography';
import {
  useGetGroupQuery, useGetUserByIdQuery, useGetCarQuery, useGetSocietyEventQuery,
  useGetPostTagsQuery,
} from '../../api/apiService';
import { SummaryTouchable, type SummaryOrigin } from '../ui/SummaryModal';
import { useColors } from '../../hooks/useColors';
import { colors } from '../../constants/colors';
import { firstGalleryUrl, carHeroUrl } from '../../utils/image';
import type { Post } from '../../types/api';
import { PILL_RADIUS, COLOR_BLACK, COLOR_WHITE } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';
import SpotActions from '../photography/SpotActions';
import SteeringWheel from '../ui/SteeringWheel';
import { isProGroup } from '../groups/GroupCard';

const SCREEN_WIDTH = Dimensions.get('window').width;
/** The card's own horizontal inset — tiles line up with everything else on it. */
const GUTTER = 6;
const GAP = 6;
/** A tile's height, and the side of the square picture that fills its left end. */
const TILE_H = 44;

/**
 * How wide each tile is, given how many there are — or undefined to share the
 * row evenly.
 *
 * Two share the row's width, however wide the card is, so the inset is the
 * same on both sides. One alone sizes to its name instead (see `solo`) —
 * running the full width made a single tag the loudest thing on the card.
 * (Sized off the screen they ran past the card's right edge once the feed gave
 * cards a side margin.) Past two the row genuinely scrolls, and the tiles go narrower than
 * half so the next one is visibly cut off by the edge — the peek is the only
 * thing that says there is more.
 */
function tileWidth(count: number): DimensionValue | undefined {
  if (count <= 2) return undefined;
  return SCREEN_WIDTH * 0.4;
}

type Kind = 'group' | 'user' | 'car' | 'event' | 'spot';

const KIND_BADGE: Record<Kind, { label: string; bg: string }> = {
  group: { label: 'Group', bg: colors.badgeGroup },
  user:  { label: 'User',  bg: colors.badgeGarage },
  car:   { label: 'Car',   bg: colors.badgeRecord },
  event: { label: 'Event', bg: colors.badgeEvent },
  spot:  { label: 'Spot',  bg: colors.badgeSpot },
};

const KIND_ICON = {
  group: Users,
  user:  UserIcon,
  car:   CarIcon,
  event: Calendar,
  spot:  MapPin,
} as const;

/**
 * One tile.
 *
 * A row: the subject's picture as a square filling the left end, and the
 * badge over the name beside it, on a near-black ground. It used to be the
 * picture pushed back under a scrim with the words over it — a second photo
 * on a card that already has one, and a dark picture under a dark badge left
 * neither readable. Stacked badge-and-name rather than side by side: at 40%
 * of a phone's width a badge and a name on one line leave the name about four
 * characters, and the name is the half that matters.
 */
function Tile({ kind, name, image, picture, width, compact, solo, pro, onPress }: {
  kind: Kind;
  name: string;
  image?: string | null;
  /** Drawn in the picture's square instead of `image` — a member's avatar. */
  picture?: React.ReactNode;
  /** Undefined: take an even share of the row (see tileWidth). */
  width?: DimensionValue;
  /** Sharing the row with others: the name goes smaller and bolder to fit. */
  compact?: boolean;
  /** Alone in the row: as wide as its name, capped, rather than the full width. */
  solo?: boolean;
  /**
   * Pro Drivers: the tile in the Pro red with black words, a black badge, and
   * the wheel before the name — as the group's own card wears it (GroupCard).
   */
  pro?: boolean;
  onPress: (origin: SummaryOrigin | null) => void;
}) {
  const c = useColors();
  const badge = KIND_BADGE[kind];
  const Icon = KIND_ICON[kind];

  return (
    // `SummaryTouchable`, not a plain button: it hands its own rectangle to the
    // press handler so the panel it opens can grow out of this tile rather
    // than appearing from nowhere.
    <SummaryTouchable
      style={[styles.tile, pro && styles.tilePro, solo ? styles.tileSolo : width != null ? { width } : styles.tileShare]}
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityLabel={`${badge.label}: ${name}`}
    >
      {picture ? (
        <View style={[styles.thumb, styles.pictureClip]}>{picture}</View>
      ) : image ? (
        // Clipped by a frame rather than rounded itself: an image given
        // per-corner radii can draw stretched to its box instead of cropped
        // to it, which squashed a wide car photo into the square.
        <View style={[styles.thumb, styles.pictureClip]}>
          <Image source={{ uri: image }} style={StyleSheet.absoluteFill} contentFit="cover" />
        </View>
      ) : (
        <View style={[styles.thumb, styles.blank, { backgroundColor: kind === 'group' ? COLOR_BLACK : c.segment }]}>
          <Icon size={16} color={c.grey} />
        </View>
      )}
      <View style={[styles.body, solo && styles.bodySolo]}>
        <View style={[styles.badge, pro ? styles.badgePro : { backgroundColor: badge.bg }]}>
          <Text style={[styles.badgeText, pro && styles.badgeTextPro]}>{badge.label}</Text>
        </View>
        <View style={styles.nameRow}>
          {pro ? <SteeringWheel size={compact ? 12 : 13} color={COLOR_BLACK} strokeWidth={2.4} /> : null}
          <Text
            style={[styles.name, { color: pro ? COLOR_BLACK : c.grey }, compact && styles.nameCompact, pro && styles.namePro]}
            numberOfLines={1}
          >{name}</Text>
        </View>
      </View>
    </SummaryTouchable>
  );
}

// ── One per kind: each resolves its own subject ──────────────────────────────
// Separate components rather than a lookup in the parent, so every hook runs
// unconditionally and the number of them doesn't change with the data.

type Open = (origin: SummaryOrigin | null) => void;
type TileProps = { id: string; width?: DimensionValue; compact?: boolean; solo?: boolean; onOpen: Open };

function GroupTile({ id, width, compact, solo, onOpen }: TileProps) {
  const { data: group } = useGetGroupQuery(id, { skip: !id });
  if (!group) return null;
  return (
    <Tile
      kind="group"
      name={group.title ?? 'Group'}
      image={firstGalleryUrl(group.banners, 'thumb') ?? firstGalleryUrl(group.gallery, 'thumb')}
      width={width}
      compact={compact}
      solo={solo}
      pro={isProGroup(group)}
      onPress={onOpen}
    />
  );
}

function SpotTile({ id, width, compact, solo, onOpen }: TileProps) {
  const { data: spot } = useGetPhotoSpotQuery(id, { skip: !id });
  if (!spot) return null;
  return (
    <Tile
      kind="spot"
      name={spot.title || 'Photo spot'}
      image={firstGalleryUrl(spot.gallery as any, 'thumb')}
      width={width}
      compact={compact}
      solo={solo}
      onPress={onOpen}
    />
  );
}

function UserTile({ id, width, compact, solo, onOpen }: TileProps) {
  const { data: user } = useGetUserByIdQuery(id, { skip: !id });
  if (!user) return null;
  return (
    <Tile
      kind="user"
      name={user.username}
      // The member's own avatar, square: their photo, or their colour and
      // initials when they have none — the same face they wear everywhere
      // else, rather than a grey person glyph.
      picture={<Avatar user={user} size={TILE_H} radius={0} edge={false} />}
      width={width}
      compact={compact}
      solo={solo}
      onPress={onOpen}
    />
  );
}

function CarTile({ id, width, compact, solo, onOpen }: TileProps) {
  const { data: car } = useGetCarQuery(id, { skip: !id });
  if (!car) return null;
  const name = car.title || [car.year, car.make, car.model].filter(Boolean).join(' ') || 'Car';
  return (
    <Tile
      kind="car"
      name={name}
      image={carHeroUrl(car, 'thumb')}
      width={width}
      compact={compact}
      solo={solo}
      onPress={onOpen}
    />
  );
}

/** The stand-in for an event with no photo — the same one EventImage uses. */
const EVENT_FALLBACK = require('../../../assets/event-image.jpg');

function EventTile({ id, width, compact, solo, onOpen }: TileProps) {
  /**
   * A society event, not the legacy `Event`.
   *
   * There are two event collections behind two endpoints, and an event tag
   * always points at the newer one: the tag picker's suggestions come from
   * search, and search's `events` are SocietyEvents. Resolving them through
   * `api/event/detail` found nothing, so the tile rendered null and vanished —
   * while still counting toward the tile widths, which is why a post tagged
   * with an event showed one half-width tile and a gap.
   *
   * It's also the collection the sheet these open reads from, so this is now
   * the same event end to end.
   */
  const { data: event } = useGetSocietyEventQuery(id, { skip: !id });
  if (!event) return null;
  const photo = firstGalleryUrl(event.gallery, 'thumb');
  return (
    <Tile
      kind="event"
      name={event.title ?? 'Event'}
      image={photo}
      // No photo: the events' shared stand-in, blurred like EventImage's so it
      // reads as a stand-in — but without its dark scrim, which at this size
      // left a black square.
      picture={photo ? undefined : (
        <Image source={EVENT_FALLBACK} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={12} />
      )}
      width={width}
      compact={compact}
      solo={solo}
      onPress={onOpen}
    />
  );
}

/** Server entry types, normalised. */
function kindFromEntryType(t?: string): Exclude<Kind, 'group'> | null {
  if (t === 'user') return 'user';
  if (t === 'garagecar' || t === 'car') return 'car';
  if (t === 'event') return 'event';
  if (t === 'photospot') return 'spot';
  return null;
}

/**
 * Everything this post is attached to, as one scrolling row.
 *
 * A post used to say only where it was posted — a single group banner — and
 * said nothing at all about who or what was tagged in it, which was information
 * the post already carried and the card simply dropped. Groups and tags are the
 * same kind of fact ("this post is connected to that thing"), so they're one
 * row rather than a banner plus a list somewhere else.
 *
 * Groups lead, because where a post lives frames everything else about it.
 *
 * Tags come off the post when the endpoint attached them — the feed batches
 * them server-side — and are fetched only when it didn't. Each tile still
 * resolves its own subject, which is cached, so a feed full of posts tagging
 * the same car costs one request for it.
 */
/**
 * The minimum a thing needs to have a context row.
 *
 * Narrower than `Post` on purpose: the row only ever reads an id, the groups
 * and the tags, and typing it that way is what lets a photo spot — which is not
 * a post and never will be — use the same row against the same generic Tag
 * records. See `components/photography/SpotContextRow`.
 */
export type ContextSubject = Pick<Post, 'internal_id'> &
  Partial<Pick<Post, 'group_ids' | 'group_id' | 'tags'>>;

/**
 * The tiles PostContextRow would draw for this post — its groups, then its
 * tags. Exported so a card can tell whether the row is there before laying
 * out what follows it; the tags query is shared, so asking twice costs nothing.
 */
export function usePostContextItems(post: ContextSubject, omitGroupId?: string, omitUsers = false, omitCarId?: string | null) {
  const groupIds = React.useMemo(() => {
    const ids = post.group_ids?.length ? post.group_ids : [post.group_id];
    return [...new Set(ids.filter((id) => id && id !== omitGroupId) as string[])];
  }, [post.group_ids, post.group_id, omitGroupId]);

  // The feed sends tags with the post; other surfaces don't, and only those pay
  // for a request.
  const inlineTags = Array.isArray(post.tags) ? post.tags : null;
  const { data: fetchedTags } = useGetPostTagsQuery(post.internal_id, {
    skip: !!inlineTags || !post.internal_id,
  });
  const tags = inlineTags ?? fetchedTags ?? [];

  const items = React.useMemo(() => {
    const out: { key: string; kind: Kind; id: string }[] =
      groupIds.map((id) => ({ key: `group-${id}`, kind: 'group' as Kind, id }));

    tags.forEach((t: any) => {
      const kind = kindFromEntryType(t.tag_entry_type);
      const id = t.tag_internal_id;
      if (!kind || !id) return;
      if (omitUsers && kind === 'user') return;
      if (omitCarId && kind === 'car' && id === omitCarId) return;
      const key = `${kind}-${id}`;
      // The same car tagged twice is one tile.
      if (out.some((o) => o.key === key)) return;
      out.push({ key, kind, id });
    });

    return out;
  }, [groupIds, tags, omitUsers, omitCarId]);

  return items;
}

export default function PostContextRow({ post, omitGroupId, omitUsers = false, omitCarId, tight = false }: {
  post: ContextSubject;
  /**
   * A group not to show — the one whose page this row is on. A post seen
   * from inside its group doesn't need to be told which group it's in.
   */
  omitGroupId?: string;
  /**
   * No tiles for tagged members — the feed card shows them on its action
   * rail instead (the tag and faces, see PostActionRail).
   */
  omitUsers?: boolean;
  /** A tagged car not to show — one the card's header already names (a car record's). */
  omitCarId?: string | null;
  /**
   * Less room under the tiles — for a card where the place line follows, so
   * the location reads as part of the same footnote rather than a stray line.
   */
  tight?: boolean;
}) {
  /**
   * Which panel is open, and where it should grow from.
   *
   * One piece of state rather than one per kind: only one panel is ever open,
   * and tracking them separately is how you end up with two on screen.
   */
  const [open, setOpen] = React.useState<
    { kind: Kind; id: string; origin: SummaryOrigin | null } | null
  >(null);

  const items = usePostContextItems(post, omitGroupId, omitUsers, omitCarId);

  if (items.length === 0) return null;

  /**
   * A tap summarises; it doesn't travel.
   *
   * Every one of these tiles is a detour from the post you were reading, and
   * sending you to a whole screen to answer "which car is that" costs the
   * place you were in. The panels all carry their own "view more" for when the
   * answer is worth leaving for.
   *
   * Events too: a post tagged with one is mostly about a day that's past, so
   * it opens a summary of the event (EventSummaryModal) rather than the
   * calendar's full sheet.
   */
  const openFor = (kind: Kind, id: string) => (origin: SummaryOrigin | null) => {
    setOpen({ kind, id, origin });
  };

  const width = tileWidth(items.length);
  // Nothing to scroll when the tiles already fit, and a scrollable row that
  // can't move swallows a horizontal swipe the carousel above it might want.
  const scrolls = items.length > 2;

  const tiles = items.map((item) => {
    const props = {
      id: item.id, width, compact: items.length > 1, solo: items.length === 1,
      onOpen: openFor(item.kind, item.id),
    };
    if (item.kind === 'group') return <GroupTile key={item.key} {...props} />;
    if (item.kind === 'user')  return <UserTile key={item.key} {...props} />;
    if (item.kind === 'car')   return <CarTile key={item.key} {...props} />;
    if (item.kind === 'spot')  return <SpotTile key={item.key} {...props} />;
    return <EventTile key={item.key} {...props} />;
  });

  const close = () => setOpen(null);

  return (
    <>
      {scrolls ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.scroller}
          contentContainerStyle={[styles.strip, tight && styles.stripTight]}
        >
          {tiles}
        </ScrollView>
      ) : (
        <View style={[styles.strip, tight && styles.stripTight]}>{tiles}</View>
      )}

      <UserSummaryModal
        userId={open?.kind === 'user' ? open.id : null}
        origin={open?.origin}
        onClose={close}
      />
      <CarSummaryModal
        carId={open?.kind === 'car' ? open.id : null}
        origin={open?.origin}
        onClose={close}
      />
      <GroupSummaryModal
        groupId={open?.kind === 'group' ? open.id : null}
        origin={open?.origin}
        onClose={close}
      />
      <EventSummaryModal
        eventId={open?.kind === 'event' ? open.id : null}
        origin={open?.origin}
        onClose={close}
      />
      {/* The spot's summary without its own tag tiles — SpotContextRow is
          built on this row, and drawing it here would be a loop. */}
      <PhotoSpotSummaryModal
        spotId={open?.kind === 'spot' ? open.id : null}
        onClose={close}
        renderContext={(spotId) => <SpotActions spotId={spotId} />}
      />
    </>
  );
}
const styles = StyleSheet.create({
  // `flexGrow: 0` or the row takes the height left over in the card's column
  // and stretches the tiles to fill it.
  scroller: { flexGrow: 0, flexShrink: 0 },
  strip: {
    flexDirection: 'row', alignItems: 'center', gap: GAP,
    // Room under the tiles too, now the card can end on them — the likes row
    // that followed moved onto the photo. With nothing tagged the row isn't
    // drawn at all, so the card ends on its image, flush.
    paddingHorizontal: GUTTER, paddingTop: 8, paddingBottom: 8,
  },
  stripTight: { paddingBottom: 2 },
  // A translucent black ground, no edge of its own: the picture at the left end
  // and the dip below the card's grey are what give it a shape.
  tile: {
    height: TILE_H,
    borderRadius: 12, overflow: 'hidden',
    backgroundColor: 'rgba(0,0,0,0.3)',
    flexDirection: 'row', alignItems: 'center',
  },
  tilePro: { backgroundColor: colors.pro },
  tileShare: { flex: 1 },
  tileSolo: { maxWidth: '65%' },
  // The picture fills the tile's left end, square. Its outer corners are
  // clipped by the tile's own; the inner two are rounded so it reads as a
  // picture set into the tile rather than a strip cut off it.
  thumb: {
    width: TILE_H, height: TILE_H, flexShrink: 0,
    borderTopRightRadius: 8, borderBottomRightRadius: 8,
  },
  blank: { alignItems: 'center', justifyContent: 'center' },
  pictureClip: { overflow: 'hidden' },
  body: {
    flex: 1, minWidth: 0,
    alignItems: 'flex-start', justifyContent: 'center', gap: 3,
    paddingHorizontal: 10,
  },
  // Sized to the name rather than stretched to the tile — the tile itself has
  // no width to stretch into when it's alone.
  bodySolo: { flex: 0, flexShrink: 1 },
  // `alignSelf` keeps the badge the width of its word rather than the width of
  // the name under it.
  // At 80%, like the type and category pills on the post's photo.
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 6, paddingVertical: 1.5, borderRadius: PILL_RADIUS,
    opacity: 0.8,
  },
  badgeText: {
    fontSize: 8, fontFamily: FONT_INTER.extrabold, color: COLOR_BLACK,
  },
  // Solid, not at 80%: on the red a see-through black goes muddy.
  badgePro: { backgroundColor: COLOR_BLACK, opacity: 1 },
  badgeTextPro: { color: COLOR_WHITE },
  // The name, with the wheel before it on Pro Drivers.
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '100%' },
  // Regular weight: the badge above it is already doing the emphasis, and two
  // bold things stacked read as one loud block.
  name: {
    maxWidth: '100%',
    fontSize: 13, fontFamily: FONT_INTER.medium,
  },
  // Two or more across: less room per name, so smaller — and bolder, so the
  // smaller size still carries.
  nameCompact: { fontSize: 11.5, fontFamily: FONT_INTER.semibold },
  // Bolder on the red, as the group card's title is.
  namePro: { fontFamily: FONT_INTER.bold, flexShrink: 1 },
});
