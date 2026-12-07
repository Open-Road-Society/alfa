import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import EmptyState from '../ui/EmptyState';
import GroupThread from '../groups/GroupThread';
import { SearchBar } from 'gandini';
import { stripHtml } from '../../utils/text';
import GroupItemDetailModal from '../groups/GroupItemDetailModal';
import GroupCreateSheet from '../groups/GroupCreateSheet';
import { useGetModelDiscussionQuery, useGetModelResourcesQuery } from '../../api/apiService';
import { useAppSelector } from '../../store/store';
import { useColors } from '../../hooks/useColors';
import { DISCUSSION_CATEGORIES, RESOURCE_CATEGORIES } from '../../constants/groupCategories';
import { carScopeKey } from '../../utils/carScope';
import { COLOR_BLACK, COLOR_WHITE } from '../../constants/config';
import { GUTTER } from '../../constants/config';
import { Lanes } from '../ui/Lanes';
import { useGridColumns } from '../../hooks/useGridColumns';

const PAGE_GUTTER = GUTTER + 8;
/** Between a tablet's columns — the home feed's. */
const TABLET_GAP = 16;

type Kind = 'discussion' | 'resource';

/**
 * A car model's discussion or resources — a group's sections, on the model's
 * page, and open to anyone: no membership to start a thread or share a link.
 *
 * The rows open the same detail a group item does (votes, comments, the
 * author's edit and delete), and "New" opens the same form, pointed at the
 * model instead of a group.
 */
export default function ModelPostsSection({ kind, make, model }: {
  kind: Kind;
  make: string;
  model: string;
}) {
  const colors = useColors();
  const signedIn = !!useAppSelector((s) => s.auth.userInfo);
  const [open, setOpen] = useState<any | null>(null);
  const [creating, setCreating] = useState(false);
  // A phone's one list; a tablet's 3 across upright, 4 on its side.
  const cols = useGridColumns(1);

  const discussion = useGetModelDiscussionQuery({ make, model }, { skip: kind !== 'discussion' });
  const resources = useGetModelResourcesQuery({ make, model }, { skip: kind !== 'resource' });
  const { data, isLoading } = kind === 'discussion' ? discussion : resources;
  const all = data?.entries ?? [];
  // The search runs over what's loaded — a model's threads are one list.
  const [query, setQuery] = useState('');
  // Discussion and Resources share this one section on the page — a new tab, a new search.
  useEffect(() => { setQuery(''); }, [kind]);
  const term = query.trim().toLowerCase();
  const items = term
    ? all.filter((it: any) => `${it.title ?? ''} ${stripHtml(it.body ?? '')}`.toLowerCase().includes(term))
    : all;

  const categories = kind === 'discussion' ? DISCUSSION_CATEGORIES : RESOURCE_CATEGORIES;
  const labelFor = (key?: string) => categories.find((c) => c.key === key)?.label ?? 'General';
  const noun = kind === 'discussion' ? 'discussion' : 'resource';
  const threads = items.map((item: any) => (
    <GroupThread
      key={item.internal_id}
      kind={kind}
      item={item}
      badge={{ label: labelFor(item.category), bg: COLOR_BLACK, fg: COLOR_WHITE }}
      onPress={() => setOpen(item)}
    />
  ));

  return (
    <View style={styles.wrap}>
      {/* gandini's SearchBar, as a group's discussion and resources have it:
          the search filling the row, "+ New" at its right. */}
      <SearchBar
        value={query}
        onChange={setQuery}
        placeholder={kind === 'discussion' ? 'Search discussions…' : 'Search resources…'}
        onNew={signedIn ? () => setCreating(true) : undefined}
      />

      {isLoading ? (
        <ActivityIndicator color={colors.primaryAlt} style={{ marginTop: 24 }} />
      ) : items.length === 0 && term ? (
        <EmptyState title={`No ${noun}s match`} message="Try a different word." />
      ) : items.length === 0 ? (
        <EmptyState
          title={`No ${noun}s yet`}
          message={kind === 'discussion'
            ? `Ask a question or start a thread about the ${make} ${model}.`
            : `Share a guide, a part source or a shop for the ${make} ${model}.`}
        />
      ) : (
        // gandini's ThreadRow: its category over the title, a thumbnail when
        // it has a picture, and the like / comment rail. On a tablet, dealt
        // into columns — a thread's height is its text's, so lanes rather
        // than rows leave no holes beside the short ones.
        cols > 1 ? <Lanes count={cols} gap={TABLET_GAP}>{threads}</Lanes> : threads
      )}

      <GroupItemDetailModal
        item={open}
        kind={open ? kind : null}
        categoryLabel={open ? labelFor(open.category) : null}
        categories={categories}
        groupTitle={`${make} ${model}`}
        visible={!!open}
        onClose={() => setOpen(null)}
      />
      <GroupCreateSheet
        kind={kind === 'discussion' ? 'discussion' : 'resources'}
        groupId={carScopeKey(make, model)}
        scope={{ make, model }}
        groupTitle={`${make} ${model}`}
        categories={categories}
        visible={creating}
        onClose={() => setCreating(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: PAGE_GUTTER, paddingTop: 4, gap: 10 },
});
