import { useHeaderScroll } from '../../hooks/useHeaderScroll';
import React, { useEffect, useRef, useState } from 'react';
import { withAlpha } from '../../theme/colors';
import { COLOR_WHITE } from '../../constants/config';
import { Tabs, useLayout, usePalette } from 'gandini';
import PageBanner, { usePageBannerHeight, usePageBannerOverlap } from '../../components/cars/PageBanner';
import { imageUrl, firstGalleryUrl } from '../../utils/image';
import { View, StyleSheet, ScrollView, TouchableOpacity, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { Text } from '../../theme/Text';
import { Car, ChevronLeft } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import CarMosaic from '../../components/cars/CarMosaic';
import ModelTile from '../../components/cars/ModelTile';
import MakeBookmarkButton from '../../components/cars/MakeBookmarkButton';
import AppHeader, { useHeaderPad } from '../../components/ui/AppHeader';
import GarageMatchBadge from '../../components/cars/GarageMatchBadge';
import { useGarageMatch } from '../../hooks/useGarageMatch';
import CarListings from '../../components/marketplace/CarListings';
import { useIsPro } from '../../hooks/useBrandColor';
import CarGroupsRow from '../../components/cars/CarGroupsRow';
import { useGetCarsQuery, useGetCarModelsQuery, useGetCarBannerQuery } from '../../api/apiService';
import { useColors } from '../../hooks/useColors';
import { useCardWidth } from '../../hooks/useCardWidth';
import type { CarsScreenProps } from '../../navigation/types';
import { modelShortTitle, PAGE_GUTTER } from './ModelDetailScreen';
import { ss } from '../../styles/shared';
import { FONT_INTER } from '../../constants/fonts'


/** The colour the make page's banner fades into. */

/** The "All" sub tab's key — no filter. */
const ALL = '__all';

/** A pill under "All BMW cars" — a model, or one generation of it. */
type Filter = { key: string; label: string; qty: number; model: string; generation?: string };

/**
 * One make: its models as tiles to browse into, then every car of it.
 *
 * A model with generations is shown by its generations alone — E30, E36 —
 * not also as "3 Series", which would only be all of them again. The same
 * set, as pills, narrows the grid below without leaving the page.
 */
/** What opens a model page — a model, or one of its generations. */
export type ModelPageParams = {
  brand: string; model: string; modelHandle: string;
  generation?: string; generationHandle?: string; standalone?: boolean;
};

/**
 * A make as its own screen, the way a profile is: the app's header floating
 * over the banner (logo, back, bookmarks, search) and none of the home
 * screen's tabs. The stack's own title bar is off (see the navigators).
 */
export default function BrandDetailScreen({ route, navigation }: CarsScreenProps<'BrandDetail'>) {
  const headerPad = useHeaderPad();
  // The header collapses on scroll, as everywhere else, and its fading ground
  // comes in once the banner has gone under it (as a car's page).
  const onHeaderScroll = useHeaderScroll(headerPad);
  const bannerH = usePageBannerHeight(true);
  const [pastBanner, setPastBanner] = useState(false);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    onHeaderScroll(e);
    const past = e.nativeEvent.contentOffset.y > bannerH - headerPad;
    if (past !== pastBanner) setPastBanner(past);
  };
  return (
    <SafeAreaView style={ss.fill} edges={[]}>
      <BrandDetailView
        onScroll={onScroll}
        brand={route.params.brand}
        onOpenModel={(p) => navigation.navigate('ModelDetail', p)}
        onBackToBrands={() => {
          // Straight back when brands is where we came from (Cars › Brands
          // on the home screen, or the Brands list); otherwise open the list.
          const state = navigation.getState();
          const prev: string | undefined = state.routes[state.index - 1]?.name;
          if (prev === 'Feed' || prev === 'Brands') navigation.goBack();
          else (navigation as any).navigate('Brands');
        }}
        // A jump to the cars stops below the floating header, not under it.
        scrollClearance={headerPad}
      />
      {/* The app's header, none of the home screen's tabs. */}
      <AppHeader ground={pastBanner} />
    </SafeAreaView>
  );
}

