import { useCallback } from 'react';
import { useLazyGetPublicUserQuery } from '../api/apiService';
import { useSummary } from '../providers/SummaryProvider';
import { userPreview } from '../components/members/UserSummaryModal';

/**
 * Opens the summary of the member an @username names — gandini's
 * useOpenMention. Through useSummary, so a screen over the app opens its own
 * panel (SummaryOverride). Nobody by that name: nothing happens.
 */
export function useOpenMention() {
  const { openUser } = useSummary();
  const [fetchUser] = useLazyGetPublicUserQuery();
  return useCallback(async (username: string) => {
    try {
      // "@matt-nice car" reads as one handle: nobody by it, and it's @matt.
      const start = username.match(/^\w+/)?.[0] ?? username;
      const user = await fetchUser(username, true).unwrap()
        .catch((err) => { if (start === username) throw err; return fetchUser(start, true).unwrap(); });
      if (user?.user_id) openUser(user.user_id, null, userPreview(user));
    } catch {
      // Nobody by that name.
    }
  }, [fetchUser, openUser]);
}
