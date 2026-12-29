import React, { useRef, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Alert, Linking } from 'react-native';
import { useStore } from 'react-redux';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Bookmark } from 'lucide-react-native';
import { Button as GButton, Byline, COLOR_GREEN, shortTimeAgo, usePalette } from 'gandini';
import { toPerson } from '../../utils/person';
import { Text } from '../../theme/Text';
import SharedModal from '../ui/SharedModal';
import FormScrollView, { KEYBOARD_GAP } from '../../keyboard/FormScrollView';
import PostMediaCarousel from '../media/PostMediaCarousel';
import PostActionRail from '../social/PostActionRail';
import InlineComments from '../social/InlineComments';
import { usePostLike } from '../../hooks/usePostLike';
import { useColors } from '../../hooks/useColors';
import { useBrandColor, useIsPro } from '../../hooks/useBrandColor';
import { freeProOpen } from '../games/openDailyGames';
import Spinner from '../ui/Spinner';
import { useAppDispatch } from '../../store/store';
import { useGetMarketplaceFindQuery, useToggleFindBookmarkMutation, patchFind } from '../../api/apiService';
import { imageUrl } from '../../utils/image';
import { formatActionCount } from '../../utils/text';
import { COLOR_WHITE, GUTTER } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';
import type { MarketplaceFind } from '../../types/finds';
import type { Post } from '../../types/api';

/** What likes and comments on a find are filed under — horacio's contentRef `marketplacefind`. */
export const FIND_ENTRY_TYPE = 'marketplacefind';

/** "$10,995"; "Free"; the listing's own words when it isn't a number. */
export const findPrice = (f: MarketplaceFind) => {
  if (f.price === 0) return 'Free';
  if (f.price != null) return `$${f.price.toLocaleString('en-US')}`;
  return f.price_text;
};

/** Where the listing lives, for the button and the fallback title. */
const SITE: Record<NonNullable<MarketplaceFind['source']>, string> = {
  facebook: 'Facebook Marketplace',
  craigslist: 'Craigslist',
};

/**
 * One marketplace find, in a slide-up pane over PRO › Finds — what a card
 * opens. Finds are someone else's listing, so the pane is a look before
 * leaving: the photos (every one, for Craigslist), the price, where, what
 * the listing says about the car (Craigslist's odometer, VIN, drive…), the
 * seller's words, and who found it. "View listing" goes to it — the Facebook
 * or Craigslist app, when one's installed.
 *
 * Liked, commented on and bookmarked like a post: the rail over the photos
 * (likes and comments are the app's own, filed under `marketplacefind`;
 * the bookmark is the member's, api/finds/:id/bookmark), the thread at the
 * foot. Each moves the card under the pane too (patchFind).
 *
 * Drawn from the card's copy at once, then the detail's (GET api/finds/:id)
 * once it's in — the counts as of now rather than as of the list.
 *
 * Or by id alone (`findId`), from a notification about a comment, a mention
 * or a like on one: read, then drawn — or a line saying why it can't be.
 */
export default function FindPane({ find: given = null, findId = null, onClose }: {
  /** The card's find; null closes the pane. */
  find?: MarketplaceFind | null;
  /** A find with no card to hand; null closes the pane. */
  findId?: string | null;
  onClose: () => void;
}) {
  // The find stays drawn while the pane slides away.
  const last = useRef<MarketplaceFind | null>(given);
  if (given) last.current = given;
  const lastId = useRef<string | null>(findId);
  if (findId) lastId.current = findId;
  const open = !!given || !!findId;
  const id = last.current?.internal_id ?? lastId.current ?? '';
  // currentData: another find's never stands in while this one loads.
  const { currentData: fresh, error } = useGetMarketplaceFindQuery(id, { skip: !open || !id });
  const kept = useRef<MarketplaceFind | null>(null);
  if (fresh) kept.current = fresh;
  const find = fresh ?? last.current ?? (kept.current?.internal_id === id ? kept.current : null);

  return (
    <SharedModal
      visible={open}
      onClose={onClose}
      title={find?.title ?? 'Find'}
      fullHeight
      // No title row: the photos run to the pane's top, the grabber floating
      // over them — without its grey fade, which would veil the photo.
      hideHeader
      headFade={false}
      // The scroller runs to the screen's foot; the content pads past the home indicator itself.
      edgeToEdge
    >
      {find ? <FindBody key={find.internal_id} find={find} />
        : error ? <FindMissing error={error as FindError} />
          : <View style={styles.wait}><Spinner /></View>}
    </SharedModal>
  );
}

