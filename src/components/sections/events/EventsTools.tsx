import React from 'react';
import { View, StyleSheet } from 'react-native';
import { CalendarDays, SlidersHorizontal } from 'lucide-react-native';
import { RADIUS, useLayout } from 'gandini';
import { Text } from '../../../theme/Text';
import EventFilters from '../../society/EventFilters';
import EventSearchField from '../../society/EventSearchField';
import FilterSummaryRow, { FilterChoiceRow, FilterDivider } from '../../ui/FilterSummaryRow';
import { COMPACT_FILTER_HEIGHT } from '../../../filters/FilterSummaryRow';
import { NO_ZIP_NOTE } from '../../ui/LocationFilterRow';
import { useUnderTabsStyle } from '../../ui/headerTabsBox';
import { useEventSheet } from '../../../providers/EventSheetProvider';
import { useColors } from '../../../hooks/useColors';
import { GUTTER, COLOR_BLACK } from '../../../constants/config';
import { EVENT_RANGES, rangeLabel, type EventsFilter } from './useEventsFilter';
import { EVENT_CATEGORIES } from '../../../constants/eventTypes';

/**
 * Events' tools, the one row every view shares (murray's EventsTools): the
 * search on the left, then the type (Filter), the Near me filter (location)
 * and the date range. What's typed narrows the view in place; the matches dropping
 * down under the field open their event.
 *
 * On a phone the search has the row to itself and the filter buttons go on
 * a line of their own under it: three across, the search was left too
 * narrow to use. A tablet keeps them on one row.
 *
 * `range`: the date range button — List and Map. The calendar pages by
 * month, so it has none. Every control has the global button's corner and a
 * shadow, over the map or not.
 */
export default function EventsTools({ filter, range = true, leading }: {
  filter: EventsFilter;
  range?: boolean;
  /** Under the search, at the left of the filters — Events' view switch. */
  leading?: React.ReactNode;
}) {
  const colors = useColors();
  const underTabs = useUnderTabsStyle();
  const { openEventSheet } = useEventSheet();
  // The map view's look for every view: the global button's corner and its
  // shadow, so the tools are the same over the map, the list and the calendar.
  const control = styles.control;
  const { isPhone } = useLayout();
  const activeType = filter.category ? EVENT_CATEGORIES.find((c) => c.key === filter.category) : undefined;

  return (
    <View style={[styles.wrap, underTabs]} pointerEvents="box-none">
      <View style={isPhone ? styles.stack : styles.row} pointerEvents="box-none">
        <EventSearchField
          style={isPhone ? styles.searchAlone : styles.search}
          // A phone: its own height, given. gandini's SearchField grows to fill
          // its box — right across a row, but alone on a line in the list's
          // scroll (sized by its content) that came to nothing, and the
          // filters below slid up under the field.
          fieldStyle={isPhone ? [control, styles.fieldAlone] : control}
          value={filter.query}
          onChangeText={filter.setQuery}
          onPick={(eventId) => openEventSheet({ eventId })}
        />
        {/* On a phone, the filters' own line (a wrapper the row lays out as
            one), the view switch at its left; they wrap if they must. */}
        <View style={isPhone ? styles.filters : styles.inline} pointerEvents="box-none">
        {isPhone && leading ? <View style={styles.leading}>{leading}</View> : null}
        {/* The type: its own button, left of Near me, its choices in the
            same kind of panel. "Filter" until one's picked, then its name. */}
        <FilterSummaryRow<string | null>
          value={filter.category}
          onApply={filter.setCategory}
          label="Filter"
          pills={[{
            key: 'type',
            label: activeType?.label ?? 'Filter',
            color: activeType?.color,
            icon: activeType ? undefined : <SlidersHorizontal size={15} color={COLOR_BLACK} />,
            glyph: activeType ? undefined : 'sliders',
          }]}
          compact
          style={control}
          accessibilityLabel={`Event type: ${activeType?.label ?? 'All types'}`}
        >
          {(draft, setDraft) => (
            <>
              <FilterChoiceRow<string | null>
                label="Event type"
                options={[
                  { key: null, label: 'All' },
                  // Only types with something coming up — plus whichever is
                  // applied, so a choice can't vanish from under you.
                  ...EVENT_CATEGORIES
                    .filter((c) => filter.presentCategories.has(c.key) || c.key === filter.category)
                    .map((c) => ({ key: c.key, label: c.label, color: c.color })),
                ]}
                selected={draft}
                // A second tap on the chosen type, or All, clears it.
                onSelect={(key) => setDraft(key === draft ? null : key)}
              />
              <FilterDivider last />
            </>
          )}
        </FilterSummaryRow>
        <EventFilters
          hideType
          location={filter.location}
          states={filter.states}
          category={filter.category}
          onCategory={filter.setCategory}
          presentCategories={filter.presentCategories}
          compact
          style={control}
        />
        {range ? (
          // The range as a button of its own beside Near me — it says what's
          // applied ("Next 30 days") and opens the same kind of panel: the
          // choices, then Apply.
          <FilterSummaryRow<number>
            value={filter.days}
            onApply={filter.setDays}
            label="Dates"
            pills={[{ key: 'when', label: rangeLabel(filter.days), icon: <CalendarDays size={15} color={COLOR_BLACK} />, glyph: 'calendarDays' }]}
            compact
            style={control}
            accessibilityLabel={`Date range: ${rangeLabel(filter.days)}`}
          >
            {(draft, setDraft) => (
              <>
                <FilterChoiceRow<string>
                  label="When"
                  options={EVENT_RANGES.map((d) => ({ key: String(d), label: rangeLabel(d) }))}
                  selected={String(draft)}
                  onSelect={(key) => setDraft(Number(key))}
                />
                <FilterDivider last />
              </>
            )}
          </FilterSummaryRow>
        ) : null}
        </View>
      </View>
      {/* A tablet: the search and filters share a row, so the switch takes
          the line under them. */}
      {!isPhone && leading ? <View style={styles.leadingRow} pointerEvents="box-none">{leading}</View> : null}
      {/* Near me with no zip to measure from: on the screen, under the row. */}
      {filter.location.fellBack && (
        <Text style={[styles.note, { color: colors.grey }]}>{NO_ZIP_NOTE}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Raised, so the search's matches drop down over what's below.
  wrap: { paddingHorizontal: GUTTER, paddingTop: 4, zIndex: 20, elevation: 20 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  search: { flex: 1 },
  // A phone: the search on its own line, over the filters (raised so its
  // matches drop down over them).
  stack: { gap: 8 },
  searchAlone: { zIndex: 2, elevation: 2 },
  fieldAlone: { height: COMPACT_FILTER_HEIGHT },
  // At the right, under the search's end.
  filters: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 8 },
  // The switch at the row's left, the filters pushed to its right.
  leading: { marginRight: 'auto' },
  leadingRow: { flexDirection: 'row', marginTop: 8 },
  // A tablet: the filters stay in the search's row.
  inline: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  note: { fontSize: 12, lineHeight: 17, marginTop: 6 },
  // Over the map: gandini's RADIUS.soft, the global button's corner, and
  // Photography's shadow.
  control: { borderRadius: RADIUS.soft, boxShadow: '0px 4px 14px rgba(0, 0, 0, 0.35)' },
});
