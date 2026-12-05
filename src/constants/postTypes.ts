import { colors } from './colors';
import { BADGE_CLAY, COLOR_LISTING_GREEN } from './config';

/**
 * What a post can be, and what it can be about.
 *
 * Lifted out of CreateScreen so the group's own post form offers exactly the
 * same choices. Two forms creating the same kind of object shouldn't disagree
 * about what kinds there are — the group sheet used to hardcode `general` and
 * pick from a different category list entirely.
 */

export type PostType = 'general' | 'record' | 'listing' | 'want' | 'spot';

export const POST_TYPES: { type: PostType; label: string; color: string }[] = [
  { type: 'general',  label: 'General',    color: colors.primaryAlt },
  { type: 'record',   label: 'Car Record', color: colors.teal },
  { type: 'listing',  label: 'Listing',    color: COLOR_LISTING_GREEN },
  { type: 'want',     label: 'Want Ad',    color: BADGE_CLAY },
  { type: 'spot',     label: 'Spotted',    color: colors.tangerine },
];

/**
 * What a post can be *made* as.
 *
 * Listings and want ads left: they're their own records now, with their own
 * collection, price, condition and location, created through the marketplace's
 * own form. Offering them here would go on producing posts that look like
 * listings and never appear in the marketplace. The two stay in POST_TYPES
 * above, because posts made before the split still carry those types and still
 * have to render and be editable.
 */
export const CREATABLE_POST_TYPES = POST_TYPES.filter(
  (t) => t.type !== 'listing' && t.type !== 'want',
);

export const POST_CATEGORIES: Record<PostType, { key: string; label: string }[]> = {
  general: [
    { key: 'show',  label: 'Show' },
    { key: 'misc',  label: 'Misc.' },
  ],
  record: [
    { key: 'general',      label: 'General' },
    { key: 'mod',          label: 'Mod' },
    { key: 'restoration',  label: 'Restoration' },
    { key: 'maintenance',  label: 'Maintenance' },
    { key: 'detailing',    label: 'Detailing' },
  ],
  listing: [
    { key: 'new',         label: 'New Part' },
    { key: 'used',        label: 'Used Part' },
    { key: 'car',         label: 'Car' },
    { key: 'accessories', label: 'Accessories' },
    { key: 'other',       label: 'Other' },
  ],
  want: [
    { key: 'part',  label: 'Part' },
    { key: 'car',   label: 'Car' },
    { key: 'other', label: 'Other' },
  ],
  spot: [
    { key: 'show',    label: 'Show' },
    { key: 'museum',  label: 'Museum' },
    { key: 'wild',    label: 'In the wild' },
  ],
};
