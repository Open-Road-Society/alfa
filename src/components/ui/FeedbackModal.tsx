import React, { useEffect, useState } from 'react';
import { View, TouchableOpacity, StyleSheet, ActivityIndicator, Keyboard, Platform } from 'react-native';
import { Text } from '../../theme/Text';
import SummaryModal, { type SummaryOrigin } from './SummaryModal';
import FormInput from './FormInput';
import { useSendFeedbackMutation } from '../../api/apiService';
import { useColors } from '../../hooks/useColors';
import { colors as palette } from '../../constants/colors';
import { APP_VERSION } from '../../utils/appVersion';
import { COMMON_RADIUS, COLOR_BLACK, COLOR_WHITE } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts';

/**
 * "Submit bugs & feature requests", from the menu: one text box, Cancel and
 * Submit. The server emails it to the team (FEEDBACK_EMAIL on horacio), with
 * who sent it and the app version, so all the member writes is the thing
 * itself. Closes on a send, with a thank-you in its place for a moment.
 */
export default function FeedbackModal({ visible, origin, onClose }: {
  visible: boolean;
  origin?: SummaryOrigin | null;
  onClose: () => void;
}) {
  const colors = useColors();
  const [send, { isLoading }] = useSendFeedbackMutation();
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  // Each opening starts on an empty form.
  useEffect(() => {
    if (!visible) return;
    setMessage('');
    setError(null);
    setSent(false);
  }, [visible]);

  const close = () => {
    Keyboard.dismiss();
    onClose();
  };

  const submit = async () => {
    const text = message.trim();
    if (!text) return;
    setError(null);
    try {
      await send({ message: text, app: 'alfa', version: APP_VERSION, platform: Platform.OS }).unwrap();
      Keyboard.dismiss();
      setSent(true);
      setTimeout(onClose, 1400);
    } catch (err: any) {
      setError(err?.data?.error ?? "We couldn't send that. Please try again.");
    }
  };

  const canSend = message.trim().length > 0 && !isLoading;

  return (
    <SummaryModal visible={visible} onClose={close} origin={origin}>
      <View style={styles.body}>
        {sent ? (
          <>
            <Text style={[styles.title, { color: colors.fg }]}>Thanks!</Text>
            <Text style={[styles.copy, { color: colors.muted }]}>Got it — we read every one.</Text>
          </>
        ) : (
          <>
            <Text style={[styles.title, { color: colors.fg }]}>Bugs & feature requests</Text>
            <FormInput
              multiline
              style={[styles.input, error && { borderColor: palette.red }]}
              value={message}
              onChangeText={(t) => { setMessage(t); if (error) setError(null); }}
              placeholder="What went wrong, or what would you like to see?"
              textAlignVertical="top"
              editable={!isLoading}
              maxLength={5000}
              autoFocus
              accessibilityLabel="Bug report or feature request"
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <View style={styles.buttons}>
              <TouchableOpacity
                style={[styles.button, styles.cancel]}
                onPress={close}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                <Text style={[styles.buttonText, { color: COLOR_WHITE }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.button, styles.submit, !canSend && styles.disabled]}
                onPress={submit}
                disabled={!canSend}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                {isLoading
                  ? <ActivityIndicator color={COLOR_BLACK} />
                  : <Text style={styles.buttonText}>Submit</Text>}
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
  input:   { minHeight: 140, maxHeight: 260 },
  error:   { fontSize: 13, color: palette.red, marginTop: -4 },
  buttons: { flexDirection: 'row', gap: 10 },
  button:  {
    flex: 1, minHeight: 48, borderRadius: COMMON_RADIUS,
    alignItems: 'center', justifyContent: 'center',
  },
  cancel:  { backgroundColor: '#2E2E2E' },
  submit:  { backgroundColor: COLOR_WHITE },
  disabled: { opacity: 0.5 },
  buttonText: { fontSize: 15, fontFamily: FONT_INTER.semibold, color: COLOR_BLACK },
});
