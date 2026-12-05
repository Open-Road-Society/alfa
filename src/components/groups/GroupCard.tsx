import React from 'react';
import { PhotoCard } from 'gandini';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { firstGalleryUrl } from '../../utils/image';
import type { Group } from '../../types/api';
import { regionLabel } from '../../constants/regions';
import type { SummaryOrigin } from '../ui/SummaryModal';

/**
 * The Pro-only group, by the name the server finds it by (proHomeController's
 * PRO_GROUP_TITLE) — groups carry no flag of their own. Its card wears PRO
 * and the wheel above its name.
 */
const PRO_GROUP_TITLE = /^\s*pro drivers\s*$/i;
export const isProGroup = (group: Pick<Group, 'title'>) => PRO_GROUP_TITLE.test(group.title ?? '');


/**
 * A group you're not in — or, given a `role`, one you are (the home screen's
 * Groups › My Groups list).
 *
 * Opens a summary rather than the group itself. Everything in this grid is
 * somewhere you haven't joined — the list is filtered to exclude your own — so
 * the question a card raises is "what is this and do I want in", not "take me
 * there". Pushing the whole group screen to answer it cost you the browse
 * position you'd scrolled to, and the panel carries a View Group button for
 * when the answer is yes.
 */
export default function GroupCard({ group, onPress, role, bannerRatio, fitBanner = false, pro, hideSubtitle = false, style }: {
  group: Group;
  onPress: (origin: SummaryOrigin | null) => void;
  /**
   * A group you're in: your part in it as a badge top left — the gold with
   * the oil-slick film for one you run, the member blue otherwise — and no
   * region, as on the My Groups shelf: you know where your own groups are.
   */
  role?: 'admin' | 'member';
  /** The picture's shape — wider and shallower for a card on a row of its own. Default 3:2. */
  bannerRatio?: number;
  /**
   * The picture at its own shape (within FIT_MIN–FIT_MAX) rather than a set
   * one — for a two-column masonry grid, where cards of different heights are
   * the point. `bannerRatio` (or 3:2) until the picture's been read.
   */
  fitBanner?: boolean;
  /** Draw it as the Pro group — red bar, black lettering, the wheel. Found by name when not given. */
  pro?: boolean;
  /** Just the name under the picture. */
  hideSubtitle?: boolean;
  /** Over the card's frame — `flex: 0` in a masonry column, say. */
  style?: StyleProp<ViewStyle>;
}) {
  const banner = firstGalleryUrl(group.banners) ?? firstGalleryUrl(group.gallery);
  const region = role ? null : regionLabel(group.region);
  // gandini's PhotoCard: the picture, name and line on a fade, the member
  // count beside them, your part in it (or where it is) top left.
  return (
    <View style={style}>
      <PhotoCard
        title={group.title ?? 'Group'}
        subtitle={hideSubtitle ? undefined : group.subtitle}
        photoUri={banner}
        emptyIcon="users"
        variant={(pro ?? isProGroup(group)) ? 'pro' : undefined}
        role={role ?? null}
        badge={region ? { label: region, icon: 'pin' } : undefined}
        members={typeof group.member_count === 'number' ? group.member_count : undefined}
        ratio={fitBanner ? undefined : bannerRatio ?? 3 / 2}
        shape={fitBanner ? 'photo' : undefined}
        onPress={(o: SummaryOrigin | null) => onPress(o)}
        label={role ? `${group.title ?? 'Group'}, ${role}` : (group.title ?? 'Group')}
      />
    </View>
  );
}


/** A card's corners, and its picture's — a touch tighter than the app's radius at this size. */
export const CARD_RADIUS = 14;
