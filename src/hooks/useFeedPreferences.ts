import { useCallback, useMemo } from 'react';
import {
  useGetLoggedInUserQuery,
  useUpdateFeedPreferencesMutation,
} from '../api/apiService';
import type {
  FeedPreferences, FeedSort, FeedContent, FeedContentKey, SetupPrompt,
} from '../types/api';

/** The feed's orders, in the order the panel lists them; the label is also the line over the feed. See horacio's helpers/feedPrefs. */
export const FEED_SORTS: { key: FeedSort; label: string; description?: string }[] = [
  { key: 'auto',      label: 'Recent activity', description: 'People you follow, near you and in your groups' },
  { key: 'recent',    label: 'All member activity', description: 'Everything, newest first, whoever posted it' },
  { key: 'popular',   label: 'Most popular activity' },
  { key: 'following', label: 'Members you follow' },
];

/** The kinds of row the feed mixes, in the order the panel lists them. */
export const FEED_CONTENT: { key: FeedContentKey; label: string }[] = [
  { key: 'posts',     label: 'Posts' },
  { key: 'cars',      label: 'Garage cars' },
  { key: 'mods',      label: 'Mods' },
  { key: 'galleries', label: 'Galleries' },
  { key: 'routes',    label: 'Routes' },
  { key: 'spots',     label: 'Photo spots' },
  { key: 'groups',    label: 'Group activity' },
];

export const DEFAULT_FEED_SORT: FeedSort = 'auto';
export const DEFAULT_FEED_CONTENT: FeedContent = {
  posts: true, cars: true, mods: true, galleries: true, routes: true, spots: true, groups: true,
};

/** The home feed's closable suggestion rows — gandini's, shared with murray. */
export type { SuggestionRow } from 'gandini/tokens';
import { isSuggestionRowHidden, SUGGESTION_ROW_KEY, type SuggestionRow } from 'gandini/tokens';

/**
 * The home feed's "stop showing me this" state.
 *
 * Every dismissal lives on the user record rather than on the device, so closing
 * a module on your phone also closes it on your tablet. That makes the logged-in
 * user query the source of truth here — the auth slice's cached `userInfo` is
 * written at sign-in and wouldn't see a change made later in the session.
 *
 * A temporary hide is stored as a date rather than counted down, so nothing has
 * to run to bring a row back: the comparison simply stops being true.
 */
export function useFeedPreferences() {
  const { data: user } = useGetLoggedInUserQuery();
  const [updatePreferences] = useUpdateFeedPreferencesMutation();

  const prefs: FeedPreferences | undefined = user?.feedPreferences;

  /**
   * Each suggestion row closes on its own. The old both-at-once setting still
   * counts, so anyone who closed the pair before this keeps them closed.
   */
  const isRowHidden = useCallback((row: SuggestionRow) => isSuggestionRowHidden(prefs as any, row), [prefs]);

  const hideRow = useCallback(
    (row: SuggestionRow, mode: 'temporary' | 'permanent') =>
      updatePreferences({ [SUGGESTION_ROW_KEY[row]]: mode }),
    [updatePreferences],
  );

  /** Steps of the profile setup card waved off — for good, on every device. */
  const dismissedSetupPrompts = prefs?.dismissedSetupPrompts ?? [];

  const dismissSetupPrompt = useCallback(
    (step: SetupPrompt) => updatePreferences({ dismissSetupPrompt: step }),
    [updatePreferences],
  );

  /**
   * How the home feed is built. Read through the defaults, so an account the
   * server's backfill hasn't reached — or a signed-out visitor — gets the feed
   * as it always was.
   */
  const feedSort: FeedSort = prefs?.sort ?? DEFAULT_FEED_SORT;
  const feedContent = useMemo<FeedContent>(
    () => ({ ...DEFAULT_FEED_CONTENT, ...prefs?.content }),
    [prefs?.content],
  );

  /** Saved to the account, applied at once (see the mutation's optimistic patch). */
  const setFeedPrefs = useCallback(
    (next: { sort?: FeedSort; content?: Partial<FeedContent> }) => updatePreferences(next),
    [updatePreferences],
  );

  return {
    isRowHidden, hideRow,
    dismissedSetupPrompts, dismissSetupPrompt,
    feedSort, feedContent, setFeedPrefs,
  };
}
