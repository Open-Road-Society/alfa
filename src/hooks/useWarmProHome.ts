import { useEffect, useState } from 'react';
import {
  useGetProHomeQuery, useGetGroupPostsFeedInfiniteQuery, useGetGroupDiscussionFeedInfiniteQuery,
} from '../api/apiService';

/**
 * PRO › Home's data, loaded as the app opens (or `delay` ms after) and held
 * for as long as the home screen is up — so the PRO tab has it ready when
 * it's picked, and coming back to it never starts from nothing. The same
 * queries ProHomeScreen makes, so they share one cache: Home, then the Pro
 * group's posts and discussion once Home says which group it is.
 */
export function useWarmProHome(isPro: boolean, delay = 0) {
  const [waited, setWaited] = useState(delay === 0);
  useEffect(() => {
    if (waited) return undefined;
    const t = setTimeout(() => setWaited(true), delay);
    return () => clearTimeout(t);
  }, [waited, delay]);
  const on = isPro && waited;
  const { data } = useGetProHomeQuery(undefined, { skip: !on });
  const groupId = data?.group?.internal_id ?? '';
  useGetGroupPostsFeedInfiniteQuery({ groupId }, { skip: !on || !groupId });
  useGetGroupDiscussionFeedInfiniteQuery({ groupId }, { skip: !on || !groupId });
}
