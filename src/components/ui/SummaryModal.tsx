import React from 'react';
import BaseSummaryModal from '../SummaryModal';
import { SUMMARY_MODAL_BG, MODAL_SCRIM } from '../../constants/config';

/** The notifications panel's blur strength (NotificationsBell), so the two match. */
const SUMMARY_BLUR = 30;
/** The close button's fill: black at 20%, light over the blurred backdrop. */
const SUMMARY_CLOSE_BG = 'rgba(0,0,0,0.2)';

/**
 * The summary panel (components/SummaryModal), shared with the photography
 * map. Wrapped here so it sits over black at 90% (MODAL_SCRIM — darker than
 * the panes' grey wash), blurred behind on iOS as the header's notifications
 * panel is. Its ground is a grey a touch lighter than the page (SUMMARY_MODAL_BG).
 */
export default function SummaryModal(props: React.ComponentProps<typeof BaseSummaryModal>) {
  return <BaseSummaryModal scrimColor={MODAL_SCRIM} blurIntensity={SUMMARY_BLUR} closeColor={SUMMARY_CLOSE_BG} surfaceColor={SUMMARY_MODAL_BG} {...props} />;
}
export * from '../SummaryModal';
