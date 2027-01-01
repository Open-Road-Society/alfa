import React, { useState } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { Tabs, TextField } from 'gandini';
import SummaryModal, { type SummaryOrigin } from '../ui/SummaryModal';
import MemberRow from './MemberRow';
import { useStackedUserSummary } from './useStackedUserSummary';
import { useGetUserFollowersQuery, useGetUserFollowingQuery } from '../../api/apiService';
import { useColors } from '../../hooks/useColors';
import PanelEmpty from '../ui/PanelEmpty';
import type { User } from '../../types/api';

export type FollowsTab = 'followers' | 'following';

/**
 * Who follows a member and whom they follow, a main tab each — opened from
 * the people icon on the profile's action rail. Replaces the two pills that
 * used to sit under the map: who follows whom is a fact about the person,
 * a tap away, not two buttons on the page. Dressed like the post's
 * likes/comments summary (PostReactionsSummaryModal).
 *
 * A row opens that person's summary over this one, so you can look through
 * the list without leaving the profile you came from.
 */
export default function FollowsSummaryModal({ userId, tab: openOn, origin, onClose }: {
  userId: string | undefined;
  /** The tab to open on; null closes the panel. */
  tab: FollowsTab | null;
  origin?: SummaryOrigin | null;
  onClose: () => void;
}) {
  const colors = useColors();
  const visible = openOn != null;
  const [tab, setTab] = useState<FollowsTab>(openOn ?? 'followers');
  const [search, setSearch] = useState('');
  // Each open lands on the tab it was opened on, with the search cleared — set
  // while rendering, not after, so the first frame isn't the last open's.
  const [lastOpenOn, setLastOpenOn] = useState(openOn);
  if (openOn !== lastOpenOn) {
    setLastOpenOn(openOn);
    if (openOn) { setTab(openOn); setSearch(''); }
  }

  const skip = !visible || !userId;
  const followers = useGetUserFollowersQuery({ userId: userId ?? '', limit: 50 }, { skip });
  const following = useGetUserFollowingQuery({ userId: userId ?? '', limit: 50 }, { skip });
  const { openUser, stacked } = useStackedUserSummary(visible);

  const tabs = [
    { key: 'followers', label: 'Followers', count: followers.data?.total },
    { key: 'following', label: 'Following', count: following.data?.total },
  ];

  const current = tab === 'followers' ? followers : following;
  const q = search.trim().toLowerCase();
  const all: User[] = current.data?.entries ?? [];
  const rows = q ? all.filter((u) => (u.username ?? '').toLowerCase().includes(q)) : all;

  return (
    <SummaryModal
      visible={visible}
      onClose={onClose}
      origin={origin}
      // Tall from the start, so stepping between the tabs doesn't make the
      // panel jump.
      minHeightRatio={0.6}
      stacked={stacked}
    >
      <View style={styles.tabs}>
        <Tabs items={tabs} value={tab} onChange={(k) => setTab(k as FollowsTab)} fill boxed />
      </View>
      <View style={styles.body}>
        {/* Only once there's a list worth searching. */}
        {all.length > 8 ? (
          <View style={styles.search}>
            <TextField
              icon="search"
              value={search}
              onChange={setSearch}
              a11yLabel="Search by username"
              placeholder="Search by username..."
              keyboard="search"
              autoCapitalize="none"
              clearable
            />
          </View>
        ) : null}
        {current.isLoading && !all.length ? (
          <ActivityIndicator color={colors.grey} style={styles.loader} />
        ) : !rows.length ? (
          <PanelEmpty>{q ? 'No users match' : tab === 'followers' ? 'No followers yet' : 'Not following anyone yet'}</PanelEmpty>
        ) : (
          rows.map((u) => (
            <MemberRow key={u.user_id} user={u} compact dense onPress={(o) => openUser(u.user_id, o ?? null)} />
          ))
        )}
      </View>
    </SummaryModal>
  );
}

const styles = StyleSheet.create({
  tabs:   { paddingHorizontal: 16, paddingTop: 16 },
  body:   { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 16 },
  search: { marginBottom: 12 },
  loader: { marginTop: 30 },
});
