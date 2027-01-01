import React from 'react';
import RoutesBrowse from '../../routes/RoutesBrowse';
import type { SectionScreenProps } from '../types';

/** PRO › Routes — members' driving routes (RoutesBrowse), as murray's. */
export default function RoutesScreen({ headerPad, onScroll, bottomPad }: SectionScreenProps) {
  return <RoutesBrowse headerPad={headerPad} onScroll={onScroll} bottomPad={bottomPad} />;
}
