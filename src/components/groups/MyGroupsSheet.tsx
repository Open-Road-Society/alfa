import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { PaneScroll, makeStyles } from 'gandini';
import { ChevronRight, Users } from 'lucide-react-native';
import { Text } from '../../theme/Text';
import { Image } from '../ui/AppImage';
import SharedModal from '../ui/SharedModal';
import EmptyState from '../ui/EmptyState';
import Spinner from '../ui/Spinner';
import { useGetUserGroupsQuery } from '../../api/apiService';
import { useAppSelector } from '../../store/store';
import { firstGalleryUrl } from '../../utils/image';
import { FONT_INTER } from '../../constants/fonts';
import type { Group } from '../../types/api';

/** A row's photo and corners — All Car Tasks' car rows (AllCarTasksSheet). */
const PHOTO_H = 76;
const PHOTO_W = 108;
const ROW_RADIUS = 22;

/**
 * Only the groups you're actually in — the endpoint also returns pending
 * requests and invitations (see GroupsView's userGroups).
 */
export function activeGroups(groups?: Group[] | null): Group[] {
  return (groups ?? []).filter((g) => (g.membership?.status ?? 'active') === 'active');
}

/** How many groups you're in — the menu's My Groups count. Shares the list's query. */
export function useMyGroupsCount(): number {
  const { userInfo } = useAppSelector((s) => s.auth);
  const { data } = useGetUserGroupsQuery(userInfo?.user_id ?? '', { skip: !userInfo?.user_id });
  return activeGroups(data).length;
}

/**
 * One group: its photo flush at the left, its name, and a chevron — the car
 * rows of All Car Tasks. No badges or member count: you're in all of these,
 * and the list is for getting to one.
 */
function GroupRow({ group, onPress }: { group: Group; onPress: () => void }) {
  const styles = useStyles();
  const photo = firstGalleryUrl(group.gallery, 'small') ?? firstGalleryUrl(group.banners, 'small');
  return (
    <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={group.title ?? 'Group'}>
      <View style={styles.photo}>
        {photo
          ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" />
          : <Users size={24} color={styles.glyph.color} />}
      </View>
      <Text style={styles.name} numberOfLines={2}>{group.title ?? 'Group'}</Text>
      <ChevronRight size={18} color={styles.glyph.color} strokeWidth={2.4} />
    </TouchableOpacity>
  );
}

/**
 * "My Groups" — every group you're in, a row each, from the menu. A tap goes
 * straight to the group rather than its summary: you're in it, so "what is
 * this" is already answered (as on Groups › My Groups).
 */
export default function MyGroupsSheet({ visible, onClose, onSelectGroup }: {
  visible: boolean;
  onClose: () => void;
  onSelectGroup: (groupId: string) => void;
}) {
  const { userInfo } = useAppSelector((s) => s.auth);
  const { data, isLoading } = useGetUserGroupsQuery(userInfo?.user_id ?? '', { skip: !userInfo?.user_id });
  const groups = activeGroups(data);

  return (
    <SharedModal visible={visible} onClose={onClose} title="My Groups" headFade={false} heightRatio={0.9}>
      {/* gandini's pane body: scrolls to the screen's foot, clear of the phone's bar. */}
      <PaneScroll gap="sm" padX="md" padTop={12}>
        {isLoading ? (
          <Spinner />
        ) : groups.length === 0 ? (
          <EmptyState title="No groups yet" message="Join a group from Groups to keep it here." />
        ) : (
          groups.map((g) => (
            <GroupRow key={g.internal_id} group={g} onPress={() => onSelectGroup(g.internal_id)} />
          ))
        )}
      </PaneScroll>
    </SharedModal>
  );
}

const useStyles = makeStyles((p) => StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: p.sunk, borderRadius: ROW_RADIUS, overflow: 'hidden',
    paddingRight: 16,
  },
  // Flush with the row at the left; its right-hand corners rounded as the
  // row's are, so the two curves match (All Car Tasks' closed photo).
  photo: {
    width: PHOTO_W, height: PHOTO_H, backgroundColor: p.card,
    alignItems: 'center', justifyContent: 'center',
    borderTopRightRadius: ROW_RADIUS, borderBottomRightRadius: ROW_RADIUS, overflow: 'hidden',
  },
  name: { flex: 1, fontSize: 16, fontFamily: FONT_INTER.bold, color: p.ink },
  glyph: { color: p.inkSoft },
}));
