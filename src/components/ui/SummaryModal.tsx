import React from 'react';
import BaseSummaryModal from '../SummaryModal';
import { hexAlpha, usePalette } from 'gandini';
import { MODAL_SCRIM } from '../../constants/config';

/** The notifications panel's blur strength (NotificationsBell), so the two match. */
const SUMMARY_BLUR = 30;

/**
 * The summary panel (components/SummaryModal), shared with the photography
 * map. Wrapped here so it sits over black at 90% (MODAL_SCRIM — darker than
 * the panes' grey wash), blurred behind on iOS as the header's notifications
 * panel is. Its ground and 1px edge are the post card's (gandini's postCard and
 * postLine), and the close button's too. On the light theme
 * the wash is light grey — the theme's sunk step at 90% — not black.
 */
export default function SummaryModal(props: React.ComponentProps<typeof BaseSummaryModal>) {
  const p = usePalette();
  const scrim = p.name === 'light' ? hexAlpha(p.sunk, 0.9) : MODAL_SCRIM;
  return <BaseSummaryModal scrimColor={scrim} blurIntensity={SUMMARY_BLUR} closeColor={p.postCard} closeEdge={p.postLine} surfaceColor={p.postCard} {...props} />;
}
export * from '../SummaryModal';
