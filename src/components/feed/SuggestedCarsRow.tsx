import React, { useMemo } from 'react';
import { View } from 'react-native';
import { SuggestedCars, pickCars, topMake } from 'gandini';
import { useGetCarsQuery, useGetUserGarageQuery, useGetFollowedCarsQuery, useGetEngagementSuggestionsQuery } from '../../api/apiService';
import { useAppSelector } from '../../store/store';
import { carHeroUrl } from '../../utils/image';
import { useSummary } from '../../providers/SummaryProvider';
import { carPreview } from '../cars/CarSummaryModal';
import { GUTTER } from '../../constants/config';
import type { GarageCar } from '../../types/api';

/**
 * "Suggested Cars" on the home feed — gandini's shelf, with gandini's
 * choosing (pickCars). This side fetches the lists.
 */
export default function SuggestedCarsRow({ onRequestHide }: { onRequestHide?: () => void }) {
  const { userInfo } = useAppSelector((s) => s.auth);
  const { openCar } = useSummary();
  const myId = userInfo?.user_id ?? '';
  const { data: myGarage } = useGetUserGarageQuery();
  const { data: followedCars } = useGetFollowedCarsQuery();
  const myCars = useMemo(() => myGarage?.entries ?? [], [myGarage]);
  const make = useMemo(() => topMake(myCars), [myCars]);
  const { data: relatedData } = useGetCarsQuery({ filter: 'related', make, limit: 24 }, { skip: !make });
  const { data: recentData } = useGetCarsQuery({ limit: 30 });
  const { data: engagement } = useGetEngagementSuggestionsQuery(undefined, { skip: !myId });
  const invitedBy = userInfo?.invited_by ?? '';
  const { data: inviterData } = useGetCarsQuery({ user_id: invitedBy, limit: 10 }, { skip: !invitedBy });

  const cars = useMemo<GarageCar[]>(() => pickCars<GarageCar>({
    inviterCars: inviterData?.entries,
    engaged: engagement?.cars as GarageCar[] | undefined,
    related: relatedData?.entries,
    recent: recentData?.entries,
    myCars,
    followedCars: followedCars?.entries,
    myId,
  }), [inviterData, engagement, relatedData, recentData, myCars, followedCars, myId]);

  if (!cars.length) return null;
  return (
    <View style={{ marginHorizontal: GUTTER }}>
      <SuggestedCars
        cars={cars.map((c) => ({ key: c.internal_id, title: [c.year, c.make, c.model].filter(Boolean).join(' '), photoUri: carHeroUrl(c, 'small') }))}
        onPressCar={(c, o) => {
          const car = cars.find((x) => x.internal_id === c.key);
          if (car) openCar(car.internal_id, o, carPreview(car));
        }}
        onDismiss={onRequestHide}
      />
    </View>
  );
}
