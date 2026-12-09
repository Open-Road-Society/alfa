import React from 'react';
import { View, StyleSheet, Alert, Linking } from 'react-native';
import { FindRow, shortTimeAgo } from 'gandini';
import { Text } from '../../theme/Text';
import Spinner from '../ui/Spinner';
import SummaryModal from '../ui/SummaryModal';
import { useGetMarketplaceFindDigestQuery } from '../../api/apiService';
import { useColors } from '../../hooks/useColors';
import { imageUrl, originalImageUrl } from '../../utils/image';
import { FONT_INTER } from '../../constants/fonts';
import type { MarketplaceFind } from '../../types/finds';

/** "$3,369"; "Free"; Facebook's own text when it isn't a number — as FindsFeed's card. */
const priceLabel = (f: MarketplaceFind) => {
  if (f.price === 0) return 'Free';
  if (f.price != null) return `$${f.price.toLocaleString('en-US')}`;
  return f.price_text;
};

/**
 * "New finds" — what the once-a-day finds digest opens (utils/notificationTarget
 * → FeedScreen's `digestId`), from the push or the bell.
 *
 * A row per find the digest named (gandini's FindRow): the photo, title,
 * price and where, who found it and when. A row opens the listing on
 * Facebook, as a card in the feed does. The bottom button, "See all finds",
 * closes the panel and goes on to PRO › Finds.
 *
 * Fetched by the digest's id (GET api/finds/digest?id=); '' asks for the last
 * day's. Finds taken down since are left out and said so.
 */
export default function FindDigestModal({ digestId, onClose, onSeeAll }: {
  /** The digest's bell row; '' for the last day's finds; null keeps the panel closed. */
  digestId: string | null;
  onClose: () => void;
  /** After the panel has closed: PRO › Finds. */
  onSeeAll: () => void;
}) {
  const colors = useColors();
  const { data, isLoading, error } = useGetMarketplaceFindDigestQuery(digestId ?? '', { skip: digestId === null });
  const err = error as { status?: number } | undefined;

  const open = (f: MarketplaceFind) => {
    Linking.openURL(f.url).catch(() => Alert.alert('Couldn’t open that listing'));
  };

  const entries = data?.entries ?? [];
  let body: React.ReactNode;
  if (isLoading) {
    body = <View style={styles.loading}><Spinner /></View>;
  } else if (err || !data) {
    body = (
      <Text style={[styles.message, { color: colors.grey }]}>
        {err?.status === 403 ? 'Marketplace finds are for Pro members.' : 'Couldn’t load these finds.'}
      </Text>
    );
  } else {
    const removed = data.removed
      ? `${data.removed} ${data.removed === 1 ? 'has' : 'have'} been taken down since.`
      : null;
    body = (
      <>
        <View style={styles.head}>
          <Text style={[styles.title, { color: colors.fg }]}>New finds</Text>
          <Text style={[styles.sub, { color: colors.grey }]}>
            {entries.length
              ? `${entries.length} ${entries.length === 1 ? 'listing' : 'listings'} added${removed ? ` · ${removed}` : ''}`
              : removed ?? 'Nothing new since your last digest.'}
          </Text>
        </View>
        {entries.map((f) => {
          const finder = f.found_by?.username ?? f.shared_by;
          return (
            <FindRow
              key={f.internal_id}
              title={f.title ?? 'Facebook Marketplace listing'}
              photoUri={imageUrl(f.image, 'small') ?? null}
              photoAlts={f.image ? [originalImageUrl(f.image)!] : undefined}
              price={priceLabel(f) ?? undefined}
              place={f.location ?? undefined}
              byline={[finder ? `Found by ${finder}` : null, f.shared_at ? shortTimeAgo(f.shared_at) : null].filter(Boolean).join(' · ') || undefined}
              onPress={() => open(f)}
            />
          );
        })}
      </>
    );
  }

  return (
    <SummaryModal
      visible={digestId !== null}
      onClose={onClose}
      actionLabel="See all finds"
      actionIcon="bag"
      onAction={onSeeAll}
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
  head: { paddingHorizontal: 20, paddingTop: 56, paddingBottom: 8, gap: 4 },
  title: { fontSize: 22, fontFamily: FONT_INTER.bold, letterSpacing: -0.3 },
  sub: { fontSize: 13 },
});
