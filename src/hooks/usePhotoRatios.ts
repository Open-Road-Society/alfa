import { useEffect, useState } from 'react';
import { Image as RNImage } from 'react-native';
import { setCapped } from '../utils/cappedMap';

/** Each photo's width over height, once read — so a list coming back doesn't start from the guess again. */
const SEEN = new Map<string, number>();

/**
 * The width-over-height of each photo in `uris`, as each one is read (null
 * for a photo with no URL, or one still being read, or one that failed).
 * Answers come in one at a time, so a row can lay out at a guess and settle
 * card by card rather than waiting on the slowest picture.
 */
export function usePhotoRatios(uris: (string | null | undefined)[]): (number | null)[] {
  const key = uris.join('|');
  const read = () => uris.map((u) => (u ? SEEN.get(u) ?? null : null));
  const [ratios, setRatios] = useState<(number | null)[]>(read);

  useEffect(() => {
    let live = true;
    setRatios(read());
    uris.forEach((u) => {
      if (!u || SEEN.has(u)) return;
      RNImage.getSize(
        u,
        (w, h) => {
          if (!(w > 0 && h > 0)) return;
          setCapped(SEEN, u, w / h);
          if (live) setRatios(read());
        },
        () => {},
      );
    });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return ratios;
}
