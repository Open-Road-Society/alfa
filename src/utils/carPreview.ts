import type { GarageCar } from '../types/api';
import { carHeroUrl } from './image';

/**
 * What a card already knows about a car, for the panel to open with while
 * the rest is fetched. `ratio` is the photo's width over its height, when the
 * card has measured it — the panel then opens at its final size.
 */
export type CarPreview = { title?: string; subtitle?: string; hero?: string | null; ratio?: number };

/** A preview from any car-shaped record a list holds. */
export const carPreview = (car: Partial<GarageCar> | null | undefined, ratio?: number): CarPreview | null => {
  if (!car) return null;
  const built = [car.year, car.make, car.model].filter(Boolean).join(' ');
  return {
    title: car.title || built || undefined,
    subtitle: car.title ? [car.year, car.make, car.model, car.trim].filter(Boolean).join(' ') : car.trim,
    hero: carHeroUrl(car),
    ratio,
  };
};
