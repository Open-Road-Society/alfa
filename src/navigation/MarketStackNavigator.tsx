import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { MarketStackParamList } from './types';
import MarketplaceScreen from '../screens/marketplace/MarketplaceScreen';
import { FONT_INTER } from '../constants/fonts'
import { usePalette } from 'gandini';

const Stack = createNativeStackNavigator<MarketStackParamList>();

export default function MarketStackNavigator() {
  // The native title bar sits on the sunk ground (the old brgDark), in the theme's ink.
  const p = usePalette();
  const headerBg = p.sunk;

  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: headerBg },
        headerTintColor: p.ink,
        headerTitleStyle: { fontFamily: FONT_INTER.bold },
        animation: 'none',
      }}
    >
      <Stack.Screen name="Marketplace" component={MarketplaceScreen} options={{ headerShown: false }} />
    </Stack.Navigator>
  );
}
