import React, { useState } from 'react';
import {
  View, ScrollView, StyleSheet,
  type NativeScrollEvent, type NativeSyntheticEvent,
} from 'react-native';
import { Button as GButton, usePalette } from 'gandini';
import { Check } from 'lucide-react-native';
import { Text } from '../../theme/Text';
import MasonryGrid from '../ui/MasonryGrid';
import EmptyState from '../ui/EmptyState';
import SteeringWheel from '../ui/SteeringWheel';
import { SkeletonGrid } from '../ui/Skeleton';
import { ProUpsellModal, useProSignup } from '../pro/ProUpsell';
import FindPane from './FindPane';
import { FindCard } from './FindsFeed';
import { useGetMarketplaceFindsPreviewQuery } from '../../api/apiService';
import { useRefreshControl } from '../../hooks/useRefreshControl';
import { useColors } from '../../hooks/useColors';
import { colors } from '../../constants/colors';
import { COMMON_RADIUS, GUTTER } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';
import type { MarketplaceFind } from '../../types/finds';

/**
 * The home header's Marketplace Finds, for members without Pro: the latest
 * few (GET api/finds/preview), each opening its pane as in PRO › Finds, then
 * where the rest are — with the way to hear when PRO is available, and what
 * it includes. Pro members have the whole list under PRO instead.
 */
export default function FindsTeaser({ headerPad, bottomPad, onScroll, scrollRef }: {
  headerPad: number;
  bottomPad: number;
  onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  scrollRef?: React.RefObject<ScrollView | null>;
}) {
  const c = useColors();
  const { data, isLoading, isError, refetch } = useGetMarketplaceFindsPreviewQuery(undefined, { refetchOnMountOrArgChange: 60 });
  const refreshControl = useRefreshControl(refetch, headerPad);
  const [opened, setOpened] = useState<MarketplaceFind | null>(null);
  const finds = data?.entries ?? [];

  return (
    <>
      <ScrollView
        ref={scrollRef}
        style={styles.fill}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        refreshControl={refreshControl}
        contentContainerStyle={{ paddingTop: headerPad + 8, paddingBottom: bottomPad }}
      >
        <View style={styles.head}>
          <Text style={[styles.title, { color: c.fg }]}>Marketplace Finds</Text>
          <Text style={[styles.line, { color: c.grey }]}>The latest cars and parts members have spotted for sale.</Text>
        </View>
        {isLoading ? (
          <SkeletonGrid count={4} ratio={1} style={styles.grid} />
        ) : finds.length ? (
          <MasonryGrid
            items={finds}
            keyOf={(f) => f.internal_id}
            gap={10}
            style={styles.grid}
            renderItem={(f) => <FindCard find={f} onPress={() => setOpened(f)} />}
          />
        ) : (
          <EmptyState title={isError ? 'Couldn’t load finds' : 'Nothing here yet'} />
        )}
        <FullList />
      </ScrollView>
      <FindPane find={opened} onClose={() => setOpened(null)} />
    </>
  );
}

/** Where the rest are: in PRO — be told when it's available, or see what it includes. */
function FullList() {
  const c = useColors();
  const p = usePalette();
  const { onTheList, purchase, handleNotify, isLoading, error } = useProSignup();
  const [benefits, setBenefits] = useState(false);
  return (
    <View style={[styles.card, { backgroundColor: c.card }]}>
      <SteeringWheel size={26} color={colors.pro} strokeWidth={2.3} />
      <Text style={[styles.cardTitle, { color: c.fg }]}>The full list is in the PRO section</Text>
      {/* Once the store sells it, the benefits' own button does: one way in, with the store's terms. */}
      {purchase.ready ? null : onTheList ? (
        <View style={styles.done}>
          <Check size={16} color={colors.pro} strokeWidth={3} />
          <Text style={[styles.doneText, { color: p.ink }]}>We’ll reach out to you when PRO is available.</Text>
        </View>
      ) : (
        <View style={styles.row}>
          <GButton label="Notify me when PRO is available" icon="bell" grow onPress={() => { if (!isLoading) handleNotify(); }} />
        </View>
      )}
      {error ? <Text style={[styles.line, { color: c.grey }]}>{error}</Text> : null}
      <View style={styles.row}>
        <GButton label="See the PRO benefits" variant="outlined" grow onPress={() => setBenefits(true)} />
      </View>
      <ProUpsellModal visible={benefits} onClose={() => setBenefits(false)} title="What you get with PRO" />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: { paddingHorizontal: GUTTER, marginBottom: 14, gap: 4 },
  title: { fontSize: 24, fontFamily: FONT_INTER.bold, letterSpacing: -0.3 },
  line: { fontSize: 14, lineHeight: 20 },
  grid: { paddingHorizontal: GUTTER },
  card: { marginHorizontal: GUTTER, marginTop: 20, padding: 20, borderRadius: COMMON_RADIUS, alignItems: 'center', gap: 12 },
  cardTitle: { fontSize: 18, lineHeight: 24, fontFamily: FONT_INTER.bold, textAlign: 'center' },
  row: { flexDirection: 'row', alignSelf: 'stretch' },
  done: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  doneText: { fontSize: 14, fontFamily: FONT_INTER.semibold, flexShrink: 1 },
});
