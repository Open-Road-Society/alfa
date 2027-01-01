import React, { useState } from 'react';
import { Keyboard } from 'react-native';
import { CommentComposer } from 'gandini';
import type { CommentComposerProps } from 'gandini';
import { PhotoSourceSheet } from './Composer';
import type { ComposerPhotos } from '../../hooks/useComposerPhotos';

/**
 * gandini's comment box for a panel whose text and photos are its own state
 * (a post's sheet, a listing's): asks "take or choose" for the camera.
 *
 * The words are kept here too, so a typed letter is in the field's value on
 * the same render — a late one garbles typing on Android (see InlineComments).
 */
export default function CommentBar({ value, onChange, photos, onSend, ...rest }:
  Omit<CommentComposerProps, 'photos' | 'onAddPhoto' | 'onRemovePhoto' | 'onSend'> & {
    photos: ComposerPhotos;
    onSend: () => unknown;
  }) {
  const [text, setText] = useState(value);
  const [seen, setSeen] = useState(value);
  const [picking, setPicking] = useState(false);
  // The panel changed the words itself (cleared after a send, a reply's @name): take those.
  if (value !== seen) {
    setSeen(value);
    setText(value);
  }
  return (
    <>
      <CommentComposer
        {...rest}
        value={text}
        onChange={(next) => { setText(next); onChange(next); }}
        onSend={() => { Keyboard.dismiss(); void onSend(); }}
        sending={rest.sending || photos.preparing}
        photos={photos.photos.map((ph) => ph.uri)}
        onAddPhoto={photos.full ? undefined : () => setPicking(true)}
        onRemovePhoto={photos.remove}
      />
      <PhotoSourceSheet visible={picking} onClose={() => setPicking(false)} onPick={(from) => { void photos.add(from); }} />
    </>
  );
}
