import React, { useEffect, useState } from 'react';
import { View, TouchableOpacity, StyleSheet, ActivityIndicator, Keyboard } from 'react-native';
import { Text } from '../../theme/Text';
import SummaryModal, { type SummaryOrigin } from '../ui/SummaryModal';
import { TextField, makeStyles } from 'gandini';
import { useSubmitMarketplaceFindMutation } from '../../api/apiService';
import { useColors } from '../../hooks/useColors';
import { COMMON_RADIUS, COLOR_BLACK, COLOR_WHITE } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';

/**
 * "Submit your marketplace find": paste a Facebook Marketplace or Craigslist link,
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
  const styles = useStyles();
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
    if (!/facebook\.com|fb\.(com|me)|craigslist\.org/i.test(url)) {
      setError('Paste a Facebook Marketplace or Craigslist link — the one Share › Copy link gives you.');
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
                <Text style={[styles.buttonText, styles.cancelText]}>Add another</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.button, styles.submit]} onPress={close} activeOpacity={0.85} accessibilityRole="button">
                <Text style={styles.buttonText}>Done</Text>
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <>
            <Text style={[styles.copy, { color: colors.muted }]}>
              On Facebook Marketplace or Craigslist, tap Share on the listing, then Copy link, and paste it here.
            </Text>
            <TextField
              value={link}
              onChange={(t) => { setLink(t); if (error) setError(null); }}
              placeholder="Facebook or Craigslist link"
              autoCapitalize="none"
              autoCorrect={false}
              keyboard="url"
              returnKey="done"
              onSubmit={canSend ? send : undefined}
              disabled={isLoading}
              error={error}
            />
            <View style={styles.buttons}>
              <TouchableOpacity style={[styles.button, styles.cancel]} onPress={close} activeOpacity={0.85} accessibilityRole="button">
                <Text style={[styles.buttonText, styles.cancelText]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.button, styles.submit, !canSend && styles.disabled]}
                onPress={send}
                disabled={!canSend}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                {isLoading ? <ActivityIndicator color={styles.buttonText.color} /> : <Text style={styles.buttonText}>Submit</Text>}
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>
    </SummaryModal>
  );
}

/** Cancel quiet on the theme's line grey; the main button in ink, lettered in its opposite. */
const useStyles = makeStyles((p) => StyleSheet.create({
  // The top padding clears SummaryModal's floating close button.
  body:    { padding: 20, paddingTop: 22, gap: 12 },
  title:   { fontSize: 20, fontFamily: FONT_INTER.bold, letterSpacing: -0.3, paddingRight: 36 },
  copy:    { fontSize: 14, lineHeight: 20 },
  buttons: { flexDirection: 'row', gap: 10 },
  button:  { flex: 1, minHeight: 48, borderRadius: COMMON_RADIUS, alignItems: 'center', justifyContent: 'center' },
  cancel:  { backgroundColor: p.line },
  cancelText: { color: p.ink },
  submit:  { backgroundColor: p.ink },
  disabled: { opacity: 0.5 },
  buttonText: { fontSize: 15, fontFamily: FONT_INTER.semibold, color: p.name === 'dark' ? COLOR_BLACK : COLOR_WHITE },
}));
