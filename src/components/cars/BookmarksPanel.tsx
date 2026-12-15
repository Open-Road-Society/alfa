import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { Text } from '../../theme/Text';
import { useNavigation } from '@react-navigation/native';
import { Image } from '../ui/AppImage';
import { Bookmark, Car, FileText, Store } from 'lucide-react-native';
import { Tabs, makeStyles } from 'gandini';
import {
  useGetCarsQuery, useGetLoggedInUserQuery, useGetPostBookmarksQuery, useGetUserCardQuery,
  useToggleModelBookmarkMutation, useTogglePostBookmarkMutation, useToggleMakeBookmarkMutation,
  useGetCarBookmarksQuery, useToggleCarBookmarkMutation,
  useGetMarketplaceFindsInfiniteQuery, useToggleFindBookmarkMutation,
  useGetGroupPostBookmarksQuery, useToggleGroupPostBookmarkMutation,
} from '../../api/apiService';
import GroupActivitySummaryModal, { GROUP_SECTION_SCREEN } from '../groups/GroupActivitySummaryModal';
import { firstGalleryUrl } from '../../utils/image';
import type { GroupActivityItem } from '../../types/api';
import type { SummaryOrigin } from '../ui/SummaryModal';
import { useIsPro } from '../../hooks/useBrandColor';
import FindPane, { findPrice } from '../marketplace/FindPane';
import type { MarketplaceFind } from '../../types/finds';
import { imageUrl, carHeroUrl } from '../../utils/image';
import { postThumb } from '../../utils/postMedia';
import { stripHtml } from '../../utils/text';
import { useBrandColor } from '../../hooks/useBrandColor';
import { useColors } from '../../hooks/useColors';
import { bookmarkTitle, bookmarkRoute } from '../../utils/modelBookmark';
import type { GarageCar, MakeBookmark, ModelBookmark, Post } from '../../types/api';
import { FONT_INTER } from '../../constants/fonts'
import PanelEmpty from '../ui/PanelEmpty';

type Tab = 'posts' | 'cars' | 'models' | 'spotted' | 'listings' | 'finds' | 'groups';

/** A bookmarked post that's a spotted car — a Spot post, or one shared in from Car Spotter. */
const isSpotted = (p: Post) => p.type === 'spot' || p.source_app === 'spot';
/** A bookmarked post that's a listing. */
const isListing = (p: Post) => p.type === 'listing';

/**
 * The filled bookmark at a row's end — and the way to take the bookmark off.
 * Asked first: it's a small target beside a row you tap to open, and a
 * bookmark taken off by a slip is gone from the list with no way back.
 */
function Unbookmark({ onPress, label }: { onPress: () => void; label: string }) {
  const styles = useStyles();
  const brand = useBrandColor();
  const confirm = () => Alert.alert(
    'Remove from bookmarks?',
    `${label} will come off your bookmarks.`,
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress },
    ],
  );
  return (
    <TouchableOpacity
      onPress={confirm}
      hitSlop={10}
      style={styles.unmark}
      accessibilityRole="button"
      accessibilityLabel={`Remove ${label} from bookmarks`}
    >
      <Bookmark size={18} color={brand} fill={brand} />
    </TouchableOpacity>
  );
}

