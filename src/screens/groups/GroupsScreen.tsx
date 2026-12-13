import React, { useState, useCallback, useRef } from 'react';
import {
  View, StyleSheet, FlatList, ScrollView, TouchableOpacity, RefreshControl,
  type NativeScrollEvent, type NativeSyntheticEvent,
} from 'react-native';
import { Text } from '../../theme/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Plus } from 'lucide-react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useGetGroupsQuery, useGetUserGroupsQuery, useGetUsageQuery } from '../../api/apiService';
import { useBrandColor, useIsPro } from '../../hooks/useBrandColor';
import { useAppSelector } from '../../store/store';
import { firstGalleryUrl } from '../../utils/image';
import EmptyState from '../../components/ui/EmptyState';
import AppHeader, { useHeaderPad } from '../../components/ui/AppHeader';
import { useScrollTopOnBack } from '../../hooks/useScrollTopOnBack';
import SharedButton from '../../components/ui/SharedButton';
import NewGroupSheet from '../../components/groups/NewGroupSheet';
import { useHeaderScroll } from '../../hooks/useHeaderScroll';
import { colors } from '../../constants/colors';
import { useColors } from '../../hooks/useColors';
import type { AppStackParamList } from '../../navigation/types';
import type { Group } from '../../types/api';
import { REGIONS, regionKey, regionLabel } from '../../constants/regions';
import { GROUP_TYPES } from '../../constants/groupTypes';
import FilterSummaryRow, { FilterChoiceRow, FilterDivider } from '../../components/ui/FilterSummaryRow';
import SearchPill from '../../components/ui/SearchPill';
import GroupSummaryModal from '../../components/groups/GroupSummaryModal';
import { type SummaryOrigin } from '../../components/ui/SummaryModal';
import { ss } from '../../styles/shared';
import {
  COMMON_RADIUS,
  PILL_RADIUS,
  COLOR_BLACK,
  COLOR_WHITE,
  GUTTER,
  COLOR_GRAY_40, MAIN_SCREEN_TOP_GAP, FEED_CARD_GUTTER} from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts'
import { SkeletonGrid, SkeletonRow } from '../../components/ui/Skeleton';
import GroupCard, { CARD_RADIUS } from '../../components/groups/GroupCard';
import { SectionHeader, useLayout } from 'gandini';
import MasonryGrid from '../../components/ui/MasonryGrid';
import { usePhotoRatios } from '../../hooks/usePhotoRatios';
import { useCardWidth } from '../../hooks/useCardWidth';
import { useGridColumns } from '../../hooks/useGridColumns';
import { Lanes } from '../../components/ui/Lanes';

/** What the filter row says is applied. */
function regionButtonLabel(key: string | null) {
  if (!key) return 'All regions';
  if (key === 'none') return 'No region';
  return REGIONS.find((r) => r.key === key)?.label ?? key;
}

/** Every choice the filter offers, in the order it offers them. */
const REGION_CHOICES: { key: string | null; label: string }[] = [
  { key: null,   label: 'All regions' },
  ...REGIONS.map((r) => ({ key: r.key, label: r.label })),
  { key: 'none', label: 'No region' },
];

function typeButtonLabel(key: string | null) {
  if (!key) return 'All types';
  if (key === 'none') return 'No type';
  return GROUP_TYPES.find((t) => t.key === key)?.label ?? key;
}

/**
 * The kinds of group, plus the two answers that aren't kinds.
 *
 * `'none'` is here for the same reason it is on regions, and with more cause:
 * groups predating the type picker carry an empty string, so without a bucket
 * for them they'd answer no type filter at all and be reachable only through
 * All types.
 */
const TYPE_CHOICES: { key: string | null; label: string }[] = [
  { key: null,   label: 'All types' },
  ...GROUP_TYPES.map((t) => ({ key: t.key, label: t.label })),
  { key: 'none', label: 'No type' },
];

/** What the groups list filters by — see FilterSummaryRow. */
interface GroupFilterValue {
  region: string | null;
  type: string | null;
}

type NavProp = NativeStackNavigationProp<AppStackParamList>;

/** The shelf's side inset — the app's GUTTER, as every section here sits on. */
const MY_SECTION_MARGIN = GUTTER;
const MY_CARD_GAP = 8;
/**
 * Every card on the shelf is this tall in its picture (this share of the
 * column), and as wide as the picture's shape makes it — so a wide banner
 * isn't cropped to a tall card, nor a tall one to a wide card. About what a
 * 70%-wide 3:2 card stood at.
 */
