import { navigateFromOutside } from '../../navigation/navigationRef';

/**
 * Free Pro: until this moment — midnight Pacific going into 2027 — every
 * member has PRO's screens, under a "🎄 FREE PRO" tab of its own in the home
 * header (FeedScreen) beside PRO, while the Pro subscription is set up.
 * horacio opens its Pro routes to the same date (helpers/freePro). After it
 * the tab goes and PRO is Pro's again.
 */
export const FREE_PRO_UNTIL = new Date('2027-01-01T08:00:00Z');
/** Whether everyone has PRO's screens right now. */
export const freeProOpen = () => Date.now() < FREE_PRO_UNTIL.getTime();
/** The home header's FREE PRO tab, while it's there. */
export const FREE_PRO_TAB = 'freepro';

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
 * Where the Daily Games are, as the Feed screen's params: PRO › Games. A
 * member without Pro is taken to FREE PRO › Games instead while that's open
 * (FeedScreen does the swap), and to the Pro pitch after.
 */
export function dailyGamesParams() {
  return { tab: 'pro', sub: PRO_GAMES_SUB, at: Date.now() };
}