type FindError = { status?: number; data?: { removed?: boolean } };

/** Why a find asked for by id can't be shown. */
function FindMissing({ error }: { error: FindError }) {
  const colors = useColors();
  return (
    <View style={styles.wait}>
      <Text style={[styles.body, { color: colors.grey, textAlign: 'center' }]}>
        {error.data?.removed
          ? 'This find has been taken down — it may have sold.'
          : error.status === 403 ? 'Marketplace finds are for PRO members.' : 'Couldn’t load this find.'}
      </Text>
    </View>
  );
}

/** Whether you can bookmark a find: Pro's, as the bookmarks list is — or anyone's while Pro is free. */
export function useFindBookmarks(): boolean {
  const isPro = useIsPro();
  return isPro || freeProOpen();
}

/**
 * A find's like — the app's ordinary one, filed under `marketplacefind` — with
 * the cards and the pane's own copy following the heart (patchFind). The
 * pane's rail and each card's row both use it.
 */
export function useFindLike(find: MarketplaceFind) {
  const dispatch = useAppDispatch();
  const store = useStore();
  return usePostLike({
    postId: find.internal_id,
    entryType: FIND_ENTRY_TYPE,
    ownerId: find.found_by?.user_id,
    initialLiked: !!find.has_liked,
    initialCount: find.like_count ?? 0,
    onToggle: (liked) => {
      patchFind(dispatch, store.getState, find.internal_id, (f) => {
        if (!!f.has_liked === liked) return;
        f.has_liked = liked;
        f.like_count = Math.max(0, (f.like_count ?? 0) + (liked ? 1 : -1));
      });
    },
  });
}

/** The comment box's own edge under its text — so the gap is measured from the box, not the words in it. */
const COMPOSER_FOOT = 16;

