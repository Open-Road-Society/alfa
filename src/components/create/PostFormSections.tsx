import React from 'react';
import { View } from 'react-native';
import { TagPicker } from 'gandini';
import PostOptionalFields, { type OptionalFieldValues } from '../social/PostOptionalFields';
import type { TagItem } from '../social/PostTagPicker';
import { useIsPro } from '../../hooks/useBrandColor';
import { usePostPickSections } from './usePostPickSections';
import type { PostPlace } from '../../types/api';

/**
 * The lower half of a post's form — Optional Details, then gandini's
 * TagPicker: the tags, Location and Post To. Shared by the new-post form and
 * the Edit Post sheet, so the two are laid out the same and filled from the
 * same state shape. The data behind the picker is usePostPickSections.
 *
 * `inset` is the side padding of the form this sits in; the sections reach
 * out past it to the screen's edges.
 */
export default function PostFormSections({
  inset = 0,
  optional, onOptionalChange, showOptional = true, showPrice = false,
  ...picks
}: {
  inset?: number;
  optional: OptionalFieldValues;
  onOptionalChange: (patch: Partial<OptionalFieldValues>) => void;
  showOptional?: boolean;
  showPrice?: boolean;
  users: TagItem[];
  cars: TagItem[];
  events: TagItem[];
  onToggleTag: (tag: TagItem) => void;
  place: PostPlace | null;
  onPlaceChange: (place: PostPlace | null) => void;
  isPublic: boolean;
  onTogglePublic: () => void;
  groups: any[];
  selectedGroupIds: string[];
  onToggleGroup: (id: string) => void;
}) {
  const pro = useIsPro();
  const sections = usePostPickSections(picks);
  return (
    <View style={inset ? { marginHorizontal: -inset } : null}>
      {showOptional && (
        <View style={inset > 12 ? { marginHorizontal: inset - 12 } : null}>
          <PostOptionalFields values={optional} onChange={onOptionalChange} showPrice={showPrice} />
        </View>
      )}
      <View style={{ marginTop: 12 }}>
        <TagPicker sections={sections} pro={pro} />
      </View>
    </View>
  );
}
