import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import CarGridItem from '../../cars/CarGridItem';
import { carPreview } from '../../../utils/carPreview';
import EmptyState from '../../ui/EmptyState';
import { SkeletonGrid } from '../../ui/Skeleton';
import { useSummary } from '../../../providers/SummaryProvider';
import { useColors } from '../../../hooks/useColors';
import { GUTTER, MAIN_SCREEN_TOP_GAP } from '../../../constants/config';
import { Lanes } from '../../ui/Lanes';
import { useGridColumns } from '../../../hooks/useGridColumns';

import type { GarageCar } from '../../../types/api';
import type { SectionScreenProps } from '../types';

/** Between a tablet's columns — the home feed's. */
const TABLET_GAP = 16;

/**
 * A short list of cars as a sub-screen: the Cars landing's mosaic — two
 * columns of overlay cards, each its photo's shape — with a tap opening the
 * car's summary, as it does there.
 *
 * Unpaged: the lists that feed it (followed, bookmarked) come back whole, so
 * a plain ScrollView does, without the landing's FlatList-of-one and windowing.
 */
export default function CarColumns({ cars, isLoading, emptyTitle, onRefresh, headerPad, onScroll, bottomPad }: Omit<SectionScreenProps, 'active'> & {
  cars: GarageCar[];
  isLoading: boolean;
  emptyTitle: string;
  onRefresh: () => void;
}) {
  const colors = useColors();
  const { openCar } = useSummary();
  // One column on a phone; a tablet's 3 upright, 4 on its side, inside the screen's gutter.
  const cols = useGridColumns(1);
  const cards = cars.map((item) => (
    <CarGridItem
      key={item.internal_id}
      item={item}
      onPress={(origin) => openCar(item.internal_id, origin, carPreview(item))}
    />
  ));
  return (
    <ScrollView
      contentContainerStyle={[styles.list, { paddingTop: headerPad + MAIN_SCREEN_TOP_GAP, paddingBottom: bottomPad }]}
      onScroll={onScroll}
      scrollEventThrottle={16}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={false} onRefresh={onRefresh} tintColor={colors.primaryAlt} />}
    >
      {cars.length ? (
        // Alternating rather than balanced by height — a card's shape is only
        // known once its photo loads (see CarsView).
        // One column, as the Cars tab: a card the screen's width, at its photo's shape.
        cols > 1 ? (
          <Lanes count={cols} gap={TABLET_GAP} rowGap={0} style={{ paddingHorizontal: GUTTER }}>{cards}</Lanes>
        ) : (
          <View style={styles.mosaic}>{cards}</View>
        )
      ) : isLoading ? (
        // Two columns on a phone, as the mosaic; a tablet's 3 or 4 as its lanes.
        <SkeletonGrid count={cols > 1 ? cols * 2 : 6} columns={Math.max(cols, 2)} ratio={0.8} style={{ paddingHorizontal: GUTTER, paddingTop: 8 }} />
      ) : (
        <EmptyState title={emptyTitle} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list:   { flexGrow: 1 },
  // The landing's mosaic: two columns, each card its photo's shape.
  mosaic: { paddingHorizontal: 8 },
});
