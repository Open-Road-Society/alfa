import React, { useEffect, useState } from 'react';
import {
  View, StyleSheet, TouchableOpacity, Alert, ActivityIndicator, Platform,
} from 'react-native';
import { Text } from '../../theme/Text';
import FormScrollView from '../../keyboard/FormScrollView';
import { Image } from '../../components/ui/AppImage';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { X } from 'lucide-react-native';
import {
  useCreateSocietyEventMutation,
  useUpdateSocietyEventMutation,
  useGetSocietyEventQuery,
} from '../../api/apiService';
import { useColors } from '../../hooks/useColors';
import { useBrandColor } from '../../hooks/useBrandColor';
import { EVENT_CATEGORIES, toDayKey, parseDayKey } from '../../constants/eventTypes';
import { uploadFile } from '../../utils/upload';
import { useEventSheet } from '../../providers/EventSheetProvider';
import { useAppSelector } from '../../store/store';
import { DateField, TimeField } from '../../components/ui/DateTimeField';
import OrsSponsoredToggle from '../../components/society/OrsSponsoredToggle';
import AddressField from '../../components/ui/AddressField';
import { ss } from '../../styles/shared';
import PhotoPickerField from '../../components/ui/PhotoPickerField';
import { COMMON_RADIUS, COLOR_BLACK, COLOR_WHITE } from '../../constants/config';
import { TextField } from 'gandini';
import { FONT_INTER } from '../../constants/fonts'

const FREQUENCIES = [
  { key: 'single',   label: 'Single Day' },
  { key: 'weekly',   label: 'Every Week' },
  { key: 'biweekly', label: 'Every Other Week' },
  { key: 'monthly',  label: 'Monthly' },
  { key: 'annually', label: 'Annually' },
];

const WEEKDAYS = [
  { key: 0, short: 'Sun' }, { key: 1, short: 'Mon' }, { key: 2, short: 'Tue' },
  { key: 3, short: 'Wed' }, { key: 4, short: 'Thu' }, { key: 5, short: 'Fri' },
  { key: 6, short: 'Sat' },
];

const ORDINALS = [
  { key: 1, label: 'First' }, { key: 2, label: 'Second' }, { key: 3, label: 'Third' },
  { key: 4, label: 'Fourth' }, { key: -1, label: 'Last' },
];

