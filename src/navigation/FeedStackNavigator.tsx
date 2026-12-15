import { Platform } from 'react-native';
import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

/**
 * How the Daily Game's see-through header softens what scrolls under it.
 * iOS 26 does it itself (scroll edge effects, on by default); a blur on top of
 * that doubles up, and react-native-screens warns about the pair. Before 26
 * there's no edge effect, so the blur does it — with the edge effects marked
 * off, which they are there anyway, so the warning has nothing to flag.
 */
const IOS_26 = Platform.OS === 'ios' && parseInt(String(Platform.Version), 10) >= 26;
function gameHeaderSoftening(theme: 'dark' | 'light') {
  return IOS_26
    ? {}
    : {
        // The blur's material follows the theme, as the ground under it does.
        headerBlurEffect: theme === 'dark' ? ('systemChromeMaterialDark' as const) : ('systemChromeMaterialLight' as const),
        scrollEdgeEffects: { top: 'hidden', bottom: 'hidden', left: 'hidden', right: 'hidden' } as const,
      };
}
import type { FeedStackParamList } from './types';
import FeedScreen from '../screens/feed/FeedScreen';
import PostDetailScreen from '../screens/feed/PostDetailScreen';
import GroupsScreen from '../screens/groups/GroupsScreen';
import VideosScreen from '../screens/videos/VideosScreen';
import ArticlesScreen from '../screens/articles/ArticlesScreen';
import ArticleDetailScreen from '../screens/articles/ArticleDetailScreen';
import PodcastsScreen from '../screens/podcasts/PodcastsScreen';

import MembersScreen from '../screens/society/MembersScreen';
import PodcastDetailScreen from '../screens/podcasts/PodcastDetailScreen';
import SearchScreen from '../screens/search/SearchScreen';
import DashboardScreen from '../screens/profile/DashboardScreen';
import ProfileScreen from '../screens/profile/ProfileScreen';
import CarDetailScreen from '../screens/cars/CarDetailScreen';
import BrandsScreen from '../screens/cars/BrandsScreen';
import BrandDetailScreen from '../screens/cars/BrandDetailScreen';
import ModelDetailScreen, { modelPageTitle } from '../screens/cars/ModelDetailScreen';
import MarketplaceScreen from '../screens/marketplace/MarketplaceScreen';
import DailyGameScreen from '../screens/games/DailyGameScreen';
import GameListScreen from '../screens/games/GameListScreen';
import ProVideoScreen from '../screens/videos/ProVideoScreen';
import { FONT_INTER } from '../constants/fonts'
import { usePalette } from 'gandini';

const Stack = createNativeStackNavigator<FeedStackParamList>();

export default function FeedStackNavigator() {
  // The native title bar sits on the sunk ground (the old brgDark), in the theme's ink.
  const p = usePalette();
  const headerBg = p.sunk;

  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: headerBg },
        headerTintColor: p.ink,
        headerTitleStyle: { fontFamily: FONT_INTER.bold },
        animation: 'fade',
        animationDuration: 150,
        freezeOnBlur: true,
      }}
    >
      <Stack.Screen name="Feed" component={FeedScreen} options={{ headerShown: false }} />
      <Stack.Screen name="PostDetail" component={PostDetailScreen} options={{ title: 'Post' }} />
      <Stack.Screen name="Groups" component={GroupsScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Members" component={MembersScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Videos" component={VideosScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Articles" component={ArticlesScreen} options={{ headerShown: false }} />
      {/* Sheet-presented — see the matching entry in AppNavigator. */}
      <Stack.Screen
        name="ArticleDetail"
        component={ArticleDetailScreen}
        options={{ headerShown: false, presentation: 'transparentModal', animation: 'none' }}
      />
      <Stack.Screen name="Podcasts" component={PodcastsScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Search" component={SearchScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Dashboard" component={DashboardScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Profile" component={ProfileScreen} options={{ headerShown: false }} />
      <Stack.Screen name="UserDetail" component={ProfileScreen} options={{ headerShown: false }} />
      <Stack.Screen name="CarDetail" component={CarDetailScreen} options={{ headerShown: false }} />
      {/* Reached from the home screen's Cars tab — the Cars stack's pages, registered here too. */}
      <Stack.Screen name="Brands" component={BrandsScreen} options={{ title: 'Browse Brands' }} />
      {/* Make and model pages are their own screens, as a profile is: the
          app's header over the banner, no stack title bar, no home tabs. */}
      <Stack.Screen name="BrandDetail" component={BrandDetailScreen} options={({ route }) => ({ title: route.params.brand, headerShown: false })} />
      <Stack.Screen name="ModelDetail" component={ModelDetailScreen} options={({ route }) => ({ title: modelPageTitle(route.params), headerShown: false })} />
      <Stack.Screen name="Marketplace" component={MarketplaceScreen} options={{ headerShown: false }} />
      {/* The PRO tab's Daily Games. On the game's own dark ground, and
          immersive (see immersiveScreens): the Guess button is pinned where
          the tab bar would float. */}
      <Stack.Screen
        name="DailyGame"
        component={DailyGameScreen}
        options={{
          title: 'Daily Game',
          // Transparent, so the game scrolls up under it; DailyGameScreen
          // pads its content down by the header's height. Softened on iOS:
          // by the system's own scroll edge effect from iOS 26, by a blur
          // before it — never both (see gameHeaderSoftening).
          headerTransparent: true,
          ...gameHeaderSoftening(p.name),
          headerStyle: { backgroundColor: Platform.OS === 'ios' ? 'transparent' : p.page },
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
        }}
      />
      {/* A game's Past Games or Leaderboard, from its screen's links. */}
      <Stack.Screen
        name="GameList"
        component={GameListScreen}
        options={{ title: 'Past Games', headerStyle: { backgroundColor: p.page }, headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal' }}
      />
      {/* PRO › Videos' player — titled with the video once it's loaded. */}
      <Stack.Screen
        name="ProVideo"
        component={ProVideoScreen}
        options={{ title: 'Video', headerStyle: { backgroundColor: p.page }, headerShadowVisible: false, headerBackTitle: 'Back' }}
      />
    </Stack.Navigator>
  );
}
