import React from 'react';
import { TouchableOpacity, StyleSheet } from 'react-native';
import { Bookmark } from 'lucide-react-native';
import { useGetLoggedInUserQuery, useToggleMakeBookmarkMutation } from '../../api/apiService';
import { useBrandColor } from '../../hooks/useBrandColor';
import { usePalette } from 'gandini';

/**
 * Bookmark this make — a large bookmark beside the make's name, filled in
 * the member's colour once it's saved. Bookmarked makes are listed with the
 * models in the header's Bookmarks (BookmarksPanel), each straight back here.
 */
export default function MakeBookmarkButton({ make, size = 26 }: { make: string; size?: number }) {
  const brand = useBrandColor();
  const p = usePalette();
  const { data: me } = useGetLoggedInUserQuery();
  const [toggle] = useToggleMakeBookmarkMutation();
  if (!me) return null;

  const saved = (me.makeBookmarks ?? []).some((b) => b.make.toLowerCase() === make.toLowerCase());
  const color = saved ? brand : p.ink;

  return (
    <TouchableOpacity
      style={styles.btn}
      onPress={() => toggle({ make })}
      hitSlop={10}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityState={{ selected: saved }}
      accessibilityLabel={saved ? `Remove ${make} from bookmarks` : `Bookmark ${make}`}
    >
      <Bookmark size={size} color={color} fill={saved ? color : 'transparent'} strokeWidth={2} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: { paddingHorizontal: 2, paddingVertical: 2 },
});
