import React, { useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Poll } from 'gandini';
import type { PostCardProps } from 'gandini';
import PollVotersSheet from './PollVotersSheet';
import { type SummaryOrigin } from '../ui/SummaryModal';
import { useVotePollMutation, useUnvotePollMutation } from '../../api/apiService';
import type { Post, PollOptionSummary } from '../../types/api';
import { toPerson } from '../../utils/person';

/**
 * A post's poll, for gandini: the options boiled down to what's drawn, the
 * vote and unvote, and the sheet of who voted for an option.
 */
export function usePoll(post: Pick<Post, 'internal_id' | 'poll_summary'>) {
  const [votePoll] = useVotePollMutation();
  const [unvotePoll] = useUnvotePollMutation();
  const [voters, setVoters] = useState<{ option: PollOptionSummary; origin: SummaryOrigin | null } | null>(null);

  const s = post.poll_summary;
  const myVote = s?.my_option_id;
  const canVote = !!s && !s.closed && (!myVote || s.allow_change !== false);
  const pct = (o: PollOptionSummary) => (s && s.total_votes > 0 ? Math.round((o.count / s.total_votes) * 100) : 0);

  const poll: PostCardProps['poll'] = s && s.options.length ? {
    question: s.question || undefined,
    closed: !!s.closed,
    canVote,
    showVoters: !s.anonymous,
    options: s.options.map((o) => ({
      id: o.internal_id,
      label: o.label,
      count: o.count,
      share: pct(o),
      mine: o.internal_id === myVote,
      voters: (o.voters ?? []).map(toPerson).filter(Boolean) as any,
      voterTotal: o.voter_total,
    })),
    onVote: (id) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      if (id === myVote) unvotePoll({ postId: post.internal_id });
      else votePoll({ postId: post.internal_id, option_id: id });
    },
    onPressVoters: (id, origin) => {
      const option = s.options.find((o) => o.internal_id === id);
      if (option) setVoters({ option, origin });
    },
  } : undefined;

  const extras = (
    <PollVotersSheet
      option={voters?.option ?? null}
      visible={voters !== null}
      origin={voters?.origin}
      onClose={() => setVoters(null)}
    />
  );
  return { poll, extras };
}

/** The poll on its own, outside a post card. */
export default function PostPoll({ post, style }: { post: Post; style?: StyleProp<ViewStyle> }) {
  const { poll, extras } = usePoll(post);
  if (!poll) return null;
  return (
    <View style={style}>
      <Poll {...poll} />
      {extras}
    </View>
  );
}
