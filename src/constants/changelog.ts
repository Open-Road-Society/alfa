/**
 * What changed, per version — the shape and the lookups behind the menu's
 * "What's new" button.
 *
 * The notes themselves live in horacio (data/changelog.json, GET
 * /api/changelog — `useGetChangelogQuery`), the one copy the website's
 * changelog page reads too. A note fixed there shows without an app release.
 * Keyed by the exact string in app.json's `version` (what `yarn bump` writes,
 * what APP_VERSION reads back).
 *
 * Written for a member, not for the commit log: what they can now do, in their
 * words. Keep the lines short — this is read standing up, on a phone.
 */

export interface ChangelogGroup {
  /** Section heading — "Events", "Groups". Null for an older, plain list. */
  title: string | null;
  items: string[];
}

export interface ChangelogEntry {
  version: string;
  /** Month and year, as it reads on the web changelog — "September 2026". */
  date: string;
  groups: ChangelogGroup[];
}

/** GET /api/changelog: `app` is this app's notes, `web` the website's. Newest first. */
export interface ChangelogResponse {
  app: ChangelogEntry[];
  web: ChangelogEntry[];
}

/**
 * "1.47" → ordered number. Versions are major.minor, the minor a whole number
 * — as Apple compares them, so 1.60 follows 1.51 — with the odd patch ("2.0.2")
 * after its minor.
 */
const ordinal = (version: string) => {
  const [major, minor, patch] = version.split('.').map(Number);
  return (major || 0) * 1e6 + (minor || 0) * 1e3 + (patch || 0);
};

/**
 * The newest notes there are for `version`: its own, or — when it has none
 * written up yet, or the version can't be read — the latest version before it
 * that does. So the "What's new" button always has something to open.
 */
export function latestChangelog(notes: ChangelogEntry[], version: string): ChangelogEntry | null {
  const own = version ? notes.find((e) => e.version === version) : undefined;
  if (own) return own;
  const ceiling = version ? ordinal(version) : Infinity;
  const sorted = [...notes].sort((a, b) => ordinal(b.version) - ordinal(a.version));
  return sorted.find((e) => ordinal(e.version) <= ceiling) ?? sorted[0] ?? null;
}

/**
 * The oldest version the panel reaches back to.
 *
 * The panel shows the running version's notes first and every version since
 * this one after, so someone who skipped a few updates — or simply never
 * opened the panel — still reads what changed. Earlier than this the app
 * was a different thing, and the list would be history rather than news.
 */
export const EARLIEST_SHOWN = '1.42';

/**
 * Every written-up version older than `version` and no older than
 * EARLIEST_SHOWN, newest first — the panel's "Earlier" section.
 */
export function changelogBefore(notes: ChangelogEntry[], version: string): ChangelogEntry[] {
  const current = ordinal(version);
  const floor = ordinal(EARLIEST_SHOWN);
  return notes
    .filter((e) => ordinal(e.version) < current && ordinal(e.version) >= floor)
    .sort((a, b) => ordinal(b.version) - ordinal(a.version));
}
