import React, { useState, useMemo } from 'react';
import {
  View, StyleSheet, FlatList, TouchableOpacity, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { Text, TextInput } from '../../theme/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Search, X } from 'lucide-react-native';
import { PhotoCard } from 'gandini';
import { imageUrl } from '../../utils/image';
import { appConfig } from '../../constants/appConfig';
import GarageMatchBadge from '../../components/cars/GarageMatchBadge';
import { useGetCarBrandSummariesQuery } from '../../api/apiService';
import Spinner from '../../components/ui/Spinner';
import { useInputSurface, INPUT_TEXT_STYLE } from '../../components/ui/FormInput';
import EmptyState from '../../components/ui/EmptyState';
import { useColors } from '../../hooks/useColors';
import type { CarsScreenProps } from '../../navigation/types';
import { ss } from '../../styles/shared';
import { useRefreshControl } from '../../hooks/useRefreshControl';
import { useGarageMatch } from '../../hooks/useGarageMatch';
import { FONT_INTER } from '../../constants/fonts';

export default function BrandsScreen({ navigation }: CarsScreenProps<'Brands'>) {
  return (
    <SafeAreaView style={ss.fill} edges={['bottom']}>
      <BrandsView onPickBrand={(brand) => navigation.navigate('BrandDetail', { brand })} />
    </SafeAreaView>
  );
}

/**
 * The brands, as a filterable grid — for the Brands screen, and for the
 * home screen's Cars tab, which shows it in place with a way back.
 */
export function BrandsView({ onPickBrand, headerPad = 0, onScroll }: {
  onPickBrand: (brand: string) => void;
  /** Room at the top for a host whose header floats over the content. */
  headerPad?: number;
  onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
}) {
  const colors = useColors();
  const inputSurface = useInputSurface();
  const [query, setQuery] = useState('');
  const { data: brands = [], isLoading, refetch } = useGetCarBrandSummariesQuery();
  const refreshControl = useRefreshControl(refetch);
  const { ownsMake } = useGarageMatch();
  const owned = (b: { make: string; make_handle: string }) => ownsMake(b.make_handle) || ownsMake(b.make);

  // The makes in your garage first, then the rest; alphabetical within each.
  const filtered = useMemo(
    () =>
      brands
        .filter((b) => b.make.toLowerCase().includes(query.trim().toLowerCase()))
        // A to Z.
        .sort((a, b) => a.make.localeCompare(b.make)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [brands, query, ownsMake]
  );

  if (isLoading) return <View style={{ paddingTop: headerPad }}><Spinner fullScreen /></View>;

  return (
    <View style={[ss.fill, { paddingTop: headerPad }]}>
      {/* Filter by make */}
      <View style={[styles.searchBar, inputSurface]}>
        <Search size={16} color={colors.grey} />
        <TextInput
          style={[INPUT_TEXT_STYLE, styles.searchInput, { color: colors.fg }]}
          value={query}
          onChangeText={setQuery}
          placeholder="Filter by make..."
          placeholderTextColor={colors.placeholder}
          autoCapitalize="words"
          autoCorrect={false}
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery('')} hitSlop={8}>
            <X size={16} color={colors.grey} />
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        refreshControl={refreshControl}
        // An odd count gets a blank slot at the end, so the last tile keeps
        // its column's width instead of stretching across both.
        data={filtered.length % 2 ? [...filtered, null] : filtered}
        keyExtractor={(b) => b?.make_handle ?? 'spacer'}
        numColumns={2}
        columnWrapperStyle={styles.rowWrap}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.grid}
        ListEmptyComponent={<EmptyState title="No brands found" />}
        renderItem={({ item: b }) => !b ? <View style={styles.tile} /> : (
          // A few of the make's own cars, stacked like the header's garage
          // button — a different handful each visit — its name, and how many
          // distinct models of it are on the site.
          <View style={styles.tile}>
            {/* gandini's PhotoCard: up to three of the make's cars as a mosaic,
                its name and member cars on the fade, its model count above. */}
            <PhotoCard
              title={b.make}
              subtitle={`${b.qty} member ${b.qty === 1 ? 'car' : 'cars'}`}
              photos={(b.sample_photos ?? []).filter(Boolean).map((f) => imageUrl(f, 'small') ?? '')}
              // The original, if the CDN's resize fails.
              photosAlts={(b.sample_photos ?? []).filter(Boolean).map((f) => [`${appConfig().S3_BASE_URL}/${f}`])}
              car
              ratio={4 / 3}
              count={b.model_count ? { icon: 'car', n: b.model_count } : undefined}
              action={owned(b) ? <GarageMatchBadge /> : undefined}
              onPress={() => onPickBrand(b.make)}
              label={b.model_count ? `${b.make}, ${b.model_count} ${b.model_count === 1 ? 'model' : 'models'}` : b.make}
            />
          </View>
        )}
        onScroll={onScroll}
        scrollEventThrottle={16}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  searchBar:   {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    margin: 12, paddingHorizontal: 14, paddingVertical: 10,
  },
  searchInput: { flex: 1 },
  grid:        { paddingHorizontal: 8, paddingBottom: 120 },
  rowWrap:     { gap: 10, paddingHorizontal: 4 },
  // `minWidth: 0` so a long name wraps inside its column rather than widening
  // it — the two columns stay even whatever the makes are called.
  tile:        { flex: 1, minWidth: 0, marginBottom: 10 },
});
