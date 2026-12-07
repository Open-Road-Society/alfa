import React, { useCallback, useEffect, useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { FaceStack } from 'gandini';
import type { Person } from 'gandini';
import { type SummaryOrigin } from '../ui/SummaryModal';
import { useGetUserByIdQuery } from '../../api/apiService';
import { toPerson } from '../../utils/person';

// One fetcher per member — each is its own query. They draw nothing.
function Fetch({ id, report }: { id: string; report: (id: string, p: Person | null) => void }) {
  const { data } = useGetUserByIdQuery(id, { skip: !id });
  const sig = data ? `${data.username}|${data.gallery?.[0]?.filename ?? ''}` : '';
  useEffect(() => { report(id, toPerson(data)); }, [id, sig]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/**
 * Members by id, as gandini draws them — the first `max`, in order — and the
 * fetchers that have to be mounted to find them.
 */
export function usePeople(ids: string[], max = 3) {
  const shown = ids.slice(0, max);
  const [found, setFound] = useState<Record<string, Person | null>>({});
  const report = useCallback((id: string, p: Person | null) => setFound((f) => (f[id] === p ? f : { ...f, [id]: p })), []);
  const people = shown.map((id) => found[id]).filter(Boolean) as Person[];
  const extras = <>{shown.map((id) => <Fetch key={id} id={id} report={report} />)}</>;
  return { people, extras };
}

/** Who liked something — a few faces and a "+x" — opening the full list. */
export default function LikerFaces({ likers, total, max = 3, onOpen, label = 'See everyone who liked this', style }: {
  likers: string[];
  total: number;
  max?: number;
  size?: number;
  onOpen: (origin: SummaryOrigin | null) => void;
  label?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { people, extras } = usePeople(likers, max);
  return (
    <View style={style}>
      <FaceStack people={people} total={total} max={max} onPress={onOpen} label={label} />
      {extras}
    </View>
  );
}
