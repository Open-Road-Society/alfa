import { navigateFromOutside } from '../../navigation/navigationRef';

/**
 * The Daily Games are open to every member until this moment — midnight
 * Pacific going into 2027 — with a Games tab of their own in the home header
 * (FeedScreen) beside PRO. After it they're Pro's again: the tab goes and
 * every "Play" goes back to PRO › Games.
 */
export const GAMES_FREE_UNTIL = new Date('2027-01-01T08:00:00Z');
/** Whether the Daily Games are open to everyone right now. */
export const gamesOpenToAll = () => Date.now() < GAMES_FREE_UNTIL.getTime();
/** The home header's Games tab, while it's there. */
export const GAMES_TAB = 'games';

/** PRO's Games option — see sections/pro.tsx. */
export const PRO_GAMES_SUB = 'games';

/**
 * The PRO tab's Games option: home, on the PRO tab, on Games. Through the
 * container's ref, so it works from a summary panel or a modal as well as a
 * screen. `at` makes asking again from the tab itself still land. What every
 * "Play" that used to open the Car Spotter app does now. Takes nothing, so
 * it can be an onPress as is.
 */
export function openDailyGames() {
  navigateFromOutside('MainTabs', {
    screen: 'FeedTab',
    params: { screen: 'Feed', params: dailyGamesParams() },
  });
}

/**
 * Where the Daily Games are, as the Feed screen's params: the Games tab while
 * they're open to all (so a basic member lands on the games, not the Pro
 * pitch), PRO › Games after.
 */
export function dailyGamesParams() {
  return gamesOpenToAll()
    ? { tab: GAMES_TAB, at: Date.now() }
    : { tab: 'pro', sub: PRO_GAMES_SUB, at: Date.now() };
}
