import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { Button as GButton } from 'gandini';
import { Text } from '../../../theme/Text';
import FindsFeed from '../../marketplace/FindsFeed';
import SubmitFindModal from '../../marketplace/SubmitFindModal';
import FindAlertsModal from '../../marketplace/FindAlertsModal';
import SearchPill from '../../ui/SearchPill';
import FilterSummaryRow from '../../ui/FilterSummaryRow';
import LocationFilterRow, { NO_ZIP_NOTE, locationPill } from '../../ui/LocationFilterRow';
import type { SummaryOrigin } from '../../ui/SummaryModal';
import { useLocationFilter, type LocationChoice } from '../../../hooks/useLocationFilter';
import { useColors } from '../../../hooks/useColors';
import { GUTTER } from '../../../constants/config';
import { useGetFindAlertsQuery, useUpdateFindAlertsMutation } from '../../../api/apiService';
import { FONT_INTER } from '../../../constants/fonts';
import type { SectionScreenProps } from '../types';
import type { MarketplaceFindParams } from '../../../types/finds';
import ProScreenHeading from '../../pro/ProScreenHeading';

type FindFilters = { location: LocationChoice };

/**
 * PRO › Finds — Facebook Marketplace and Craigslist listings shared in from outside the app
 * (see components/marketplace/FindsFeed and horacio's
 * controllers/marketplaceFindController). Its own option rather than a
 * corner of PRO › Marketplace, which is ORS's own listings: these aren't
 * listings anyone here posted, and can't be messaged about here.
 *
 * Over the feed: the heading, the search and where-to-look row every other
 * browse screen has (SearchPill and LocationFilterRow), then two buttons —
 * "Be notified" (FindAlertsModal: the switch and how often) and Submit ("Submit
 * your marketplace find").
 *
 * The location filter is remembered: it's saved to the member's find alerts
 * (`area`, PUT api/finds/alerts) as they change it, and it's where those
 * alerts listen — near me at 200 miles here, and a find 400 miles off isn't
 * pushed. Never set, it's near me (all finds without a zip — NO_ZIP_NOTE).
 */
export default function FindsScreen({ headerPad, onScroll, bottomPad }: SectionScreenProps) {
  const colors = useColors();
  const contentStyle = useMemo(
    () => ({ paddingTop: headerPad, paddingBottom: bottomPad }),
    [headerPad, bottomPad],
  );
  const { data: alerts } = useGetFindAlertsQuery();
  const [saveAlerts] = useUpdateFindAlertsMutation();
  const location = useLocationFilter(alerts?.area ?? 'near');
  // The saved filter, when it arrives after the screen has opened — unless the
  // member has already picked one themselves.
  const adopted = useRef(!!alerts);
  useEffect(() => {
    if (adopted.current || !alerts) return;
    adopted.current = true;
    if (!location.picked && alerts.area !== location.choice) location.choose(alerts.area);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alerts]);
  /** A pick from the filter: shown, and remembered (and where alerts listen). */
  const pickLocation = useCallback((choice: LocationChoice) => {
    adopted.current = true;
    location.choose(choice);
    saveAlerts({ area: choice });
  }, [location, saveAlerts]);
  const [search, setSearch] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [submitting, setSubmitting] = useState<{ origin: SummaryOrigin | null } | null>(null);
  // "Be notified of new finds": a button here; the switch and where are in its modal.
  const [alerting, setAlerting] = useState<{ origin: SummaryOrigin | null } | null>(null);

  const params: MarketplaceFindParams = useMemo(
    () => ({ ...location.params, ...(activeSearch ? { q: activeSearch } : {}) }),
    [location.params, activeSearch],
  );
  const runSearch = useCallback(() => setActiveSearch(search.trim()), [search]);
  const clearSearch = useCallback(() => { setSearch(''); setActiveSearch(''); }, []);
  const { fallBack } = location;

  const header = (
    <>
      <ProScreenHeading title="Marketplace finds" />
      <View style={styles.toolsRow}>
        <SearchPill
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={runSearch}
          onBlur={runSearch}
          onClear={clearSearch}
          placeholder="Search finds…"
          returnKeyType="search"
        />
        <FilterSummaryRow<FindFilters>
          value={{ location: location.choice }}
          onApply={(draft) => { if (draft.location !== location.choice) pickLocation(draft.location); }}
          pills={[locationPill(location.choice)]}
          compact
        >
          {(draft, setDraft) => (
            <LocationFilterRow
              choice={draft.location}
              allLabel="All finds"
              allIcon="search"
              onChoose={(choice) => setDraft({ location: choice })}
            />
          )}
        </FilterSummaryRow>
      </View>
      {/* Why what's here can be trusted: the sold check (horacio's
          checkMarketplaceFinds) re-reads each listing daily. */}
      <Text style={[styles.checked, { color: colors.grey }]}>
        We check every listing every 24 hours to make sure it’s still available.
      </Text>
      {/* Being told of new ones, and a way in for anyone with a find — side by side. */}
      <View style={styles.buttonRow}>
        <GButton label="Be notified of new finds" icon="bell" variant="outlined" size="sm" grow onPress={(origin) => setAlerting({ origin })} />
        <GButton label="Submit" icon="plus" size="sm" onPress={(origin) => setSubmitting({ origin })} />
      </View>
      {location.fellBack ? <Text style={[styles.note, { color: colors.grey }]}>{NO_ZIP_NOTE}</Text> : null}
    </>
  );

  return (
    <>
      <FindsFeed
        params={params}
        onNearUnavailable={fallBack}
        onScroll={onScroll}
        contentContainerStyle={contentStyle}
        refreshOffset={headerPad}
        // Clear, so PRO's photos show behind it, as on every PRO tab.
        ground="transparent"
        header={header}
      />
      <FindAlertsModal
        visible={!!alerting}
        origin={alerting?.origin}
        onClose={() => setAlerting(null)}
      />
      <SubmitFindModal
        visible={!!submitting}
        origin={submitting?.origin}
        onClose={() => setSubmitting(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  // The search and the filter pill, side by side (MarketplaceBrowse's toolsRow).
  toolsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: GUTTER, marginBottom: 12 },
  // "Be notified" taking the spare width, Submit at its natural width beside it.
  buttonRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: GUTTER, marginBottom: 12 },
  note: { fontSize: 12, lineHeight: 17, paddingHorizontal: GUTTER, marginBottom: 10 },
  checked: { fontSize: 13, lineHeight: 18, fontFamily: FONT_INTER.medium, paddingHorizontal: GUTTER, marginBottom: 12 },
});
