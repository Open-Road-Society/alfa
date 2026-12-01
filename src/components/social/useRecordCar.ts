import { useGetPostTagsQuery, useGetCarQuery } from '../../api/apiService';
import { carHeroUrl } from '../../utils/image';
import type { Post } from '../../types/api';

/**
 * A car record (maintenance, restoration…) about a tagged car: the line that
 * says so — "added a maintenance record for their 2017 Subaru Forester" —
 * and the car's photo, which the cards tuck behind the author's. `carId` is
 * the tag the card's tagged row should leave out, since the header names it.
 *
 * Null for anything else, or until the car's loaded. The tags come off the
 * post when the endpoint sent them; the request is shared with PostContextRow.
 */
export function useRecordCar(post: Pick<Post, 'internal_id' | 'type' | 'category' | 'user_id' | 'tags'>) {
  const isRecord = post.type === 'record';
  const inlineTags = Array.isArray(post.tags) ? post.tags : null;
  const { data: fetchedTags } = useGetPostTagsQuery(post.internal_id, {
    skip: !isRecord || !!inlineTags || !post.internal_id,
  });
  const carId = isRecord
    ? ((inlineTags ?? fetchedTags ?? []).find((t: any) =>
        (t.tag_entry_type === 'garagecar' || t.tag_entry_type === 'car') && t.tag_internal_id,
      )?.tag_internal_id as string | undefined) ?? null
    : null;
  const { data: car } = useGetCarQuery(carId ?? '', { skip: !carId });
  if (!carId || !car) return null;
  return {
    carId,
    car,
    photo: carHeroUrl(car, 'thumb'),
    line: recordSentence(post.category, car, post.user_id),
    parts: recordParts(post.category, car, post.user_id),
  };
}

type RecordCarFields = { title?: string | null; year?: string | number | null; make?: string | null; model?: string | null; user_id?: string | null };

/** The sentence's pieces, for a card that styles them: the kind of record, "their " or not, and the car. */
export function recordParts(category: string | null | undefined, car: RecordCarFields, authorId?: string | null) {
  return {
    kind: category && category !== 'general' ? `${String(category).toLowerCase()} record` : 'record',
    whose: car.user_id && authorId && car.user_id === authorId ? 'their ' : '',
    name: car.title || [car.year, car.make, car.model].filter(Boolean).join(' ') || 'a car',
  };
}

/** "added a maintenance record for their 2017 Subaru Forester" — "their" only when it's the author's own car. */
export function recordSentence(category: string | null | undefined, car: RecordCarFields, authorId?: string | null): string {
  const { kind, whose, name } = recordParts(category, car, authorId);
  return `added a ${kind} for ${whose}${name}`;
}
