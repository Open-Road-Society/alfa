import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { SocietyStackParamList } from './types';
import RallysScreen from '../screens/society/RallysScreen';
import RallyDetailScreen from '../screens/society/RallyDetailScreen';
import { FONT_INTER } from '../constants/fonts'
import { usePalette } from 'gandini';

const Stack = createNativeStackNavigator<SocietyStackParamList>();

export default function SocietyStackNavigator() {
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
      {/* The screen draws the app's own floating header, like Routes does;
          the native bar on its own left it looking like a sheet over the app. */}
      <Stack.Screen name="Rallys" component={RallysScreen} options={{ title: 'Rallys', headerShown: false }} />
      <Stack.Screen name="RallyDetail" component={RallyDetailScreen} options={{ title: 'Rally' }} />
    </Stack.Navigator>
  );
}
