import React from 'react';
import { usePalette } from 'gandini';
import {
  View, Modal, Pressable, TouchableOpacity, StyleSheet,
} from 'react-native';
import { Text } from '../../theme/Text';
import { useColors } from '../../hooks/useColors';
import { COMMON_RADIUS } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts'

/**
 * Asked when someone closes a suggestion row: gone for a month, or gone for
 * good?
 *
 * Applies to the one row that was closed. Someone happy to be shown members
 * may still not want cars, and closing both from either ✕ took away the one
 * they were keeping.
 */
interface Props {
  visible: boolean;
  /** The row being closed, as its heading reads — "Suggested Cars". */
  rowTitle: string;
  onClose: () => void;
  onChoose: (mode: 'temporary' | 'permanent') => void;
}

export default function HideSuggestionsDialog({ visible, rowTitle, onClose, onChoose }: Props) {
  const colors = useColors();
  const p = usePalette();

  const choose = (mode: 'temporary' | 'permanent') => {
    onChoose(mode);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.card, { backgroundColor: p.postCard, borderColor: p.postLine }]}>
          <Text style={[styles.heading, { color: colors.fg }]}>Hide {rowTitle}</Text>
          <Text style={[styles.blurb, { color: colors.grey }]}>
            {rowTitle} will stop showing on your feed.
          </Text>

          <TouchableOpacity
            style={[styles.option, { borderColor: colors.borderDark }]}
            onPress={() => choose('temporary')}
            activeOpacity={0.75}
          >
            <Text style={[styles.optionTitle, { color: colors.fg }]}>Hide temporarily</Text>
            <Text style={[styles.optionSub, { color: colors.grey }]}>Gone for a month, then back.</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.option, { borderColor: colors.borderDark }]}
            onPress={() => choose('permanent')}
            activeOpacity={0.75}
          >
            <Text style={[styles.optionTitle, { color: colors.fg }]}>Hide permanently</Text>
            <Text style={[styles.optionSub, { color: colors.grey }]}>Never show this again.</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.cancel} onPress={onClose} activeOpacity={0.7}>
            <Text style={[styles.cancelText, { color: colors.grey }]}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)', padding: 24,
  },
  card:        { width: '100%', maxWidth: 400, borderRadius: COMMON_RADIUS, borderWidth: 1, padding: 18 },
  heading:     { fontSize: 17, fontFamily: FONT_INTER.bold },
  blurb:       { fontSize: 13, lineHeight: 18, marginTop: 6, marginBottom: 16 },
  option:      { borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 10 },
  optionTitle: { fontSize: 15, fontFamily: FONT_INTER.bold },
  optionSub:   { fontSize: 12, marginTop: 3 },
  cancel:      { alignItems: 'center', paddingVertical: 10, marginTop: 2 },
  cancelText:  { fontSize: 15, fontFamily: FONT_INTER.semibold },
});