function FindBody({ find }: { find: MarketplaceFind }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const site = SITE[find.source ?? 'facebook'];
  const price = findPrice(find);
  const photos = (find.images?.length ? find.images : [find.image]).filter(Boolean) as string[];
  const media = photos
    .map((p, i) => ({ kind: 'image' as const, key: `${i}-${p}`, url: imageUrl(p, 'medium') ?? '' }))
    .filter((m) => m.url);

  const like = useFindLike(find);
  const canBookmark = useFindBookmarks();

  const openListing = () => {
    Linking.openURL(find.url).catch(() => Alert.alert('Couldn’t open that listing'));
  };

  // Who found it — only a member; a share key's bare name isn't anyone to show.
  const finder = find.found_by?.username ? toPerson(find.found_by) : null;
  const where = [
    find.location,
    find.distance_miles != null ? `${Math.round(find.distance_miles)} mi away` : null,
  ].filter(Boolean).join(' · ');
  const when = [
    find.posted_at ? `Posted ${shortTimeAgo(find.posted_at)} ago` : null,
  ].filter(Boolean).join(' · ');
  // The headline numbers first, then the rest as the listing lists them.
  const specs = (find.specs ?? []).filter((s) => !/^(vin)$/i.test(s.label));

  return (
    // A FormScrollView for the comment field at the foot: focused, it's
    // scrolled up to sit clear of the keyboard.
    <FormScrollView
      showsVerticalScrollIndicator={false}
      bottomOffset={KEYBOARD_GAP + COMPOSER_FOOT}
      // Clear of the home indicator (the pane is edgeToEdge), with room to spare.
      contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
    >
      {media.length ? (
        <View style={styles.gallery}>
        <PostMediaCarousel
          media={media}
          ratio={4 / 3}
          pinchZoom
          overlay={
            <>
            {/* A fade up from the foot, so the rail and its counts read over any photo. */}
            <LinearGradient colors={FOOT_FADE} locations={[0, 0.45, 1]} start={{ x: 0, y: 1 }} end={{ x: 0, y: 0 }} style={styles.footFade} pointerEvents="none" />
            <View style={styles.rail} pointerEvents="box-none">
              <PostActionRail
                // The rail reads a post's id and comment count; a find has both.
                post={{ internal_id: find.internal_id, comment_count: find.comment_count ?? 0 } as Post}
                entryType={FIND_ENTRY_TYPE}
                like={like}
                likers={find.likers ?? []}
                bookmark={canBookmark}
            bookmarkSlot={<FindBookmark find={find} />}
              />
            </View>
            </>
          }
        />
        </View>
      ) : null}

      <View style={styles.head}>
        {/* The price, and where it's listed beside it. */}
        <View style={styles.priceRow}>
          {price ? <Text style={styles.price}>{price}</Text> : null}
          <View style={[styles.sitePill, { backgroundColor: colors.segment }]}>
            <Text style={[styles.siteText, { color: colors.fg }]} numberOfLines={1}>{site}</Text>
          </View>
        </View>
        <Text style={[styles.title, { color: colors.fg }]}>{find.title ?? `${site} listing`}</Text>
        {where ? <Text style={[styles.meta, { color: colors.grey }]}>{where}</Text> : null}
        {when ? <Text style={[styles.meta, { color: colors.grey }]}>{when}</Text> : null}
      </View>

      {/* No photo, nothing to float the rail over: it sits in a row here. */}
      {!media.length ? (
        <View style={styles.railRow}>
          <PostActionRail
            post={{ internal_id: find.internal_id, comment_count: find.comment_count ?? 0 } as Post}
            entryType={FIND_ENTRY_TYPE}
            like={like}
            likers={find.likers ?? []}
            vertical={false}
            bookmark={canBookmark}
            bookmarkSlot={<FindBookmark find={find} horizontal />}
          />
        </View>
      ) : null}

      <View style={styles.cta}>
        {/* In a row: `grow` takes a row's spare width — straight in this column
            it took the spare height instead, shrank to nothing and spilled
            over the title and the finder. */}
        <View style={styles.ctaRow}>
          <GButton label="View listing" icon="arrowUpRight" onPress={openListing} grow />
        </View>
        {/* Who found it: their face and name (gandini's Byline), and when. */}
        {finder ? (
          <Byline
            person={finder}
            size="list"
            meta="Found this listing"
            time={find.shared_at ? shortTimeAgo(find.shared_at) : undefined}
            pad={{ t: 'sm' }}
          />
        ) : null}
      </View>

      {find.note ? (
        <View style={styles.section}>
          <Text style={[styles.note, { color: colors.fg }]}>{`“${find.note}”`}</Text>
        </View>
      ) : null}

      {specs.length || find.vin ? (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.fg }]}>Details</Text>
          <View style={styles.specGrid}>
            {find.mileage != null ? <Spec label="Mileage" value={`${find.mileage.toLocaleString('en-US')} mi`} /> : null}
            {specs.filter((s) => !(find.mileage != null && /^odometer$/i.test(s.label))).map((s) => (
              <Spec key={s.label} label={s.label} value={s.value} />
            ))}
          </View>
          {find.vin ? <Spec label="VIN" value={find.vin} wide /> : null}
        </View>
      ) : null}

      {find.description ? (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.fg }]}>Description</Text>
          <Description text={find.description} />
        </View>
      ) : null}

      <InlineComments documentId={find.internal_id} entryType={FIND_ENTRY_TYPE} />
    </FormScrollView>
  );
}