/**
 * A make's page — its own screen (BrandDetail), pushed on the Cars stack or
 * the home stack, never in place under the home header's tabs. Opening a
 * model is the host's: a push of ModelDetail.
 */
export function BrandDetailView({ brand, onOpenModel, onBackToBrands, headerPad = 0, bannerOverlay, onScroll, scrollClearance = 0 }: {
  /** A small "Brands" pill above the name, back to every make. */
  onBackToBrands?: () => void;
  brand: string;
  onOpenModel: (params: ModelPageParams) => void;
  /**
   * Room at the top for a host whose header floats over the content. The
   * banner runs up under it either way — only the page's start moves.
   */
  headerPad?: number;
  /** Laid over the banner's top — the Cars tab's breadcrumb trail. */
  bannerOverlay?: React.ReactNode;
  /**
   * How much of the screen's top a host's floating header still covers once
   * scrolled — where picking a sub tab stops the cars heading, below it.
   */
  scrollClearance?: number;
  onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
}) {
  const colors = useColors();
  const pal = usePalette();
  // The content rides up over the banner's lower half.
  const bannerOverlap = usePageBannerOverlap(true);
  const { height: screenHeight } = useLayout();
  const modelTileW = useCardWidth(0.46);
  const [filter, setFilter] = useState<Filter | null>(null);
  /** Pro members switch the page between the make's cars and its marketplace listings. */
  const isPro = useIsPro();
  const [picked, setSection] = useState<'cars' | 'listings'>('cars');
  const section = isPro ? picked : 'cars';
  const scrollRef = useRef<ScrollView>(null);
  /**
   * Where the sub tabs sit in the page: their block's top, plus the row's
   * own offset in it. Picking one rests the row just under the header.
   */
  const carsY = useRef(0);
  const tabsInBlock = useRef(0);
  const [tabsY, setTabsY] = useState(0);
  const noteTabsY = () => setTabsY(carsY.current + tabsInBlock.current);
  // Each section has its own scroller: the new one starts where the switch is.
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: Math.max(0, carsY.current - scrollClearance), animated: false }));
  }, [section]); // eslint-disable-line react-hooks/exhaustive-deps
  const { data: models = [] } = useGetCarModelsQuery(brand);
  // The make's total, for the bubble beside its name — and its first car,
  // whose photo is the banner.
  const { data: totalData } = useGetCarsQuery({ page: 0, limit: 1, make: brand.toLowerCase() });
  const total = totalData?.total;
  const bannerCar = totalData?.entries?.[0];
  // An admin's chosen banner, if there is one; else its newest car's photo.
  const { data: bannerOverride } = useGetCarBannerQuery({ make: brand });
  const bannerPhoto = bannerOverride
    ? imageUrl(bannerOverride)
    : bannerCar ? (imageUrl(bannerCar.profile_image) ?? firstGalleryUrl(bannerCar.gallery)) : null;

  const { ownsModel, ownsGeneration } = useGarageMatch();
  const ownsGen = (m: { model_handle: string }, g: { generation_handle: string }) =>
    ownsGeneration(brand, m.model_handle, g.generation_handle);

  // Yours first — a model in your garage, or one of its generations — then
  // most-owned: the models people actually have lead the row. Within a model,
  // your generations lead too.
  const sortedModels = [...models]
    .map((m) => (m.generations?.length
      ? { ...m, generations: [...m.generations].sort((a, b) => Number(ownsGen(m, b)) - Number(ownsGen(m, a))) }
      : m))
    .sort((a, b) => Number(ownsModel(brand, b.model_handle)) - Number(ownsModel(brand, a.model_handle))
      || b.qty - a.qty || a.model.localeCompare(b.model));

  const tileCount = sortedModels.reduce((n, m) => n + (m.generations?.length || 1), 0);

  const filters: Filter[] = sortedModels.flatMap((m) => m.generations?.length
    ? m.generations.map((g) => ({
      key: `${m.model_handle}-${g.generation_handle}`,
      // "E30" reads on its own; "Mk2" needs its model.
      label: g.standalone ? g.generation : `${m.model} ${g.generation}`,
      qty: g.qty,
      model: m.model_handle,
      generation: g.generation_handle,
    }))
    : [{ key: m.model_handle, label: m.model, qty: m.qty, model: m.model_handle }]);

  const header = (
    <>
      {/* One of its cars as a shaded backdrop, the page floating over it — the
          model page's banner. */}
      {/* Back to every make, just under the floating header. */}
      <PageBanner
        photo={bannerPhoto}
        ground={pal.page}
        tall
        overlay={(
          <View style={[styles.backRow, { paddingTop: scrollClearance + 8 }]}>
            {bannerOverlay}
            {onBackToBrands ? (
              <TouchableOpacity
                style={styles.backPill}
                onPress={onBackToBrands}
                activeOpacity={0.75}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Back to brands"
              >
                <ChevronLeft size={14} color={COLOR_WHITE} strokeWidth={2.4} />
                <Text style={styles.backPillText}>Brands</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        )}
      />
      <View style={{ marginTop: -bannerOverlap }}>
      {/* The name with its bookmark right after it, and how many of it there
          are as a bubble at the end. */}
      <View style={styles.brandHeader}>
        <View style={styles.brandName}>
          <Text style={[styles.brandTitle, { color: colors.fg }]} numberOfLines={1}>{brand}</Text>
          <MakeBookmarkButton make={brand} />
        </View>
        {total != null && (
          <View
            style={[styles.brandCount, { backgroundColor: pal.name === 'dark' ? 'rgba(0,0,0,0.3)' : pal.faint }]}
            accessibilityLabel={`${total} ${total === 1 ? 'car' : 'cars'}`}
          >
            <Car size={15} color={colors.fg} strokeWidth={2.2} />
            <Text style={[styles.brandCountText, { color: colors.fg }]}>{total}</Text>
          </View>
        )}
      </View>

      </View>

      {tileCount > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.models}
        >
          {sortedModels.flatMap((m) => [
            m.generations?.length ? null : <ModelTile
              key={m.model_handle}
              brand={brand}
              modelHandle={m.model_handle}
              name={m.model}
              photos={m.sample_photos}
              count={m.qty}
              countLabel={`${m.qty} ${m.qty === 1 ? 'car' : 'cars'}`}
              style={{ width: modelTileW }}
              badgeLeft={ownsModel(brand, m.model_handle) ? <GarageMatchBadge /> : undefined}
              onPress={() => onOpenModel({
                brand,
                model: m.model,
                modelHandle: m.model_handle,
              })}
            />,
            // Then the model's generations that have cars — "993" after "911",
            // each its own page.
            ...(m.generations ?? []).map((g) => (
              <ModelTile
                key={`${m.model_handle}-${g.generation_handle}`}
                // "Atlas 1st Gen", not "1st Gen" — see modelShortTitle.
                name={modelShortTitle({ model: m.model, generation: g.generation, standalone: g.standalone })}
                photos={g.sample_photos}
                count={g.qty}
                countLabel={`${g.qty} ${g.qty === 1 ? 'car' : 'cars'}`}
                style={{ width: modelTileW }}
                  badgeLeft={ownsGen(m, g) ? <GarageMatchBadge /> : undefined}
                onPress={() => onOpenModel({
                  brand,
                  model: m.model,
                  modelHandle: m.model_handle,
                  generation: g.generation,
                  generationHandle: g.generation_handle,
                  standalone: g.standalone,
                })}
              />
            )),
          ])}
        </ScrollView>
      )}

      {/* Every group of this make — model groups and make-wide ones alike. */}
      {/* Between the models and the cars. */}
      <View style={[styles.divider, { backgroundColor: withAlpha(pal.ink, 0.15) }]} />

      {/* The heading and its sub tabs, measured so picking one can bring
          them to the top of the screen, the grid it narrows right under. */}
      <View onLayout={(e) => { carsY.current = e.nativeEvent.layout.y; noteTabsY(); }}>
        {isPro ? (
          <View style={styles.sections}>
            <Tabs
              variant="filter"
              items={[{ key: 'cars', label: 'Cars' }, { key: 'listings', label: 'Listings', red: true }]}
              value={section}
              onChange={(key) => { moved.current = key !== section; setSection(key as 'cars' | 'listings'); }}
            />
          </View>
        ) : null}
        <Text style={[styles.section, { color: colors.fg }]}>All {brand} {section === 'listings' ? 'listings' : 'cars'}</Text>

        {filters.length > 1 && (
          <View style={styles.pills} onLayout={(e) => { tabsInBlock.current = e.nativeEvent.layout.y; noteTabsY(); }}>
            <Tabs
              variant="filter"
              items={[
                { key: ALL, label: 'All' },
                ...filters.map((f) => ({ key: f.key, label: f.label })),
              ]}
              value={filter?.key ?? ALL}
              onChange={(key) => {
                setFilter(filters.find((f) => f.key === key) ?? null);
                scrollRef.current?.scrollTo({ y: Math.max(0, tabsY - scrollClearance), animated: true });
              }}
            />
          </View>
        )}
      </View>
    </>
  );

  // Always room to bring the tabs to the top: a model with only a car
  // or two would otherwise run out of page before they got there.
  const minContentHeight = tabsY ? tabsY - scrollClearance + screenHeight : undefined;

  if (section === 'listings') {
    return (
      <View style={[ss.fill, { paddingTop: headerPad }]}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={{ paddingBottom: 120, minHeight: minContentHeight }}
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
        >
          {/* A plain View, which never grows — see CarMosaic. */}
          <View>{header}</View>
          <CarListings
            make={brand}
            model={filter?.model}
            generation={filter?.generation}
            title={filter ? `${brand} ${filter.label}` : brand}
            gutter={PAGE_GUTTER}
          />
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[ss.fill, { paddingTop: headerPad }]}>
      <CarMosaic
        gutter={PAGE_GUTTER}
        make={brand}
        model={filter?.model}
        generation={filter?.generation}
        header={header}
        // Every group of this make, under its cars.
        footer={<CarGroupsRow make={brand} />}
        emptyTitle={filter ? `No ${brand} ${filter.label}s yet` : `No ${brand}s yet`}
        onScroll={onScroll}
        scrollRef={scrollRef}
        minContentHeight={minContentHeight}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // The name and the filter, pulled up over the banner's faded foot — the
  // model page's intro does the same.
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 16, marginTop: 14 },
  backRow: { paddingHorizontal: PAGE_GUTTER, gap: 8, alignItems: 'flex-start' },
  // Back to every make: a small pill over the banner, above the name.
  backPill: {
    alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4,
    height: 28, paddingLeft: 8, paddingRight: 12, borderRadius: 999,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', backgroundColor: 'rgba(0,0,0,0.5)',
  },
  backPillText: { fontSize: 13, fontFamily: FONT_INTER.bold, color: COLOR_WHITE },
  brandHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12,
    paddingHorizontal: PAGE_GUTTER, paddingTop: 12, paddingBottom: 2,
  },
  brandTitle:  { fontSize: 26, fontFamily: FONT_INTER.bold, flexShrink: 1 },
  brandName:   { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  brandCount:  {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999,
  },
  brandCountText: { fontSize: 14, fontFamily: FONT_INTER.extrabold },
  // Stretched to the tallest tile; each centers its name in the extra height.
  models:    { paddingHorizontal: PAGE_GUTTER, paddingTop: 14, paddingBottom: 6, gap: 10, alignItems: 'stretch' },
  section:   { fontSize: 17, fontFamily: FONT_INTER.bold, paddingHorizontal: PAGE_GUTTER, paddingTop: 18, paddingBottom: 10 },
  // 38% of the screen — two and a half, so more of the make's models show
  // at once. Two or three cars show as MakeTile's angled, shadowed slices;
  // one fills the photo. Compact: small name, count on the photo.
  // The filter buttons at the page's gutter.
  sections:  { paddingTop: 16, paddingHorizontal: PAGE_GUTTER },
  pills:     { paddingBottom: 12, paddingHorizontal: PAGE_GUTTER },
  // The count in its own small circle, centred on the label, set off from it.
});
