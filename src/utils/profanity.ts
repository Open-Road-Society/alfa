import { Alert } from 'react-native';
import { DataSet, RegExpMatcher, englishDataset, englishRecommendedTransformers, parseRawPattern } from 'obscenity';

/**
 * The app's side of the profanity check.
 *
 * horacio is what refuses (middleware/profanityGuard, with the same library and
 * the same lists): nothing with one of these in it is written, whatever sent
 * it. This is the same check run early — on a multi-step form's Next, and on a
 * submit that would upload photos or a video first — so a member hears about
 * it on the step that has the word, not after an upload, and edits it there.
 *
 * Keep both lists in step with horacio's helpers/profanity.js.
 */
/** On the library's list, but fine here. */
const PERMITTED = ['ass'];
/** Ordinary uses of a refused word: cockpits, ignition timing. */
// On the library's list, but its own patterns miss them: most doubled letters
// are made single before matching.
const MISSED = ['butplug', 'finger[ ]bang|', 'finger[ ]banging', '|jiz'];
// Read as written: with its f's made single it's "a jerk of a driver".
const JERK_OFF = /\bjerk(s|ed|ing)?[\s-]*off\b/i;
const ALLOWED = [
  'cummins',
  'scat pack',
  'scatpack',
  'hooker headers',
  'hooker header',
  'dick cepek',
  'dick landy',
  'moby dick',
  'cockpit',
  'cockpits',
  'dickinson',
  'dickens',
  'shiitake',
  'pussycat',
  'cum laude',
  'magna cum laude',
  'summa cum laude',
  'retard timing',
  'retard the timing',
  'retard your timing',
  'retard my timing',
  'timing retard',
  'retarded timing',
  'timing retarded',
  'timing is retarded',
  'retard ignition',
  'retard the ignition',
  'ignition retard',
  'retard the spark',
  'spark retard',
  'knock retard',
  'retard the cam',
  'cam retard',
  // Parts, tools, makers and places.
  'drain cock',
  'fuel cock',
  'air cock',
  'coolant cock',
  'ball cock',
  'hooker exhaust',
  'dickies',
  'scat crank',
  'scat rods',
  'wankel',
  'retarder',
  'bastard file',
  'fk8',
  'fkk',
  'fagor',
  'fukuoka',
  'fukui',
];

const built = new DataSet<{ originalWord: string }>()
  .addAll(englishDataset)
  .removePhrasesIf((phrase) => PERMITTED.includes(phrase.metadata?.originalWord ?? ''))
  .addPhrase((phrase) => MISSED.reduce((p, m) => p.addPattern(parseRawPattern(m)), phrase.setMetadata({ originalWord: 'missed' })))
  .build();
const matcher = new RegExpMatcher({
  ...built,
  whitelistedTerms: [...(built.whitelistedTerms ?? []), ...ALLOWED],
  ...englishRecommendedTransformers,
});

/**
 * A web address without its ?query and #hash: a shop's tracking codes are long
 * runs of random letters, and spell something on the list by chance. The rest
 * of the address is still read.
 */
const LINK_CODES = /(\b(?:https?:\/\/|www\.)[^\s?#]+)[?#]\S*/gi;

/** True when this text contains something on the list. */
export const isProfane = (value?: string | null): boolean => {
  if (!value || value.trim() === '') return false;
  const text = value.replace(LINK_CODES, '$1');
  return JERK_OFF.test(text) || matcher.hasMatch(text);
};

/**
 * The first field with profanity in it, by the name a member knows it by —
 * `{ title, description }` → "description" — or null.
 */
export function findProfanity(fields: Record<string, string | string[] | null | undefined>): string | null {
  for (const [label, value] of Object.entries(fields)) {
    const values = Array.isArray(value) ? value : [value];
    if (values.some((v) => isProfane(v))) return label;
  }
  return null;
}

/**
 * Check, and say so: an alert naming the field, so the member can go and edit
 * it. True when something was found — the caller stops there.
 */
export function blockProfanity(fields: Record<string, string | string[] | null | undefined>): boolean {
  const label = findProfanity(fields);
  if (!label) return false;
  Alert.alert(
    'Edit before continuing',
    `Your ${label} has language that isn't allowed here. Edit it to continue.`,
  );
  return true;
}
