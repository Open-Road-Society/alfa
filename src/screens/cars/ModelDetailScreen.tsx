import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import PageBanner, { PAGE_BANNER_OVERLAP } from '../../components/cars/PageBanner';
import { View, StyleSheet, ScrollView, TouchableOpacity, Dimensions, Alert, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { Text } from '../../theme/Text';
import { Image } from '../../components/ui/AppImage';
import { Car, ChevronRight, Pencil, Check, X } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import CarMosaic from '../../components/cars/CarMosaic';
import ModelBookmarkButton from '../../components/cars/ModelBookmarkButton';
import type { ModelPageParams } from './BrandDetailScreen';
import ModelPostsSection from '../../components/cars/ModelPostsSection';
import CarGroupsRow from '../../components/cars/CarGroupsRow';
import ModelDescriptionEditor from '../../components/cars/ModelDescriptionEditor';
import UserByline from '../../components/members/UserByline';
import {
  useGetCarsQuery, useGetModelDiscussionQuery, useGetModelResourcesQuery, useGetModelProfileQuery,
  useGetModelProposalsQuery, useReviewModelProposalMutation, useGetGroupsForCarQuery, type ModelProposal,
  useGetCarBannerQuery, useGetTaggedProVideosQuery,
} from '../../api/apiService';
import { useAppSelector } from '../../store/store';
import { useColors } from '../../hooks/useColors';
import { firstGalleryUrl, imageUrl } from '../../utils/image';
import type { CarsScreenProps } from '../../navigation/types';
import { ss } from '../../styles/shared';
import { FONT_INTER } from '../../constants/fonts';
import { Tabs, StatCard } from 'gandini';
import TaggedProVideosShelf from '../../components/videos/TaggedProVideosShelf';
import { COLOR_BLACK, COLOR_GREEN, COLOR_WHITE, GUTTER, PILL_RADIUS } from '../../constants/config';

type Tab = 'cars' | 'discussion' | 'resources' | 'groups' | 'videos';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
/**
 * How many characters the last clamped line gives up for "… more" — the
 * link's width and a little, in the description's type.
 */
const MORE_ROOM = 9;
/** The description's lines before "more". */
const DESCRIPTION_LINES = 3;

/**
 * What a model page is called: "Porsche 911", or for a generation "Porsche
 * 993" when that reads on its own and "Volkswagen Jetta Mk2" when it doesn't.
 */
export function modelPageTitle(p: { brand: string; model: string; generation?: string; standalone?: boolean }) {
  return `${p.brand} ${modelShortTitle(p)}`;
}

/**
 * The same, without the make — for a tile or a crumb already under the make.
 * A generation that reads on its own ("993") is just itself; one that doesn't
 * ("1st Gen") carries its model ("Atlas 1st Gen"), or it's a tile saying
 * "1st Gen" of nothing in particular.
 */
export function modelShortTitle(p: { model: string; generation?: string; standalone?: boolean }) {
  if (!p.generation) return p.model;
  return p.standalone ? p.generation : `${p.model} ${p.generation}`;
}

/**
 * A car model's page — a profile of the model, not just a list of its cars.
 *
 * A banner from one of its members' cars, under a see-through title bar
 * that keeps only the back button and the bookmark. Then the way back up
 * (the make, and the model for a generation), the name and how many cars,
 * a short factual paragraph and stat tiles from Wikipedia (horacio's
 * seed-model-profiles — absent until one's written), and four sections
 * switched by tabs styled as the app header's: every car of the model, its
 * discussion, its resources, and the groups about it. Everything above the tabs
 * scrolls away with whichever section is showing.
 */
export default function ModelDetailScreen({ route, navigation }: CarsScreenProps<'ModelDetail'>) {
  return (
    <SafeAreaView style={ss.fill} edges={[]}>
      <ModelDetailView
        params={route.params}
        navigation={navigation}
        onOpenBrand={(brand) => navigation.navigate('BrandDetail', { brand })}
      />
    </SafeAreaView>
  );
}

/**
 * A model's page, for any host. With a `navigation` it's a pushed screen,
 * and the bookmark rides the stack's transparent header; without one — the
 * home screen's Cars tab, in place under a breadcrumb trail — the bookmark
 * sits on the banner itself, and going back to the make is the host's.
 */
export function ModelDetailView({ params, navigation, onOpenBrand, headerPad = 0, bannerOverlay, onScroll, scrollClearance = 0 }: {
  params: ModelPageParams;
  navigation?: CarsScreenProps<'ModelDetail'>['navigation'];
  onOpenBrand: (brand: string) => void;
  /** Room at the top for a host whose header floats over the content. */
  headerPad?: number;
  /** Laid over the banner's top — the Cars tab's breadcrumb trail, which scrolls away with the photo. */
  bannerOverlay?: React.ReactNode;
  onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /**
   * How much of the screen's top a host's floating header still covers once
   * scrolled — where picking a tab rests the tab row, just below it.
   */
  scrollClearance?: number;
}) {
  const { brand, model, modelHandle, generationHandle } = params;
  const title = modelPageTitle(params);
  const colors = useColors();
  const [tab, setTab] = useState<Tab>('cars');
  /**
   * Picking a tab rests the tab row just under the header, whatever the tab
   * holds. Each tab has its own scroller (the cars grid, or the others' list),
   * so the new one is moved there as soon as it's up; and every tab's content
   * is at least a screen past the row, so a short one can still get there.
   */
  const scrollRef = useRef<ScrollView>(null);
  const [tabsY, setTabsY] = useState(0);
  const pendingTabScroll = useRef(false);
  const pickTab = (next: Tab) => {
    if (next === tab) {
      scrollRef.current?.scrollTo({ y: Math.max(0, tabsY - scrollClearance), animated: true });
      return;
    }
    pendingTabScroll.current = true;
    setTab(next);
  };
  useEffect(() => {
    if (!pendingTabScroll.current) return;
    pendingTabScroll.current = false;
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y: Math.max(0, tabsY - scrollClearance), animated: false });
    });
  }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps
  const minContentHeight = tabsY ? tabsY - scrollClearance + SCREEN_HEIGHT : undefined;
  const { data: firstCar } = useGetCarsQuery({ page: 0, limit: 1, make: brand.toLowerCase(), model: modelHandle, generation: generationHandle });
  const total = firstCar?.total;
  // For the counts on the tabs; the sections read the same cached lists.
  const { data: discussion } = useGetModelDiscussionQuery({ make: brand, model });
  const { data: resources } = useGetModelResourcesQuery({ make: brand, model });
  const { data: groupsData } = useGetGroupsForCarQuery({ make: brand, model });
  const { data: profile } = useGetModelProfileQuery({ make: brand, model: modelHandle, generation: generationHandle });

  // Members propose the description; admins review what's waiting, right here.
  const [editing, setEditing] = useState(false);
  const isAdmin = useAppSelector((s) => s.auth.userInfo?.accountType === 'admin');
  const { data: proposals } = useGetModelProposalsQuery(
    { make: brand, model: modelHandle, generation: generationHandle },
    { skip: !isAdmin },
  );

  // The banner: a member's car of this model — its main photo, else its first.
  const car = firstCar?.entries?.[0];
  // An admin's chosen banner first, if there is one.
  const { data: bannerOverride } = useGetCarBannerQuery({ make: brand, model: modelHandle, generation: generationHandle ?? undefined });
  const banner = bannerOverride
    ? imageUrl(bannerOverride)
    : car ? (imageUrl(car.profile_image) ?? firstGalleryUrl(car.gallery)) : null;

  // The description, 3 lines until "more" — measured off an invisible copy,
  // so "more" only shows when there's more to show.
  const [expanded, setExpanded] = useState(false);
  /** The description as it breaks into lines at full width — off the invisible copy. */
  const [lines, setLines] = useState<string[]>([]);
  const clamps = lines.length > DESCRIPTION_LINES;
  /**
   * The clamped description, with room left at the end of its last line for
   * "… more": the lines before it whole, and that one cut back at a word to
   * leave about the width of the link.
   */
  const clamped = useMemo(() => {
    if (!clamps) return null;
    const head = lines.slice(0, DESCRIPTION_LINES - 1).join('');
    const last = lines[DESCRIPTION_LINES - 1].trimEnd();
    const room = Math.max(0, last.length - MORE_ROOM);
    const cut = last.slice(0, room);
    const atWord = cut.lastIndexOf(' ');
    return head + (atWord > room * 0.6 ? cut.slice(0, atWord) : cut).trimEnd();
  }, [clamps, lines]);

  // Pro videos tagged with one of its cars — a tab only when there are some.
  const videoParams = { make: brand, model: modelHandle, ...(generationHandle ? { generation: generationHandle } : {}) };
  const { data: videosData } = useGetTaggedProVideosQuery(videoParams);
  const videoCount = videosData?.total ?? videosData?.entries?.length ?? 0;
  const tabs: { key: Tab; label: string; count?: number; red?: boolean }[] = [
    { key: 'cars', label: 'Cars', count: total },
    { key: 'discussion', label: 'Discussion', count: discussion?.entries?.length },
    { key: 'resources', label: 'Resources', count: resources?.entries?.length },
    { key: 'groups', label: 'Groups', count: groupsData?.entries?.length },
    // Pro's, in Pro red.
    ...(videoCount > 0 ? [{ key: 'videos' as Tab, label: 'Pro videos', count: videoCount, red: true }] : []),
  ];

  useLayoutEffect(() => {
    if (!navigation) return;
    navigation.setOptions({
      // See-through, over the banner: just the back button and the bookmark.
      // The name is on the page, under the photo.
      headerTransparent: true,
      headerStyle: { backgroundColor: 'transparent' },
      headerTitle: '',
      // Saved to the header's Bookmarks › Cars — see BookmarksPanel.
      headerRight: () => (
        <ModelBookmarkButton
          make={brand}
          model={model}
          modelHandle={modelHandle}
          generation={params.generation}
          generationHandle={generationHandle}
          standalone={params.standalone}
        />
      ),
    });
  }, [navigation, brand, model, modelHandle, generationHandle, params.generation, params.standalone]);

  // Straight back to the make — a model split into generations has no page of
  // its own (BMW › E36, never BMW › 3 Series › E36).
  const crumbs: { label: string; onPress: () => void }[] = [
    { label: brand, onPress: () => onOpenBrand(brand) },
  ];

  const header = (
    <>
      {/* ── The banner — shared with the make's page ── */}
      <PageBanner photo={banner} overlay={bannerOverlay} />

      <View style={styles.intro}>
        {/* ── The way back up ── */}
        <View style={styles.crumbs}>
          {crumbs.map((c, i) => (
            <React.Fragment key={c.label}>
              {i > 0 && <ChevronRight size={13} color={colors.grey} />}
              <TouchableOpacity
                style={[styles.crumb, { borderColor: colors.border }]}
                onPress={c.onPress}
                activeOpacity={0.75}
                accessibilityRole="link"
                accessibilityLabel={`Back to ${c.label}`}
              >
                <Text style={[styles.crumbText, { color: colors.fg }]} numberOfLines={1}>{c.label}</Text>
              </TouchableOpacity>
            </React.Fragment>
          ))}
        </View>

        {/* ── The name, and how many ── */}
        <View style={styles.titleRow}>
          {/* In place, with no header to carry it: the bookmark leads the name. */}
          {!navigation && (
            <View style={styles.titleBookmark}>
              <ModelBookmarkButton
                make={brand}
                model={model}
                modelHandle={modelHandle}
                generation={params.generation}
                generationHandle={generationHandle}
                standalone={params.standalone}
              />
            </View>
          )}
          {/* Without the make — the trail just above already says it. */}
          <Text style={[styles.title, { color: colors.fg }]} numberOfLines={2}>{modelShortTitle(params)}</Text>
          {total != null && (
            <View style={styles.count} accessibilityLabel={`${total} ${total === 1 ? 'car' : 'cars'}`}>
              <Car size={13} color={COLOR_WHITE} strokeWidth={2.2} />
              <Text style={styles.countText}>{total}</Text>
            </View>
          )}
        </View>

        {/* ── About it ── */}
        {profile?.description ? (
          <View>
            {/* "more" ends the last line rather than sitting on one of its
                own; "less" follows the text once it's open. */}
            <Text style={[styles.description, { color: colors.fg }]}>
              {clamps && !expanded ? `${clamped}… ` : profile.description}
              {clamps ? (
                <Text style={styles.more} onPress={() => setExpanded((v) => !v)} suppressHighlighting>
                  {expanded ? ' less' : 'more'}
                </Text>
              ) : null}
            </Text>
            {/* The same text, unclamped and invisible, to find its lines. */}
            <Text
              style={[styles.description, styles.measure]}
              onTextLayout={(e) => {
                const next = e.nativeEvent.lines.map((l) => l.text);
                setLines((prev) => (prev.length === next.length && prev.every((t, i) => t === next[i]) ? prev : next));
              }}
              pointerEvents="none"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              {profile.description}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Anyone can propose the text; an admin approves it. */}
      <TouchableOpacity
        style={[styles.suggestBtn, { borderColor: colors.border }]}
        onPress={() => setEditing(true)}
        activeOpacity={0.75}
        accessibilityRole="button"
      >
        <Pencil size={13} color={colors.fg} strokeWidth={2.2} />
        <Text style={[styles.suggestText, { color: colors.fg }]}>
          {profile?.description ? 'Suggest an edit' : 'Add model description'}
        </Text>
      </TouchableOpacity>

      {/* An admin sees what's waiting for this page, to approve or reject. */}
      {isAdmin && proposals?.map((p) => <ProposalReview key={p.internal_id} proposal={p} />)}

      {profile?.stats?.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stats}>
          {/* gandini's StatCard, as on a car's page. */}
          {profile.stats.map((s) => <StatCard key={s.label} label={s.label} value={s.value} />)}
        </ScrollView>
      ) : null}

      {/* ── The sections, as main tabs — the home screen's pills, each with
          its count. ── */}
      {/* Measured, so picking a tab rests the row at the top of the screen —
          see pickTab. */}
      <View onLayout={(e) => setTabsY(e.nativeEvent.layout.y)}>
        <View style={styles.tabsScroll}>
          <Tabs
            variant="filter"
            items={tabs.map((t) => ({ key: t.key, label: t.label, count: t.count || undefined, red: t.red }))}
            value={tab}
            onChange={(k) => pickTab(k as Tab)}
          />
        </View>
      </View>
    </>
  );

  return (
    <View style={[ss.fill, { paddingTop: headerPad }]}>
      <ModelDescriptionEditor
        visible={editing}
        onClose={() => setEditing(false)}
        page={{ title, make: brand, model, generation: params.generation, standalone: params.standalone }}
        current={profile?.description}
      />
      {tab === 'cars' ? (
        <CarMosaic
          make={brand} model={modelHandle} generation={generationHandle}
          header={header} emptyTitle={`No ${title}s yet`} onScroll={onScroll}
          scrollRef={scrollRef}
          minContentHeight={minContentHeight}
        />
      ) : (
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[styles.scroll, minContentHeight ? { minHeight: minContentHeight } : null]}
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
        >
          {/* A plain View, which never grows — see CarMosaic. */}
          <View>{header}</View>
          {tab === 'videos'
            ? <TaggedProVideosShelf params={videoParams} />
            : tab === 'groups'
            ? <CarGroupsRow make={brand} model={model} layout="list" />
            : <ModelPostsSection kind={tab === 'discussion' ? 'discussion' : 'resource'} make={brand} model={model} />}
        </ScrollView>
      )}
    </View>
  );
}

