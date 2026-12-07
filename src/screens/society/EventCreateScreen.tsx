import React, { useState, useCallback, useRef } from 'react';
import {
  View, StyleSheet, TouchableOpacity, ScrollView, Alert, ActivityIndicator, Keyboard,
} from 'react-native';
import { Text } from '../../theme/Text';
import FormScrollView from '../../keyboard/FormScrollView';
import { Image } from '../../components/ui/AppImage';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { uploadFile } from '../../utils/upload';
import { Plus, X } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCreateEventMutation } from '../../api/apiService';
import { DateField, TimeField } from '../../components/ui/DateTimeField';
import { colors } from '../../constants/colors';
import { useColors } from '../../hooks/useColors';
import type { AppStackParamList } from '../../navigation/types';
import { ss } from '../../styles/shared';
import AddressField from '../../components/ui/AddressField';
import PhotoPickerField from '../../components/ui/PhotoPickerField';
import type { PlaceDetail } from '../../types/api';
import { COMMON_RADIUS, PILL_RADIUS, COLOR_WHITE } from '../../constants/config';
import { TextField } from 'gandini';
import { FONT_INTER } from '../../constants/fonts'

type AppNav = NativeStackNavigationProp<AppStackParamList>;

const EVENT_TYPES = [
  { key: 'meetup', label: 'Meetup' },
  { key: 'drive', label: 'Drive' },
  { key: 'other', label: 'Other' },
];

const EVENT_CATEGORIES: Record<string, { key: string; label: string }[]> = {
  meetup: [
    { key: 'carsandcoffee', label: 'Cars & Coffee' },
    { key: 'popup', label: 'Popup' },
    { key: 'show', label: 'Show' },
  ],
  drive: [],
  other: [
    { key: 'fundraiser', label: 'Fundraiser' },
    { key: 'nonprofit', label: 'Non-Profit' },
    { key: 'tech', label: 'Tech Session' },
    { key: 'other', label: 'Other' },
  ],
};

function SectionLabel({ text }: { text: string }) {
  const colors = useColors();
  return <Text style={[styles.sectionLabel, { color: colors.grey }]}>{text}</Text>;
}

