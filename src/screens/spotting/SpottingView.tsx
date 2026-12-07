import React, { useCallback, useState } from 'react';
import { View, StyleSheet, type FlatList, type NativeSyntheticEvent, type NativeScrollEvent } from 'react-native';
import { Eye } from 'lucide-react-native';
import { Text } from '../../theme/Text';
import FeedList from '../../components/feed/FeedList';
import SearchPill from '../../components/ui/SearchPill';
import FilterSummaryRow from '../../components/ui/FilterSummaryRow';
import LocationFilterRow, { NO_ZIP_NOTE, locationPill } from '../../components/ui/LocationFilterRow';
import { useLocationFilter, type LocationChoice } from '../../hooks/useLocationFilter';
import { useColors } from '../../hooks/useColors';
import { GUTTER, MAIN_SCREEN_TOP_GAP } from '../../constants/config';

type SpottingFilters = { location: LocationChoice };

/**
 * Car Spotting — every post typed Spotted (`type: spot`), newest first, as a
 * grid of photo cards (FeedList's `grid`) that each open the whole post. Over them, the search and where-to-look row every
 * browse has (SearchPill, LocationFilterRow) — near me to start. A post is
 * near when it was made at a place nearby, or by a member who lives nearby
 * (horacio's getEntries).
 */
export function SpottingView({ headerPad, onScroll, scrollRef }: {
  headerPad: number;
  onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  scrollRef?: React.RefObject<FlatList<any> | null>;
}) {
  const colors = useColors();
  const location = useLocationFilter('near');
  const [search, setSearch] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const runSearch = useCallback(() => setActiveSearch(search.trim()), [search]);
  const clearSearch = useCallback(() => { setSearch(''); setActiveSearch(''); }, []);
  const { fallBack } = location;

  const header = (
    <View style={{ paddingTop: MAIN_SCREEN_TOP_GAP }}>
      <View style={styles.toolsRow}>
        <SearchPill
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={runSearch}
          onBlur={runSearch}
          onClear={clearSearch}
          placeholder="Search spotted cars…"
          returnKeyType="search"
        />
        <FilterSummaryRow<SpottingFilters>
          value={{ location: location.choice }}
          onApply={(draft) => { if (draft.location !== location.choice) location.choose(draft.location); }}
          pills={[locationPill(location.choice)]}
          compact
        >
          {(draft, setDraft) => (
            <LocationFilterRow
              choice={draft.location}
              allLabel="All spotted"
              allIcon="eye"
              onChoose={(choice) => setDraft({ location: choice })}
            />
          )}
        </FilterSummaryRow>
      </View>
      {location.fellBack ? <Text style={[styles.note, { color: colors.grey }]}>{NO_ZIP_NOTE}</Text> : null}
    </View>
  );

  return (
    <FeedList
      type="spot"
      grid
      search={activeSearch || undefined}
      where={location.params}
      onNearUnavailable={fallBack}
      ListHeaderComponent={header}
      paddingTop={headerPad}
      onScroll={onScroll}
      listRef={scrollRef}
    />
  );
}

const styles = StyleSheet.create({
  toolsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: GUTTER, marginBottom: 12 },
  note: { fontSize: 12, lineHeight: 17, paddingHorizontal: GUTTER, marginBottom: 10 },
});
