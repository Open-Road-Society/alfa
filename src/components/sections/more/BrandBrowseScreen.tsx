import React from 'react';
import { StyleSheet, Animated } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { BrandsView } from '../../../screens/cars/BrandsScreen';
import { TABS_STUCK_RISE } from '../../ui/AppHeader';
import { headerOffset } from '../../../hooks/useHeaderScroll';
import type { SectionScreenProps } from '../types';

/**
 * Cars › Brands: browsing by make, as a sub-tab of its own.
 *
 * Picking a make opens it as its own screen (BrandDetail, pushed on the home
 * stack), clear of the home header and its tabs, with a back button; a model
 * from there pushes its own screen too (ModelDetail). The tab bar stays, as
 * it does for any screen pushed inside a tab.
 */
export default function BrandBrowseScreen({ headerPad, onScroll }: SectionScreenProps) {
  const navigation = useNavigation<any>();

  return (
    // Padded for the full header, and lifted as the header collapses — by the
    // same distance its tab rows rise — so the list stays tucked under the
    // small header. The box runs that much past the foot to cover the lift.
    <Animated.View
      style={[
        styles.fill,
        { paddingTop: headerPad, marginBottom: -TABS_STUCK_RISE },
        { transform: [{ translateY: headerOffset.interpolate({ inputRange: [-TABS_STUCK_RISE, 0], outputRange: [-TABS_STUCK_RISE, 0], extrapolate: 'clamp' }) }] },
      ]}
    >
      <BrandsView
        headerPad={0}
        onScroll={onScroll}
        onPickBrand={(brand) => navigation.navigate('BrandDetail', { brand })}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
