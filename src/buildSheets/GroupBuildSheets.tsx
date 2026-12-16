import React from 'react';
import { View, StyleSheet } from 'react-native';
import { BuildSheetRow, usePalette } from 'gandini';
import { Text } from '../theme/Text';
import Spinner from '../components/ui/Spinner';
import { FONT_INTER } from '../constants/fonts';
import { carHeroUrl } from '../utils/image';
import { toPerson } from '../utils/person';
import { useGetGroupBuildSheetsQuery } from './api';
import { useBuildSheetFlows } from './useBuildSheetFlows';

/**
 * A group's Build Sheets tab: the sheets members have shared to it, a row
 * each — the car's photo and name, its owner — opening in a pane where it can
 * be read and emailed as a PDF. Members only: the server says so too.
 */
export default function GroupBuildSheets({ groupId, isMember }: { groupId: string; isMember: boolean }) {
  const p = usePalette();
  const { data, isLoading } = useGetGroupBuildSheetsQuery(groupId, { skip: !isMember });
  const flows = useBuildSheetFlows();
  const sheets = data?.entries ?? [];
  return (
    <View style={styles.wrap}>
      <Text style={[styles.blurb, { color: p.muted }]}>
        {isMember
          ? 'Build sheets members have shared with the group. Share yours from your car, or from Build Sheets in the menu.'
          : 'Join the group to see the build sheets its members share.'}
      </Text>
      {isMember && (isLoading ? <Spinner /> : sheets.length === 0 ? (
        <Text style={[styles.empty, { color: p.muted }]}>No build sheets shared here yet.</Text>
      ) : sheets.map((s) => {
        const car = { carId: s.car_id, carName: s.car?.name ?? 'Car', carPhoto: carHeroUrl(s.car as any, 'thumb') };
        return (
          <BuildSheetRow
            key={s.internal_id}
            carName={car.carName}
            carPhoto={car.carPhoto}
            owner={toPerson(s.owner)}
            onPress={() => flows.view(car)}
          />
        );
      }))}
      {flows.panes}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap:  { paddingHorizontal: 12, gap: 10, paddingBottom: 24 },
  blurb: { fontSize: 14, fontFamily: FONT_INTER.medium, lineHeight: 20, marginVertical: 6 },
  empty: { fontSize: 14, fontFamily: FONT_INTER.medium, textAlign: 'center', marginTop: 20 },
});
