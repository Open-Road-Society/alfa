import React, { useCallback, useMemo, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { Bell, ChevronRight, Plus, Search as SearchIcon } from 'lucide-react-native';
import { Text } from '../../../theme/Text';
import FindsFeed from '../../marketplace/FindsFeed';
import SubmitFindModal from '../../marketplace/SubmitFindModal';
import FindAlertsModal, { findAlertArea } from '../../marketplace/FindAlertsModal';
import { useGetFindAlertsQuery } from '../../../api/apiService';
import SearchPill from '../../ui/SearchPill';
import FilterSummaryRow from '../../ui/FilterSummaryRow';
import LocationFilterRow, { NO_ZIP_NOTE, locationPill } from '../../ui/LocationFilterRow';
import { SummaryTouchable, type SummaryOrigin } from '../../ui/SummaryModal';
import { useLocationFilter, type LocationChoice } from '../../../hooks/useLocationFilter';
import { useColors } from '../../../hooks/useColors';
import { COLOR_BLACK, COLOR_WHITE, GUTTER } from '../../../constants/config';
import { FONT_INTER } from '../../../constants/fonts';
import type { SectionScreenProps } from '../types';
import type { MarketplaceFindParams } from '../../../types/finds';

type FindFilters = { location: LocationChoice };

/**
 * PRO › Finds — Facebook Marketplace listings shared in from outside the app
 * (see components/marketplace/FindsFeed and horacio's
 * controllers/marketplaceFindController). Its own option rather than a
 * corner of PRO › Marketplace, which is ORS's own listings: these aren't
 * listings anyone here posted, and can't be messaged about here.
 *
 * Over the feed: the heading with a small Submit ("Submit your marketplace
 * find"), and the search and where-to-look row every other browse screen has
 * (SearchPill and LocationFilterRow). All locations to start — the finds are one region's,
 * and near me is a tap away.
 */
export default function FindsScreen({ headerPad, onScroll, bottomPad }: SectionScreenProps) {
  const colors = useColors();
  const contentStyle = useMemo(
    () => ({ paddingTop: headerPad, paddingBottom: bottomPad }),
    [headerPad, bottomPad],
  );
  const location = useLocationFilter('all');
  const [search, setSearch] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [submitting, setSubmitting] = useState<{ origin: SummaryOrigin | null } | null>(null);
  // "Be notified of new finds": a row here; the switch and where are in its modal.
  const { data: alerts } = useGetFindAlertsQuery();
  const alertsOn = !!alerts?.enabled;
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
      {/* The heading, with a small way in for anyone with a find. */}
      <View style={styles.headingRow}>
        <Text style={[styles.heading, { color: colors.fg }]} numberOfLines={1}>Marketplace finds</Text>
        <SummaryTouchable
          style={styles.submitBtn}
          onPress={(origin) => setSubmitting({ origin })}
          accessibilityLabel="Submit your marketplace find"
        >
          <Plus size={14} color={COLOR_BLACK} strokeWidth={2.8} />
          <Text style={styles.submitText}>Submit</Text>
        </SummaryTouchable>
      </View>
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
          onApply={(draft) => { if (draft.location !== location.choice) location.choose(draft.location); }}
          pills={[locationPill(location.choice)]}
          compact
        >
          {(draft, setDraft) => (
            <LocationFilterRow
              choice={draft.location}
              allLabel="All finds"
              AllIcon={SearchIcon}
              onChoose={(choice) => setDraft({ location: choice })}
            />
          )}
        </FilterSummaryRow>
      </View>
      <SummaryTouchable
        style={[styles.alertRow, { backgroundColor: colors.segment }]}
        onPress={(origin) => setAlerting({ origin })}
        accessibilityLabel="New find notifications"
      >
        <Bell size={18} color={colors.fg} strokeWidth={2.2} />
        <View style={styles.alertText}>
          <Text style={[styles.alertLabel, { color: colors.fg }]} numberOfLines={1}>Be notified of new finds</Text>
          {alertsOn ? (
            <Text style={[styles.alertSub, { color: colors.grey }]} numberOfLines={1}>{findAlertArea(alerts?.area ?? 'all')}</Text>
          ) : null}
        </View>
        <ChevronRight size={18} color={colors.grey} strokeWidth={2.4} />
      </SummaryTouchable>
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
  // "Marketplace finds", and Submit at its right — in the app's gutter.
  headingRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12,
    paddingHorizontal: GUTTER, paddingTop: 12, paddingBottom: 12,
  },
  heading: { flexShrink: 1, fontSize: 24, fontFamily: FONT_INTER.semibold, letterSpacing: -0.3 },
  // Small and white, as tall as the browse screens' View all.
  submitBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    height: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor: COLOR_WHITE,
  },
  submitText: { fontSize: 13, fontFamily: FONT_INTER.semibold, color: COLOR_BLACK },
  // The search and the filter pill, side by side (MarketplaceBrowse's toolsRow).
  toolsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: GUTTER, marginBottom: 12 },
  // "Be notified of new finds" — a slab under the search, opening its modal.
  alertRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    marginHorizontal: GUTTER, marginBottom: 12, paddingLeft: 14, paddingRight: 12, minHeight: 52,
    borderRadius: 12,
  },
  alertText: { flex: 1, gap: 1 },
  alertLabel: { fontSize: 14, fontFamily: FONT_INTER.semibold },
  alertSub: { fontSize: 12 },
  note: { fontSize: 12, lineHeight: 17, paddingHorizontal: GUTTER, marginBottom: 10 },
});