/** A bookmarked model: a photo of one of its cars, its name and how many there are. */
function ModelRow({ bookmark: b, onPress }: { bookmark: ModelBookmark; onPress: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const [toggle] = useToggleModelBookmarkMutation();
  const { data } = useGetCarsQuery({
    page: 0, limit: 1, make: b.make.toLowerCase(), model: b.model_handle,
    ...(b.generation_handle ? { generation: b.generation_handle } : {}),
  });
  const car = data?.entries?.[0];
  const photo = imageUrl(car?.profile_image || car?.gallery?.[0]?.filename, 'thumb');
  const title = bookmarkTitle(b);

  return (
    <TouchableOpacity
      style={styles.row}
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      {photo ? (
        <Image source={{ uri: photo }} style={styles.thumb} contentFit="cover" transition={150} />
      ) : (
        <View style={[styles.thumb, styles.thumbBlank]}>
          <Car size={18} color={colors.grey} />
        </View>
      )}
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color: colors.fg }]} numberOfLines={1}>{title}</Text>
        {data?.total != null && (
          <Text style={[styles.rowSub, { color: colors.grey }]}>{data.total} {data.total === 1 ? 'car' : 'cars'}</Text>
        )}
      </View>
      {/* The same toggle the model's page uses — here it only ever removes. */}
      <Unbookmark
        label={title}
        onPress={() => toggle({
          make: b.make, model: b.model, model_handle: b.model_handle,
          generation: b.generation, generation_handle: b.generation_handle, standalone: b.standalone,
        })}
      />
    </TouchableOpacity>
  );
}

/** A bookmarked make: a photo of one of its cars, its name and how many there are. */
function MakeRow({ bookmark: b, onPress }: { bookmark: MakeBookmark; onPress: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const [toggle] = useToggleMakeBookmarkMutation();
  const { data } = useGetCarsQuery({ page: 0, limit: 1, make: b.make.toLowerCase() });
  const car = data?.entries?.[0];
  const photo = imageUrl(car?.profile_image || car?.gallery?.[0]?.filename, 'thumb');

  return (
    <TouchableOpacity
      style={styles.row}
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={b.make}
    >
      {photo ? (
        <Image source={{ uri: photo }} style={styles.thumb} contentFit="cover" transition={150} />
      ) : (
        <View style={[styles.thumb, styles.thumbBlank]}>
          <Car size={18} color={colors.grey} />
        </View>
      )}
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color: colors.fg }]} numberOfLines={1}>{b.make}</Text>
        {data?.total != null && (
          <Text style={[styles.rowSub, { color: colors.grey }]}>{data.total} {data.total === 1 ? 'car' : 'cars'}</Text>
        )}
      </View>
      <Unbookmark label={b.make} onPress={() => toggle({ make: b.make })} />
    </TouchableOpacity>
  );
}

/** A bookmarked post: its picture, its title (or first words) and who posted it. */
function PostRow({ post, onPress }: { post: Post; onPress: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const [toggle] = useTogglePostBookmarkMutation();
  const { url } = postThumb(post);
  const { data: author } = useGetUserCardQuery(post.user_id, { skip: !post.user_id });
  const title = post.title?.trim() || stripHtml(post.body).trim() || 'Post';

  return (
    <TouchableOpacity
      style={styles.row}
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      {url ? (
        <Image source={{ uri: url }} style={styles.thumb} contentFit="cover" transition={150} />
      ) : (
        <View style={[styles.thumb, styles.thumbBlank]}>
          <FileText size={18} color={colors.grey} />
        </View>
      )}
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color: colors.fg }]} numberOfLines={1}>{title}</Text>
        {author?.username ? (
          <Text style={[styles.rowSub, { color: colors.grey }]} numberOfLines={1}>@{author.username}</Text>
        ) : null}
      </View>
      <Unbookmark label={title} onPress={() => toggle({ post_id: post.internal_id })} />
    </TouchableOpacity>
  );
}

/** A bookmarked member's car: its photo, its name and whose it is. */
function CarRow({ car, onPress }: { car: GarageCar; onPress: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const [toggle] = useToggleCarBookmarkMutation();
  const photo = carHeroUrl(car, 'thumb');
  const { data: owner } = useGetUserCardQuery(car.user_id ?? '', { skip: !car.user_id });
  const title = car.title?.trim() || [car.year, car.make, car.model].filter(Boolean).join(' ') || 'Car';

  return (
    <TouchableOpacity
      style={styles.row}
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      {photo ? (
        <Image source={{ uri: photo }} style={styles.thumb} contentFit="cover" transition={150} />
      ) : (
        <View style={[styles.thumb, styles.thumbBlank]}>
          <Car size={18} color={colors.grey} />
        </View>
      )}
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color: colors.fg }]} numberOfLines={1}>{title}</Text>
        {owner?.username ? (
          <Text style={[styles.rowSub, { color: colors.grey }]} numberOfLines={1}>@{owner.username}</Text>
        ) : null}
      </View>
      <Unbookmark label={title} onPress={() => toggle({ car_id: car.internal_id })} />
    </TouchableOpacity>
  );
}

