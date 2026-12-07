import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { useLayout } from 'gandini';

type Scrollable = { scrollToOffset: (p: { offset: number; animated?: boolean }) => void };

/**
 * A full-width pager's page width, measured from the pager itself — so pages
 * stay right through rotation, split view and window resizing, and inside a
 * container narrower than the screen. Until it's measured it's the window's
 * width, as before on a phone.
 *
 * Given the list and the page it's on, it puts the list back on that page
 * when the width changes — otherwise the old offset lands between pages.
 *
 *   const pager = usePagerWidth({ ref: listRef, index });
 *   <FlatList ref={listRef} horizontal pagingEnabled onLayout={pager.onLayout}
 *     onMomentumScrollEnd={(e) => setIndex(pager.pageOf(e))} ... />
 */
export function usePagerWidth(keep?: { ref: RefObject<Scrollable | null>; index: number }) {
  const { width: windowWidth } = useLayout();
  const [measured, setMeasured] = useState<number | null>(null);
  const width = measured ?? windowWidth;

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0) setMeasured(w);
  }, []);

  /** The page a scroll came to rest on. */
  const pageOf = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => Math.round(e.nativeEvent.contentOffset.x / width),
    [width],
  );

  const keepRef = useRef(keep);
  keepRef.current = keep;
  const lastWidth = useRef(width);
  useEffect(() => {
    if (lastWidth.current === width) return;
    lastWidth.current = width;
    const k = keepRef.current;
    k?.ref.current?.scrollToOffset({ offset: k.index * width, animated: false });
  }, [width]);

  return { width, onLayout, pageOf };
}
