import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { RoutesStackParamList } from './types';
import RoutesScreen from '../screens/routes/RoutesScreen';
import RouteDetailScreen from '../screens/routes/RouteDetailScreen';
import ProfileScreen from '../screens/profile/ProfileScreen';
import { FONT_INTER } from '../constants/fonts'
import { usePalette } from 'gandini';

const Stack = createNativeStackNavigator<RoutesStackParamList>();

export default function RoutesStackNavigator() {
  const p = usePalette();
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: p.sunk },
        headerTintColor: p.ink,
        headerTitleStyle: { fontFamily: FONT_INTER.bold },
        animation: 'none',
      }}
    >
      <Stack.Screen name="Routes" component={RoutesScreen} options={{ headerShown: false }} />
      <Stack.Screen name="RouteDetail" component={RouteDetailScreen} options={{ title: 'Route' }} />
      <Stack.Screen name="UserDetail" component={ProfileScreen} options={{ headerShown: false }} />
    </Stack.Navigator>
  );
}
