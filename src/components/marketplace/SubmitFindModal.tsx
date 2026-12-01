import React, { useEffect, useState } from 'react';
import { View, TouchableOpacity, StyleSheet, ActivityIndicator, Keyboard } from 'react-native';
import { Text } from '../../theme/Text';
import SummaryModal, { type SummaryOrigin } from '../ui/SummaryModal';
import FormInput from '../ui/FormInput';
import { useSubmitMarketplaceFindMutation } from '../../api/apiService';
import { useColors } from '../../hooks/useColors';
import { colors as palette } from '../../constants/colors';
import { COMMON_RADIUS, COLOR_BLACK, COLOR_WHITE } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';

/**
 * "Submit your marketplace find": paste a Facebook Marketplace share link,
 * and it goes into PRO › Finds with you as its finder. The server reads the
 * listing the same way it reads a share-menu find (horacio's
 * POST /api/finds/submit). A listing already in Finds isn't added twice —
 * the form says so instead.
 */
export default function SubmitFindModal({ visible, origin, onClose }: {
  visible: boolean;
  origin?: SummaryOrigin | null;
  onClose: () => void;
}) {
  const colors = useColors();
  const [submit, { isLoading }] = useSubmitMarketplaceFindMutation();
  const [link, setLink] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setLink('');
    setError(null);
    setDone(null);
  }, [visible]);

  const close = () => {
    Keyboard.dismiss();
    onClose();
  };

  const send = async () => {
    const url = link.trim();
    if (!/facebook\.com|fb\.(com|me)/i.test(url)) {
      setError('Paste a Facebook Marketplace link — the one Share › Copy link gives you.');
      return;
    }
    setError(null);
    try {
      const out = await submit({ url }).unwrap();
      Keyboard.dismiss();
      setDone(out.duplicate
        ? out.removed ? 'That one was already shared, and it’s gone from Finds — sold, or no longer on Facebook.' : 'That one’s already in Finds — thanks!'
        : 'Added to Finds — thanks!');
    } catch (err: any) {
      setError(err?.data?.error ?? 'Couldn’t add that one. Please try again.');
    }
  };

  const canSend = link.trim().length > 0 && !isLoading;

  return (
    <SummaryModal visible={visible} onClose={close} origin={origin}>
      <View style={styles.body}>
        <Text style={[styles.title, { color: colors.fg }]}>Submit your marketplace find</Text>
        {done ? (
          <>
            <Text style={[styles.copy, { color: colors.muted }]}>{done}</Text>
            <View style={styles.buttons}>
              <TouchableOpacity style={[styles.button, styles.cancel]} onPress={() => { setDone(null); setLink(''); }} activeOpacity={0.85} accessibilityRole="button">
                <Text style={[styles.buttonText, { color: COLOR_WHITE }]}>Add another</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.button, styles.submit]} onPress={close} activeOpacity={0.85} accessibilityRole="button">
                <Text style={styles.buttonText}>Done</Text>
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <>
            <Text style={[styles.copy, { color: colors.muted }]}>
              On Facebook, tap Share on the listing, then Copy link, and paste it here.
            </Text>
            <FormInput
              style={error ? { borderColor: palette.red } : undefined}
              value={link}
              onChangeText={(t) => { setLink(t); if (error) setError(null); }}
              placeholder="https://www.facebook.com/share/…"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              returnKeyType="done"
              onSubmitEditing={canSend ? send : undefined}
              editable={!isLoading}
              accessibilityLabel="Facebook Marketplace link"
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <View style={styles.buttons}>
              <TouchableOpacity style={[styles.button, styles.cancel]} onPress={close} activeOpacity={0.85} accessibilityRole="button">
                <Text style={[styles.buttonText, { color: COLOR_WHITE }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.button, styles.submit, !canSend && styles.disabled]}
                onPress={send}
                disabled={!canSend}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                {isLoading ? <ActivityIndicator color={COLOR_BLACK} /> : <Text style={styles.buttonText}>Submit</Text>}
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>
    </SummaryModal>
  );
}

const styles = StyleSheet.create({
  // The top padding clears SummaryModal's floating close button.
  body:    { padding: 20, paddingTop: 22, gap: 12 },
  title:   { fontSize: 20, fontFamily: FONT_INTER.bold, letterSpacing: -0.3, paddingRight: 36 },
  copy:    { fontSize: 14, lineHeight: 20 },
  error:   { fontSize: 13, color: palette.red, marginTop: -4 },
  buttons: { flexDirection: 'row', gap: 10 },
  button:  { flex: 1, minHeight: 48, borderRadius: COMMON_RADIUS, alignItems: 'center', justifyContent: 'center' },
  cancel:  { backgroundColor: '#2E2E2E' },
  submit:  { backgroundColor: COLOR_WHITE },
  disabled: { opacity: 0.5 },
  buttonText: { fontSize: 15, fontFamily: FONT_INTER.semibold, color: COLOR_BLACK },
});
