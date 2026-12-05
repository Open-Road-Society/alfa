// Car types, categories, their badge colours and labels live in gandini
// (tokens/carTypes) — one definition for alfa and murray.
export { CAR_TYPES, CAR_CATEGORIES, TYPE_COLORS, CATEGORY_COLORS, formatLabel } from 'gandini/tokens';

export const MOD_TYPES = [
  { key: 'general',    label: 'General' },
  { key: 'exterior',   label: 'Exterior' },
  { key: 'interior',   label: 'Interior' },
  { key: 'suspension', label: 'Suspension' },
  { key: 'chassis',    label: 'Chassis' },
  { key: 'engine',     label: 'Engine' },
  { key: 'other',      label: 'Other' },
];

export const CONDITIONS = [
  { key: 'excellent', label: 'Excellent' },
  { key: 'good',      label: 'Good' },
  { key: 'fair',      label: 'Fair' },
  { key: 'poor',      label: 'Poor' },
  { key: 'project',   label: 'Project' },
];
