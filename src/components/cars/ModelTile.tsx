import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { PhotoCard } from 'gandini';
import { useGetCarsQuery } from '../../api/apiService';
import { imageUrl } from '../../utils/image';
import { appConfig } from '../../constants/appConfig';

/**
 * A model (or a generation) on its make's page — gandini's PhotoCard, the
 * same card as a make on the Brands grid: up to three of its cars' photos as
 * a mosaic, its name and member cars on the fade. A model the server sent no
 * photos for fetches three of its own cars' (give `modelHandle`).
 * `badgeLeft` (yours) sits top right, where the Brands grid has it.
 */
export default function ModelTile({ brand, modelHandle, generationHandle, photos, name, count, countLabel, badgeLeft, onPress, style }: {
  brand?: string;
  modelHandle?: string;
  /** One generation's cars' photos, for a generation's tile. */
  generationHandle?: string | null;
  /** Up to three photo filenames. */
  photos?: string[];
  name: string;
  count?: number;
  countLabel?: string;
  badgeLeft?: React.ReactNode;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const needOwn = !photos?.length && !!brand && !!modelHandle;
  const { data } = useGetCarsQuery(
    { page: 0, limit: 3, make: (brand ?? '').toLowerCase(), model: modelHandle ?? '', ...(generationHandle ? { generation: generationHandle } : {}) },
    { skip: !needOwn },
  );
  const own = (data?.entries ?? [])
    .map((c) => c.profile_image || c.gallery?.[0]?.filename)
    .filter((f): f is string => !!f);
  const files = (needOwn ? own : photos ?? []).filter(Boolean);
  return (
    <View style={style}>
      <PhotoCard
        title={name}
        subtitle={count ? `${count} member ${count === 1 ? 'car' : 'cars'}` : undefined}
        photos={files.map((f) => imageUrl(f, 'small') ?? '')}
        // The original, if the CDN's resize fails.
        photosAlts={files.map((f) => [`${appConfig().S3_BASE_URL}/${f}`])}
        car
        ratio={4 / 3}
        action={badgeLeft as any}
        onPress={onPress}
        label={countLabel ? `${name}, ${countLabel}` : name}
      />
    </View>
  );
}
