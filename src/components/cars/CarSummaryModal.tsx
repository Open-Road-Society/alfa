import React, { useCallback, useEffect, useState , useRef} from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, Alert, Image as RNImage } from 'react-native';
import { Text } from '../../theme/Text';
import { Image } from '../ui/AppImage';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { Car as CarIcon, Plus, Check } from 'lucide-react-native';
import SummaryModal, { summaryWideWidths, type SummaryOrigin } from '../ui/SummaryModal';
import { Skeleton, SkeletonLine, FadeIn } from '../ui/Skeleton';
import {
  useGetCarWithUserQuery,
  useGetUserCardQuery,
  useGetCarFollowerCountQuery,
  useGetCarFollowStatusQuery,
  useFollowCarMutation,
} from '../../api/apiService';
import { useAppSelector } from '../../store/store';
import type { GarageCar } from '../../types/api';
import { useColors } from '../../hooks/useColors';
import { usePosterRatio } from '../../hooks/usePosterRatio';
import type { CarPreview } from '../../utils/carPreview';
import { stripHtml } from '../../utils/text';
import { COMMON_RADIUS, COLOR_WHITE, GUTTER } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts'
import CarActivitySummaryModal, { type CarActivityTab } from './CarActivitySummaryModal';
import { GandiniGarageCarCard } from '../gandini/feedCards';
import { Button, BadgeRow, carBadges, useLayout } from 'gandini';
import { carHeroUrl } from '../../utils/image';
import MemberRow from '../members/MemberRow';

/** The skeleton's owner photo, while the car loads. */
const OWNER_AVATAR = 40;

/** Tablet, portrait photo — the tallest the photo column asks to be: the car card's own portrait shape (2:3). */
const WIDE_TALLEST = 2 / 3;

/**
 * The hero's width over height, for choosing the tablet layout — only asked
 * for on a tablet (`uri` null on a phone, so a phone never fetches it).
 *
 * The card's measured shape comes with the preview when it has one; under 1
 * it's portrait and that settles it. Over 1 it may only be the card's
 * landscape default (it starts there before its photo loads), so the photo's
 * own size is fetched — from the image cache, usually, the card having just
 * drawn it. Unknown reads as landscape: the single column, as on a phone.
 */
function useHeroAspect(uri: string | null, known?: number): number | undefined {
  const knownTall = known != null && known < 1;
  const [seen, setSeen] = useState<{ uri: string; aspect: number } | null>(null);
  useEffect(() => {
    if (!uri || knownTall) return;
    let live = true;
    RNImage.getSize(uri, (w, h) => { if (live && w && h) setSeen({ uri, aspect: w / h }); }, () => {});
    return () => { live = false; };
  }, [uri, knownTall]);
  if (!uri) return undefined;
  if (knownTall) return known;
  return seen?.uri === uri ? seen.aspect : undefined;
}

/**
 * Enough of a car to decide whether you want the whole page.
 *
 * Lists of cars — a group's garage, most of all — are lists of other people's
 * cars, and the question they raise is "whose is this, what is it, do I want to
 * follow it". Answering that used to cost a full screen push and a trip back.
 *
 * The panel itself, its animation and its "view more" button are SummaryModal's;
 * this only supplies what a car's summary is.
 */
export { carPreview, type CarPreview } from '../../utils/carPreview';

