import React from 'react';
import { TouchableOpacity, StyleSheet } from 'react-native';
import { Bookmark } from 'lucide-react-native';
import { useGetLoggedInUserQuery, useToggleModelBookmarkMutation } from '../../api/apiService';
import { useBrandColor } from '../../hooks/useBrandColor';
import { usePalette } from 'gandini';
import { COLOR_BLACK } from '../../constants/config';

/**
 * Bookmark this model — a round button; filled once it's saved. Bookmarked
 * models are the Cars tab of the header's Bookmarks (BookmarksPanel), each straight back here.
 */
export default function ModelBookmarkButton({ make, model, modelHandle, generation, generationHandle, standalone, large }: {
  /** The page's own: a large bookmark beside the name, as the make's page has (MakeBookmarkButton). */
  large?: boolean;
  make: string;
  model: string;
  modelHandle: string;
  /** On a generation's page, the bookmark is that generation's. */
  generation?: string;
  generationHandle?: string;
  standalone?: boolean;
}) {
  const brand = useBrandColor();
  const p = usePalette();
  const { data: me } = useGetLoggedInUserQuery();
  const [toggle] = useToggleModelBookmarkMutation();
  if (!me) return null;

  const genHandle = generation ? (generationHandle ?? null) : null;
  const saved = (me.modelBookmarks ?? []).some(
    (b) => b.model_handle === modelHandle
      && b.make.toLowerCase() === make.toLowerCase()
      && (b.generation_handle || null) === genHandle,
  );
  const label = generation ? (standalone ? `${make} ${generation}` : `${make} ${model} ${generation}`) : `${make} ${model}`;

  const onPress = () => toggle({
    make, model, model_handle: modelHandle,
    ...(generation ? { generation, generation_handle: genHandle, standalone: !!standalone } : {}),
  });

  if (large) {
    const color = saved ? brand : p.ink;
    return (
      <TouchableOpacity
        style={styles.large}
        onPress={onPress}
        hitSlop={10}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityState={{ selected: saved }}
        accessibilityLabel={saved ? `Remove ${label} from bookmarks` : `Bookmark ${label}`}
      >
        <Bookmark size={26} color={color} fill={saved ? color : 'transparent'} strokeWidth={2} />
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      style={[styles.btn, saved ? { backgroundColor: brand } : { backgroundColor: p.card }]}
      onPress={() => toggle({
        make, model, model_handle: modelHandle,
        ...(generation ? { generation, generation_handle: genHandle, standalone: !!standalone } : {}),
      })}
      hitSlop={6}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityState={{ selected: saved }}
      accessibilityLabel={saved ? `Remove ${label} from bookmarks` : `Bookmark ${label}`}
    >
      <Bookmark size={17} color={saved ? COLOR_BLACK : p.ink} fill={saved ? COLOR_BLACK : 'transparent'} strokeWidth={2.2} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  large: { paddingHorizontal: 2, paddingVertical: 2 },
});
