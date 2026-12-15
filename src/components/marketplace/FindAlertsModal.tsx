import React, { useEffect, useState } from 'react';
import { View, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { Switch, NotifyCadence, type NotifyDelivery, makeStyles } from 'gandini';
import { Globe } from 'lucide-react-native';
import { Text } from '../../theme/Text';
import SummaryModal, { type SummaryOrigin } from '../ui/SummaryModal';
import { locationPill } from '../ui/LocationFilterRow';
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
 * "Be notified of new finds": the switch and how often — each find
 * right away, or a daily digest at an hour the member picks (gandini's
 * NotifyCadence). A push when a new
 * marketplace find lands there (horacio's helpers/findAlertNotify). The
 * switch is the "New marketplace finds" row in notification settings, so
 * either place changes both.
 *
 * Where isn't asked here: alerts follow the Finds screen's location filter
 * (saved as `area` when it changes — FindsScreen), and this says which.
 * Near me is measured from the zip on the member's profile — the phone's
 * position isn't known when a find comes in — so without one it says so.
 */
export default function FindAlertsModal({ visible, origin, onClose }: {
  visible: boolean;
  origin?: SummaryOrigin | null;
  onClose: () => void;
}) {
  const styles = useStyles();
  const colors = useColors();
  const brand = useBrandColor();
  const { data } = useGetFindAlertsQuery();
  const [save, { isLoading }] = useUpdateFindAlertsMutation();
  const [enabled, setEnabled] = useState(false);
  const [delivery, setDelivery] = useState<NotifyDelivery>('instant');
  const [hour, setHour] = useState(8);
  const [error, setError] = useState<string | null>(null);

  // Each opening starts from what's saved.
  useEffect(() => {
    if (!visible) return;
    setEnabled(!!data?.enabled);
    setDelivery(data?.delivery === 'digest' ? 'digest' : 'instant');
    setHour(data?.digest_hour ?? 8);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const send = async () => {
    setError(null);
    try {
      // The phone's zone, so the digest's hour is the member's own.
      const time_zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      await save({ enabled, delivery, digest_hour: hour, ...(time_zone ? { time_zone } : null) }).unwrap();
      onClose();
    } catch (err: any) {
      setError(err?.data?.error ?? 'Couldn’t save that. Please try again.');
    }
  };

  const area = data?.area ?? 'all';
  const noZip = enabled && isNear(area) && data?.has_location === false;

  return (
    <SummaryModal visible={visible} onClose={onClose} origin={origin}>
      <View style={styles.body}>
        <Text style={[styles.title, { color: colors.fg }]}>New finds</Text>

        <Switch
          label="Be notified of new finds"
          value={enabled}
          onChange={setEnabled}
          accent={brand}
        />

        {enabled ? (
          <>
            <View style={styles.where}>
              <Globe size={16} color={colors.grey} strokeWidth={2.2} />
              <Text style={[styles.whereText, { color: colors.grey }]}>
                {area === 'all'
                  ? 'For new finds anywhere — your Finds filter is set to all.'
                  : `For new finds in your Finds filter: ${findAlertArea(area)}. Change the filter to change this.`}
              </Text>
            </View>
            {noZip ? (
              <Text style={[styles.hint, { color: colors.grey }]}>
                Near me uses the zip on your profile, and there isn’t one yet — add it in Settings, or pick a state in the filter.
              </Text>
            ) : null}
            <NotifyCadence
              delivery={delivery}
              hour={hour}
              onDelivery={setDelivery}
              onHour={setHour}
              instantDescription="A notification for each new find."
              digestDescription="One notification a day with everything new."
              accent={brand}
            />
          </>
        ) : null}

        <Text style={[styles.hint, { color: colors.grey }]}>
          Also in Settings › Notifications, as “New marketplace finds”.
        </Text>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        <View style={styles.buttons}>
          <TouchableOpacity style={[styles.button, styles.cancel]} onPress={onClose} activeOpacity={0.85} accessibilityRole="button">
            <Text style={[styles.buttonText, styles.cancelText]}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.button, styles.submit, isLoading && styles.disabled]}
            onPress={send}
            disabled={isLoading}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            {isLoading ? <ActivityIndicator color={styles.buttonText.color} /> : <Text style={styles.buttonText}>Save</Text>}
          </TouchableOpacity>
        </View>
      </View>
    </SummaryModal>
  );
}

/** Cancel quiet on the theme's line grey; the main button in ink, lettered in its opposite. */
const useStyles = makeStyles((p) => StyleSheet.create({
  // The top padding clears SummaryModal's floating close button.
  body:    { padding: 20, paddingTop: 22, gap: 12 },
  title:   { fontSize: 20, fontFamily: FONT_INTER.bold, letterSpacing: -0.3, paddingRight: 36 },
  // Where alerts listen: the Finds filter, said in a line.
  where:   { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  whereText: { flex: 1, fontSize: 13, lineHeight: 18 },
  hint:    { fontSize: 12, lineHeight: 17 },
  error:   { fontSize: 13, color: palette.red },
  buttons: { flexDirection: 'row', gap: 10 },
  button:  { flex: 1, minHeight: 48, borderRadius: COMMON_RADIUS, alignItems: 'center', justifyContent: 'center' },
  cancel:  { backgroundColor: p.line },
  cancelText: { color: p.ink },
  submit:  { backgroundColor: p.ink },
  disabled: { opacity: 0.5 },
  buttonText: { fontSize: 15, fontFamily: FONT_INTER.semibold, color: p.name === 'dark' ? COLOR_BLACK : COLOR_WHITE },
}));
