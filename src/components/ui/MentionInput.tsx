import React, { useState, useRef, useCallback, forwardRef, useEffect } from 'react';
import {
  View, TouchableOpacity, StyleSheet,
} from 'react-native';
import { Text, TextInput } from '../../theme/Text';
import { Image } from './AppImage';
import { Car as CarIcon } from 'lucide-react-native';
import { useSearchUsersQuery, useGetCarsQuery } from '../../api/apiService';
import Avatar from './Avatar';
import { useAttachedList } from './attachedList';
import { useColors } from '../../hooks/useColors';
import { buildCarMention, carDisplayName } from '../../utils/mentions';
import { firstGalleryUrl, imageUrl } from '../../utils/image';
import type { GarageCar } from '../../types/api';
import { FONT_INTER } from '../../constants/fonts';
import { FORM_RADIUS, INPUT_TEXT, INPUT_LINE_HEIGHT } from '../../constants/config';

interface MentionInputProps {
  value: string;
  onChangeText: (text: string, mentionedUserIds: string[]) => void;
  placeholder?: string;
  style?: any;
  containerStyle?: any;
  placeholderTextColor?: string;
  multiline?: boolean;
  autoFocus?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
  /**
   * Turn the OS keyboard's corrections and spelling suggestions off.
   *
   * On by default: everything typed through this is prose — a comment, a
   * reply, a message — and prose wants a spell checker. Set this on a field
   * where a correction would be wrong (a handle, a URL, a part number).
   */
  disableSuggestions?: boolean;
  maxLength?: number;
  /**
   * Fired as the suggestions open and close. The dropdown draws above the
   * field, inside whatever the field is in — a host whose scroller would clip
   * it there (a summary panel with a short thread) uses this to make room.
   */
  onSuggestionsOpenChange?: (open: boolean) => void;
  /** Told as the text's height changes — a host shaping the field to it. */
  onContentSizeChange?: (e: { nativeEvent: { contentSize: { width: number; height: number } } }) => void;
  /** Offer garage cars as well as members. On unless a host says otherwise — a post tags its cars in its tag picker. */
  cars?: boolean;
  /** A member picked from the list — a post tags them as well as naming them. */
  onMentionUser?: (user: any) => void;
}

/** How many of each kind the dropdown shows before it stops. */
const MAX_USERS = 4;
const MAX_CARS = 4;