/** One spec: the label small and grey over its value — half the row, or all of it. */
function Spec({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  const colors = useColors();
  return (
    <View style={[styles.spec, wide && styles.specWide]}>
      <Text style={[styles.specLabel, { color: colors.grey }]} numberOfLines={1}>{label}</Text>
      <Text style={[styles.specValue, { color: colors.fg }]} selectable>{value}</Text>
    </View>
  );
}

/** The seller's words: a few lines, then More — a dealer's posting runs long. */
function Description({ text }: { text: string }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const long = text.length > 400 || text.split('\n').length > 8;
  return (
    <>
      <Text style={[styles.body, { color: colors.fg }]} numberOfLines={open || !long ? undefined : 8} selectable>{text}</Text>
      {long ? (
        <TouchableOpacity onPress={() => setOpen((o) => !o)} accessibilityRole="button" hitSlop={8}>
          <Text style={[styles.more, { color: colors.grey }]}>{open ? 'Less' : 'More'}</Text>
        </TouchableOpacity>
      ) : null}
    </>
  );
}

/**
 * The find's bookmark, in the rail's bookmark place (PostActionRail's
 * `bookmarkSlot`): filled in your brand colour once saved, the count under it.
 */
function FindBookmark({ find, horizontal }: { find: MarketplaceFind; horizontal?: boolean }) {
  const brand = useBrandColor();
  const [toggle] = useToggleFindBookmarkMutation();
  // White over the photo; in the theme's ink in the row that stands in when there's none.
  const p = usePalette();
  const ink = horizontal ? p.ink : COLOR_WHITE;
  const on = !!find.bookmarked;
  const n = find.bookmark_count ?? 0;
  return (
    <TouchableOpacity
      onPress={() => { toggle(find.internal_id); }}
      style={horizontal ? styles.bookmarkH : styles.bookmarkV}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={on ? 'Remove bookmark' : 'Bookmark'}
    >
      <Bookmark size={horizontal ? 20 : 21} color={on ? brand : ink} fill={on ? brand : 'transparent'} strokeWidth={1.8} />
      {n > 0 ? <Text style={[styles.railCount, { color: ink }]}>{formatActionCount(n)}</Text> : null}
    </TouchableOpacity>
  );
}

/** The fade under the rail: darkest at the photo's foot, gone by halfway up. */
const FOOT_FADE = ['rgba(0,0,0,0.7)', 'rgba(0,0,0,0.35)', 'rgba(0,0,0,0)'] as const;

const styles = StyleSheet.create({
  wait: { flex: 1, minHeight: 240, padding: 32, alignItems: 'center', justifyContent: 'center' },
  // The photos' foot rounded off where the words begin.
  gallery: { overflow: 'hidden', borderBottomLeftRadius: 20, borderBottomRightRadius: 20 },
  footFade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%' },
  // Over the photos, bottom right — where a post card has its rail.
  rail: { position: 'absolute', right: 4, bottom: 4 },
  railRow: { flexDirection: 'row', paddingHorizontal: GUTTER + 10, marginTop: 4 },
  head: { paddingHorizontal: GUTTER + 10, paddingTop: 16, gap: 4 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  // Where it's listed: small, in a pill, beside the price.
  sitePill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  siteText: { fontSize: 12, fontFamily: FONT_INTER.semibold },
  price: { fontSize: 24, fontFamily: FONT_INTER.bold, color: COLOR_GREEN, letterSpacing: -0.3 },
  title: { fontSize: 20, fontFamily: FONT_INTER.bold, letterSpacing: -0.3 },
  meta: { fontSize: 13 },
  cta: { paddingHorizontal: GUTTER + 10, paddingTop: 16, gap: 8 },
  ctaRow: { flexDirection: 'row' },
  section: { paddingHorizontal: GUTTER + 10, paddingTop: 22, gap: 10 },
  sectionTitle: { fontSize: 15, fontFamily: FONT_INTER.semibold },
  note: { fontSize: 15, lineHeight: 21, fontStyle: 'italic' },
  specGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  spec: { width: '50%', paddingRight: 12, gap: 2 },
  specWide: { width: '100%' },
  specLabel: { fontSize: 12 },
  specValue: { fontSize: 15, fontFamily: FONT_INTER.semibold },
  body: { fontSize: 14, lineHeight: 21 },
  more: { fontSize: 14, fontFamily: FONT_INTER.semibold },
  bookmarkV: {
    alignItems: 'center', gap: 3, padding: 4,
    shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 4, shadowOffset: { width: 0, height: 1 },
  },
  bookmarkH: { flexDirection: 'row', alignItems: 'center', gap: 5, padding: 4 },
  railCount: {
    color: COLOR_WHITE, fontSize: 12, fontFamily: FONT_INTER.bold,
    textShadowColor: 'rgba(0,0,0,0.6)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3,
  },
});
