import { useCallback } from 'react';
import { Keyboard } from 'react-native';

/**
 * For a conversation's reply bar: tapping into it brings the newest message
 * into view — straight away, and once more when the keyboard has finished
 * rising, since the list's own size often doesn't change (a thread at a set
 * height in a panel) and so nothing else would move it.
 *
 * `toEnd` scrolls whatever has to move: the list, and the panel around it.
 * Pass the result to the Composer's `onOpenChange`.
 */
export function useScrollToNewestOnType(toEnd: () => void) {
  return useCallback((isOpen: boolean) => {
    if (!isOpen) return;
    toEnd();
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      sub.remove();
      toEnd();
    });
    // Not every focus raises the keyboard — it may already be up.
    setTimeout(() => sub.remove(), 1500);
  }, [toEnd]);
}
