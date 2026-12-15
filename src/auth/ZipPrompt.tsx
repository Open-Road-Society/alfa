import React, { useState } from 'react';
import {
  View, StyleSheet, TouchableOpacity, Modal, KeyboardAvoidingView, Platform,
} from 'react-native';
import { Text } from '../theme/Text';
import { TextField, usePalette } from 'gandini';
import { BlurView } from 'expo-blur';
import { useOrsSelector } from '../store/createStore';
import { useUpdateZipMutation } from '../api/orsApi';
import Button from '../components/Button';
import { validateZip, sanitizeZip } from '../utils/zip';
import { FONT_INTER } from '../theme/fonts'
import { withAlpha } from '../theme/colors';

/** An account this young, with no zip, is one Google or Apple just made. */
const NEW_ACCOUNT_MS = 24 * 60 * 60 * 1000;

/**
 * Asks for the zip the registration form would have.
 *
 * Google and Apple sign-ins never pass through that form, so they arrive with
 * no zip — and with no zip there is nothing to measure "near you" from, and the
 * member is filed under no region at all. This fills the gap once, over the app.
 *
 * Driven entirely by the profile's `hasZip`: saving writes the zip, the 'User'
 * tag refetches the profile, and the prompt never renders again. Nothing is
 * remembered on the device, so a member who skips it is asked again next
 * launch, on any device, until there's a zip on file.
 *
 * A brand-new account can't skip — this is the last step of signing up. An
 * older one that simply never had a zip gets "Not now", for this session.
 */
export default function ZipPrompt() {
  const p = usePalette();
  const userInfo = useOrsSelector((s) => s.auth.userInfo);
  const [updateZip, { isLoading }] = useUpdateZipMutation();
  const [zip, setZip] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [saved, setSaved] = useState(false);

  // `false`, not falsy: a server that predates the flag sends nothing, and
  // that must not read as "ask everyone".
  if (!userInfo || userInfo.hasZip !== false || saved || dismissed) return null;

  const created = userInfo.created_at ? new Date(userInfo.created_at).getTime() : 0;
  const isNew = Date.now() - created < NEW_ACCOUNT_MS;

  const save = async () => {
    const problem = validateZip(zip);
    if (problem) { setError(problem); return; }
    try {
      await updateZip({ zip: zip.trim() }).unwrap();
      setSaved(true);
    } catch (e: any) {
      setError(e?.data?.error ?? "Couldn't save your zip code. Try again.");
    }
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => !isNew && setDismissed(true)}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.backdrop}
      >
        <BlurView intensity={40} tint={p.name} style={[styles.card, { backgroundColor: withAlpha(p.sunk, 0.35) }]}>
          <Text style={[styles.title, { color: p.ink }]}>
            {isNew ? 'Add your zip code to finish registering' : 'Add your zip code'}
          </Text>
          <Text style={[styles.body, { color: withAlpha(p.ink, 0.75) }]}>
            This is used to find members, events, and marketplace items near you.
            Your zip code is never shown to anyone.
          </Text>

          <TextField
            label="Zip Code"
            value={zip}
            onChange={(v) => { setZip(sanitizeZip(v)); setError(null); }}
            keyboard="numeric"
            autoComplete="postal-code"
            maxLength={5}
            returnKey="done"
            onSubmit={save}
            autoFocus
            error={error}
          />

          <View style={styles.gap} />
          <Button
            label={isNew ? 'Finish' : 'Save'}
            onPress={save}
            loading={isLoading}
            disabled={zip.length !== 5}
            size="full"
            variant="brand"
          />

          {!isNew && (
            <TouchableOpacity style={styles.later} onPress={() => setDismissed(true)} activeOpacity={0.7}>
              <Text style={[styles.laterLabel, { color: withAlpha(p.ink, 0.7) }]}>Not now</Text>
            </TouchableOpacity>
          )}
        </BlurView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 32,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  card: {
    borderRadius: 24,
    padding: 18,
    overflow: 'hidden',
  },
  title: { fontSize: 18, fontFamily: FONT_INTER.bold, marginBottom: 8 },
  body: { fontSize: 13, lineHeight: 19, marginBottom: 16 },
  gap: { height: 16 },
  later: { alignSelf: 'center', marginTop: 12, paddingVertical: 6, paddingHorizontal: 16 },
  laterLabel: { fontSize: 14, fontFamily: FONT_INTER.semibold },
});
