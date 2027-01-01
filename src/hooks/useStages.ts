import { useEffect, useState } from 'react';

/**
 * Counts up from 0 to `total`, a step a frame or so, once `ready` — for a
 * long page to draw its top first and the rest piece by piece, rather than
 * holding the screen until every row of it is built.
 */
export function useStages(total: number, ready: boolean): number {
  const [stage, setStage] = useState(0);
  useEffect(() => {
    if (!ready || stage >= total) return undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // After the frame that shows the last piece, so each is seen as it's done.
    const frame = requestAnimationFrame(() => { timer = setTimeout(() => setStage((n) => n + 1), 0); });
    return () => { cancelAnimationFrame(frame); if (timer) clearTimeout(timer); };
  }, [stage, total, ready]);
  return stage;
}
