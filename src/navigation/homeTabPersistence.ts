import { File, Paths } from 'expo-file-system';

/**
 * The home screen's section and its sub-screen (Cars › Brands, PRO › Games),
 * kept across a reload — navPersistence keeps the screen stack, but these are
 * FeedScreen's own state, which a reload would otherwise reset to the feed.
 */
const FILENAME = 'home-tab.json';

export interface HomeTabState { tab: string; sub: string | null }

function file() {
  return new File(Paths.document, FILENAME);
}

/** What was showing last, or nothing. Synchronous, so the first draw is already right. */
export function readHomeTab(): HomeTabState | undefined {
  try {
    const f = file();
    if (!f.exists) return undefined;
    const v = JSON.parse(f.textSync());
    return typeof v?.tab === 'string' ? { tab: v.tab, sub: typeof v.sub === 'string' ? v.sub : null } : undefined;
  } catch {
    return undefined;
  }
}

export function writeHomeTab(state: HomeTabState) {
  try {
    const f = file();
    if (!f.exists) f.create({ intermediates: true, overwrite: true });
    f.write(JSON.stringify(state));
  } catch {
    // Nothing to do: next time opens on the feed.
  }
}
