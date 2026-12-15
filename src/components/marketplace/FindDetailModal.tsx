import React from 'react';
import { View, StyleSheet, TouchableOpacity, Alert, Linking } from 'react-native';
import { ExternalLink } from 'lucide-react-native';
import { shortTimeAgo, usePalette } from 'gandini';
import { Text } from '../../theme/Text';
import { Image } from '../ui/AppImage';
import Spinner from '../ui/Spinner';
import SummaryModal from '../ui/SummaryModal';
import { useGetMarketplaceFindQuery } from '../../api/apiService';
import { useColors } from '../../hooks/useColors';
import { imageUrl } from '../../utils/image';
import { COMMON_RADIUS } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';
import type { MarketplaceFind } from '../../types/finds';

/** "$3,369"; "Free"; Facebook's own text when it isn't a number — as FindsFeed's card. */
const priceLabel = (f: MarketplaceFind) => {
  if (f.price === 0) return 'Free';
  if (f.price != null) return `$${f.price.toLocaleString('en-US')}`;
  return f.price_text;
};

/**
 * One marketplace find, in a panel over PRO — what a "New marketplace find"
 * push opens (utils/notificationTarget → FeedScreen's `findId`).
 *
 * The photo, title, price, where, the sharer's note and who found it, with
 * the listing on Facebook a tap away. The bottom button, "View in
 * marketplace", closes the panel and goes on to PRO › Finds — the feed the
 * find is in (`onViewInMarketplace`).
 *
 * The find is fetched by id (GET api/finds/:id); one taken down since the
 * push went out says so.
 */
export default function FindDetailModal({ findId, onClose, onViewInMarketplace }: {
  /** The find to show; null keeps the panel closed. */
  findId: string | null;
  onClose: () => void;
  /** After the panel has closed: PRO › Finds. */
  onViewInMarketplace: () => void;
}) {
  const colors = useColors();
  const p = usePalette();
  const { data: find, isLoading, error } = useGetMarketplaceFindQuery(findId ?? '', { skip: !findId });
  const err = error as { status?: number; data?: { error?: string; removed?: boolean } } | undefined;

  const openListing = () => {
    if (!find?.url) return;
    Linking.openURL(find.url).catch(() => Alert.alert('Couldn’t open that listing'));
  };

  let body: React.ReactNode;
  if (isLoading) {
    body = <View style={styles.loading}><Spinner /></View>;
  } else if (!find || err) {
    body = (
      <Text style={[styles.message, { color: colors.grey }]}>
        {err?.data?.removed
          ? 'This find has been taken down — it may have sold.'
          : err?.status === 403
            ? 'Marketplace finds are for Pro members.'
            : 'Couldn’t load this find.'}
      </Text>
    );
  } else {
    const photo = imageUrl(find.image, 'medium');
    const price = priceLabel(find);
    const finder = find.found_by?.username ?? find.shared_by;
    const byline = [finder ? `Found by ${finder}` : null, find.shared_at ? shortTimeAgo(find.shared_at) : null]
      .filter(Boolean).join(' · ');
    body = (
      <>
        {photo ? <Image source={{ uri: photo }} style={styles.photo} contentFit="cover" /> : null}
        <View style={styles.text}>
          <Text style={[styles.title, { color: colors.fg }]} numberOfLines={3}>
            {find.title ?? (find.source === 'craigslist' ? 'Craigslist listing' : 'Facebook Marketplace listing')}
          </Text>
          {price ? <Text style={[styles.price, { color: colors.fg }]}>{price}</Text> : null}
          {find.location ? <Text style={[styles.meta, { color: colors.grey }]}>{find.location}</Text> : null}
          {find.note ? <Text style={[styles.note, { color: colors.fg }]}>{find.note}</Text> : null}
          {byline ? <Text style={[styles.meta, { color: colors.grey }]}>{byline}</Text> : null}
          <TouchableOpacity
            style={[styles.facebook, { backgroundColor: colors.segment }]}
            onPress={openListing}
            activeOpacity={0.85}
            accessibilityRole="link"
            accessibilityLabel="View listing"
          >
            <ExternalLink size={16} color={p.ink} strokeWidth={2.2} />
            <Text style={[styles.facebookText, { color: p.ink }]}>{find.source === 'craigslist' ? 'View on Craigslist' : 'Open on Facebook'}</Text>
          </TouchableOpacity>
        </View>
      </>
    );
  }

  return (
    <SummaryModal
      visible={!!findId}
      onClose={onClose}
      actionLabel="View in marketplace"
      actionIcon="bag"
      onAction={onViewInMarketplace}
    >
      <View style={styles.body}>{body}</View>
    </SummaryModal>
  );
}

const styles = StyleSheet.create({
  body: { paddingBottom: 8 },
  loading: { padding: 40, alignItems: 'center' },
  // The top padding clears SummaryModal's floating close button.
  message: { fontSize: 15, lineHeight: 21, padding: 20, paddingTop: 56, paddingBottom: 24 },
  photo: { width: '100%', aspectRatio: 4 / 3 },
  text: { padding: 20, gap: 6 },
  title: { fontSize: 20, fontFamily: FONT_INTER.bold, letterSpacing: -0.3 },
  price: { fontSize: 17, fontFamily: FONT_INTER.semibold },
  meta: { fontSize: 13 },
  note: { fontSize: 14, lineHeight: 20, marginTop: 4 },
  facebook: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginTop: 10, minHeight: 44, borderRadius: COMMON_RADIUS,
  },
  facebookText: { fontSize: 14, fontFamily: FONT_INTER.semibold },
});