/** A bookmarked group post: its photo (or its group's), its title, and its group. */
function GroupPostRow({ item, onPress }: { item: GroupActivityItem; onPress: (o: SummaryOrigin | null) => void }) {
  const styles = useStyles();
  const colors = useColors();
  const [toggle] = useToggleGroupPostBookmarkMutation();
  const photo = firstGalleryUrl(item.gallery, 'small') ?? firstGalleryUrl(item.group?.gallery, 'small');
  const title = item.title?.trim() || stripHtml(item.body ?? '').trim() || 'Group post';
  return (
    <TouchableOpacity style={styles.row} onPress={() => onPress(null)} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={title}>
      {photo ? (
        <Image source={{ uri: photo }} style={styles.thumb} contentFit="cover" transition={150} />
      ) : (
        <View style={[styles.thumb, styles.thumbBlank]}>
          <FileText size={18} color={colors.grey} />
        </View>
      )}
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color: colors.fg }]} numberOfLines={1}>{title}</Text>
        {item.group?.title ? (
          <Text style={[styles.rowSub, { color: colors.grey }]} numberOfLines={1}>{item.group.title}</Text>
        ) : null}
      </View>
      <Unbookmark label={title} onPress={() => toggle({ kind: item.kind, item_id: item.internal_id })} />
    </TouchableOpacity>
  );
}

/** A bookmarked marketplace find: its photo, its title, and its price. */
function FindRow({ find, onPress }: { find: MarketplaceFind; onPress: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const [toggle] = useToggleFindBookmarkMutation();
  const photo = imageUrl(find.image, 'small');
  const title = find.title?.trim() || 'Find';
  const price = findPrice(find);
  return (
    <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={title}>
      {photo ? (
        <Image source={{ uri: photo }} style={styles.thumb} contentFit="cover" transition={150} />
      ) : (
        <View style={[styles.thumb, styles.thumbBlank]}>
          <Store size={18} color={colors.grey} />
        </View>
      )}
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color: colors.fg }]} numberOfLines={1}>{title}</Text>
        {price ? <Text style={[styles.rowSub, { color: colors.grey }]} numberOfLines={1}>{price}</Text> : null}
      </View>
      <Unbookmark label={title} onPress={() => toggle(find.internal_id)} />
    </TouchableOpacity>
  );
}

/**
 * Your bookmarks, in the slide-up pane the header's bookmark button opens:
 * posts, members' cars and car models, a tab each. A row opens its post or model page once
 * the pane has slid away (`leave`); the bookmark at its end takes it off the list.
 */
