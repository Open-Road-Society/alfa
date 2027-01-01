import React, { useRef } from 'react';
import type { FlatList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AppHeader, { useHeaderPad } from '../../components/ui/AppHeader';
import RoutesBrowse from '../../components/routes/RoutesBrowse';
import { useScrollTopOnBack } from '../../hooks/useScrollTopOnBack';

/** Driving routes on a screen of their own — the same list as PRO › Routes. */
export default function RoutesScreen() {
  // The header's back button lands here at the top — see useScrollTopOnBack.
  const scrollRef = useRef<FlatList<any>>(null);
  useScrollTopOnBack(scrollRef);
  const headerPad = useHeaderPad();

  return (
    <SafeAreaView style={{ flex: 1 }} edges={[]}>
      {/* Floats over the list, which starts clear of it. */}
      <AppHeader />
      <RoutesBrowse listRef={scrollRef} headerPad={headerPad} bottomPad={100} />
    </SafeAreaView>
  );
}
