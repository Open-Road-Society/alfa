import React from 'react';
import { View, StyleSheet } from 'react-native';
import { PhotoCard } from 'gandini';
import { listPreviewPhotos } from './ListPreviewMosaic';
import type { SummaryOrigin } from '../ui/SummaryModal';
import type { List } from '../../types/api';

interface Props {
  list: List;
  /**
   * `origin` is this card's rect on screen. A list opens as a summary panel,
   * and the panel grows out of whatever was tapped.
   */
  onPress: (list: List, origin: SummaryOrigin | null) => void;
}

/**
 * A list in a vertical stack — the profile's "View all" pane. gandini's
 * PhotoCard, as the shelf's: up to three of its items' photos as a mosaic
 * (see listPreviewPhotos), the title and its category on the fade, the count
 * top left — so a list looks the same sideways or in the full pane.
 */
export default function ListCard({ list, onPress }: Props) {
  // The server sends a count with the summary; a payload that carries the
  // items but not the number still knows how many it has.
  const count = list.item_count ?? (list.items ?? []).filter((i) => !i.deleted).length;
  const items = `${count} item${count === 1 ? '' : 's'}`;
  return (
    <View style={styles.card}>
      <PhotoCard
        title={list.title}
        subtitle={list.category ?? undefined}
        photos={listPreviewPhotos(list)}
        emptyIcon="images"
        ratio={2}
        // Only ever sent to the author — nobody else receives a draft.
        badge={{ label: `${items}${list.status === 'draft' ? ' · Draft' : ''}`, icon: list.private ? 'lock' : undefined }}
        onPress={(origin: SummaryOrigin | null) => onPress(list, origin)}
        label={`${list.title}, ${items}`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10 },
});
