import { useGetUserCardQuery } from '../api/apiService';
import type { GarageCar, User } from '../types/api';

/**
 * A shared car's co-owner, for the second face on its card. Some responses
 * send them along (`coowner`); the lists send only `coowner_id`, so they're
 * fetched — once per member, the query cached and shared between cards, as
 * the cards already do for the owner.
 */
export function useCarCoOwner(car?: Pick<GarageCar, 'coowner_id' | 'coowner'> | null): User | null {
  const sent = car?.coowner?.username ? car.coowner : null;
  const { currentData: data } = useGetUserCardQuery(car?.coowner_id ?? '', { skip: !!sent || !car?.coowner_id });
  return sent ?? (car?.coowner_id ? (data as User | undefined) ?? null : null);
}
