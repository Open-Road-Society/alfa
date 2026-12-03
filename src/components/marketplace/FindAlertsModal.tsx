import React, { useEffect, useState } from 'react';
import { View, TouchableOpacity, StyleSheet, ActivityIndicator, Switch } from 'react-native';
import { Globe } from 'lucide-react-native';
import { Text } from '../../theme/Text';
import SummaryModal, { type SummaryOrigin } from '../ui/SummaryModal';
import LocationFilterRow, { locationPill } from '../ui/LocationFilterRow';
import { isNear } from '../../hooks/useLocationFilter';
import { useGetFindAlertsQuery, useUpdateFindAlertsMutation } from '../../api/apiService';
import { useColors } from '../../hooks/useColors';
import { useBrandColor } from '../../theme/useColors';
import { colors as palette } from '../../constants/colors';
import { COMMON_RADIUS, COLOR_BLACK, COLOR_WHITE } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';

/** Where a find alert listens, in a few words — "Anywhere", "Within 250 mi", "Washington". */
export const findAlertArea = (area: string) => (area === 'all' ? 'Anywhere' : locationPill(area).label);

/**
 * "Be notified of new finds": the switch, and where. A push when a new
 * marketplace find lands there (horacio's helpers/findAlertNotify). The
 * switch is the "New marketplace finds" row in notification settings, so
 * either place changes both.
 *
 * Near me is measured from the zip on the member's profile — the phone's
 * position isn't known when a find comes in — so without one it says so.
 */
export default function FindAlertsModal({ visible, origin, onClose }: {
  visible: boolean;
  origin?: SummaryOrigin | null;
  onClose: () => void;
}) {
  const colors = useColors();
  const brand = useBrandColor();
  const { data } = useGetFindAlertsQuery();
  const [save, { isLoading }] = useUpdateFindAlertsMutation();
  const [enabled, setEnabled] = useState(false);
  const [area, setArea] = useState('all');
  const [error, setError] = useState<string | null>(null);

  // Each opening starts from what's saved.
  useEffect(() => {
    if (!visible) return;
    setEnabled(!!data?.enabled);
    setArea(data?.area ?? 'all');
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const send = async () => {
    setError(null);
    try {
      await save({ enabled, area }).unwrap();
      onClose();
    } catch (err: any) {
      setError(err?.data?.error ?? 'Couldn’t save that. Please try again.');
    }
  };

  const noZip = enabled && isNear(area) && data?.has_location === false;

  return (
    <SummaryModal visible={visible} onClose={onClose} origin={origin}>
      <View style={styles.body}>
        <Text style={[styles.title, { color: colors.fg }]}>New finds</Text>

        <View style={styles.switchRow}>
          <Text style={[styles.label, styles.switchText, { color: colors.fg }]}>Be notified of new finds</Text>
          <Switch
            value={enabled}
            onValueChange={setEnabled}
            trackColor={{ false: colors.segment, true: brand }}
            thumbColor={COLOR_WHITE}
            accessibilityLabel="Be notified of new finds"
          />
        </View>

        {enabled ? (
          <>
            <View style={styles.where}>
              <LocationFilterRow
                choice={area}
                onChoose={setArea}
                allLabel="Anywhere"
                AllIcon={Globe}
                note={noZip ? 'Near me uses the zip on your profile, and there isn’t one yet — add it in Settings, or pick a state.' : null}
              />
            </View>
          </>
        ) : null}

        <Text style={[styles.hint, { color: colors.grey }]}>
          Also in Settings › Notifications, as “New marketplace finds”.
        </Text>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        <View style={styles.buttons}>
          <TouchableOpacity style={[styles.button, styles.cancel]} onPress={onClose} activeOpacity={0.85} accessibilityRole="button">
            <Text style={[styles.buttonText, { color: COLOR_WHITE }]}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.button, styles.submit, isLoading && styles.disabled]}
            onPress={send}
            disabled={isLoading}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            {isLoading ? <ActivityIndicator color={COLOR_BLACK} /> : <Text style={styles.buttonText}>Save</Text>}
          </TouchableOpacity>
        </View>
      </View>
    </SummaryModal>
  );
}

const styles = StyleSheet.create({
  // The top padding clears SummaryModal's floating close button.
  body:    { padding: 20, paddingTop: 22, gap: 12 },
  title:   { fontSize: 20, fontFamily: FONT_INTER.bold, letterSpacing: -0.3, paddingRight: 36 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  switchText: { flex: 1 },
  label:   { fontSize: 15, fontFamily: FONT_INTER.semibold },
  // LocationFilterRow pads its own rows by 12; line them up with the body.
  where:   { marginHorizontal: -12 },
  hint:    { fontSize: 12, lineHeight: 17 },
  error:   { fontSize: 13, color: palette.red },
  buttons: { flexDirection: 'row', gap: 10 },
  button:  { flex: 1, minHeight: 48, borderRadius: COMMON_RADIUS, alignItems: 'center', justifyContent: 'center' },
  cancel:  { backgroundColor: '#2E2E2E' },
  submit:  { backgroundColor: COLOR_WHITE },
  disabled: { opacity: 0.5 },
  buttonText: { fontSize: 15, fontFamily: FONT_INTER.semibold, color: COLOR_BLACK },
});
