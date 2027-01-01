import React from 'react';
import { RefreshControl as RNRefreshControl, type RefreshControlProps } from 'react-native';
import { usePalette } from 'gandini';

/**
 * Pull to refresh, the one spinner every list uses: the global white, on a
 * dark disc on Android (whose own disc is white, which would hide it). The
 * light theme turns both over. Everything else is passed straight through —
 * on Android a list hands this its own content as children.
 */
export default function RefreshControl(props: Omit<RefreshControlProps, 'tintColor' | 'colors' | 'progressBackgroundColor'>) {
  const p = usePalette();
  return <RNRefreshControl {...props} tintColor={p.ink} colors={[p.ink]} progressBackgroundColor={p.card} />;
}
