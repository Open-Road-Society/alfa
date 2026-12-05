import React, { useEffect, useMemo, useState } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from '../../theme/Text';
import SolidMapPin from './SolidMapPin';
import { FILTER_HIT_SLOP, FILTER_CHIP_HEIGHT as CHIP_H } from '../../filters/FilterSummaryRow';
import { useColors, useBrandColor } from '../../theme/useColors';
import { REGIONS } from '../../constants/regions';
import { US_STATES, stateCode, stateName } from '../../filters/states';
import {
  type LocationChoice, isNear, nearRadius, nearChoice, choiceState, stateChoice,
  NEAR_ME_MILES, NEAR_MIN_MILES, NEAR_MAX_MILES,
} from '../../hooks/useLocationFilter';
import AutocompleteField from '../AutocompleteField';
import { LocationChoices } from 'gandini';
import type { IconName } from 'gandini';
import type { FilterPill } from '../../filters/FilterSummaryRow';
import { PILL_RADIUS } from '../../theme/radius';

/** Black on a filled chip. */
import { COLOR_BLACK } from 'gandini/tokens';
import { FONT_INTER } from '../../theme/fonts';

/**
 * Where to look: near me, everywhere, or one state.
 *
 * The same row on events, members and cars, because it's the same question
 * each time and answering it differently per screen is how three filters end
 * up looking like three features. Near me leads and is the default — the
 * society is a driving club, and what's reachable this weekend is the first
 * thing anyone wants.
 *
 * Near me reaches NEAR_ME_MILES by default; picking it shows a slider to
 * reach nearer or further, carried in the choice itself (see isNear).
 *
 * Near me and All are 36pt chips with a 44pt target. A state is typed: fifty
 * of them (and DC) won't sit as chips, and the member knows which one they
 * want. The suggestions open *above* the field (AutocompleteField's way),
 * because below it is the keyboard. Typing a code or a full name and leaving
 * the field picks it as a tap on the suggestion would; clearing the field
 * goes back to All.
 *
 * This replaced a row of region chips. Regions still exist — the profile's map
 * tile, and a link from it still lands on a region — and one arriving that way
 * shows as a chip above the field so it can be seen and cleared.
 */
export default function LocationFilterRow({
  choice,
  onChoose,
  states,
  note,
  allLabel = 'All',
  allIcon,
}: {
  choice: LocationChoice;
  onChoose: (next: LocationChoice) => void;
  states?: string[];
  note?: string | null;
  allLabel?: string;
  /** gandini's icon for "All …": 'users', 'car', 'tag'… */
  allIcon?: IconName;
}) {
  const colors = useColors();
  const brand = useBrandColor();
  const offered = useMemo(
    () => (states ? US_STATES.filter((s) => states.includes(s.code)) : US_STATES).map((s) => s.name),
    [states],
  );
  const region = REGIONS.find((r) => r.key === choice) ?? null;
  const chosen = choiceState(choice);
  const [typed, setTyped] = useState(() => stateName(chosen) ?? '');
  useEffect(() => {
    if (!chosen) setTyped('');
    else if (stateCode(typed) !== chosen) setTyped(stateName(chosen) ?? '');
  }, [chosen]);
  const onType = (text: string) => {
    setTyped(text);
    const code = stateCode(text);
    if (code) onChoose(stateChoice(code));
    else if (!text.trim() && chosen) onChoose('all');
  };
  return (
    <View style={styles.wrap}>
      {/* gandini's: Near me or everywhere as two tabs, the distance under Near me, the state search under the other. */}
      <LocationChoices
        near={isNear(choice)}
        onNear={(on) => onChoose(on ? (isNear(choice) ? choice : 'near') : 'all')}
        miles={nearRadius(choice)}
        min={NEAR_MIN_MILES}
        max={NEAR_MAX_MILES}
        onMiles={(miles) => onChoose(nearChoice(miles))}
        allLabel={allLabel}
        allIcon={allIcon}
      >
        {region ? (
          <View style={styles.row}>
            <TouchableOpacity
              style={[styles.chip, { backgroundColor: brand, borderColor: brand }]}
              onPress={() => onChoose('all')}
              hitSlop={FILTER_HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel={`Clear ${region.label}`}
            >
              <Text style={[styles.chipText, { color: COLOR_BLACK }]}>{region.label} ×</Text>
            </TouchableOpacity>
          </View>
        ) : null}
        <AutocompleteField
          value={typed}
          onChangeText={onType}
          onSelect={onType}
          inputStyle={[styles.stateInput, { borderColor: colors.border, color: colors.fg }]}
          suggestions={offered}
          placeholder={states && !states.length ? 'Nothing coming up in any state' : 'Search a state'}
          editable={!states || states.length > 0}
        />
      </LocationChoices>
      {note ? <Text style={[styles.note, { color: colors.grey }]}>{note}</Text> : null}
    </View>
  );
}

export function locationPill(choice: LocationChoice): FilterPill {
  const label =
    isNear(choice)
      ? (nearRadius(choice) === NEAR_ME_MILES ? 'Near me' : `Within ${nearRadius(choice)} mi`)
    : choice === 'all' ? 'All locations'
    : stateName(choiceState(choice))
      ?? REGIONS.find((r) => r.key === choice)?.label
      ?? choice;
  return {
    key: 'location',
    label,
    icon: isNear(choice) ? <SolidMapPin size={15} color={COLOR_BLACK} /> : undefined,
  };
}

/** What to say when near me has nothing to measure from — no location, no zip. */
export const NO_ZIP_NOTE =
  "Near me uses your phone's location, or the zip on your profile when location is off — and neither is available, so this is everything. Turn on location for the app, or add a zip in Settings.";

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 12, marginBottom: 12 },
  // Wraps rather than scrolls — every region in view at once, none of them a
  // sideways swipe away.
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  // Shorter than the 44pt a thumb needs; the hit slop makes up the rest.
  chip: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    minHeight: CHIP_H, paddingHorizontal: 16, borderRadius: PILL_RADIUS, borderWidth: 1,
  },
  chipText: { fontSize: 14, fontFamily: FONT_INTER.bold },

  // No eyebrow above any more, so the first row takes its place.
  stateInput: {
    borderWidth: 1, borderRadius: PILL_RADIUS, backgroundColor: 'transparent',
    paddingHorizontal: 16, paddingVertical: 10, fontSize: 14, fontFamily: FONT_INTER.semibold,
  },
  // A full point rather than a hairline, so it reads as a rule on the dark panel.

  note: { fontSize: 12, lineHeight: 17, marginTop: 8 },
});
