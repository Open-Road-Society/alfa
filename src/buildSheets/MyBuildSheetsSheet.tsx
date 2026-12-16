import React from 'react';
import { StyleSheet } from 'react-native';
import { BuildSheetRow, PaneScroll, usePalette } from 'gandini';
import { Text } from '../theme/Text';
import SharedModal, { PANE_GRABBER_H } from '../components/ui/SharedModal';
import EmptyState from '../components/ui/EmptyState';
import Spinner from '../components/ui/Spinner';
import { useGetUserGarageQuery } from '../api/apiService';
import { useGetMyBuildSheetsQuery } from './api';
import { useBuildSheetFlows, carNameOf } from './useBuildSheetFlows';
import { carHeroUrl } from '../utils/image';
import { FONT_INTER } from '../constants/fonts';

/**
 * Build Sheets, from the menu beside My Tasks and My Parts Lists, and in the
 * same pane they open in: every car in your garage, a row each. A car with
 * a sheet opens it on a tap and has a ⋯ (edit, share, delete); a car without
 * one has Create. One sheet per car — the server holds to it too.
 *
 * The sheet's own panes (read, edit, share) open over this one rather than
 * replacing it, so closing them comes back here.
 */
export default function MyBuildSheetsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const p = usePalette();
  const { data: garage, isLoading } = useGetUserGarageQuery(undefined, { skip: !visible });
  const { data: sheets } = useGetMyBuildSheetsQuery(undefined, { skip: !visible });
  const flows = useBuildSheetFlows();
  const cars = garage?.entries ?? [];
  const sheetFor = (carId: string) => sheets?.entries.find((s) => s.car_id === carId) ?? null;

  return (
    <>
      <SharedModal visible={visible} onClose={onClose} hideHeader heightRatio={0.9}>
        <PaneScroll gap="md" padX="md" padTop={PANE_GRABBER_H + 4}>
          <Text style={[styles.intro, { color: p.muted }]}>
            One per car: what's been done to it, section by section. Members can read it, and you can share it to a group or a member, or email it as a PDF.
          </Text>
          {isLoading ? <Spinner /> : cars.length === 0 ? (
            <EmptyState title="No cars yet" message="Add a car to your garage to give it a build sheet." />
          ) : cars.map((car) => {
            const sheet = sheetFor(car.internal_id);
            const c = { carId: car.internal_id, carName: carNameOf(car), carPhoto: carHeroUrl(car, 'thumb') };
            return (
              <BuildSheetRow
                key={car.internal_id}
                carName={c.carName}
                carPhoto={c.carPhoto}
                sub={sheet ? `${sheet.items.length} ${sheet.items.length === 1 ? 'line' : 'lines'}` : 'No build sheet yet'}
                onPress={sheet ? () => flows.view(c) : undefined}
                onMore={sheet ? () => flows.options(c, sheet) : undefined}
                onCreate={sheet ? undefined : () => flows.edit(c)}
              />
            );
          })}
        </PaneScroll>
      </SharedModal>
      {flows.panes}
    </>
  );
}

const styles = StyleSheet.create({
  intro: { fontSize: 14, fontFamily: FONT_INTER.medium, lineHeight: 20, marginBottom: 2 },
});