/**
 * A proposed description waiting on an admin: who, what it would say, and
 * Approve / Reject. Approving puts it on the page at once; either way the
 * member who proposed it is notified (the server does both).
 */
function ProposalReview({ proposal }: { proposal: ModelProposal }) {
  const colors = useColors();
  const [review, { isLoading }] = useReviewModelProposalMutation();
  const decide = (approve: boolean) => {
    Alert.alert(
      approve ? 'Approve this description?' : 'Reject this description?',
      approve ? 'It replaces the page\'s description now.' : `@${proposal.proposer.username ?? 'The member'} will be told it wasn't accepted.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: approve ? 'Approve' : 'Reject',
          style: approve ? 'default' : 'destructive',
          onPress: async () => {
            try { await review({ id: proposal.internal_id, approve }).unwrap(); }
            catch (err: any) { Alert.alert("Couldn't save that", err?.data?.error ?? 'Please try again.'); }
          },
        },
      ],
    );
  };
  return (
    <View style={[styles.review, { borderColor: colors.border }]}>
      <UserByline
        user={proposal.proposer as any}
        size={22}
        gap={8}
        name={`${proposal.proposer.username ?? 'member'} ${proposal.current_description ? 'suggested an edit' : 'wrote a description'}`}
        nameStyle={styles.reviewWho}
      />
      <Text style={[styles.reviewText, { color: colors.fg }]}>{proposal.proposed_description}</Text>
      <View style={styles.reviewBtns}>
        <TouchableOpacity
          style={[styles.reviewBtn, { borderColor: colors.border }]}
          onPress={() => decide(false)}
          disabled={isLoading}
        >
          <X size={14} color={colors.fg} strokeWidth={2.4} />
          <Text style={[styles.reviewBtnText, { color: colors.fg }]}>Reject</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.reviewBtn, styles.approveBtn]}
          onPress={() => decide(true)}
          disabled={isLoading}
        >
          <Check size={14} color={COLOR_BLACK} strokeWidth={2.6} />
          <Text style={[styles.reviewBtnText, { color: COLOR_BLACK }]}>Approve</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  titleBookmark: { marginRight: 2 },

  // Pulled well up over the banner's faded foot — the trail and the title
  // sit on the photo, not under it.
  intro: { paddingHorizontal: GUTTER + 8, marginTop: -PAGE_BANNER_OVERLAP, gap: 10 },
  crumbs: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  // Small outlined pills, as the other outline buttons (Add car, View channel).
  crumb: {
    paddingHorizontal: 11, paddingVertical: 5, borderRadius: PILL_RADIUS, borderWidth: 1,
    backgroundColor: 'rgba(10,10,10,0.55)',
  },
  crumbText: { fontSize: 12.5, fontFamily: FONT_INTER.semibold },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flexShrink: 1, fontSize: 28, fontFamily: FONT_INTER.bold, letterSpacing: -0.5 },
  count: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: PILL_RADIUS,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  countText: { fontSize: 13, fontFamily: FONT_INTER.extrabold, color: COLOR_WHITE },

  description: { fontSize: 14, lineHeight: 20 },
  // Same box as the real one, invisible and out of flow.
  measure: { position: 'absolute', left: 0, right: 0, top: 0, opacity: 0 },
  // Inside the description's own text, so it inherits the colour and the line.
  more: { fontFamily: FONT_INTER.bold, textDecorationLine: 'underline' },

  // Tiles in a row that scrolls — a stat each, the label over the value.
  stats: { gap: 8, paddingHorizontal: GUTTER + 8, paddingTop: 14 },
  // As wide as its value on one line — the row scrolls, so a tile can widen
  // rather than wrap — up to a cap, past which the value ends in "…".

  // Outlined, like the page's other small buttons.
  suggestBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start',
    marginHorizontal: GUTTER + 8, marginTop: 12,
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: PILL_RADIUS, borderWidth: 1,
  },
  suggestText: { fontSize: 13, fontFamily: FONT_INTER.semibold },

  // An admin's review card — outlined, set apart from the page's own text.
  review: {
    marginHorizontal: GUTTER + 8, marginTop: 12, padding: 12, gap: 10,
    borderRadius: 14, borderWidth: 1, borderStyle: 'dashed',
  },
  reviewWho: { fontSize: 13, fontFamily: FONT_INTER.semibold },
  reviewText: { fontSize: 14, lineHeight: 20 },
  reviewBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  reviewBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: PILL_RADIUS, borderWidth: 1,
  },
  approveBtn: { backgroundColor: COLOR_GREEN, borderColor: COLOR_GREEN },
  reviewBtnText: { fontSize: 13, fontFamily: FONT_INTER.bold },

  // The app header's tabs: a row of words, the lit one in the brand colour
  // with a rounded bar the width of its word beneath it.
  tabsScroll: { marginTop: 18, marginBottom: 12, flexGrow: 0 },
  // The count in a small circle, centred on the word and set off from it —
  // brand-filled on the lit tab.

  scroll: { paddingBottom: 120 },
});
