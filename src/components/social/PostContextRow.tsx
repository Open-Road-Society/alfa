import React from 'react';
import { ContextRow } from 'gandini';
import type { ContextTileData, TileKind, Person } from 'gandini';
import UserSummaryModal from '../members/UserSummaryModal';
import CarSummaryModal from '../cars/CarSummaryModal';
import GroupSummaryModal from '../groups/GroupSummaryModal';
import EventSummaryModal from '../society/EventSummaryModal';
import { useGetPhotoSpotQuery } from '../../api/orsApi';
import { PhotoSpotSummaryModal } from '../../photography';
import {
  useGetGroupQuery, useGetUserByIdQuery, useGetCarQuery, useGetSocietyEventQuery,
  useGetPostTagsQuery,
} from '../../api/apiService';
import { type SummaryOrigin } from '../ui/SummaryModal';
import { firstGalleryUrl, carHeroUrl, imageUrl } from '../../utils/image';
import type { Post } from '../../types/api';
import SpotActions from '../photography/SpotActions';
import { isProGroup } from '../groups/GroupCard';

/**
 * What a post is attached to — its groups, and whoever and whatever is
 * tagged in it — drawn by gandini's ContextRow. This file fetches each
 * tile's subject and owns the summary panel a tile opens.
 */

type Kind = TileKind;


/** A member, as gandini draws them: username and photo, never a name. */
export function toPerson(user: any): Person | null {
  if (!user) return null;
  const photo = user.gallery?.[0]?.filename ?? user.profilePicture;
  return {
    username: user.username,
    avatarUri: imageUrl(photo, 'thumb'),
    user_id: user.user_id,
    avatarColor: user.avatarColor,
    pro: user.accountType === 'pro' || user.accountType === 'admin',
  };
}

type Tile = Omit<ContextTileData, 'key' | 'kind' | 'onPress' | 'href'>;
type Report = (key: string, tile: Tile | null) => void;

// One fetcher per tile: each subject is its own query, and a list of them
// can't be one hook. They draw nothing; they hand what they found up.
function useReport(key: string, report: Report, tile: Tile | null) {
  const sig = tile ? `${tile.name}|${tile.image ?? ''}|${tile.pro ? 1 : 0}|${tile.person?.avatarUri ?? ''}` : '';
  React.useEffect(() => { report(key, tile); }, [key, sig]); // eslint-disable-line react-hooks/exhaustive-deps
}
function GroupFetch({ id, k, report }: { id: string; k: string; report: Report }) {
  const { data: g } = useGetGroupQuery(id, { skip: !id });
  useReport(k, report, g ? { name: g.title ?? 'Group', image: firstGalleryUrl(g.banners, 'thumb') ?? firstGalleryUrl(g.gallery, 'thumb'), pro: isProGroup(g) } : null);
  return null;
}
function SpotFetch({ id, k, report }: { id: string; k: string; report: Report }) {
  const { data: s } = useGetPhotoSpotQuery(id, { skip: !id });
  useReport(k, report, s ? { name: s.title || 'Photo spot', image: firstGalleryUrl(s.gallery as any, 'thumb') } : null);
  return null;
}
function UserFetch({ id, k, report }: { id: string; k: string; report: Report }) {
  const { data: u } = useGetUserByIdQuery(id, { skip: !id });
  useReport(k, report, u ? { name: u.username, person: toPerson(u) } : null);
  return null;
}
function CarFetch({ id, k, report }: { id: string; k: string; report: Report }) {
  const { data: c } = useGetCarQuery(id, { skip: !id });
  useReport(k, report, c ? { name: c.title || [c.year, c.make, c.model].filter(Boolean).join(' ') || 'Car', image: carHeroUrl(c, 'thumb') } : null);
  return null;
}
function EventFetch({ id, k, report }: { id: string; k: string; report: Report }) {
  const { data: e } = useGetSocietyEventQuery(id, { skip: !id });
  useReport(k, report, e ? { name: e.title ?? 'Event', image: firstGalleryUrl(e.gallery, 'thumb') } : null);
  return null;
}
const FETCH = { group: GroupFetch, spot: SpotFetch, user: UserFetch, car: CarFetch, event: EventFetch } as const;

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

/**
 * The tiles for a post, ready for gandini, and what has to be mounted
 * beside them: the fetchers, and the summary panel a tile opens.
 */
export function useContextTiles(post: ContextSubject, omitGroupId?: string, omitUsers = false, omitCarId?: string | null) {
  const items = usePostContextItems(post, omitGroupId, omitUsers, omitCarId);
  const [found, setFound] = React.useState<Record<string, Tile | null>>({});
  const [open, setOpen] = React.useState<{ kind: Kind; id: string; origin: SummaryOrigin | null } | null>(null);
  const report = React.useCallback<Report>((key, tile) => setFound((f) => ({ ...f, [key]: tile })), []);
  const close = () => setOpen(null);

  const tiles: ContextTileData[] = items.flatMap((it) => {
    const t = found[it.key];
    if (!t) return [];
    return [{
      ...t,
      key: it.key,
      kind: it.kind,
      onPress: (origin: SummaryOrigin | null) => setOpen({ kind: it.kind, id: it.id, origin }),
    }];
  });

  const extras = (
    <>
      {items.map((it) => { const F = FETCH[it.kind]; return <F key={it.key} id={it.id} k={it.key} report={report} />; })}
      <UserSummaryModal userId={open?.kind === 'user' ? open.id : null} origin={open?.origin} onClose={close} />
      <CarSummaryModal carId={open?.kind === 'car' ? open.id : null} origin={open?.origin} onClose={close} />
      <GroupSummaryModal groupId={open?.kind === 'group' ? open.id : null} origin={open?.origin} onClose={close} />
      <EventSummaryModal eventId={open?.kind === 'event' ? open.id : null} origin={open?.origin} onClose={close} />
      {/* The spot's summary without its own tag tiles — SpotContextRow is
          built on this row, and drawing it here would be a loop. */}
      <PhotoSpotSummaryModal
        spotId={open?.kind === 'spot' ? open.id : null}
        onClose={close}
        renderContext={(spotId: string) => <SpotActions spotId={spotId} />}
      />
    </>
  );
  return { tiles, extras };
}

export default function PostContextRow({ post, omitGroupId, omitUsers = false, omitCarId, tight = false }: {
  post: ContextSubject;
  omitGroupId?: string;
  omitUsers?: boolean;
  omitCarId?: string | null;
  tight?: boolean;
}) {
  const { tiles, extras } = useContextTiles(post, omitGroupId, omitUsers, omitCarId);
  return (
    <>
      <ContextRow tiles={tiles} tight={tight} />
      {extras}
    </>
  );
}
