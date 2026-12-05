import React from 'react';
import SummaryModal from '../ui/SummaryModal';
import InlineComments from './InlineComments';

interface CommentsSheetProps {
  visible: boolean;
  onClose: () => void;
  postId: string;
  entryType: string;
}

/**
 * Something's comments in a panel — gandini's thread, with the box for writing
 * one pinned to the panel's foot (see InlineComments). The same panel the
 * likes-and-comments one is, without its Likes tab.
 */
export default function CommentsSheet({ postId, entryType, visible, onClose }: CommentsSheetProps) {
  return (
    <SummaryModal visible={visible} onClose={onClose} minHeightRatio={0.6}>
      <InlineComments documentId={postId} entryType={entryType} variant="panel" title="Comments" backgroundColor="transparent" pinComposer />
    </SummaryModal>
  );
}