export default function EventCreateScreen() {
  const nav = useNavigation<AppNav>();
  const colors = useColors();

  const [title, setTitle] = useState('');
  /** The description, which return in the title moves to. */
  const bodyRef = useRef<any>(null);
  const [body, setBody] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [eventTime, setEventTime] = useState('');
  const [location, setLocation] = useState('');
  /**
   * The coordinate behind the location, when one was picked from the list.
   *
   * Null when the address was typed by hand, which stays perfectly valid — the
   * event just has no position, exactly as every event before this did.
   */
  const [place, setPlace] = useState<PlaceDetail | null>(null);
  const [type, setType] = useState('meetup');
  const [category, setCategory] = useState('');
  const [images, setImages] = useState<{ uri: string; name: string; type: string }[]>([]);

  const [createEvent, { isLoading }] = useCreateEventMutation();

  const currentCategories = EVENT_CATEGORIES[type] ?? [];

  const handleTypeChange = (t: string) => {
    setType(t);
    setCategory('');
  };

  const pickImage = useCallback(async () => {
    Keyboard.dismiss();
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.85,
    });
    if (!result.canceled) {
      const picked = result.assets.map((a) => ({
        uri: a.uri,
        name: a.fileName ?? `photo_${Date.now()}.jpg`,
        type: a.mimeType ?? 'image/jpeg',
      }));
      setImages((prev) => [...prev, ...picked].slice(0, 10));
    }
  }, []);

  const removeImage = useCallback((idx: number) => {
    setImages((prev) => prev.filter((_, i) => i !== idx));
  }, []);

  const handleSubmit = useCallback(async () => {
    Keyboard.dismiss();
    if (!title.trim()) {
      Alert.alert('Title required', 'Please add a title for the event.');
      return;
    }

    const fd = new FormData();
    fd.append('title', title.trim());
    fd.append('type', type);
    if (category) fd.append('category', category);
    if (body.trim()) fd.append('body', body.trim());
    if (eventDate.trim()) fd.append('event_date', eventDate.trim());
    if (eventTime.trim()) fd.append('event_time', eventTime.trim());
    if (location.trim()) fd.append('location', location.trim());
    if (place?.lat != null && place?.lng != null) {
      fd.append('location_lat', String(place.lat));
      fd.append('location_lng', String(place.lng));
      if (place.place_id) fd.append('location_place_id', place.place_id);
    }

    images.forEach((img) => {
      fd.append('gallery', uploadFile(img.uri));
    });

    try {
      await createEvent(fd).unwrap();
      nav.goBack();
    } catch {
      Alert.alert('Error', 'Could not create event. Please try again.');
    }
  }, [title, type, category, body, eventDate, eventTime, location, place, images, createEvent, nav]);

  return (
    <SafeAreaView style={ss.fill} edges={['bottom']}>
      <FormScrollView
        style={styles.scroll}
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: 24 }}
      >
        {/* Type chips */}
        <View style={[styles.chipRow, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
          {EVENT_TYPES.map(({ key, label }) => {
            const active = type === key;
            return (
              <TouchableOpacity
                key={key}
                style={[styles.typeBtn, { borderColor: active ? colors.primaryAlt : colors.border }, active && { backgroundColor: colors.primaryAlt }]}
                onPress={() => handleTypeChange(key)}
              >
                <Text style={[styles.typeBtnText, { color: active ? COLOR_WHITE : colors.grey }]}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Category chips */}
        {currentCategories.length > 0 && (
          <View style={[styles.chipRow, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
            {currentCategories.map(({ key, label }) => {
              const active = category === key;
              return (
                <TouchableOpacity
                  key={key}
                  style={[styles.catChip, { borderColor: active ? colors.primaryAlt : colors.border }, active && { backgroundColor: colors.primaryAlt }]}
                  onPress={() => setCategory(active ? '' : key)}
                >
                  <Text style={[styles.catChipText, { color: active ? COLOR_WHITE : colors.grey }]}>
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Title and description */}
        <View style={[styles.textSection, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
          <TextField
            value={title}
            onChange={setTitle}
            a11yLabel="Event title"
            placeholder="Event title *"
            returnKey="next"
            onSubmit={() => bodyRef.current?.focus()}
          />
          <View style={styles.bodyField}>
            <TextField
              value={body}
              onChange={setBody}
              a11yLabel="Description"
              placeholder="Describe the event..."
              multiline
              minLines={4}
              inputRef={bodyRef}
            />
          </View>
        </View>

        {/* Date & Time */}
        <View style={[styles.fieldSection, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
          <SectionLabel text="DATE & TIME" />
          <View style={styles.pickerRow}>
            <DateField value={eventDate} onChange={setEventDate} clearable />
            <TimeField value={eventTime} onChange={setEventTime} clearable />
          </View>
        </View>

        {/* Location */}
        <View style={[styles.fieldSection, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
          <SectionLabel text="LOCATION" />
          {/* The coordinate that comes back is kept alongside the text: the
              event model has carried location_lat/lng/place_id all along, and
              a typed-in address never filled them, so events have had no
              position to put on a map or hand to a directions app. */}
          <AddressField
            value={location}
            onChangeText={setLocation}
            onPlacePicked={setPlace}
            placeholder="Address or venue name"
            style={styles.locationField}
          />
        </View>

        {/* Photos */}
        <View style={[styles.photosSection, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
          {/* Nothing added yet: the full photo well. After that, the row of
              previews with an add tile at its end. */}
          {images.length === 0 ? (
            <PhotoPickerField onPress={pickImage} style={styles.photoField} />
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.thumbRow} contentContainerStyle={styles.thumbRowInner}>
              {images.map((img, idx) => (
                <View key={idx} style={styles.thumbWrap}>
                  <Image source={{ uri: img.uri }} style={styles.thumb} contentFit="cover" />
                  <TouchableOpacity style={styles.thumbRemove} onPress={() => removeImage(idx)}>
                    <X size={11} color={COLOR_WHITE} />
                  </TouchableOpacity>
                </View>
              ))}
              <TouchableOpacity
                style={[styles.thumb, styles.addTile, { borderColor: colors.border }]}
                onPress={pickImage}
                accessibilityRole="button"
                accessibilityLabel="Add photos"
              >
                <Plus size={20} color={colors.grey} />
              </TouchableOpacity>
            </ScrollView>
          )}
        </View>
      </FormScrollView>

      {/* Submit */}
      <View style={[styles.footer, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
        <TouchableOpacity
          style={[styles.submitBtn, isLoading && styles.submitBtnDisabled]}
          onPress={handleSubmit}
          disabled={isLoading}
        >
          {isLoading
            ? <ActivityIndicator color={COLOR_WHITE} size="small" />
            : <Text style={styles.submitText}>Create Event</Text>
          }
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },

  chipRow: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 8,
    padding: 12, borderBottomWidth: 1,
  },
  typeBtn: {
    paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: COMMON_RADIUS, borderWidth: 1.5,
  },
  typeBtnText: { fontSize: 12, fontFamily: FONT_INTER.bold },
  catChip: {
    paddingHorizontal: 11, paddingVertical: 5,
    borderRadius: PILL_RADIUS, borderWidth: 1,
  },
  catChipText: { fontSize: 12, fontFamily: FONT_INTER.semibold },

  textSection: { padding: 14, borderBottomWidth: 1 },
  bodyField: { marginTop: 10 },

  fieldSection: { borderBottomWidth: 1, paddingBottom: 4 },
  sectionLabel: {
    fontSize: 11, fontFamily: FONT_INTER.bold, letterSpacing: 0.6,
    paddingHorizontal: 14, paddingTop: 12, paddingBottom: 6,
  },
  // The picker fields carry their own border, so the row only spaces them.
  pickerRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingBottom: 12 },
  locationField: { marginHorizontal: 14, marginBottom: 10 },

  photosSection: { borderBottomWidth: 1, paddingBottom: 10 },
  photoField: { marginHorizontal: 14, marginTop: 12 },
  thumbRow:  { paddingHorizontal: 14 },
  thumbRowInner: { paddingTop: 12 },
  thumbWrap: { marginRight: 8 },
  thumb:     { width: 72, height: 72, borderRadius: 8 },
  addTile:   { borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  thumbRemove: {
    position: 'absolute', top: 3, right: 3,
    backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: 9,
    width: 18, height: 18, alignItems: 'center', justifyContent: 'center',
  },

  footer: {
    borderTopWidth: 1, paddingHorizontal: 14, paddingVertical: 12,
  },
  submitBtn: {
    backgroundColor: colors.primaryAlt, borderRadius: COMMON_RADIUS,
    paddingVertical: 14, alignItems: 'center',
  },
  submitBtnDisabled: { opacity: 0.6 },
  submitText: { color: COLOR_WHITE, fontSize: 16, fontFamily: FONT_INTER.bold },
});
