import React, { useCallback, useRef } from 'react';
import { PaneScroll } from 'gandini';
import SharedModal, { PANE_GRABBER_H } from '../ui/SharedModal';
import BookmarksPanel from './BookmarksPanel';
import { useGetLoggedInUserQuery } from '../../api/apiService';
import { useAppSelector } from '../../store/store';

/** How many things you've bookmarked — cars, makes and models, and posts: the header's and the menu's count. */
export function useBookmarkCount(): number {
  const isLoggedIn = useAppSelector((s) => s.auth.isLoggedIn);
  const { data: me } = useGetLoggedInUserQuery(undefined, { skip: !isLoggedIn });
  return (me?.modelBookmarks?.length ?? 0) + (me?.makeBookmarks?.length ?? 0)
    + (me?.postBookmarks?.length ?? 0) + (me?.carBookmarks?.length ?? 0);
}

/**
 * Your bookmarks in the slide-up pane — the header's bookmark button and the
 * menu's My Bookmarks both open this: BookmarksPanel's tabs (Cars,
 * Makes/Models, Posts) over the list, most of the screen tall, just the
 * grabber above. A row's page opens once the pane has slid away (`then`
 * runs first, to close a menu behind it).
 */
export default function BookmarksSheet({ visible, onClose, then }: {
  visible: boolean;
  onClose: () => void;
  /** Before a row's page opens — the menu closes itself here. */
  then?: (go: () => void) => void;
}) {
  const after = useRef<(() => void) | null>(null);
  const leave = useCallback((go: () => void) => {
    after.current = go;
    onClose();
  }, [onClose]);
  return (
    <SharedModal
      visible={visible}
      onClose={onClose}
      heightRatio={0.9}
      hideHeader
      headFade={false}
      onDismissed={() => {
        const go = after.current;
        after.current = null;
        if (go) (then ? then(go) : go());
      }}
    >
      {/* gandini's pane body, clear of the floating grabber (PANE_GRABBER_H). */}
      <PaneScroll padTop={PANE_GRABBER_H}>
        <BookmarksPanel leave={leave} />
      </PaneScroll>
    </SharedModal>
  );
}