const MentionInput = forwardRef<TextInput, MentionInputProps>(function MentionInput({
  value,
  onChangeText,
  placeholder,
  style,
  containerStyle,
  placeholderTextColor,
  multiline,
  autoFocus,
  onFocus,
  onBlur,
  disableSuggestions = false,
  maxLength,
  onSuggestionsOpenChange,
  onContentSizeChange,
  cars: offerCars = true,
  onMentionUser,
}, ref) {
  const c = useColors();
  const attachedList = useAttachedList();
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const mentionedIds = useRef<Set<string>>(new Set());

  const skip = mentionQuery === null || mentionQuery.length < 1;

  const { data: searchData } = useSearchUsersQuery(mentionQuery ?? '', { skip });
  const users = searchData?.entries ?? [];

  // Garage cars answer the same `@`. The server matches the term against a
  // car's title, make and model, so "@porsche" finds "1998 Porsche 911" even
  // though a title with spaces can't be typed out after an @.
  const { data: carData } = useGetCarsQuery(
    { search: mentionQuery ?? '', limit: MAX_CARS },
    { skip: skip || !offerCars },
  );
  const cars = offerCars ? ((carData?.entries ?? []) as GarageCar[]) : [];

  const hasResults = users.length > 0 || cars.length > 0;

  const handleChangeText = useCallback((text: string) => {
    // Detect if the last word is an @mention
    const match = text.match(/@(\w*)$/);
    if (match) {
      setMentionQuery(match[1]);
    } else {
      setMentionQuery(null);
    }
    onChangeText(text, Array.from(mentionedIds.current));
  }, [onChangeText]);

  const selectUser = useCallback((user: any) => {
    const userId = user.user_id;
    const username = user.username;
    mentionedIds.current.add(userId);

    // Replace the partial @query with the full @username
    const replaced = value.replace(/@(\w*)$/, `@${username} `);
    setMentionQuery(null);
    onChangeText(replaced, Array.from(mentionedIds.current));
    onMentionUser?.(user);
  }, [value, onChangeText, onMentionUser]);

  /**
   * A car is stored as `@[Title](car:id)` — see utils/mentions. The id has to
   * travel with it because cars have no unique handle to look up later.
   */
  const selectCar = useCallback((car: GarageCar) => {
    // A function replacer, not a string: a car titled "$1000 Miata" would
    // otherwise have its `$1` read as the captured query.
    const token = `${buildCarMention(car)} `;
    const replaced = value.replace(/@(\w*)$/, () => token);
    setMentionQuery(null);
    onChangeText(replaced, Array.from(mentionedIds.current));
  }, [value, onChangeText]);

  const open = mentionQuery !== null && hasResults;
  /** A caller's own corner radius, so the list's top corners match the field's. */
  const fieldRadius = (StyleSheet.flatten(style) as any)?.borderRadius as number | undefined;
  useEffect(() => { onSuggestionsOpenChange?.(open); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  // Down with the field, so a host that made room takes it back.
  useEffect(() => () => { onSuggestionsOpenChange?.(false); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={[styles.wrapper, containerStyle]}>
      {open && (
        <View style={[
          styles.dropdown,
          // Above the field: a composer sits on the keyboard, so below it
          // there's no room.
          styles.dropdownAbove,
          // Black and flush on the field, its top corners matching the
          // field's — see attachedList.
          attachedList.listAbove,
          { borderColor: c.inputBorder },
          fieldRadius != null && { borderTopLeftRadius: fieldRadius, borderTopRightRadius: fieldRadius },
        ]}>
          {/* Rendered with map() rather than a FlatList: this input often lives
              inside a ScrollView, and a nested VirtualizedList warns/breaks. The
              suggestion list is tiny (≤8), so a plain map is the right tool. */}
          {users.slice(0, MAX_USERS).map((item: any) => (
            <TouchableOpacity
              key={`u_${item.user_id}`}
              style={[styles.resultRow, { borderBottomColor: c.border }]}
              onPress={() => selectUser(item)}
              activeOpacity={0.7}
            >
              <Avatar user={item} size={28} />
              <Text style={[styles.label, { color: c.fg }]} numberOfLines={1}>@{item.username}</Text>
            </TouchableOpacity>
          ))}

          {/* Only labelled when both kinds are on screen — with one kind
              showing, a heading is a line of furniture over a list of four. */}
          {cars.length > 0 && users.length > 0 && (
            <Text style={[styles.sectionLabel, { color: c.grey, borderTopColor: c.border }]}>CARS</Text>
          )}

          {cars.slice(0, MAX_CARS).map((car) => {
            const thumb = imageUrl(car.profile_image, 'thumb') ?? firstGalleryUrl(car.gallery, 'thumb');
            return (
              <TouchableOpacity
                key={`c_${car.internal_id}`}
                style={[styles.resultRow, { borderBottomColor: c.border }]}
                onPress={() => selectCar(car)}
                activeOpacity={0.7}
              >
                {thumb ? (
                  <Image small source={{ uri: thumb }} style={styles.carThumb} contentFit="cover" />
                ) : (
                  <View style={[styles.carThumb, styles.carThumbEmpty, { backgroundColor: c.segment }]}>
                    <CarIcon size={14} color={c.grey} />
                  </View>
                )}
                <Text style={[styles.label, { color: c.fg }]} numberOfLines={1}>
                  {carDisplayName(car)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
      {/* A bare TextInput in the form-field look, not gandini's TextField:
          its hosts shape it themselves (the Composer's pill grows into a box
          as it wraps — `style` and `onContentSizeChange`), which TextField
          doesn't take. A caller's `style` is laid over the look. */}
      <TextInput
        ref={ref}
        value={value}
        onChangeText={handleChangeText}
        placeholder={placeholder}
        placeholderTextColor={placeholderTextColor ?? c.placeholder}
        // No height of our own: a multiline field sizes to its text. Pinning
        // it to the last content size stuck it at one line — the new
        // architecture only reports a content size when the layout changes,
        // and a pinned height means the layout never does.
        style={[
          styles.field,
          multiline && styles.multi,
          { backgroundColor: c.inputBg, borderColor: c.inputBorder, color: c.fg },
          style,
          open && attachedList.fieldOpenAbove,
        ]}
        multiline={multiline}
        maxLength={maxLength}
        onContentSizeChange={onContentSizeChange}
        onFocus={onFocus}
        onBlur={onBlur}
        autoFocus={autoFocus}
        // Stated rather than left to the defaults. `spellCheck` in particular
        // only follows `autoCorrect` when neither is given, so anything that
        // touched one of them silently turned the other off too.
        autoCorrect={!disableSuggestions}
        spellCheck={!disableSuggestions}
        autoCapitalize={disableSuggestions ? 'none' : 'sentences'}
        keyboardType="default"
      />
    </View>
  );
});

export default MentionInput;

const styles = StyleSheet.create({
  wrapper:     { position: 'relative' },
  // The form field's look — what the app's text fields wore before gandini.
  field: {
    borderWidth: 1, borderRadius: FORM_RADIUS,
    paddingHorizontal: 14, paddingVertical: 12,
    ...INPUT_TEXT,
  },
  multi: { lineHeight: INPUT_LINE_HEIGHT, minHeight: 110, textAlignVertical: 'top' },
  dropdown:   {
    position: 'absolute',
    left: 0,
    right: 0,
    maxHeight: 280,
    zIndex: 999,
  },
  dropdownAbove:  { bottom: '100%' },
  resultRow:  {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  label:      { fontSize: 14, fontFamily: FONT_INTER.semibold, flexShrink: 1 },
  sectionLabel: {
    fontSize: 10, fontFamily: FONT_INTER.extrabold, letterSpacing: 0.7,
    paddingHorizontal: 12, paddingTop: 8, paddingBottom: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  // Rectangular, not a circle: it's a car, and a round crop of a car is
  // mostly bodywork.
  carThumb:      { width: 34, height: 26, borderRadius: 5 },
  carThumbEmpty: { alignItems: 'center', justifyContent: 'center' },
});