export default function BookmarksPanel({ leave }: {
  /** Close the pane, then do this — opening a row's page once it's out of the way. */
  leave?: (go: () => void) => void;
} = {}) {
  const styles = useStyles();
  const colors = useColors();
  const nav = useNavigation<any>();
  const { data: me } = useGetLoggedInUserQuery();
  const models = me?.modelBookmarks ?? [];
  const makes = me?.makeBookmarks ?? [];
  const postIds = me?.postBookmarks ?? [];
  const { data: postData, isLoading: postsLoading } = useGetPostBookmarksQuery(undefined, { skip: postIds.length === 0 });
  // The profile's list is updated on the tap; the fetched posts catch up on
  // the refetch. Filtering by the list is what makes a removed row go at once.
  const allPosts = (postData?.entries ?? []).filter((p) => postIds.includes(p.internal_id));
  // Spotted cars and listings are posts too, but get tabs of their own.
  const spotted = allPosts.filter(isSpotted);
  const listings = allPosts.filter((p) => !isSpotted(p) && isListing(p));
  const posts = allPosts.filter((p) => !isSpotted(p) && !isListing(p));
  // Marketplace finds keep their own bookmarks (Pro, as finds are).
  const isPro = useIsPro();
  const { data: findData } = useGetMarketplaceFindsInfiniteQuery({ bookmarked: 1 }, { skip: !isPro });
  const finds = (findData?.pages ?? []).flatMap((pg) => pg.entries).filter((f) => f.bookmarked !== false);
  const [openFind, setOpenFind] = useState<MarketplaceFind | null>(null);
  // Group posts: the profile's ids, then the posts themselves (with their groups).
  const groupPostIds = me?.groupPostBookmarks ?? [];
  const { data: groupData } = useGetGroupPostBookmarksQuery(undefined, { skip: groupPostIds.length === 0 });
  const groupPosts = (groupData?.entries ?? []).filter((g) => groupPostIds.includes(g.internal_id));
  const [openGroupPost, setOpenGroupPost] = useState<{ item: GroupActivityItem; origin: SummaryOrigin | null } | null>(null);
  const carIds = me?.carBookmarks ?? [];
  const { data: carData, isLoading: carsLoading } = useGetCarBookmarksQuery(undefined, { skip: carIds.length === 0 });
  const cars = (carData?.entries ?? []).filter((c) => carIds.includes(c.internal_id));

  // The first tab with anything in it, in the tabs' order — cars when there's nothing at all.
  const [tab, setTab] = useState<Tab>(() => (
    carIds.length ? 'cars' : models.length || makes.length ? 'models' : postIds.length ? 'posts' : 'cars'
  ));

  const leaveTo = (go: () => void) => (leave ? leave(go) : go());
  const openModel = (b: ModelBookmark) => leaveTo(() => nav.navigate('MainTabs', {
    screen: 'CarsTab',
    params: { screen: 'ModelDetail', params: bookmarkRoute(b) },
  }));
  const openMake = (b: MakeBookmark) => leaveTo(() => nav.navigate('MainTabs', {
    screen: 'CarsTab',
    params: { screen: 'BrandDetail', params: { brand: b.make } },
  }));
  const openPost = (p: Post) => leaveTo(() => nav.navigate('PostDetailModal', { postId: p.internal_id }));
  const openCar = (c: GarageCar) => leaveTo(() => nav.navigate('CarDetail', { carId: c.internal_id }));

  // Posts' count is what's left once spotted cars and listings are out —
  // the ids alone until the posts have loaded and can be told apart.
  const postCount = postData ? posts.length : postIds.length;
  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: 'cars', label: 'Cars', count: carIds.length },
    { key: 'models', label: 'Makes/Models', count: makes.length + models.length },
    { key: 'posts', label: 'Posts', count: postCount },
    // Only when you've bookmarked one.
    ...(spotted.length ? [{ key: 'spotted' as Tab, label: 'Spotted', count: spotted.length }] : []),
    ...(listings.length ? [{ key: 'listings' as Tab, label: 'Listings', count: listings.length }] : []),
    ...(groupPosts.length ? [{ key: 'groups' as Tab, label: 'Groups', count: groupPosts.length }] : []),
    ...(finds.length ? [{ key: 'finds' as Tab, label: 'Marketplace Finds', count: finds.length }] : []),
  ];
  // A tab that's emptied (its last bookmark taken off) goes; back to Posts.
  const shown: Tab = tabs.some((t) => t.key === tab) ? tab : 'posts';
  const postList = (list: Post[]) => (
    <View style={styles.list}>
      {list.map((p) => <PostRow key={p.internal_id} post={p} onPress={() => openPost(p)} />)}
    </View>
  );

  return (
    <>
    {/* gandini's tabs at their small size, each with its count. */}
    <View style={styles.tabs}>
      <Tabs
        size="sm"
        items={tabs.map((t) => ({ key: t.key, label: t.label, count: t.count || undefined }))}
        value={shown}
        onChange={(k) => setTab(k as Tab)}
      />
    </View>
    <View style={styles.body}>

      {shown === 'spotted' ? postList(spotted)
      : shown === 'listings' ? postList(listings)
      : shown === 'groups' ? (
        <View style={styles.list}>
          {groupPosts.map((g) => (
            <GroupPostRow key={g.internal_id} item={g} onPress={(origin) => setOpenGroupPost({ item: g, origin })} />
          ))}
        </View>
      )
      : shown === 'finds' ? (
        <View style={styles.list}>
          {finds.map((f) => <FindRow key={f.internal_id} find={f} onPress={() => setOpenFind(f)} />)}
        </View>
      ) : shown === 'posts' ? (
        postCount === 0 ? (
          <PanelEmpty>No posts bookmarked yet — tap the bookmark on any post in the feed.</PanelEmpty>
        ) : postsLoading ? (
          <Text style={[styles.empty, { color: colors.grey }]}>Loading…</Text>
        ) : postList(posts)
      ) : shown === 'cars' ? (
        carIds.length === 0 ? (
          <PanelEmpty>No cars bookmarked yet — tap the bookmark on anyone's car.</PanelEmpty>
        ) : carsLoading ? (
          <Text style={[styles.empty, { color: colors.grey }]}>Loading…</Text>
        ) : (
          <View style={styles.list}>
            {cars.map((c) => <CarRow key={c.internal_id} car={c} onPress={() => openCar(c)} />)}
          </View>
        )
      ) : models.length === 0 && makes.length === 0 ? (
        <PanelEmpty>No models bookmarked yet — bookmark a make or model from its page.</PanelEmpty>
      ) : (
        <View style={styles.list}>
          {/* Makes first, then their models. */}
          {makes.map((b) => (
            <MakeRow key={`make-${b.make_handle}`} bookmark={b} onPress={() => openMake(b)} />
          ))}
          {models.map((b) => (
            <ModelRow
              key={`${b.make}-${b.model_handle}-${b.generation_handle ?? ''}`}
              bookmark={b}
              onPress={() => openModel(b)}
            />
          ))}
        </View>
      )}
    </View>
    {/* A find opens over the bookmarks, as it does over the finds feed. */}
    <FindPane find={openFind} onClose={() => setOpenFind(null)} />
    {/* A group post opens as its summary, as it does from the feed; View in group leaves for the group. */}
    <GroupActivitySummaryModal
      item={openGroupPost?.item ?? null}
      origin={openGroupPost?.origin}
      onClose={() => setOpenGroupPost(null)}
      onViewInGroup={(item) => {
        const screen = GROUP_SECTION_SCREEN[item.kind];
        if (screen && item.group_id) leaveTo(() => nav.navigate(screen, { groupId: item.group_id }));
      }}
    />
    </>
  );
}

const useStyles = makeStyles((p) => StyleSheet.create({
  // The tabs above bring their own room under them.
  body: { paddingHorizontal: 16, paddingBottom: 16, gap: 12 },
  tabs: { paddingHorizontal: 16, paddingBottom: 12 },
  empty: { fontSize: 14, lineHeight: 20 },
  list: { gap: 8 },
  // No padding and no edge: the photo runs to the row's top, bottom and left,
  // and the row's own corners clip it there. Only the bookmark keeps room.
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingRight: 8, borderRadius: 12, overflow: 'hidden',
    backgroundColor: p.card,
  },
  // Rounded on the right only — the side that meets the words.
  thumb: {
    width: 88, height: 64, backgroundColor: p.card,
    borderTopRightRadius: 10, borderBottomRightRadius: 10,
  },
  thumbBlank: { alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 15, fontFamily: FONT_INTER.bold },
  rowSub: { fontSize: 12.5, fontFamily: FONT_INTER.semibold },
  unmark: { padding: 6 },
}));