export default function CarSummaryModal({
  carId,
  origin,
  preview,
  onClose,
}: {
  /** The car to summarise. `null` closes the panel. */
  carId: string | null;
  /** The card or row that was tapped — the panel grows out of it. */
  origin?: SummaryOrigin | null;
  /** What the tapped card already knew — shown until the fetch lands. */
  preview?: CarPreview | null;
  onClose: () => void;
}) {
  const colors = useColors();
  const nav = useNavigation<any>();
  const { ratio: heroRatio, onLoad: onHeroLoad } = usePosterRatio(preview?.ratio);
  const { userInfo } = useAppSelector((s) => s.auth);
  const { isPhone, width: windowW, column } = useLayout();

  // The id goes null the moment the close begins, but the panel is still
  // fading for 180ms: keep the last one so the content doesn't flip to a
  // spinner on its way out.
  const lastCarId = useRef<string | null>(null);
  if (carId) lastCarId.current = carId;
  const shownCarId = carId ?? lastCarId.current;
  const { data: car, isLoading } = useGetCarWithUserQuery(shownCarId ?? '', { skip: !shownCarId });

  // The payload carries the follower count now; the query is the fallback
  // for a server that hasn't sent it.
  const { data: fetchedFollowerCount } = useGetCarFollowerCountQuery(carId ?? '', { skip: !carId || car?.followersCount != null });
  const followerCount = car?.followersCount ?? fetchedFollowerCount;
  // A car can be shared. The payload carries the owner, but only an id for the
  // second person, so they need their own lookup — cached, and skipped
  // entirely on the cars that have nobody.
  // currentData, not data: data keeps the last car's co-owner when this car has none.
  const { currentData: coowner } = useGetUserCardQuery(car?.coowner_id ?? '', { skip: !car?.coowner_id });
  // A count tapped on the photo: the car's activity, opened over this panel
  // rather than after it — a second modal presented while the first is still
  // fading out freezes iOS. Forgotten when this panel closes.
  const [activity, setActivity] = useState<{ tab: CarActivityTab; origin: SummaryOrigin | null } | null>(null);
  const [lastShownCarId, setLastShownCarId] = useState(carId);
  if (carId !== lastShownCarId) {
    setLastShownCarId(carId);
    setActivity(null);
  }

  /**
   * Close first, and push the profile only once the modal has gone
   * (SummaryModal's `onClosed`, after iOS's own dismiss): pushing a screen
   * while the modal was still fading out — a frame after the close began —
   * froze the app and crashed it.
   */
  const afterClose = useRef<(() => void) | null>(null);
  const openUser = useCallback((user: { user_id: string; username?: string }) => {
    afterClose.current = () => nav.navigate('UserDetail', { userId: user.user_id, username: user.username });
    onClose();
  }, [nav, onClose]);
  const viewCar = useCallback(() => {
    if (!carId) return;
    afterClose.current = () => nav.navigate('CarDetail', { carId });
    onClose();
  }, [nav, onClose, carId]);
  const runAfterClose = useCallback(() => {
    const run = afterClose.current;
    afterClose.current = null;
    run?.();
  }, []);

  const title = car
    ? car.title || [car.year, car.make, car.model].filter(Boolean).join(' ') || 'Car'
    : '';
  // The badge is what the car is; the title is what it's called. When the owner
  // gave it no name of its own the title is already the year/make/model, so the
  // badge falls back to the trim rather than repeating it.
  const subtitle = car?.title
    ? [car.year, car.make, car.model, car.trim].filter(Boolean).join(' ')
    : car?.trim;

  const description = car?.body ? stripHtml(car.body).trim() : '';

  // Tablet only: a portrait photo goes down the left of a wider panel, and
  // everything else — the buttons too — into a column beside it. A wide or
  // square photo keeps the one column, as does every phone.
  const heroUri = (car ? carHeroUrl(car) : null) ?? preview?.hero ?? null;
  const heroAspect = useHeroAspect(isPhone ? null : heroUri, preview?.ratio);
  const wide = !isPhone && !!heroUri && heroAspect != null && heroAspect < 1;
  const { width: wideW, lead: photoW } = summaryWideWidths(windowW, column);
  const photoH = Math.round(photoW / Math.max(heroAspect ?? 1, WIDE_TALLEST));

  // A type the owner named themselves wears Other's colour.

  // Same list the car page shows, minus the ones already in the title above it.
  const specs = car
    ? ([
        { label: 'Color',     value: car.color },
        { label: 'Engine',    value: car.engine },
        { label: 'HP',        value: car.horsepower },
        { label: 'Torque',    value: car.torque },
        // Guarded on the parse, not on truthiness: a mileage of "unknown" is a
        // non-empty string that formats as "NaN mi".
        {
          label: 'Mileage',
          value: Number.isFinite(Number(car.mileage)) && Number(car.mileage) > 0
            ? `${Number(car.mileage).toLocaleString()} mi`
            : undefined,
        },
        { label: 'Condition', value: car.condition },
      ].filter((s) => s.value) as { label: string; value: string }[])
    : [];

  return (
    <SummaryModal
      visible={!!carId}
      onClose={onClose}
      onClosed={runAfterClose}
      origin={origin}
      actionLabel="View Car"
      actionIcon="car"
      onAction={carId ? () => nav.navigate('CarDetail', { carId }) : undefined}
      actionAside={car ? <FollowAside key={car.internal_id} car={car} /> : null}
      stacked={car ? (
        <CarActivitySummaryModal car={car} tab={activity?.tab ?? null} origin={activity?.origin} onClose={() => setActivity(null)} />
      ) : null}
      width={wide ? wideW : undefined}
      leading={wide ? {
        width: photoW,
        height: photoH,
        // Fills the column, whatever height the text beside it makes the
        // panel; the photo is the way to the car, as the card's is.
        node: (
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={0.9}
            onPress={car ? viewCar : undefined}
            disabled={!car}
            accessibilityRole="button"
            accessibilityLabel={`Open ${title || preview?.title || 'the car'}`}
          >
            <Image source={{ uri: heroUri! }} style={[StyleSheet.absoluteFill, { backgroundColor: colors.card }]} contentFit="cover" contentPosition="center" transition={0} />
          </TouchableOpacity>
        ),
      } : undefined}
    >
      {wide ? (
        isLoading || !car ? (
          <View style={styles.scroll}>
            <View style={styles.wideHead}>
              {preview?.title ? <Text style={[styles.wideTitle, { color: colors.fg }]} numberOfLines={3}>{preview.title}</Text> : <SkeletonLine width="60%" height={22} />}
              {preview?.subtitle ? <Text style={[styles.wideSub, { color: colors.grey }]} numberOfLines={2}>{preview.subtitle}</Text> : null}
            </View>
            <View style={styles.owners}>
              <View style={styles.ownerRow}>
                <Skeleton width={OWNER_AVATAR} height={OWNER_AVATAR} radius={OWNER_AVATAR / 2} />
                <View style={{ gap: 6 }}>
                  <SkeletonLine width={110} height={14} />
                  <SkeletonLine width={50} height={10} />
                </View>
              </View>
            </View>
            <View style={styles.placeholderLines}>
              <SkeletonLine width="92%" />
              <SkeletonLine width="78%" />
              <SkeletonLine width="50%" />
            </View>
          </View>
        ) : (
          <FadeIn style={styles.scroll}>
            {/* What the card's plate says over the photo, here beside it. */}
            <View style={styles.wideHead}>
              <Text style={[styles.wideTitle, { color: colors.fg }]} numberOfLines={3}>{title}</Text>
              {subtitle ? <Text style={[styles.wideSub, { color: colors.grey }]} numberOfLines={2}>{subtitle}</Text> : null}
              <BadgeRow badges={carBadges(car.type, car.category)} margin={{ t: 'xs' }} />
            </View>

            {/* The card's counts without the card — the photo is the left column. */}
            <GandiniGarageCarCard
              car={car}
              stats="only"
              onActivity={(tab, origin) => setActivity({ tab, origin })}
              style={styles.wideStats}
            />

            {coowner && car.user ? (
              <View style={styles.ownersGrid}>
                <MemberRow user={car.user as any} compact small style={styles.ownerCell} onPress={() => openUser(car.user as any)} />
                <MemberRow user={coowner as any} compact small style={styles.ownerCell} onPress={() => openUser(coowner as any)} />
              </View>
            ) : car.user ? <MemberRow user={car.user as any} compact onPress={() => openUser(car.user as any)} />
              : coowner ? <MemberRow user={coowner as any} compact onPress={() => openUser(coowner as any)} /> : null}

            {/* Wrapped rather than a sideways strip: the photo makes the
                panel tall, so there's height to spare here and not width. */}
            {specs.length > 0 && (
              <View style={[styles.specs, styles.specsWrap]}>
                {specs.map((spec) => (
                  <View key={spec.label} style={[styles.spec, { backgroundColor: colors.segment }]}>
                    <Text style={[styles.specLabel, { color: colors.grey }]}>{spec.label}</Text>
                    <Text style={[styles.specValue, { color: colors.fg }]} numberOfLines={1}>
                      {spec.value}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {/* More of it than the phone's two lines — the same spare height. */}
            {description ? (
              <Text style={[styles.body, { color: colors.muted }]} numberOfLines={8}>
                {description}
              </Text>
            ) : null}
          </FadeIn>
        )
      ) : isLoading || !car ? (
        // The card's own photo and name, with grey stand-ins where the rest
        // will go — the panel opens showing the car, at the size it will be,
        // and the fetch fills in underneath. It was a spinner in a 260pt box
        // that then snapped to the real height.
        <View style={styles.scroll}>
          <View style={styles.heroWrap}>
            {preview?.hero ? (
              <Image source={{ uri: preview.hero }} style={[styles.hero, { aspectRatio: heroRatio, backgroundColor: colors.card }]} contentFit="cover" contentPosition="center" transition={0} onLoad={onHeroLoad} />
            ) : (
              <Skeleton style={{ width: '100%', aspectRatio: heroRatio }} radius={0} />
            )}
            {preview?.hero ? (
              <LinearGradient colors={['transparent', 'rgba(10,10,10,0.9)']} locations={[0.45, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />
            ) : null}
            <View style={styles.heroText}>
              <CarIcon size={22} color={COLOR_WHITE} strokeWidth={1.8} />
              {preview?.title ? <Text style={styles.heroTitle} numberOfLines={2}>{preview.title}</Text> : <SkeletonLine width="60%" height={22} style={{ marginTop: 4 }} />}
              {preview?.subtitle ? <Text style={styles.heroSub} numberOfLines={1}>{preview.subtitle}</Text> : null}
            </View>
          </View>
          <View style={styles.owners}>
            <View style={styles.ownerRow}>
              <Skeleton width={OWNER_AVATAR} height={OWNER_AVATAR} radius={OWNER_AVATAR / 2} />
              <View style={{ gap: 6 }}>
                <SkeletonLine width={110} height={14} />
                <SkeletonLine width={50} height={10} />
              </View>
            </View>
          </View>
          <View style={styles.placeholderLines}>
            <SkeletonLine width="92%" />
            <SkeletonLine width="78%" />
            <SkeletonLine width="50%" />
          </View>
        </View>
      ) : (
        <FadeIn style={styles.scroll}>
          {/* The car as its card shows it — gandini's car card, the same one the
              garages and the feed use: the photo, its plate and badges, and the
              counts down the right. Its counts open this panel's activity. */}
          <GandiniGarageCarCard
            car={car}
            hideByline
            stats="below"
            onPress={viewCar}
            onActivity={(tab, origin) => setActivity({ tab, origin })}
            style={styles.card}
          />

          {/* Whose car this is — both people when it's shared, as member rows. */}
          {/* Just the face and name; two side by side when it's shared. */}
          {coowner && car.user ? (
            <View style={styles.ownersGrid}>
              <MemberRow user={car.user as any} compact small style={styles.ownerCell} onPress={() => openUser(car.user as any)} />
              <MemberRow user={coowner as any} compact small style={styles.ownerCell} onPress={() => openUser(coowner as any)} />
            </View>
          ) : car.user ? <MemberRow user={car.user as any} compact onPress={() => openUser(car.user as any)} />
            : coowner ? <MemberRow user={coowner as any} compact onPress={() => openUser(coowner as any)} /> : null}

          {/* One line that scrolls, rather than a block that wraps. Six specs
              wrapped to three rows and made the panel taller than the car in
              it; sideways they stay a strip you skim. */}
          {specs.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.specsScroll}
              contentContainerStyle={styles.specs}
            >
              {specs.map((spec) => (
                <View key={spec.label} style={[styles.spec, { backgroundColor: colors.segment }]}>
                  <Text style={[styles.specLabel, { color: colors.grey }]}>{spec.label}</Text>
                  <Text style={[styles.specValue, { color: colors.fg }]} numberOfLines={1}>
                    {spec.value}
                  </Text>
                </View>
              ))}
            </ScrollView>
          )}

          {/* The first couple of lines of it — the rest is the car's page.
              Stored as HTML by the web editor — unstripped it arrives as a
              paragraph of tags. */}
          {description ? (
            <Text style={[styles.body, { color: colors.muted }]} numberOfLines={2}>
              {description}
            </Text>
          ) : null}
        </FadeIn>
      )}
    </SummaryModal>
  );
}

const styles = StyleSheet.create({
  ownersGrid: { flexDirection: 'row', gap: 8, marginHorizontal: GUTTER, marginBottom: 8 },
  ownerCell: { flex: 1, minWidth: 0 },
  // Tight to the counts above the owner, and the owner to the buttons —
  // one block about the car rather than three spaced apart.
  card: { marginBottom: 6 },
  scroll:  { paddingBottom: 8 },
  placeholderLines: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 18, gap: 10 },

  // Rounded at the foot too, so the photo sits in the panel rather than
  // capping it; the overlay (name, chips) clips with it.
  heroWrap: { position: 'relative', borderBottomLeftRadius: COMMON_RADIUS, borderBottomRightRadius: COMMON_RADIUS, overflow: 'hidden' },
  // The ratio comes from the photo — see usePosterRatio. A fixed 16:9 cropped
  // a portrait shot down to a letterbox, which on a car is usually the car.
  hero:     { width: '100%' },
  // A little further in from the left than the panel's inset.
  // Clear of the counts down the photo's right.
  heroText: { position: 'absolute', left: 12, right: 12, bottom: 12, alignItems: 'flex-start', gap: 4 },
  heroTitle: {
    fontSize: 21, fontFamily: FONT_INTER.bold, color: COLOR_WHITE, letterSpacing: -0.3,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  // Small and quieter than the name, in its own case — as the grid cards write it.
  heroSub: {
    fontSize: 13, fontFamily: FONT_INTER.semibold, color: 'rgba(255,255,255,0.82)',
  },
  // Under the photo, in from the panel's edge like the owners below.

  // One row per owner, stacked.
  owners: { paddingHorizontal: 16, paddingTop: 12, gap: 10 },
  ownerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, alignSelf: 'stretch' },
  // Pushed to the row's far end.

  specsScroll: { flexGrow: 0, flexShrink: 0 },
  specs: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 16, paddingTop: 12,
  },
  spec: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7, minWidth: 84 },
  specLabel: { fontSize: 10, fontFamily: FONT_INTER.bold, textTransform: 'uppercase', letterSpacing: 0.5 },
  specValue: { fontSize: 14, fontFamily: FONT_INTER.semibold, marginTop: 2 },

  body: { fontSize: 13, lineHeight: 19, paddingHorizontal: 16, paddingTop: 16 },

  // The tablet two-column layout.
  wideHead: { paddingHorizontal: 16, paddingTop: 20, gap: 4 },
  wideTitle: { fontSize: 22, fontFamily: FONT_INTER.bold, letterSpacing: -0.3 },
  wideSub: { fontSize: 13, fontFamily: FONT_INTER.semibold },
  wideStats: { alignItems: 'flex-start', paddingHorizontal: 10, paddingTop: 10, paddingBottom: 6 },
  specsWrap: { flexWrap: 'wrap' },
});

/**
 * Follow, beside View Car — offered only on a car you don't already follow
 * (and not on your own, or one you co-own). Once tapped it stays, as
 * Following, until the panel closes, so the tap has somewhere to land; the
 * next time the car's opened it's gone.
 */
function FollowAside({ car }: { car: GarageCar }) {
  const myId = useAppSelector((s) => s.auth.userInfo?.user_id);
  const isOwner = !!myId && (myId === car.user_id || myId === car.coowner_id);
  const { data: status } = useGetCarFollowStatusQuery(car.internal_id, { skip: isOwner || !myId });
  const [followCar, { isLoading: busy }] = useFollowCarMutation();
  /** Followed from this button, this time the panel's open. */
  const [followed, setFollowed] = useState(false);
  if (isOwner || !myId) return null;
  // Not until the status says you aren't — no button flashing up and away.
  if (!followed && (!status || status.following)) return null;

  const follow = async () => {
    if (busy || followed) return;
    try {
      await followCar({ car_id: car.internal_id }).unwrap();
      setFollowed(true);
    } catch {
      Alert.alert("Couldn't follow", 'Please try again.');
    }
  };

  return (
    <Button
      variant="outlined"
      icon={followed ? 'check' : 'plus'}
      label={followed ? 'Following' : 'Follow'}
      busy={busy}
      disabled={followed}
      onPress={follow}
    />
  );
}

