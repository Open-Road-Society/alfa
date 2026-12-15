import React from 'react';
import { View } from 'react-native';
import { PhotoCard } from 'gandini';
import { useGetUserCardQuery } from '../../api/apiService';
import { carHeroUrl } from '../../utils/image';
import { toPerson } from '../../utils/person';
import { useCarCoOwner } from '../../hooks/useCarCoOwner';
import type { SummaryOrigin } from '../ui/SummaryModal';
import type { GarageCar } from '../../types/api';

/**
 * A car in a grid — gandini's PhotoCard, the card the featured cars use:
 * its photo at its own shape, the owner top left (with a shared car's
 * co-owner beside them), the name and its
 * year/make/model at the foot.
 */
export default function CarGridItem({ item, onPress, compact }: {
  item: GarageCar;
  onPress: (origin: SummaryOrigin | null) => void;
  /**
   * A make's or a model's own grid, where the make is the page: the car's
   * name alone, smaller (with no name of its own, its year and model), and
   * the owner as their photo only.
   */
  compact?: boolean;
}) {
  const { data: fetched } = useGetUserCardQuery(item.user_id, { skip: !item.user_id || !!(item as any).user?.username });
  const owner = (item as any).user?.username ? (item as any).user : fetched;
  const coOwner = useCarCoOwner(item);
  const ymm = [item.year, item.make, item.model].filter(Boolean).join(' ');
  const ym = [item.year, item.model].filter(Boolean).join(' ');
  return (
    <View style={{ marginBottom: 8 }}>
      <PhotoCard
        car
        shape="photo"
        title={compact ? (item.title || ym || 'Car') : (item.title || ymm || 'Car')}
        subtitle={!compact && item.title && ymm ? ymm : undefined}
        compact={compact}
        photoUri={carHeroUrl(item, 'small')}
        owner={toPerson(owner)}
        coOwner={toPerson(coOwner)}
        ownerAvatarOnly={compact}
        onPress={(o) => onPress(o)}
      />
    </View>
  );
}
