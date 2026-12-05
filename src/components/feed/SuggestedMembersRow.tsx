import React, { useMemo } from 'react';
import { View } from 'react-native';
import { SuggestedMembers, memberCandidates, pickMembers } from 'gandini';
import { useGetUsersQuery, useGetUserFollowingQuery, useGetUserByIdQuery, useGetEngagementSuggestionsQuery, useGetFollowStatusesQuery } from '../../api/apiService';
import { useAppSelector } from '../../store/store';
import { useSummary } from '../../providers/SummaryProvider';
import { userPreview } from '../members/UserSummaryModal';
import { toPerson } from '../social/PostContextRow';
import { GUTTER } from '../../constants/config';

/**
 * "Suggested Members" on the home feed — gandini's shelf, with gandini's
 * choosing (memberCandidates, pickMembers). This side fetches the lists.
 */
export default function SuggestedMembersRow({ onRequestHide }: { onRequestHide?: () => void }) {
  const { userInfo } = useAppSelector((s) => s.auth);
  const { openUser } = useSummary();
  const myId = userInfo?.user_id ?? '';
  const { data: usersData } = useGetUsersQuery({ limit: 30 });
  const { data: followingData } = useGetUserFollowingQuery({ userId: myId, limit: 100 }, { skip: !myId });
  const invitedBy = userInfo?.invited_by ?? '';
  const { data: inviter } = useGetUserByIdQuery(invitedBy, { skip: !invitedBy });
  const { data: engagement } = useGetEngagementSuggestionsQuery(undefined, { skip: !myId });

  const candidates = useMemo(() => memberCandidates<any>({
    pool: usersData?.entries ?? [],
    following: followingData?.entries ?? [],
    myId,
    inviter,
    engaged: engagement?.members ?? [],
  }), [usersData, followingData, myId, inviter, engagement]);
  const usernames = useMemo(
    () => [...new Set(candidates.map((u: any) => u.username).filter(Boolean) as string[])].sort(),
    [candidates],
  );
  const { data: statusData, isLoading } = useGetFollowStatusesQuery(usernames, { skip: !myId || !usernames.length });
  const members = useMemo(() => pickMembers(candidates, statusData?.statuses), [candidates, statusData]);

  if (isLoading || !members.length) return null;
  return (
    <View style={{ marginHorizontal: GUTTER }}>
      <SuggestedMembers
        people={members.map((m: any) => toPerson(m)!).filter(Boolean)}
        onPressPerson={(p, o) => {
          const m = members.find((x: any) => x.user_id === p.user_id);
          if (m) openUser(m.user_id, o, userPreview(m));
        }}
        onDismiss={onRequestHide}
      />
    </View>
  );
}
