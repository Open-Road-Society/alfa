import { StyleSheet } from 'react-native';
import { makeStyles, PALETTES, type Palette } from 'gandini';
import { FORM_RADIUS } from '../../constants/config';

/**
 * The look every suggestion list in the app shares — components/
 * AutocompleteField draws the same: black, flush against its field, and
 * squared off where the two meet, so the list reads as the field opening up
 * (or down) rather than a separate box floating near it.
 *
 * The list takes the field's edge colour inline (`colors.inputBorder`); the
 * field's own border is the seam between them.
 *
 * The list's ground is the theme's sunk one (black on the dark theme): use
 * `useAttachedList()` in a component. The static `attachedList` is the dark
 * theme's, for any caller not yet moved to the hook.
 */
const make = (p: Pick<Palette, 'sunk'>) => StyleSheet.create({
  /** A list sitting on the field's top edge. */
  listAbove: {
    borderWidth: 1, borderBottomWidth: 0,
    borderTopLeftRadius: FORM_RADIUS, borderTopRightRadius: FORM_RADIUS,
    borderBottomLeftRadius: 0, borderBottomRightRadius: 0,
    overflow: 'hidden', backgroundColor: p.sunk,
  },
  /** A list hanging off the field's bottom edge. */
  listBelow: {
    borderWidth: 1, borderTopWidth: 0,
    borderBottomLeftRadius: FORM_RADIUS, borderBottomRightRadius: FORM_RADIUS,
    borderTopLeftRadius: 0, borderTopRightRadius: 0,
    overflow: 'hidden', backgroundColor: p.sunk,
  },
  /** The field while a list sits on top of it. */
  fieldOpenAbove: { borderTopLeftRadius: 0, borderTopRightRadius: 0 },
  /** The field while a list hangs below it. */
  fieldOpenBelow: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
});

export const useAttachedList = makeStyles(make);
export const attachedList = make(PALETTES.dark);
