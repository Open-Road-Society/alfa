import { useState } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { Text } from '../../theme/Text';
import { type SummaryOrigin } from '../ui/SummaryModal';
import GroupSummaryModal from '../groups/GroupSummaryModal';
import GroupCard from '../groups/GroupCard';
import { useGetGroupsForCarQuery } from '../../api/apiService';
import { useColors } from '../../hooks/useColors';
import { useCardWidth } from '../../hooks/useCardWidth';
import { GUTTER } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';
import { Lanes } from '../ui/Lanes';
import { useGridColumns } from '../../hooks/useGridColumns';

/** Between a tablet's columns — the home feed's. */
const TABLET_GAP = 16;

/**
 * The groups about a make — or one model of it — as cards. On a model's
 * page: groups for that model, then make-wide ones. On a make's page: every
 * group of the make. A tap opens the group's summary. Nothing at all when
 * there are none.
 *
 * `layout="row"` (the make page): a heading and a row that scrolls across.
 * `layout="list"` (the model page's Groups tab): the cards stacked, full width —
 * on a tablet, dealt into its 3 columns upright, 4 on its side.
 */
export default function CarGroupsRow({ make, model, layout = 'row' }: {
  make: string;
  model?: string;
  layout?: 'row' | 'list';
}) {
  const colors = useColors();
  // A card's width in the row — 60% of the screen, so the next peeks in.
  const cardWidth = useCardWidth(0.6);
  const cols = useGridColumns(1);
  const { data } = useGetGroupsForCarQuery({ make, ...(model ? { model } : {}) });
  const groups = data?.entries ?? [];
  const [open, setOpen] = useState<{ id: string; origin: SummaryOrigin | null } | null>(null);
  if (!groups.length) {
    return layout === 'list'
      ? <Text style={[styles.empty, { color: colors.grey }]}>No groups for this car yet.</Text>
      : null;
  }

  // gandini's group card, as the Groups pages draw it.
  const cards = groups.map((g) => (
    <GroupCard
      key={g.internal_id}
      group={g}
      style={layout === 'row' ? { width: cardWidth } : styles.cardList}
      onPress={(origin) => setOpen({ id: g.internal_id, origin })}
    />
  ));

  return (
    <View style={layout === 'row' ? styles.wrap : styles.list}>
      {layout === 'row' ? (
        <>
          <Text style={[styles.heading, { color: colors.fg }]}>Groups</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {cards}
          </ScrollView>
        </>
      ) : cols > 1 ? <Lanes count={cols} gap={TABLET_GAP}>{cards}</Lanes> : cards}
      <GroupSummaryModal groupId={open?.id ?? null} origin={open?.origin} onClose={() => setOpen(null)} />
    </View>
  );
}


const styles = StyleSheet.create({
  wrap: { paddingTop: 16 },
  heading: { fontSize: 17, fontFamily: FONT_INTER.bold, paddingHorizontal: GUTTER + 8, paddingBottom: 10 },
  row: { paddingHorizontal: GUTTER + 8, gap: 10, alignItems: 'flex-start' },
  list: { paddingHorizontal: GUTTER + 8, gap: 12, paddingTop: 4 },
  empty: { fontSize: 14, textAlign: 'center', paddingTop: 30, paddingHorizontal: 24 },
  cardList: { width: '100%' },
});