const MY_BANNER_FRACTION = 0.44;
/** A tablet's shelf cards, against a phone's: the column's wider there. */
const MY_TABLET_SCALE = 0.7;
/** Until a picture's been read, and for a group with none: the 3:2 it was. */
const MY_RATIO_FALLBACK = 3 / 2;
/** How far a picture may stretch a card — never a sliver, never past the row. */
const MY_RATIO_MIN = 0.8;
/** `max` is the row's whole width — the widest any one card gets. */
const myCardWidth = (ratio: number | null, bannerH: number, max: number) => Math.min(
  max,
  Math.round(bannerH * Math.max(MY_RATIO_MIN, ratio ?? MY_RATIO_FALLBACK)),
);
/** The list's one item — the whole masonry grid (as FindsFeed's). */
const GRID = ['grid'];



/**
 * The groups list as a screen of its own: just the header around GroupsView.
 * The home screen shows the same view under its "Groups" tab, in place.
 */
export default function GroupsScreen() {
  const headerPad = useHeaderPad();
  const onScroll = useHeaderScroll(headerPad);
  return (
    <SafeAreaView style={ss.fill} edges={[]}>
      <AppHeader />
      <GroupsView headerPad={headerPad} onScroll={onScroll} />
    </SafeAreaView>
  );
}

/**
 * Everything on the Groups screen below the header, for any screen that
 * brings its own: `headerPad` is the space its header takes (the list starts
 * under it), and `onScroll` is its header's hide-on-scroll handler.
 */
