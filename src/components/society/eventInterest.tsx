import React, { useEffect, useState } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { CarFront } from 'lucide-react-native';
import { Text } from '../../theme/Text';
import {
  useGetMyEventsQuery,
  useGetUserGarageQuery,
  useSetEventAttendingCarMutation,
  useToggleEventInterestMutation,
} from '../../api/apiService';
import AttendCarSheet, { carName } from './AttendCarSheet';
import { Image } from '../ui/AppImage';
import { carHeroUrl } from '../../utils/image';
import { useAppSelector } from '../../store/store';
import { useColors } from '../../hooks/useColors';
import { eventDayKey } from '../../constants/eventTypes';
import { FONT_INTER } from '../../constants/fonts';
import type { SocietyEvent, EventAttendee } from '../../types/api';


/**
 * Whether you're attending one date of an event, and the toggle. Attending is
 * per occurrence — `openedOn` names it where the entry itself doesn't (the
 * detail pane, opened from a day).
 *
 * Read off My Events rather than the event row a list was handed: the day
 * pane holds the day's events as they were when it opened, so their own
 * `is_interested` goes stale the moment you tap. My Events refetches on
 * every toggle, so every card on the date agrees. The tap shows at once and
 * holds until the refetch catches up.
 */
export function useEventInterest(event: SocietyEvent, openedOn?: string | null) {
  const loggedIn = !!useAppSelector((s) => s.auth.userInfo);
  const { data } = useGetMyEventsQuery(undefined, { skip: !loggedIn });
  const { data: garage } = useGetUserGarageQuery(undefined, { skip: !loggedIn });
  const [toggle, { isLoading }] = useToggleEventInterestMutation();
  const [setCar, { isLoading: savingCar }] = useSetEventAttendingCarMutation();
  const day = eventDayKey(event, openedOn);
  const mine = data?.entries.find((e) => e.internal_id === event.internal_id && (!day || e.day === day));
  const server = data ? !!mine : !!event.is_interested;
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  useEffect(() => { setOptimistic(null); }, [server]);
  const interested = optimistic ?? server;

  const cars = garage?.entries ?? [];
  const myCarId = (mine ? mine.my_car_id : event.my_car_id) ?? null;
  const myCar = myCarId ? cars.find((c) => c.internal_id === myCarId) ?? null : null;
  /** 'attend' — choosing for a new RSVP; 'change' — swapping the car on one. */
  const [picking, setPicking] = useState<null | 'attend' | 'change'>(null);

  const attend = async (carId?: string | null) => {
    setOptimistic(!interested);
    try {
      const res = await toggle({
        event_id: event.internal_id,
        ...(day ? { day } : {}),
        ...(carId !== undefined ? { car_id: carId } : {}),
      }).unwrap();
      setOptimistic(res.is_interested);
    } catch {
      setOptimistic(null);
    }
  };

  // Going, with cars in the garage: ask which first. Nothing to choose from,
  // or un-attending: straight through.
  const onToggle = () => {
    if (!interested && cars.length > 0) setPicking('attend');
    else attend();
  };
  const changeCar = () => setPicking('change');

  const sheet = (
    <AttendCarSheet
      visible={picking !== null}
      cars={cars}
      selectedId={picking === 'change' ? myCarId : undefined}
      title={picking === 'change' ? 'Change your car' : undefined}
      onClose={() => setPicking(null)}
      onChoose={(carId) => {
        if (picking === 'change') {
          const target = day ?? mine?.day ?? event.interest_day;
          if (target) setCar({ event_id: event.internal_id, day: target, car_id: carId }).catch(() => {});
        } else {
          attend(carId);
        }
      }}
    />
  );

  return {
    interested, onToggle, busy: isLoading || savingCar,
    /** The car you said you're bringing, if it's still in your garage. */
    myCar,
    /** Can a car be picked at all — anything in the garage. */
    canChooseCar: cars.length > 0,
    changeCar,
    /** Render this alongside the Attend button — it's the car picker. */
    sheet,
  };
}

/**
 * "Bringing your 1973 911 · Change" — under a date you're attending. Offers
 * a car when you said none; nothing at all when your garage is empty.
 */
export function BringingRow({ myCar, canChooseCar, onChange }: {
  myCar: { title?: string; year?: string; make?: string; model?: string; profile_image?: string | null; gallery?: any[] } | null;
  canChooseCar: boolean;
  onChange: () => void;
}) {
  const colors = useColors();
  if (!myCar && !canChooseCar) return null;
  const uri = myCar ? carHeroUrl(myCar, 'thumb') : null;
  return (
    <TouchableOpacity
      style={[styles.bringing, { backgroundColor: colors.secondary }]}
      onPress={onChange}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={myCar ? `Bringing ${carName(myCar)}. Change car` : 'Add the car you are bringing'}
    >
      {uri ? <Image source={{ uri }} style={styles.bringingThumb} contentFit="cover" /> : null}
      <Text style={[styles.bringingText, { color: colors.fg }]} numberOfLines={1}>
        {myCar ? `Bringing ${carName(myCar)}` : 'Bringing a car?'}
      </Text>
      <Text style={[styles.bringingAction, { color: colors.grey }]}>{myCar ? 'Change' : 'Add'}</Text>
    </TouchableOpacity>
  );
}

/** The car an attendee is bringing, as a small round badge on their photo. */
const BADGE_PHOTO_MIN = 36;
export function AttendeeCarBadge({ attendee, size }: { attendee: EventAttendee; size: number }) {
  const colors = useColors();
  if (!attendee.car) return null;
  const badge = Math.max(13, Math.round(size * 0.5));
  const uri = size >= BADGE_PHOTO_MIN ? carHeroUrl(attendee.car, 'thumb') : null;
  return (
    <View
      style={[
        styles.carBadge,
        { width: badge, height: badge, borderRadius: badge / 2, borderColor: colors.card, backgroundColor: colors.fg },
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      {uri
        ? <Image source={{ uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
        : <CarFront size={Math.round(badge * 0.62)} color={colors.card} strokeWidth={2.6} />}
    </View>
  );
}

const styles = StyleSheet.create({
  carBadge: {
    position: 'absolute', right: -3, bottom: -3,
    borderWidth: 1.5, overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
  },
  bringing: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    height: 42, borderRadius: 999, paddingLeft: 6, paddingRight: 16,
  },
  bringingThumb: { width: 44, height: 30, borderRadius: 15 },
  bringingText: { flex: 1, fontSize: 14, fontFamily: FONT_INTER.bold, marginLeft: 6 },
  bringingAction: { fontSize: 13, fontFamily: FONT_INTER.bold },
});
