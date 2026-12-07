import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import SharedModal, { PANE_GUTTER } from '../ui/SharedModal';
import { TextField } from 'gandini';
import Button from '../ui/Button';

/**
 * Names a type of your own can't take: the built-in keys and labels, and the
 * app's internal types (postTaxonomyController refuses the same list).
 */
export const RESERVED_TYPE_NAMES = ['general', 'record', 'spot', 'listing', 'want', 'spot_result', 'story', 'update', 'note', 'post', 'car record', 'spotted', 'want ad'];

/** As the server allows (postTaxonomyController): 24 characters, letters, numbers and a little punctuation. */
export const CUSTOM_LABEL_MAX = 24;
const LABEL = /^[\p{L}\p{N}][\p{L}\p{N} &'\-\/+!]*$/u;

/** Trimmed, single-spaced, first letter capitalised — as the server stores it. */
export const cleanLabel = (raw: string) => {
  const s = raw.trim().replace(/\s+/g, ' ');
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
};

/**
 * Names a type or category of your own — adding one, or renaming or deleting
 * one you made. Used by the new-post form and the garage car form.
 *
 * `taken` is every name already in the row, built-in or yours; a new name
 * can't repeat one (ignoring case). `onDelete` adds a Delete button.
 */
export default function CustomLabelSheet({ visible, title, placeholder, note, initial = '', taken, onSave, onDelete, onClose }: {
  visible: boolean;
  /** Under the field while there's no error. */
  note?: string;
  title: string;
  placeholder: string;
  initial?: string;
  taken: string[];
  onSave: (label: string) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const [text, setText] = useState(initial);
  useEffect(() => { if (visible) setText(initial); }, [visible, initial]);

  const label = cleanLabel(text);
  const takenSet = new Set(taken.map((t) => t.toLowerCase()).filter((t) => t !== initial.toLowerCase()));
  const error = !label ? null
    : !LABEL.test(label) ? 'Letters, numbers, spaces and & \' - / + ! only.'
    : takenSet.has(label.toLowerCase()) ? 'There\'s already one called that.'
    : null;
  const canSave = !!label && !error && label !== initial;

  return (
    <SharedModal visible={visible} onClose={onClose} title={title}>
      <View style={styles.body}>
        <TextField
          value={text}
          onChange={setText}
          placeholder={placeholder}
          maxLength={CUSTOM_LABEL_MAX}
          autoFocus
          autoCapitalize="words"
          returnKey="done"
          onSubmit={() => { if (canSave) onSave(label); }}
          error={error}
          hint={`${label.length}/${CUSTOM_LABEL_MAX}${note ? ` · ${note}` : ''}`}
        />
        <Button label="Save" onPress={() => onSave(label)} disabled={!canSave} size="full" />
        {onDelete ? <Button label="Delete" onPress={onDelete} variant="destructive" size="full" /> : null}
      </View>
    </SharedModal>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: PANE_GUTTER, paddingTop: 4, paddingBottom: 16, gap: 10 },
});
