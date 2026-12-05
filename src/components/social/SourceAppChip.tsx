import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { SourceChip, SOURCE_APP_CHIPS } from 'gandini';
import type { PostCardProps } from 'gandini';
import { sourceAppFor, openSourceApp } from '../../constants/sourceApps';
import { openDailyGames } from '../games/openDailyGames';

/** "Shared from ORS Photo", for gandini: the app, its tile, and the way back into it. */
export function sourceChip(app?: string | null, sourceId?: string | null): PostCardProps['source'] {
  const def = sourceAppFor(app);
  if (!def) return undefined;
  return {
    ...SOURCE_APP_CHIPS[def.id],
    onPress: () => (def.id === 'spot' ? openDailyGames() : openSourceApp(def, sourceId)),
  };
}

export default function SourceAppChip({ app, sourceId, style }: {
  app?: string | null;
  sourceId?: string | null;
  style?: StyleProp<ViewStyle>;
}) {
  const source = sourceChip(app, sourceId);
  if (!source) return null;
  return <View style={style}><SourceChip {...source} /></View>;
}
