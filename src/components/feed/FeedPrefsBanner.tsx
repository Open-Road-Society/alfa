import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { ChevronDown, SlidersHorizontal } from 'lucide-react-native';
import { Radio, Checkbox, useLayout } from 'gandini';
import { Text } from '../../theme/Text';
import { useColors } from '../../hooks/useColors';
import { useBrandColor } from '../../hooks/useBrandColor';
import { FONT_INTER } from '../../theme/fonts';
import { FEED_CARD_GUTTER } from '../../constants/config';
import SummaryModal, { SummaryTouchable, type SummaryOrigin } from '../ui/SummaryModal';
import { FilterDivider, FilterLabel } from '../../filters/FilterSummaryRow';
import {
  useFeedPreferences, FEED_SORTS, FEED_CONTENT,
} from '../../hooks/useFeedPreferences';
import type { FeedContent, FeedSort } from '../../types/api';

/**
 * The home feed's settings, folded into one line above the first card —
 * "Auto ⌄" (with what's shown, when not everything is), in grey with no box around it. Tapping it opens a summary with the feed's
 * order and a checklist of the kinds of row it carries.
 *
 * Like the browse screens' filters (FilterSummaryRow), the panel works on a
 * draft: nothing changes until Apply, so trying an order doesn't refetch the
 * feed behind the panel on every tap. Applied, it's saved to the account
 * (User.feedPreferences) and follows the member to the web and other phones.
 */
export default function FeedPrefsBanner() {
  const { isPhone } = useLayout();
  const colors = useColors();
  const brand = useBrandColor();
  const { feedSort, feedContent, setFeedPrefs } = useFeedPreferences();

  // Undefined while closed; the rect it grows from while open.
  const [origin, setOrigin] = useState<SummaryOrigin | null | undefined>(undefined);
  const [draftSort, setDraftSort] = useState<FeedSort>(feedSort);
  const [draftContent, setDraftContent] = useState<FeedContent>(feedContent);

  const open = (from: SummaryOrigin | null) => {
    // Every open starts from what's applied; closing without Apply discards.
    setDraftSort(feedSort);
    setDraftContent(feedContent);
    setOrigin(from);
  };

  const apply = () => {
    const changed = FEED_CONTENT.filter(({ key }) => draftContent[key] !== feedContent[key]);
    if (draftSort === feedSort && !changed.length) return;
    setFeedPrefs({
      ...(draftSort !== feedSort ? { sort: draftSort } : {}),
      ...(changed.length ? { content: Object.fromEntries(changed.map(({ key }) => [key, draftContent[key]])) } : {}),
    });
  };

  const sortLabel = FEED_SORTS.find((s) => s.key === feedSort)?.label ?? 'Auto';
  const on = FEED_CONTENT.filter(({ key }) => feedContent[key]);
  // Nothing to say when it's all on — the default isn't worth a word.
  const contentLabel = on.length === FEED_CONTENT.length ? ''
    : on.length === 0 ? 'Nothing'
    : on.length <= 2 ? on.map((c) => c.label).join(', ')
    : `${on.length} of ${FEED_CONTENT.length} types`;

  return (
    <>
      <SummaryTouchable
        // Only as wide as what it says, at the right — on a tablet, over the right-hand column.
        style={[styles.banner, !isPhone && styles.bannerTablet]}
        onPress={open}
        activeOpacity={0.8}
        accessibilityLabel={`Feed settings: ${sortLabel}${contentLabel ? `, ${contentLabel}` : ''}`}
      >
        <SlidersHorizontal size={14} color={colors.grey} strokeWidth={2.4} />
        <Text style={[styles.bannerText, { color: colors.grey }]} numberOfLines={1}>
          {sortLabel}{contentLabel ? `   ${contentLabel}` : ''}
        </Text>
        <ChevronDown size={16} color={colors.grey} strokeWidth={2.4} />
      </SummaryTouchable>

      <SummaryModal
        visible={origin !== undefined}
        onClose={() => setOrigin(undefined)}
        origin={origin}
        actionLabel="Apply"
        onAction={apply}
      >
        <View style={styles.body}>
          {FEED_SORTS.map((opt) => (
            <View key={opt.key} style={styles.row}>
              <Radio
                selected={draftSort === opt.key}
                onSelect={() => setDraftSort(opt.key)}
                label={opt.label}
                description={opt.description}
                accent={brand}
              />
            </View>
          ))}

          <FilterDivider />

          <FilterLabel>Show</FilterLabel>
          {/* Two columns: short labels, so a single file of them ran long. */}
          <View style={styles.grid}>
          {FEED_CONTENT.map((opt) => (
            <View key={opt.key} style={[styles.row, styles.gridCell]}>
              <Checkbox
                checked={draftContent[opt.key]}
                onChange={(checked) => setDraftContent((d) => ({ ...d, [opt.key]: checked }))}
                label={opt.label}
                accent={brand}
              />
            </View>
          ))}
          </View>
          <FilterDivider last />
        </View>
      </SummaryModal>
    </>
  );
}

const styles = StyleSheet.create({
  // No box: a tight line of grey over the feed, as wide as what it says and
  // set to the right, at the non-post cards' inset.
  banner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    alignSelf: 'flex-end', maxWidth: '100%',
    marginHorizontal: FEED_CARD_GUTTER, marginTop: 6,
    paddingHorizontal: 4, paddingVertical: 0,
  },
  // Shrinks (and cuts off) only if it would run past the screen.
  bannerText: { flexShrink: 1, fontSize: 13, fontFamily: FONT_INTER.semibold },
  bannerTablet: { marginHorizontal: 32 },

  body: { paddingTop: 14 },
  // 44pt targets, like the filter chips.
  row: { justifyContent: 'center', minHeight: 44, paddingHorizontal: 12, paddingVertical: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  gridCell: { width: '50%' },
});