export function GroupsView({ headerPad, onScroll, scrollRef: givenRef }: {
  headerPad: number;
  onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /** For a host that needs to move the scroll itself — the home screen's jump to the top. */
  scrollRef?: React.RefObject<FlatList<any> | null>;
}) {
  // The header's back button lands here at the top — see useScrollTopOnBack.
  const ownRef = useRef<FlatList<any>>(null);
  const scrollRef = givenRef ?? ownRef;
  useScrollTopOnBack(scrollRef);
  const navigation = useNavigation<NavProp>();
  const colors = useColors();
  const tabBarHeight = useBottomTabBarHeight();
  const { userInfo } = useAppSelector((s) => s.auth);
  const [search, setSearch] = useState('');
  /**
   * Region filter. `null` is every region; `'none'` is the groups that
   * deliberately belong to no region, which is a real answer rather than
   * missing data — an online-only club has no region on purpose.
   */
  const [region, setRegion] = useState<string | null>(null);
  /**
   * Type filter, on the same terms: `null` is every kind, `'none'` the groups
   * that carry no type — which is three of them today, from before the create
   * form asked.
   */
  const [type, setType] = useState<string | null>(null);
  /** The group whose summary panel is open, and the card it grew from. */
  const [summary, setSummary] = useState<{ id: string; origin: SummaryOrigin | null } | null>(null);

  const [page, setPage] = useState(0);
  const [allGroups, setAllGroups] = useState<Group[]>([]);

  const isPro = useIsPro();
  const brand = useBrandColor();
  const [newGroupOpen, setNewGroupOpen] = useState(false);
  // Basic starts one group, Pro ten, an admin any number — the server holds
  // them (horacio's helpers/limits), and `usage.groups` says where you stand.
  const isAdmin = userInfo?.accountType === 'admin';
  const { data: usage } = useGetUsageQuery(undefined, { skip: isAdmin || !userInfo?.user_id });

  const { data: rawUserGroups, isLoading: userGroupsLoading, refetch: refetchUserGroups } = useGetUserGroupsQuery(
    userInfo?.user_id ?? '',
    { skip: !userInfo?.user_id },
  );
  /**
   * The server orders your groups by when you last used them — opened or
   * posted in (horacio's helpers/groupActivity). Opening one and coming back
   * moves it to the front, so the list is read again on the way back.
   */
  useFocusEffect(useCallback(() => {
    if (userInfo?.user_id) refetchUserGroups();
  }, [userInfo?.user_id, refetchUserGroups]));
  /**
   * Groups you've actually joined.
   *
   * The endpoint returns every membership row — pending requests, open
   * invitations and declined ones included — so an unfiltered list put a group
   * you'd only asked to join on your shelf, one tap from a page you can't see
   * yet. Those stay in the browse grid, where their summary says "Requested".
   */
  const userGroups: Group[] = (rawUserGroups ?? []).filter(
    (g) => (g.membership?.status ?? 'active') === 'active',
  );
  // The shelf's cards are one height, each as wide as its picture's shape.
  // The picture GroupCard shows: the group's photo, its banner only without one.
  const myRatios = usePhotoRatios(userGroups.map((g) => firstGalleryUrl(g.gallery) ?? firstGalleryUrl(g.banners)));
  const { isPhone, column } = useLayout();
  // A tablet's shelf at about 70%: at the column's full share its cards
  // stood half the screen tall.
  const myBannerH = Math.round(useCardWidth(MY_BANNER_FRACTION) * (isPhone ? 1 : MY_TABLET_SCALE));
  const myCardMax = (column - MY_SECTION_MARGIN * 2) * (isPhone ? 1 : MY_TABLET_SCALE);
  // The browse grid: two on a phone, the feed's 3 or 4 on a tablet.
  const gridCols = useGridColumns(2);
  const myWidths = myRatios.map((r) => myCardWidth(r, myBannerH, myCardMax));
  const mySnaps = myWidths.reduce<number[]>((acc, w, i) => (i ? [...acc, acc[i - 1] + myWidths[i - 1] + MY_CARD_GAP] : [0]), []);

  const { data, isFetching, isLoading: allGroupsLoading, refetch } = useGetGroupsQuery({ page, limit: 20 });

  React.useEffect(() => {
    if (data?.entries) {
      if (page === 0) setAllGroups(data.entries);
      else setAllGroups((prev) => {
        const ids = new Set(prev.map((g) => g.internal_id));
        return [...prev, ...data.entries.filter((g) => !ids.has(g.internal_id))];
      });
    }
  }, [data, page]);

  const userGroupIds = new Set(userGroups.map((g) => g.internal_id));

  /**
   * Whether the New Group button shows. A server older than the group cap
   * sends no `groups`, so a basic member falls back to "have you started one
   * of the groups you're in".
   */
  const canCreateGroup = isAdmin || (usage?.groups
    ? !usage.groups.reached
    : isPro || !userGroups.some((g) => g.user_id === userInfo?.user_id));

  const searchLower = search.trim().toLowerCase();
  const publicGroups = allGroups
    .filter((g) => !userGroupIds.has(g.internal_id))
    .filter((g) => !searchLower || (
      (g.title ?? '').toLowerCase().includes(searchLower) ||
      (g.subtitle ?? '').toLowerCase().includes(searchLower) ||
      (regionLabel(g.region) ?? '').toLowerCase().includes(searchLower)
    ))
    .filter((g) => {
      if (!region) return true;
      // Groups created before regions were a fixed set carry free text, so
      // this matches the key or its label rather than only the key.
      const key = regionKey(g.region);
      return region === 'none' ? !key : key === region;
    })
    .filter((g) => {
      if (!type) return true;
      // An absent type and an empty-string one are the same answer — see
      // TYPE_CHOICES. Trimmed and lowered because the field is a bare String on
      // the server with no enum behind it.
      const key = (g.type ?? '').trim().toLowerCase();
      return type === 'none' ? !key : key === type;
    });

  const handleRefresh = useCallback(() => { setPage(0); setAllGroups([]); refetch(); }, [refetch]);
  const handleLoadMore = useCallback(() => {
    if (!isFetching && data && allGroups.length < data.total) setPage((p) => p + 1);
  }, [isFetching, data, allGroups.length]);

  const goToGroup = useCallback((groupId: string) => {
    (navigation as any).navigate('GroupDetail', { groupId });
  }, [navigation]);

  if (userGroupsLoading || allGroupsLoading) {
    return (
      <View style={[styles.content, { paddingTop: headerPad + MAIN_SCREEN_TOP_GAP, paddingHorizontal: GUTTER }]}>
        <SkeletonRow count={3} size={88} radius={COMMON_RADIUS} style={{ marginBottom: 20 }} />
        <SkeletonGrid count={gridCols * 3} columns={gridCols} ratio={1.1} />
      </View>
    );
  }

  return (
    <>
      <View style={styles.content}>
        <FlatList
          keyboardShouldPersistTaps="handled"
          ref={scrollRef}
          // One item, the whole grid: two columns, each card as tall as its
          // picture's shape makes it (MasonryGrid).
          data={publicGroups.length ? GRID : []}
          keyExtractor={(k) => k}
          // A little clear of the header, with no title to hold it off.
          contentContainerStyle={[styles.list, { paddingTop: headerPad + MAIN_SCREEN_TOP_GAP, paddingBottom: tabBarHeight + 32 }]}
          onScroll={onScroll}
          scrollEventThrottle={16}
          refreshControl={<RefreshControl refreshing={false} onRefresh={handleRefresh} tintColor={colors.primaryAlt} />}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.3}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <View>
              {/* No screen title — the tab says where you are. */}
              {userGroups.length > 0 && (
                <View style={styles.myGroupsSection}>
                  {/* The count rides in the heading rather than under it —
                      "how many am I in" is the question the heading raises,
                      and answering it there costs no vertical space. */}
                  {/* gandini's section heading: the title, how many, and New. */}
                  <SectionHeader
                    title="My Groups"
                    count={userGroups.length}
                    onAdd={canCreateGroup ? () => setNewGroupOpen(true) : undefined}
                    addLabel="New"
                    pad={{ x: 'lg', b: 'sm' }}
                  />
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.myGroupsList}
                    snapToOffsets={mySnaps}
                    decelerationRate="fast"
                  >
                    {/* The grid's GroupCard, with your part in it (admin / member)
                        as its badge — each at its picture's own width, one height. */}
                    {userGroups.map((item, i) => (
                      // The row stretches each card to the tallest — the Pro
                      // card's red bar, or a name on two lines — so the shelf
                      // stays one height with its pictures all the same.
                      <View key={item.internal_id} style={{ width: myWidths[i] }}>
                        <GroupCard
                          group={item}
                          role={item.membership?.member_type === 'admin' ? 'admin' : 'member'}
                          bannerRatio={myWidths[i] / myBannerH}
                          fill
                          onPress={() => goToGroup(item.internal_id)}
                        />
                      </View>
                    ))}
                  </ScrollView>
                </View>
              )}

              {/* Full width, between your groups and the search — the one
                  thing on the screen that makes something. */}
              {/* With no groups of your own there's no heading to hold it, so
                  New Group keeps its full-width place. */}
              {canCreateGroup && userGroups.length === 0 && (
                <SharedButton
                  label="New Group"
                  Icon={Plus}
                  full
                  onPress={() => setNewGroupOpen(true)}
                  style={[styles.newGroupBtn, userGroups.length === 0 && styles.newGroupBtnFirst]}
                />
              )}

              {/* The browse below, headed the same way as your own groups above. */}
              <SectionHeader title="All Groups" pad={{ x: 'lg', t: 'md', b: 'sm' }} />

              <View style={styles.searchRow}>
                <SearchPill value={search} onChangeText={setSearch} onClear={() => setSearch('')} placeholder="Search groups..." />
                {/* The filter beside the search, as a pill naming what's
                    applied — the pattern events and the marketplace share.
                    Region and type, together: both run over what's already
                    loaded, so Apply is instant. */}
                <FilterSummaryRow<GroupFilterValue>
                  value={{ region, type }}
                  onApply={(next) => { setRegion(next.region); setType(next.type); }}
                  pills={[
                    { key: 'region', label: regionButtonLabel(region) },
                    ...(type ? [{ key: 'type', label: typeButtonLabel(type) }] : []),
                  ]}
                  accessibilityLabel={`Filter groups: ${[regionButtonLabel(region), ...(type ? [typeButtonLabel(type)] : [])].join(', ')}`}
                  compact
                >
                  {(draft, setDraft) => (
                    <>
                      {/* Unlabelled, ruled apart like the location panel's. */}
                      <FilterChoiceRow<string | null>
                        options={REGION_CHOICES}
                        selected={draft.region}
                        onSelect={(region) => setDraft((d) => ({ ...d, region }))}
                      />
                      <FilterDivider />
                      <FilterChoiceRow<string | null>
                        options={TYPE_CHOICES}
                        selected={draft.type}
                        onSelect={(type) => setDraft((d) => ({ ...d, type }))}
                      />
                      <FilterDivider last />
                    </>
                  )}
                </FilterSummaryRow>
              </View>

            </View>
          }
          renderItem={() => gridCols > 2 ? (
            // A tablet's lanes, the feed's gap apart. The cards size
            // themselves to their lane, so MasonryGrid's width isn't needed.
            <Lanes count={gridCols} gap={16} style={styles.grid}>
              {publicGroups.map((item) => (
                <GroupCard
                  key={item.internal_id}
                  group={item}
                  fitBanner
                  style={styles.gridCard}
                  onPress={(origin) => setSummary({ id: item.internal_id, origin })}
                />
              ))}
            </Lanes>
          ) : (
            <MasonryGrid
              items={publicGroups}
              keyOf={(g) => g.internal_id}
              gap={8}
              style={styles.grid}
              renderItem={(item) => (
                <GroupCard
                  group={item}
                  fitBanner
                  style={styles.gridCard}
                  onPress={(origin) => setSummary({ id: item.internal_id, origin })}
                />
              )}
            />
          )}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <EmptyState
                title={search || region || type ? 'No groups match your filters' : 'No groups'}
              />
            </View>
          }
        />
      </View>

      <GroupSummaryModal
        groupId={summary?.id ?? null}
        origin={summary?.origin}
        onClose={() => setSummary(null)}
      />

      <NewGroupSheet
        visible={newGroupOpen}
        onClose={() => setNewGroupOpen(false)}
        // Straight into the group you just made — you're its admin, and there
        // is nothing to do with it from this list.
        onCreated={(groupId) => goToGroup(groupId)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1 },
  list:    { paddingBottom: 32 },

  /**
   * Your groups sit on their own ground.
   *
   * The shelf and the grid below it were the same surface, so "My Groups" was
   * a heading over an indistinguishable row of cards — the only thing marking
   * them yours was a badge you had to read. A rounded container inset on the
   * page gutter says it before anything is read: this shelf is a different
   * kind of thing from the browse grid beneath.
   */
  // No box of its own: the heading and the row sit straight on the page,
  // full-bleed so the cards scroll out to the screen's edge.
  // Pulled up toward the tabs; more room between the heading and its cards.
  myGroupsSection: { marginTop: -6, marginBottom: 16 },
  myGroupsHeadingRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: FEED_CARD_GUTTER, marginBottom: 14,
  },
  // Leads into the search row, which brings its own room above.
  allGroupsHeadingRow: { marginBottom: 0 },
  // Small, on the heading's right edge.
  newGroupHeadBtn: { marginLeft: 'auto', paddingHorizontal: 12, paddingVertical: 6, gap: 4 },
  newGroupHeadText: { fontSize: 13 },
  // Uppercase and small, like a section label rather than a page title — the
  // page title is "Groups", and two headings at the same weight competed.
  // A section heading, in the form's heading face — not a small caps label.
  myGroupsHeading: { fontSize: 17, fontFamily: FONT_INTER.bold },
  myGroupsCount: {
    minWidth: 20, height: 20, borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: 'center', justifyContent: 'center',
  },
  myGroupsCountText: { fontSize: 11, fontFamily: FONT_INTER.extrabold },
  myGroupsList: { paddingHorizontal: MY_SECTION_MARGIN, gap: MY_CARD_GAP },

  // The search and the filter pill, side by side.
  searchRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginHorizontal: GUTTER, marginTop: 10, marginBottom: 10,
  },

  // The same gutter as My Groups and the search row above.
  grid:     { paddingHorizontal: MY_SECTION_MARGIN },
  // Its own height in the column, not stretched to fill it.
  gridCard: { flex: 0 },
  // The marketplace card's frame.
  card: {
    flex: 1, borderRadius: CARD_RADIUS, borderWidth: 1, overflow: 'hidden',
  },
  // Rounded all round, the card's radius — a tile set into the card.
  cardBannerWrap: { borderRadius: CARD_RADIUS, overflow: 'hidden' },
  // The lighter panel the words sit on, filling to the card's foot.
  cardBody:   { flexGrow: 1, paddingHorizontal: 10, paddingTop: 8, paddingBottom: 10, backgroundColor: COLOR_GRAY_40 },
  cardTitle:  { fontSize: 13, fontFamily: FONT_INTER.bold },
  // Bottom right, on a dark disc so it reads over any picture.
  cardMembers: {
    position: 'absolute', right: 6, bottom: 6,
    flexDirection: 'row', alignItems: 'center', gap: 3,
    paddingHorizontal: 7, paddingVertical: 3.5, borderRadius: PILL_RADIUS,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  cardMembersText: { fontSize: 11, fontFamily: FONT_INTER.bold, color: COLOR_WHITE },

  emptyWrap: { paddingTop: 20 },

  // On the page gutter, like the search row beneath it.
  newGroupBtn: { marginHorizontal: GUTTER, marginBottom: 6 },
  // No shelf above it: a little clear of the header instead.
  newGroupBtnFirst: { marginTop: 4 },
});
