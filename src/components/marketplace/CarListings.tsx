import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Text, useLayout } from 'gandini';
import ListingCard from './ListingCard';
import ListingSummaryModal from './ListingSummaryModal';
import EmptyState from '../ui/EmptyState';
import type { SummaryOrigin } from '../ui/SummaryModal';
import { useGetListingsQuery } from '../../api/apiService';
import { useColors } from '../../hooks/useColors';
import { useGridColumns } from '../../hooks/useGridColumns';
import { handleize } from '../../utils/handleize';
import type { Listing } from '../../types/api';

/** One car's listings are a handful; this is all of them. */
const LIMIT = 50;

/**
 * The marketplace for one car, on its make or model page (Pro members): what's
 * for sale, then what's wanted. With a generation, only listings of it.
 */
export default function CarListings({ make, model, generation, title, gutter }: {
  /** Names or handles. */
  make: string;
  model?: string;
  generation?: string;
  /** What the car's called, for the empty state. */
  title: string;
  /** The page's side margin. */
  gutter: number;
}) {
  const colors = useColors();
  const { isPhone } = useLayout();
  const cols = useGridColumns(2);
  const [summary, setSummary] = useState<{ id: string; origin: SummaryOrigin | null } | null>(null);
  const where = { make, ...(model ? { model } : {}), ...(generation ? { generation } : {}), sort: 'recent' as const, limit: LIMIT };
  // currentData: another model's listings mustn't show under this one's name.
  const sale = useGetListingsQuery({ ...where, kind: 'sale' });
  const want = useGetListingsQuery({ ...where, kind: 'want' });
  // The server narrows to the car; checked again here off the handles every
  // listing carries, as murray's shelf does — one that doesn't know the
  // filter sends everything.
  const ours = (l: Listing) => l.make_handle === handleize(make) && (!model || l.model_handle === handleize(model));
  const forSale = (sale.currentData?.entries ?? []).filter(ours);
  const wanted = (want.currentData?.entries ?? []).filter(ours);

  const grid = (rows: Listing[]) => (
    <View style={[styles.grid, { paddingHorizontal: gutter }, !isPhone && styles.gridWide]}>
      {Array.from({ length: cols }, (_, col) => (
        <View key={col} style={styles.column}>
          {rows.filter((_, i) => i % cols === col).map((l) => (
            <ListingCard key={l.internal_id} listing={l} natural onPress={(origin) => setSummary({ id: l.internal_id, origin })} />
          ))}
        </View>
      ))}
    </View>
  );

  if ((sale.isFetching && !sale.currentData) || (want.isFetching && !want.currentData)) {
    return <ActivityIndicator size="large" color={colors.primaryAlt} style={styles.loading} />;
  }
  return (
    <View style={styles.wrap}>
      {!forSale.length && !wanted.length
        ? <EmptyState title={`No ${title} listings`} message="Nothing for sale or wanted right now." />
        : null}
      {forSale.length ? grid(forSale) : null}
      {wanted.length ? (
        <View style={styles.wanted}>
          <View style={{ paddingHorizontal: gutter }}><Text role="display">Wanted</Text></View>
          {grid(wanted)}
        </View>
      ) : null}
      <ListingSummaryModal listingId={summary?.id ?? null} origin={summary?.origin} onClose={() => setSummary(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 24 },
  wanted: { gap: 10 },
  grid: { flexDirection: 'row', gap: 10 },
  gridWide: { gap: 16 },
  column: { flex: 1, gap: 10 },
  loading: { marginTop: 40 },
});