/** Toggle pill, shared by categories, frequency, weekdays and ordinals. */
function Pill({ active, label, color, onPress }: { active: boolean; label: string; color?: string; onPress: () => void }) {
  const colors = useColors();
  const brand = useBrandColor();
  return (
    <TouchableOpacity
      style={[
        styles.pill,
        { borderColor: colors.border, backgroundColor: colors.card },
        active && { backgroundColor: color ?? brand, borderColor: color ?? brand },
      ]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <Text style={[styles.pillText, { color: active ? COLOR_BLACK : colors.fg }]}>{label}</Text>
    </TouchableOpacity>
  );
}

/**
 * Create or edit a society event. Open to any member; editing is reached from
 * the owner menu on the detail, which passes the event's id.
 */
export default function SocietyEventCreateScreen() {
  const colors = useColors();
  const brand = useBrandColor();
  const nav = useNavigation();
  const route = useRoute<any>();
  const editingId: string | undefined = route.params?.eventId;
  const insets = useSafeAreaInsets();
  const [createEvent, { isLoading: creating }] = useCreateSocietyEventMutation();
  const [updateEvent, { isLoading: updating }] = useUpdateSocietyEventMutation();
  const { data: existing } = useGetSocietyEventQuery(editingId ?? '', { skip: !editingId });
  const { openEventSheet } = useEventSheet();
  const { userInfo } = useAppSelector((s) => s.auth);
  const isAdmin = userInfo?.accountType === 'admin';
  const isLoading = creating || updating;

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState('cars-and-coffee');
  const [frequency, setFrequency] = useState('single');
  const [date, setDate] = useState('');            // YYYY-MM-DD
  /** Single events only: the last day of a multi-day event. Empty = one day. */
  const [endDate, setEndDate] = useState('');
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [ordinals, setOrdinals] = useState<number[]>([]);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [location, setLocation] = useState('');
  /**
   * What autocomplete said about the address, when one was picked. Cleared the
   * moment the text is typed over, so a hand-edited address never goes out
   * carrying the coordinates of the place it used to name.
   */
  const [place, setPlace] = useState<{ place_id?: string; lat?: number; lng?: number } | null>(null);
  /** "City, ST" — places the event in a region when no address was picked. */
  const [cityState, setCityState] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [orsSponsored, setOrsSponsored] = useState(false);

  // Prefill when editing.
  useEffect(() => {
    if (!existing) return;
    setTitle(existing.title ?? '');
    setBody(existing.body ?? '');
    setCategory(existing.category ?? 'cars-and-coffee');
    setFrequency(existing.frequency ?? 'single');
    setDate(existing.date ? toDayKey(existing.date) : '');
    setEndDate(existing.end_date ? toDayKey(existing.end_date) : '');
    setWeekdays(existing.weekdays ?? []);
    setOrdinals(existing.week_ordinals ?? []);
    setStartTime(existing.start_time ?? '');
    setEndTime(existing.end_time ?? '');
    setLocation(existing.location ?? '');
    // Carried through an edit untouched — the server re-resolves the place
    // from whatever's sent, and sending nothing would wipe the coordinates.
    setPlace(existing.location_place_id || existing.location_lat != null
      ? { place_id: existing.location_place_id, lat: existing.location_lat, lng: existing.location_lng }
      : null);
    setCityState(existing.location_city_state ?? '');
    setOrsSponsored(!!existing.ors_sponsored);
  }, [existing]);

  const needsDate = frequency === 'single' || frequency === 'annually';
  const needsWeekdays = frequency === 'weekly' || frequency === 'biweekly' || frequency === 'monthly';
  const needsOrdinals = frequency === 'monthly';

  const toggle = (list: number[], setList: (v: number[]) => void, value: number) =>
    setList(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (!result.canceled && result.assets[0]) setImage(result.assets[0].uri);
  };

  const handleSubmit = async () => {
    if (!title.trim()) return Alert.alert('Required', 'Give the event a title.');
    if (needsDate && !date) return Alert.alert('Required', 'Pick a date for this event.');
    if (frequency === 'single' && endDate && endDate <= date) {
      return Alert.alert('Check the dates', 'The end date needs to be after the start date — or clear it for a one-day event.');
    }
    if (needsWeekdays && weekdays.length === 0) {
      return Alert.alert('Required', 'Pick at least one day of the week.');
    }

    const fd = new FormData();
    fd.append('title', title.trim());
    if (body.trim()) fd.append('body', body.trim());
    fd.append('category', category);
    fd.append('frequency', frequency);
    if (needsDate) fd.append('date', date);
    // Always sent for a single event, empty to clear — an edit that removes
    // the end date has to say so, not just leave it out.
    if (frequency === 'single') fd.append('end_date', endDate);
    if (needsWeekdays) fd.append('weekdays', JSON.stringify(weekdays));
    if (needsOrdinals && ordinals.length) fd.append('week_ordinals', JSON.stringify(ordinals));
    if (startTime) fd.append('start_time', startTime);
    if (endTime) fd.append('end_time', endTime);
    if (location.trim()) fd.append('location', location.trim());
    if (place?.place_id) fd.append('location_place_id', place.place_id);
    if (place?.lat != null && place?.lng != null) {
      fd.append('location_lat', String(place.lat));
      fd.append('location_lng', String(place.lng));
    }
    // Sent even when empty on an edit, so clearing it takes.
    if (cityState.trim() || editingId) fd.append('location_city_state', cityState.trim());
    // Only admins can set this; horacio ignores it from anyone else.
    if (isAdmin) fd.append('ors_sponsored', String(orsSponsored));
    if (image) fd.append('gallery', uploadFile(image) as any);
    if (editingId) fd.append('internal_id', editingId);

    try {
      const saved = editingId
        ? await updateEvent(fd).unwrap()
        : await createEvent(fd).unwrap();
      // Dismiss this modal first — iOS won't present the sheet until the
      // create modal has finished going away.
      nav.goBack();
      const openDetail = () => openEventSheet({ eventId: saved.internal_id ?? editingId! });
      if (Platform.OS === 'ios') setTimeout(openDetail, 350);
      else openDetail();
    } catch (err: any) {
      // The event limit is the one refusal worth wording: the server says how
      // to make room and what Pro changes, where "try again" would just fail
      // again.
      if (err?.data?.code === 'event_limit_reached') {
        Alert.alert('Event limit reached', err.data.error);
        return;
      }
      Alert.alert('Error', `Could not ${editingId ? 'save' : 'create'} this event. Please try again.`);
    }
  };

  return (
    <SafeAreaView style={ss.fill} edges={['bottom']}>
      <FormScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 40 + insets.bottom }}
      >
        <View style={styles.field}>
          <TextField
            label="Title"
            required
            value={title}
            onChange={setTitle}
            placeholder="Saturday morning cars & coffee"
          />
        </View>

        <Text style={[styles.fieldLabel, { color: colors.grey }]}>Category</Text>
        <View style={styles.pillRow}>
          {EVENT_CATEGORIES.map((c) => (
            <Pill
              key={c.key}
              label={c.label}
              color={c.color}
              active={category === c.key}
              onPress={() => setCategory(c.key)}
            />
          ))}
        </View>

        <View style={styles.field}>
          <TextField
            label="Description"
            value={body}
            onChange={setBody}
            placeholder="What happens, who it's for, what to bring..."
            multiline
            minLines={4}
          />
        </View>

        {/* ── Schedule ─────────────────────────────────────────────────────── */}
        <Text style={[styles.sectionTitle, { color: colors.fg }]}>When</Text>

        <Text style={[styles.fieldLabel, { color: colors.grey }]}>How often</Text>
        <View style={styles.pillRow}>
          {FREQUENCIES.map((f) => (
            <Pill key={f.key} label={f.label} active={frequency === f.key} onPress={() => setFrequency(f.key)} />
          ))}
        </View>

        {needsDate && (
          <DateField
            label={frequency === 'annually' ? 'First date (repeats yearly)' : frequency === 'single' ? 'Start date' : 'Date'}
            value={date}
            onChange={setDate}
          />
        )}

        {/* A show over a weekend is one event on three days, not three
            events. Optional — most events are one day, and leaving this empty
            is how you say so. */}
        {frequency === 'single' && (
          <DateField
            label="End date (optional, for multi-day events)"
            value={endDate}
            onChange={setEndDate}
            placeholder="One day"
            clearable
            minimumDate={date ? parseDayKey(date) ?? undefined : undefined}
          />
        )}

        {needsWeekdays && (
          <>
            <Text style={[styles.fieldLabel, { color: colors.grey }]}>Which day(s)</Text>
            <View style={styles.pillRow}>
              {WEEKDAYS.map((d) => (
                <Pill
                  key={d.key}
                  label={d.short}
                  active={weekdays.includes(d.key)}
                  onPress={() => toggle(weekdays, setWeekdays, d.key)}
                />
              ))}
            </View>
          </>
        )}

        {needsOrdinals && (
          <>
            <Text style={[styles.fieldLabel, { color: colors.grey }]}>
              Which week(s) — leave empty for every one
            </Text>
            <View style={styles.pillRow}>
              {ORDINALS.map((o) => (
                <Pill
                  key={o.key}
                  label={o.label}
                  active={ordinals.includes(o.key)}
                  onPress={() => toggle(ordinals, setOrdinals, o.key)}
                />
              ))}
            </View>
          </>
        )}

        <View style={styles.timeRow}>
          <TimeField label="Start time" value={startTime} onChange={setStartTime} clearable />
          <TimeField label="End time" value={endTime} onChange={setEndTime} clearable />
        </View>

        {/* ── Place ────────────────────────────────────────────────────────── */}
        <Text style={[styles.sectionTitle, { color: colors.fg }]}>Where</Text>
        {/* Autocomplete, so a picked address brings its coordinates — which is
            what puts the event on a map, in a region, and in "Near me". */}
        <AddressField
          value={location}
          onChangeText={(text) => { setLocation(text); setPlace(null); }}
          onPlacePicked={(p) => setPlace({ place_id: p.place_id, lat: p.lat ?? undefined, lng: p.lng ?? undefined })}
          placeholder="Cafe name, address, or meeting point"
        />

        <View style={styles.field}>
          <TextField
            label="City, state (optional)"
            value={cityState}
            onChange={setCityState}
            placeholder="Santa Monica, CA"
            autoCapitalize="words"
            hint={place
              ? 'Found from the address above — no need to fill this in.'
              : "If the address wasn't picked from the list, this is how the event finds its region and shows up near people."}
          />
        </View>

        {/* ── Image ────────────────────────────────────────────────────────── */}
        <Text style={[styles.fieldLabel, { color: colors.grey }]}>Image</Text>
        {image ? (
          <View style={styles.imageWrap}>
            <Image source={{ uri: image }} style={styles.image} contentFit="cover" />
            <TouchableOpacity style={styles.imageRemove} onPress={() => setImage(null)} hitSlop={6}>
              <X size={13} color={COLOR_WHITE} />
            </TouchableOpacity>
          </View>
        ) : (
          <PhotoPickerField onPress={pickImage} title="Add a Photo" />
        )}

        <OrsSponsoredToggle value={orsSponsored} onChange={setOrsSponsored} />

        <TouchableOpacity
          style={[styles.submit, { backgroundColor: brand, opacity: isLoading ? 0.6 : 1 }]}
          onPress={handleSubmit}
          disabled={isLoading}
          activeOpacity={0.85}
        >
          {isLoading
            ? <ActivityIndicator size="small" color={COLOR_BLACK} />
            : <Text style={styles.submitText}>{editingId ? 'Save Changes' : 'Create Event'}</Text>}
        </TouchableOpacity>
      </FormScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fieldLabel: { fontSize: 12, fontFamily: FONT_INTER.bold, marginBottom: 6, marginTop: 16 },
  /** A gandini field's room above it — where its own label sat, `fieldLabel`'s margin. */
  field: { marginTop: 16 },

  sectionTitle: { fontSize: 19, fontFamily: FONT_INTER.bold, marginTop: 28 },

  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill:    { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  pillText:{ fontSize: 13, fontFamily: FONT_INTER.bold },

  timeRow: { flexDirection: 'row', gap: 12 },

  imageWrap:   { position: 'relative', marginTop: 4 },
  image:       { width: '100%', aspectRatio: 16 / 9, borderRadius: 12 },
  imageRemove: {
    position: 'absolute', top: 8, right: 8,
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center', justifyContent: 'center',
  },
  imagePicker: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    height: 92, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed',
  },
  imagePickerText: { fontSize: 14, fontFamily: FONT_INTER.semibold },

  submit: {
    height: 52, borderRadius: COMMON_RADIUS, marginTop: 28,
    alignItems: 'center', justifyContent: 'center',
  },
  submitText: { fontSize: 16, fontFamily: FONT_INTER.bold, color: COLOR_BLACK },
});
