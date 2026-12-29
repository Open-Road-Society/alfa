import React from 'react';
import { useNavigation } from '@react-navigation/native';
import { Home, Tag, Calendar, Users, Camera, Car, User, Eye, Flag } from 'lucide-react-native';
import { Text } from '../theme/Text';
import SteeringWheel from '../components/ui/SteeringWheel';
import type { HeaderTab } from '../components/ui/AppHeader';
import { freeProOpen, FREE_PRO_TAB } from '../components/games/openDailyGames';
import { useIsPro } from '../hooks/useBrandColor';
import { colors } from '../constants/colors';

/** FREE PRO's icon: a Christmas tree, sized to sit where the other tabs' icons do. */
function TreeEmoji({ size = 16 }: { size?: number }) {
  // Bigger than the line icons' box: an emoji draws small for its size.
  return <Text style={{ fontSize: size + 4, lineHeight: size + 6, marginVertical: -4 }} accessible={false}>🎄</Text>;
}

/**
 * The header's tab row. Marketplace isn't in it any more, but its section
 * still is: the menu's Marketplace tile opens it here (tab 'market'), with
 * its Listings / Want Ads / My Listings / Watchlist options, and the row
 * shows no tab lit while it's open.
 */
export const FEED_TABS: HeaderTab[] = [
  { key: 'feed',        label: 'Feed',        Icon: Home, iconOnly: true },
  { key: 'cars',        label: 'Cars',        Icon: Car },
  { key: 'members',     label: 'Members',     Icon: User },
  { key: 'events',      label: 'Events',      Icon: Calendar },
  { key: 'groups',      label: 'Groups',      Icon: Users },
  { key: 'photography', label: 'Photography', Icon: Camera },
  // Every post typed Spotted, last in the row — see SpottingView.
  { key: 'spotting',    label: 'Car Spotting', Icon: Eye },
  // Once an option under Events; a main tab now, after Car Spotting (as murray's).
  { key: 'rallies',     label: 'ORS Rallys',  Icon: Flag },
];

/** The latest few marketplace finds, for members without Pro — PRO has them all (FindsTeaser). */
export const FINDS_TAB = 'finds';
const BASIC_TABS: HeaderTab[] = FEED_TABS.flatMap((t) => (t.key === 'events'
  ? [t, { key: FINDS_TAB, label: 'Marketplace Finds', Icon: Tag }] : [t]));

/** The header's tab row, for this member. */
export function useFeedTabs(): HeaderTab[] {
  return useIsPro() ? FEED_TABS : BASIC_TABS;
}

/**
 * PRO's place on the home page, which lives in the bottom bar now
 * (BottomBar), not the header's row — one of the two, by account.
 */
export const PRO_TABS: HeaderTab[] = [
  // In the Pro red for everyone, with the wheel. Its pane is the Pro pitch
  // (ProPane), or, for a Pro member, Home with its options row (ProHomeScreen).
  { key: 'pro',         label: 'PRO',         Icon: SteeringWheel, color: colors.pro },
  // PRO for everyone, through December (freeProOpen) — shown only to members
  // without Pro, and gone in 2027. The Daily Games live under PRO › Games.
  { key: FREE_PRO_TAB,  label: 'Free PRO',    Icon: TreeEmoji, color: colors.pro },
];

/** The PRO tab this member sees: FREE PRO through December without Pro, else PRO. */
export function useProTab(): HeaderTab {
  const isPro = useIsPro();
  return PRO_TABS[!isPro && freeProOpen() ? 1 : 0];
}

/**
 * The home page's tabs, for a header away from home (a profile): the same
 * row, nothing lit, and a tap goes home to that section.
 */
export function useHomeTabs(): { tabs: HeaderTab[]; onTabPress: (key: string) => void } {
  const navigation = useNavigation<any>();
  const tabs = useFeedTabs();
  const onTabPress = React.useCallback((key: string) => {
    navigation.navigate('MainTabs', { screen: 'FeedTab', params: { screen: 'Feed', params: { tab: key, at: Date.now() } } });
  }, [navigation]);
  return { tabs, onTabPress };
}
