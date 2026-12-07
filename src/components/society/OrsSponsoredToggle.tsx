import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Checkbox } from 'gandini';
import { useColors } from '../../hooks/useColors';
import { ORS_EVENT_COLOR } from '../../constants/eventTypes';
import { useAppSelector } from '../../store/store';

/**
 * The "ORS sponsored event" switch on the event form.
 *
 * ORS sponsorship is a designation rather than a claim, so the switch only
 * appears for admins — and renders nothing for anyone else, which is why the
 * account check lives in here instead of at each call site. horacio enforces
 * the same rule, so hiding it is presentation only.
 */
export default function OrsSponsoredToggle({
  value, onChange,
}: {
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const colors = useColors();
  const { userInfo } = useAppSelector((s) => s.auth);

  if (userInfo?.accountType !== 'admin') return null;

  return (
    <View style={[styles.row, { borderColor: colors.inputBorder, backgroundColor: colors.card }]}>
      <Checkbox
        checked={value}
        onChange={onChange}
        label="ORS sponsored event"
        description="Adds the ORS Event badge to the card and a banner on the event."
        accent={ORS_EVENT_COLOR}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { borderWidth: 1, borderRadius: 10, padding: 14, marginTop: 16 },
});
