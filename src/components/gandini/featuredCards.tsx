import React from 'react';
import { PhotoCard, SIZE } from 'gandini';
import { useGetCarsQuery, useGetUserCardQuery } from '../../api/apiService';
import { useSummary } from '../../providers/SummaryProvider';
import { carPreview } from '../../utils/carPreview';
import { toPerson } from '../../utils/person';
import { useCarCoOwner } from '../../hooks/useCarCoOwner';
import { imageUrl } from '../../utils/image';
import type { SummaryOrigin } from '../ui/SummaryModal';

/** A featured member — gandini's PhotoCard: photo, PRO, name, cars. */
export function FeaturedMemberCard({ member, onPress }: { member: any; onPress: (origin: SummaryOrigin | null) => void }) {
  const { data: cars } = useGetCarsQuery({ user_id: member.user_id, limit: 1 }, { skip: !member.user_id });
  const file = member.gallery?.[0]?.filename;
  return (
    <PhotoCard
      featured
      shape="square-ish"
      title={member.username}
      person={toPerson(member)}
      photoUri={imageUrl(file, 'medium')}
      pro={member.accountType === 'pro' || member.accountType === 'admin'}
      count={{ icon: 'car', n: cars?.total ?? 0 }}
      onPress={(o) => onPress(o)}
    />
  );
}

/** A featured car — gandini's PhotoCard: photo, owner, name, year/make/model. A tap opens its summary. */
export function FeaturedCarCard({ car }: { car: any }) {
  const { openCar } = useSummary();
  const { data: fetched } = useGetUserCardQuery(car.user_id, { skip: !car.user_id || !!car.user?.username });
  const owner = car.user?.username ? car.user : fetched;
  const coOwner = useCarCoOwner(car);
  const line = [car.year, car.make, car.model].filter(Boolean).join(' ');
  return (
    <PhotoCard
      featured
      car
      height={SIZE.hero}
      title={car.title || line || 'Car'}
      subtitle={car.title && line ? line : undefined}
      photoUri={imageUrl(car.profile_image || car.gallery?.[0]?.filename, 'medium')}
      owner={toPerson(owner)}
      coOwner={toPerson(coOwner)}
      onPress={(o) => openCar(car.internal_id, o, carPreview(car))}
    />
  );
}
