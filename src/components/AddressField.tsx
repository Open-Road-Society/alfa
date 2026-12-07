import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { TextField, Dropdown } from 'gandini';
import type { IconName } from 'gandini';
import { useKeyboardRoom } from '../keyboard/FormScrollView';
import {
  useLazySearchPlacesQuery, useLazyGetPlaceDetailsQuery,
} from '../api/orsApi';
import type { PlaceDetail, PlacePrediction } from '../types/ors';


/** About five suggestions' worth, kept clear above the keyboard while typing. */
const SUGGESTIONS_ROOM = 250;
/**
 * A text input that suggests addresses as you type.
 *
 * ## It is a text field first
 *
 * Whatever is typed is the value, always. Picking a suggestion fills the field
 * in and hands back a coordinate; ignoring the list entirely and typing "the
 * lay-by past the second bridge" is a perfectly good answer for a photo spot
 * and has to keep working. That's also what makes the failure mode acceptable:
 * with no maps key configured, or Google down, the suggestions simply never
 * appear and the field is the plain input it always was.
 *
 * ## Billing shapes the behaviour
 *
 * Google bills autocomplete per request. Two things keep that honest:
 *
 *   - A debounce, so a request goes out when typing pauses rather than per
 *     keystroke.
 *   - A session token, generated here, sent with every prediction request and
 *     then with the details call for the one chosen. Google bills that whole
 *     interaction as one session; without it, each keystroke is billed
 *     separately. A new token starts after each pick, because that ends the
 *     session as far as Google is concerned.
 */

const DEBOUNCE_MS = 350;
/** Matches horacio's MIN_QUERY — below this the server returns nothing anyway. */
const MIN_QUERY = 3;

/** Opaque to us; it only has to be unique per interaction. */
function newSessionToken(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface AddressFieldProps {
  value: string;
  onChangeText: (text: string) => void;
  /**
   * A suggestion was picked. The text has already been applied; this carries
   * the coordinate that came with it, which is the part a caller can't get from
   * the text alone.
   */
  onPlacePicked?: (place: PlaceDetail) => void;
  placeholder?: string;
  /** Biases ranking towards where the member is. Never filters. */
  near?: { lat: number; lng: number } | null;
  style?: any;
  /** No longer used — the field is gandini's TextField, which draws its own box. Kept so callers still type-check. */
  inputStyle?: any;
  /** An icon at the field's start — a search glyph. */
  icon?: IconName;
  /**
   * Draw the suggestions over whatever is below the field instead of pushing
   * it down. For a field above a map, where the list otherwise shoves the map
   * off the screen. Only where nothing above the field clips its overflow —
   * inside a scrolling form the in-flow list is the one that works.
   */
  floating?: boolean;
}

export default function AddressField({
  value, onChangeText, onPlacePicked, placeholder, near, style, icon, floating = false,
}: AddressFieldProps) {
  const askRoom = useKeyboardRoom();
  const [search, { isFetching }] = useLazySearchPlacesQuery();
  const [fetchDetails] = useLazyGetPlaceDetailsQuery();

  const [predictions, setPredictions] = useState<PlacePrediction[]>([]);
  const [open, setOpen] = useState(false);
  const session = useRef(newSessionToken());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /**
   * Suppresses the search that would otherwise follow a pick.
   *
   * Choosing a suggestion sets the text, which looks exactly like typing it —
   * so without this the list would immediately re-open showing the thing that
   * was just chosen.
   */
  const justPicked = useRef(false);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);

    if (justPicked.current) {
      justPicked.current = false;
      return;
    }

    const q = value.trim();
    if (q.length < MIN_QUERY) {
      setPredictions([]);
      return;
    }

    timer.current = setTimeout(async () => {
      try {
        const result = await search({
          q,
          session: session.current,
          ...(near ? { lat: near.lat, lng: near.lng } : {}),
        }).unwrap();
        setPredictions(result.predictions ?? []);
        setOpen(true);
      } catch {
        // Silent: the field still works as a plain input, which is the whole
        // fallback. An error here is not the member's problem.
        setPredictions([]);
      }
    }, DEBOUNCE_MS);

    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [value, near?.lat, near?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = useCallback(async (prediction: PlacePrediction) => {
    justPicked.current = true;
    setOpen(false);
    setPredictions([]);

    // The label goes in immediately — the details round trip shouldn't make the
    // field look like the tap didn't register.
    onChangeText(prediction.primary);

    try {
      const { place } = await fetchDetails({
        place_id: prediction.place_id,
        session: session.current,
      }).unwrap();
      if (place) onPlacePicked?.(place);
    } catch {
      // The text is already set, which is most of the value. Only the
      // coordinate is lost, and every caller treats that as optional.
    } finally {
      // The session ended with that details call, whether or not it worked.
      session.current = newSessionToken();
    }
  }, [fetchDetails, onChangeText, onPlacePicked]);

  const showList = open && predictions.length > 0;

  return (
    // Above its later siblings while the list is out, so the list lands on top of them.
    // Raised whenever it floats, not only while the list is open: a zIndex
    // that changes re-orders the native views, and the TextInput taken out and
    // put back loses focus — the list would close on the first suggestion.
    // (The same fix as AutocompleteField's.)
    <View style={[style, floating && styles.floatingHost]}>
      <TextField
        value={value}
        onChange={onChangeText}
        onFocus={() => {
          setOpen(predictions.length > 0);
          // Room for the suggestions under the field — see FormScrollView.
          askRoom(SUGGESTIONS_ROOM);
        }}
        onBlur={() => askRoom(0)}
        placeholder={placeholder}
        icon={icon}
        busy={isFetching}
        autoCorrect={false}
      />

      {showList && (
        <View style={floating ? styles.floatingList : styles.list}>
          <Dropdown
            rows={predictions.map((p) => ({
              key: p.place_id,
              item: { id: p.place_id, label: p.primary, icon: 'pin' as const },
              sub: p.secondary,
              onPress: () => pick(p),
            }))}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // In flow, under the field.
  list: { marginTop: 4 },
  // The floating variant: pinned under the field, over whatever follows.
  floatingHost: { zIndex: 50, elevation: 50 },
  floatingList: {
    position: 'absolute', left: 0, right: 0, top: '100%', marginTop: 4,
    shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.35, shadowRadius: 16,
    elevation: 12,
  },
});
