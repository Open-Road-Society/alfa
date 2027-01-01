import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { Button as GButton, SectionHeader } from 'gandini';
import GroupCard from '../groups/GroupCard';
import CarGridItem from './CarGridItem';
import { Lanes } from '../ui/Lanes';
import { PAGE_EDGE } from '../ui/headerMetrics';
import type { SummaryOrigin } from '../ui/SummaryModal';
import type { GarageCar, Group } from '../../types/api';

/** Shown at first, and how many more "Load more" brings — the web's. */
export const SECTION_PAGE = 6;

const More = ({ busy, onPress }: { busy?: boolean; onPress: () => void }) => (
  <View style={styles.more}><GButton variant="outlined" label="Load more" busy={busy} onPress={onPress} /></View>
);

/**
 * The groups that list this car, one of its page's sections (its own tab) —
 * the web's CarGroupsSection: the group cards, six at a time. One down a
 * phone, `columns` across a tablet.
 */
export function CarGroupsSection({ groups, columns = 1, onOpen }: {
  groups: Group[];
  columns?: number;
  onOpen: (groupId: string, origin?: SummaryOrigin | null) => void;
}) {
  const [shown, setShown] = useState(SECTION_PAGE);
  if (!groups.length) return null;
  const cards = groups.slice(0, shown).map((g) => (
    <GroupCard key={g.internal_id} group={g} style={styles.card} onPress={(origin) => onOpen(g.internal_id, origin)} />
  ));
  return (
    <View style={styles.section}>
      <SectionHeader title="Groups" count={groups.length} pad={{ b: 'sm' }} />
      {columns > 1 ? <Lanes count={columns} gap={GAP}>{cards}</Lanes> : <View style={styles.stack}>{cards}</View>}
      {groups.length > shown ? <More onPress={() => setShown((n) => n + SECTION_PAGE)} /> : null}
    </View>
  );
}

/**
 * Other cars of this model across the site, the same way — the web's
 * OtherCars. The page holds the query: `cars` is what's loaded so far.
 */
export function OtherCarsSection({ title, cars, count, columns = 2, loading, onLoadMore, onOpen }: {
  title: string;
  cars: GarageCar[];
  count: number;
  columns?: number;
  loading?: boolean;
  onLoadMore: () => void;
  onOpen: (carId: string) => void;
}) {
  if (!count || !cars.length) return null;
  return (
    <View style={styles.section}>
      <SectionHeader title={title} count={count} pad={{ b: 'sm' }} />
      <Lanes count={columns} gap={8}>
        {cars.map((c) => <CarGridItem key={c.internal_id} item={c} onPress={() => onOpen(c.internal_id)} />)}
      </Lanes>
      {cars.length < count ? <More busy={loading} onPress={onLoadMore} /> : null}
    </View>
  );
}

const GAP = 12;
const styles = StyleSheet.create({
  section: { paddingHorizontal: PAGE_EDGE, paddingTop: 26 },
  stack: { gap: GAP },
  card: { width: '100%' },
  more: { alignItems: 'center', marginTop: 20 },
});
