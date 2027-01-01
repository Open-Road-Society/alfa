import React, { useState } from 'react';
import { ScrollView, View, StyleSheet } from 'react-native';
import { Button, Checkbox, FeedFilterRow, Radio, Text, useLayout } from 'gandini';
import { PAGE_EDGE } from '../ui/headerMetrics';
import SharedModal from '../ui/SharedModal';
import { FilterDivider, FilterLabel } from '../../filters/FilterSummaryRow';
import {
  useFeedPreferences, FEED_SORTS, FEED_CONTENT,
} from '../../hooks/useFeedPreferences';
import type { FeedContent, FeedSort } from '../../types/api';

/**
 * The home feed's settings, folded into one line above the first card —
 * what it's showing at the left ("Recent activity", and the kinds, when not
 * everything is), a filter mark at the right (gandini's FeedFilterRow). Tapping
 * it slides up a pane with the feed's order and a checklist of the kinds of
 * row it carries.
 *
 * Like the browse screens' filters (FilterSummaryRow), the panel works on a
 * draft: nothing changes until Apply, so trying an order doesn't refetch the
 * feed behind the panel on every tap. Applied, it's saved to the account
 * (User.feedPreferences) and follows the member to the web and other phones.
 */
export default function FeedPrefsBanner() {
  const { isPhone } = useLayout();
  const { feedSort, feedContent, setFeedPrefs } = useFeedPreferences();

  const [visible, setVisible] = useState(false);
  const [draftSort, setDraftSort] = useState<FeedSort>(feedSort);
  const [draftContent, setDraftContent] = useState<FeedContent>(feedContent);

  const open = () => {
    // Every open starts from what's applied; closing without Apply discards.
    setDraftSort(feedSort);
    setDraftContent(feedContent);
    setVisible(true);
  };

  const apply = () => {
    setVisible(false);
    const changed = FEED_CONTENT.filter(({ key }) => draftContent[key] !== feedContent[key]);
    if (draftSort === feedSort && !changed.length) return;
    setFeedPrefs({
      ...(draftSort !== feedSort ? { sort: draftSort } : {}),
      ...(changed.length ? { content: Object.fromEntries(changed.map(({ key }) => [key, draftContent[key]])) } : {}),
    });
  };

  const sortLabel = FEED_SORTS.find((s) => s.key === feedSort)?.label ?? FEED_SORTS[0].label;
  const on = FEED_CONTENT.filter(({ key }) => feedContent[key]);
  // Nothing to say when it's all on — the default isn't worth a word.
  const contentLabel = on.length === FEED_CONTENT.length ? ''
    : on.length === 0 ? 'Nothing'
    : on.length <= 2 ? on.map((c) => c.label).join(', ')
    : `${on.length} of ${FEED_CONTENT.length} types`;

  return (
    <>
      <View style={[styles.banner, !isPhone && styles.bannerTablet]}>
        <FeedFilterRow
          label={sortLabel}
          detail={contentLabel || undefined}
          onPress={open}
          a11yLabel={`Feed settings: ${sortLabel}${contentLabel ? `, ${contentLabel}` : ''}`}
        />
      </View>

      <SharedModal visible={visible} onClose={() => setVisible(false)} hideHeader fitContent>
        {/* As tall as its choices; scrolls only where the screen is shorter than they are. */}
        <ScrollView style={styles.scroll} bounces={false} showsVerticalScrollIndicator={false}>
        <View style={styles.body}>
          {/* Its own title, so it shares the choices' deeper margin. */}
          <View style={styles.title}><Text role="display">Feed settings</Text></View>
          {FEED_SORTS.map((opt) => (
            <View key={opt.key} style={styles.row}>
              <Radio
                selected={draftSort === opt.key}
                onSelect={() => setDraftSort(opt.key)}
                label={opt.label}
                description={opt.description}
              />
            </View>
          ))}

          <View style={styles.divider}><FilterDivider /></View>

          <FilterLabel>Show</FilterLabel>
          {/* Two columns: short labels, so a single file of them ran long. */}
          <View style={styles.grid}>
          {FEED_CONTENT.map((opt) => (
            <View key={opt.key} style={[styles.row, styles.gridCell]}>
              <Checkbox
                checked={draftContent[opt.key]}
                onChange={(checked) => setDraftContent((d) => ({ ...d, [opt.key]: checked }))}
                label={opt.label}
              />
            </View>
          ))}
          </View>
          <View style={styles.apply}><Button label="Apply" onPress={apply} /></View>
        </View>
        </ScrollView>
      </SharedModal>
    </>
  );
}

const styles = StyleSheet.create({
  // The page's one left edge, as the cards under it. Drawn up into the gap
  // the feed leaves under the header (FEED_TOP_GAP), close under the tabs.
  banner: { marginHorizontal: PAGE_EDGE, marginTop: -10 },
  bannerTablet: { marginHorizontal: 32 },

  scroll: { flexGrow: 0, flexShrink: 1 },
  // With each row's own 12, a 24 margin either side.
  body: { paddingHorizontal: 12, paddingTop: 14, paddingBottom: 20 },
  title: { paddingHorizontal: 12, paddingBottom: 14 },
  divider: { marginHorizontal: 12, marginTop: 10, marginBottom: 4 },
  apply: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 12, paddingTop: 24 },
  // 44pt targets, like the filter chips.
  row: { justifyContent: 'center', minHeight: 44, paddingHorizontal: 12, paddingVertical: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  gridCell: { width: '50%' },
});
