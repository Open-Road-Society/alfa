import React from 'react';
import { FaceStack, AVATAR_SIZE } from 'gandini';
import { imageUrl, firstGalleryUrl } from '../../utils/image';
import type { GarageCar } from '../../types/api';

/**
 * A garage as a few overlapping car photos and "+N" for the rest — gandini's
 * FaceStack, with cars. The header's garage tab and a profile's garage row.
 */

type Size = keyof typeof AVATAR_SIZE;
/** How far each photo tucks under the one before (gandini's Avatar overlap). */
const OVERLAP = 0.36;

const stepFor = (size: number) => size - Math.round(size * OVERLAP);

/** How wide the row comes out — the header fits as many as it has room for. */
export function garageThumbsWidth(shown: number, more: boolean, sizeKey: Size = 'sm'): number {
  if (shown <= 0) return 0;
  const size = AVATAR_SIZE[sizeKey];
  return size + stepFor(size) * (shown - 1 + (more ? 1 : 0));
}

export default function GarageThumbs({ cars, max = 2, total, size = 'sm' }: {
  cars: GarageCar[];
  /** An avatar step. */
  size?: Size;
  max?: number;
  total?: number;
}) {
  if (cars.length === 0) return null;
  const faces = cars.map((car) => ({
    key: car.internal_id,
    photoUri: (car.profile_image
      ? imageUrl(car.profile_image, 'small')
      : firstGalleryUrl(car.gallery, 'small')) ?? null,
  }));
  return <FaceStack cars={faces} max={max} total={total} size={size} label="Garage" />;
}
