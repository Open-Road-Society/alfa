import type { SectionSub } from './types';
import { MARKET_SUBS } from './market';
import { GROUPS_SUBS } from './groups';
import { CARS_SUBS, MEMBERS_SUBS } from './more';
import { PRO_SUBS } from './pro';

/**
 * Each home section's sub-screens, in header order after the section's own
 * tab. One file per section, so each can grow on its own. A section with none
 * shows just [home] [section].
 */
export const SECTION_SUBS: Record<string, SectionSub[]> = {
  // Pro members only — FeedScreen leaves PRO's row off for everyone else.
  pro: PRO_SUBS,
  // FREE PRO (December's free month) is PRO, for everyone — see FeedScreen.
  freepro: PRO_SUBS,
  // Events has none: its List · Map · Calendar switch is on the page
  // (EventsSection), and ORS Rallys is a main tab of its own.
  market: MARKET_SUBS,
  groups: GROUPS_SUBS,
  // Photography has no sub-tabs: My Spots is the map's third view.
  cars: CARS_SUBS,
  members: MEMBERS_SUBS,
};

export type { SectionSub, SectionScreenProps } from './types';
