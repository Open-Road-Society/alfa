import React, { useState, useEffect } from 'react';
import { View, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { Text } from '../../theme/Text';
import { TextField, Dropdown, usePalette } from 'gandini';
import type { IconName } from 'gandini';
import { useRoomAbove } from '../../keyboard/FormScrollView';
import { useGetPhotoSpotsQuery } from '../../api/orsApi';
import { Image } from '../ui/AppImage';
import Avatar, { type AvatarUser } from '../ui/Avatar';
import { Search, X, User as UserIcon, Car as CarIcon, Flag, Users as UsersIcon, MapPin } from 'lucide-react-native';
import { SpotPicker } from '../../photography';
import {
  useSearchQuery, useGetPreviouslyTaggedPhotoSpotsQuery, useGetPreviouslyTaggedUsersQuery,
} from '../../api/apiService';
import GarageCarStrip from './GarageCarStrip';
import TagCardStrip, { type TagCard } from './TagCardStrip';
import { toPerson } from '../../utils/person';
import { firstGalleryUrl, imageUrl, carHeroUrl } from '../../utils/image';
import { useColors } from '../../hooks/useColors';
import { useAppSelector } from '../../store/store';
import { contrastText, useBrandColor } from '../../hooks/useBrandColor';
import { PILL_RADIUS, COLOR_WHITE, FORM_RADIUS, INPUT_TEXT } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts'
import { avatarColorFor, initialsFor } from '../../utils/avatarColor';

export type TagKind = 'user' | 'car' | 'event' | 'group' | 'spot';
export interface TagItem {
  id: string;
  label: string;
  kind: TagKind;
  /**
   * A gallery filename for a member (the Avatar resolves it) or a resolved URL
   * for a car. Optional: a tag is still a tag without a picture.
   */
  image?: string | null;
  /** The member themself, for the Avatar in a suggestion — initials and colour when there's no photo. */
  avatarUser?: AvatarUser;
}

/** A member as a tag — the picker's, and an @ picked in the post's words (MentionInput). */
export const userTag = (u: any): TagItem => ({
  id: u.user_id || u.internal_id,
  // Username only, no @ — a member's name finds them but is never shown.
  label: u.username || 'Member',
  kind: 'user',
  image: u.gallery?.[0]?.filename ?? u.profilePicture ?? null,
  avatarUser: u,
});

/** A kind's glyph, on a suggestion with no picture. */
const KIND_ICON: Record<TagKind, IconName> = { user: 'user', car: 'car', event: 'calendar', group: 'users', spot: 'pin' };

/** The most a row's suggestions take before they scroll — about five rows. */
const SUGGEST_MAX_H = 220;

// Small debounce so each row's search only fires when typing settles.
function useDebounced(value: string, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value.trim()), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

interface RowProps {
  title: string;
  placeholder: string;
  Icon: any;
  accent: string;
  query: string;
  onQuery: (s: string) => void;
  selected: TagItem[];
  suggestions: TagItem[];   // matches from the active search (≥2 chars)
  onToggle: (t: TagItem) => void;
  /** Sits between the selected chips and the search field — see the cars row. */
  above?: React.ReactNode;
}

/**
 * A tag card's frame: the kind's icon
 * and title, and how many are picked. Shared with the location card
 * (PostLocationField), so the two read as one set.
 */
export function TagCardFrame({ title, Icon, count, accent, children }: {
  title: string;
  Icon: React.ComponentType<{ size?: number; color?: string }>;
  count: number;
  accent: string;
  children: React.ReactNode;
}) {
  const colors = useColors();
  const p = usePalette();
  return (
    // A card per kind rather than three bands divided by hairlines: tagging a
    // person and tagging a car are separate jobs, and stacked rules made them
    // read as one long form you scroll through by accident.
    <View style={styles.row}>
      <View style={styles.rowHeader}>
        <Icon size={15} color={p.ink} />
        <Text style={[styles.rowTitle, { color: colors.fg }]}>{title}</Text>
        {count > 0 && (
          <View style={[styles.countPill, { backgroundColor: accent }]}>
            <Text style={[styles.countText, { color: contrastText(accent) }]}>{count}</Text>
          </View>
        )}
      </View>
      {children}
    </View>
  );
}

/** A picked tag: its picture, its name and an X, filled in the accent — tap to take it off. */
export function TagChip({ tag: t, accent, onPress, Icon }: {
  tag: TagItem;
  accent: string;
  onPress: () => void;
  /** Drawn at the chip's left end when the tag has no picture — the location's pin. */
  Icon?: React.ComponentType<{ size?: number; color?: string }>;
}) {
  // A member's chip is the sunk ground with ink type (black and white on the
  // dark theme); the others keep the accent.
  const p = usePalette();
  const isUser = t.kind === 'user';
  const bg = isUser ? p.sunk : accent;
  const onAccent = isUser ? p.ink : contrastText(accent);
  return (
    <TouchableOpacity style={[styles.chip, { backgroundColor: bg }]} onPress={onPress} activeOpacity={0.8}>
      {/* The picture from the suggestion, carried onto the chip. */}
      {t.kind === 'user' ? (
        <Avatar user={t.avatarUser ?? { username: t.label.replace(/^@/, '') }} size={22} />
      ) : t.image ? (
        <Image source={{ uri: t.image }} style={styles.chipThumb} contentFit="cover" />
      ) : Icon ? (
        <View style={styles.chipGlyph}><Icon size={13} color={onAccent} /></View>
      ) : null}
      {/* A member's name without the @ — older drafts and tags still carry one. */}
      <Text style={[styles.chipText, { color: onAccent }]} numberOfLines={1}>{t.kind === 'user' ? t.label.replace(/^@/, '') : t.label}</Text>
      <X size={12} color={onAccent} />
    </TouchableOpacity>
  );
}

/**
 * One kind of tag: what's picked, and a search for more.
 *
 * Above the search, a row of photo tiles to tag with a tap (`above`): your
 * own cars on the cars card, and on the people and spots cards what you've
 * tagged lately (captioned "Recently tagged" on the spots card).
 */
function TagRow({ title, placeholder, Icon, accent, query, onQuery, selected, suggestions, onToggle, above }: RowProps) {
  const selectedIds = new Set(selected.map((t) => t.id));
  const typing = query.trim().length >= 2;
  const list = suggestions.filter((i) => !selectedIds.has(i.id)).slice(0, 8);
  // On focus the field is brought down onto the keyboard, and the list gets
  // whatever's left above it, up to SUGGEST_MAX_H.
  const room = useRoomAbove(SUGGEST_MAX_H);

  /** The suggestions box is up — it and the field join while it is. */
  const suggesting = query.trim().length === 1 || typing;

  return (
    // A card per kind rather than three bands divided by hairlines: tagging a
    // person and tagging a car are separate jobs, and stacked rules made them
    // read as one long form you scroll through by accident.
    <TagCardFrame title={title} Icon={Icon} count={selected.length} accent={accent}>
      {/* Selected chips */}
      {selected.length > 0 && (
        <View style={styles.chips}>
          {selected.map((t) => (
            <TagChip key={t.id} tag={t} accent={accent} onPress={() => onToggle(t)} />
          ))}
        </View>
      )}

      {above}

      {/* Search input, with its results floating above it — above rather
          than below so the keyboard can't cover them, and floating so they
          never push the form around. Content that moved as you typed also
          had the form re-scrolling under the field on every keystroke. */}
      <View ref={room.ref} collapsable={false} style={styles.searchWrap}>
        <TextField
          value={query}
          onChange={onQuery}
          onFocus={room.onFocus}
          onBlur={room.onBlur}
          placeholder={placeholder}
          icon="search"
          clearable
          keyboard="search"
          autoCorrect={false}
          autoCapitalize="none"
          dropdown={!suggesting ? null
            : query.trim().length === 1 ? <Dropdown message="Keep typing…" />
            : list.length > 0 ? (
              <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled style={{ maxHeight: room.maxHeight }}>
                {/* A picture of the thing, so two "911"s or two Matts can be
                    told apart before one's tagged. A member's is their
                    avatar; a car's or an event's the first photo, or the
                    kind's glyph when it has none. */}
                <Dropdown
                  accent={accent}
                  rows={list.map((t) => ({
                    key: t.id,
                    item: t.kind === 'user'
                      ? { id: t.id, label: t.label, person: toPerson(t.avatarUser ?? { username: t.label.replace(/^@/, '') }) }
                      : { id: t.id, label: t.label, photoUri: t.image ?? null, icon: KIND_ICON[t.kind] },
                    add: true,
                    onPress: () => { onToggle(t); onQuery(''); },
                  }))}
                />
              </ScrollView>
            )
            : <Dropdown message="No matches" />}
        />
      </View>
    </TagCardFrame>
  );
}

interface Props {
  users: TagItem[];
  cars: TagItem[];
  events: TagItem[];
  /**
   * Groups. Opt-in: passing this array turns on the group row. Posts don't
   * pass it today, so their tag UI is unchanged; routes do.
   */
  groups?: TagItem[];
  /**
   * Photo spots — the places it was shot. Opt-in like groups: passing the
   * array turns the row on. The picker searches pinned spots by name, offers
   * the ones tagged before, and can start a new pin through `onCreateSpot`.
   */
  spots?: TagItem[];
  /** "Create a new pin" in the spots row, with the name typed. */
  onCreateSpot?: (name: string) => void;
  /**
   * Put the member's own garage above the car search as a row of tappable
   * thumbnails. On by default — searching for a car you own is the long way
   * round to a tag you could have picked from a picture.
   */
  showGarage?: boolean;
  onToggle: (t: TagItem) => void;
}

/**
 * The spots card: the same chrome as a TagRow, with the shared spot picker
 * where the search would be — it brings its own search, recents and
 * "create a new pin".
 */
function SpotTagRow({ selected, onToggle, onCreate }: {
  selected: TagItem[];
  onToggle: (t: TagItem) => void;
  onCreate?: (name: string) => void;
}) {
  const colors = useColors();
  const p = usePalette();
  const accent = useBrandColor();
  const onAccent = contrastText(accent);
  const { data: previous } = useGetPreviouslyTaggedPhotoSpotsQuery();
  const recentIds = (previous?.spots ?? []).map((s) => s.internal_id);
  // The tagged-before list carries only ids and titles; the spots themselves
  // carry the photos the tiles need. The same query SpotPicker makes for its
  // recents, so the two share one request.
  const { data: recentSpots } = useGetPhotoSpotsQuery(
    { ids: [...new Set(recentIds)].join(','), limit: 20 },
    { skip: recentIds.length === 0 },
  );
  // In the order they were tagged, latest first.
  const recentCards: TagCard[] = recentIds.flatMap((id) => {
    const spot = recentSpots?.entries.find((sp) => sp.internal_id === id);
    if (!spot) return [];
    return [{
      tag: { id, label: spot.title || 'Photo spot', kind: 'spot' as const },
      image: firstGalleryUrl(spot.gallery, 'thumb'),
      fallback: <MapPin size={22} color={colors.grey} />,
    }];
  });

  return (
    <View style={styles.row}>
      <View style={styles.rowHeader}>
        <MapPin size={15} color={p.ink} />
        <Text style={[styles.rowTitle, { color: colors.fg }]}>Tag Photo Spots</Text>
        {selected.length > 0 && (
          <View style={[styles.countPill, { backgroundColor: accent }]}>
            <Text style={[styles.countText, { color: onAccent }]}>{selected.length}</Text>
          </View>
        )}
      </View>

      {selected.length > 0 && (
        <View style={styles.chips}>
          {selected.map((t) => (
            <TouchableOpacity key={t.id} style={[styles.chip, { backgroundColor: accent }]} onPress={() => onToggle(t)} activeOpacity={0.8}>
              {/* The picture from the suggestion, carried onto the chip. */}
              {t.kind === 'user' ? (
                <Avatar user={t.avatarUser ?? { username: t.label.replace(/^@/, '') }} size={22} />
              ) : t.image ? (
                <Image source={{ uri: t.image }} style={styles.chipThumb} contentFit="cover" />
              ) : null}
              <Text style={[styles.chipText, { color: onAccent }]} numberOfLines={1}>{t.label}</Text>
              <X size={12} color={onAccent} />
            </TouchableOpacity>
          ))}
        </View>
      )}

      <TagCardStrip
        title="Recently tagged"
        cards={recentCards}
        selectedIds={selected.map((t) => t.id)}
        onToggle={onToggle}
        bleed={ROW_PAD}
      />

      <SpotPicker
        spotId={null}
        recentIds={recentIds}
        placeholder="Search pinned spots…"
        onChange={(spot) => {
          if (!spot) return;
          // Already picked: the chip's tap takes it off, so this is a no-op.
          if (selected.some((t) => t.id === spot.internal_id)) return;
          onToggle({ id: spot.internal_id, label: spot.title || 'Photo spot', kind: 'spot' });
        }}
        onCreateNew={(name) => onCreate?.(name)}
        // The same box and search glyph as the other tag searches.
        boxStyle={[styles.inputBox, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}
        leading={<Search size={15} color={colors.grey} />}
        inputStyle={[styles.input, { color: colors.fg }]}
      />
    </View>
  );
}

export default function PostTagPicker({ users, cars, events, groups, spots, onCreateSpot, showGarage = true, onToggle }: Props) {
  const colors = useColors();
  const p = usePalette();
  // One colour for every kind of tag: the chips name the kind by their
  // picture and their row, not by a colour each.
  const brand = useBrandColor();

  const [userQ, setUserQ]   = useState('');
  const [carQ, setCarQ]     = useState('');
  const [eventQ, setEventQ] = useState('');
  const [groupQ, setGroupQ] = useState('');
  const dUser  = useDebounced(userQ);
  const dCar   = useDebounced(carQ);
  const dEvent = useDebounced(eventQ);
  const dGroup = useDebounced(groupQ);

  const { data: userSearch }  = useSearchQuery(dUser,  { skip: dUser.length < 2 });
  const { data: carSearch }   = useSearchQuery(dCar,   { skip: dCar.length < 2 });
  const { data: eventSearch } = useSearchQuery(dEvent, { skip: dEvent.length < 2 });
  const { data: groupSearch } = useSearchQuery(dGroup, { skip: !groups || dGroup.length < 2 });

  const toCar   = (c: any): TagItem => ({
    id: c.internal_id,
    label: [c.year, c.make, c.model].filter(Boolean).join(' ') || c.title || 'Car',
    kind: 'car',
    image: carHeroUrl(c, 'thumb'),
  });
  const toEvent = (e: any): TagItem => ({
    id: e.internal_id,
    label: e.title || 'Event',
    kind: 'event',
    image: firstGalleryUrl(e.gallery, 'thumb') ?? (e.hero_image ? imageUrl(e.hero_image, 'thumb') : null),
  });
  // What you've tagged before, as tiles over each search — see TagRow.
  const { data: recentUsers }  = useGetPreviouslyTaggedUsersQuery();
  const myId = useAppSelector((s) => s.auth.userInfo?.user_id);
  // Never yourself: tagging yourself in your own post isn't a shortcut anyone needs.
  const userCards: TagCard[] = (recentUsers?.users ?? []).filter((u: any) => !myId || u.user_id !== myId).map((u: any) => ({
    tag: userTag(u),
    image: imageUrl(u.gallery?.[0]?.filename ?? u.profilePicture, 'thumb'),
    // No photo: the tile is their colour, their initials white on it — the
    // whole tile, rather than an avatar's disc sat in a black one.
    fallback: <Text style={[styles.tileInitials, { color: p.ink }]}>{initialsFor({ firstName: u.firstName, lastName: u.lastName, username: u.username })}</Text>,
    fallbackBg: u.avatarColor || avatarColorFor(u.user_id ?? u.username),
  }));

  const toGroup = (g: any): TagItem => ({ id: g.internal_id, label: g.title || 'Group', kind: 'group' });

  return (
    <View>
      <View style={[styles.hr, { backgroundColor: p.edge }]} />
      <TagRow
        title="Tag People" placeholder="Search members…" Icon={UserIcon} accent={brand}
        query={userQ} onQuery={setUserQ} selected={users}
        suggestions={(userSearch?.users ?? []).map(userTag)}
        onToggle={onToggle}
        above={<TagCardStrip cards={userCards} selectedIds={users.map((t) => t.id)} onToggle={onToggle} bleed={ROW_PAD} />}
      />
      <View style={[styles.hr, { backgroundColor: p.edge }]} />
      <TagRow
        title="Tag Cars"
        // The field is for cars that aren't yours; yours are the row above it.
        placeholder={showGarage ? 'Search other cars…' : 'Search cars…'}
        Icon={CarIcon} accent={brand}
        query={carQ} onQuery={setCarQ} selected={cars}
        suggestions={(carSearch?.cars ?? []).map(toCar)}
        onToggle={onToggle}
        above={showGarage
          ? <GarageCarStrip selectedIds={cars.map((c) => c.id)} onToggle={onToggle} bleed={ROW_PAD} />
          : undefined}
      />
      <View style={[styles.hr, { backgroundColor: p.edge }]} />
      <TagRow
        title="Tag Events" placeholder="Search events…" Icon={Flag} accent={brand}
        query={eventQ} onQuery={setEventQ} selected={events}
        suggestions={(eventSearch?.events ?? []).map(toEvent)}
        onToggle={onToggle}
      />
      <View style={[styles.hr, { backgroundColor: p.edge }]} />
      {groups && (
        <TagRow
          title="Tag Groups" placeholder="Search groups…" Icon={UsersIcon} accent={brand}
          query={groupQ} onQuery={setGroupQ} selected={groups}
          suggestions={(groupSearch?.groups ?? []).map(toGroup)}
            onToggle={onToggle}
        />
      )}
      {spots && <SpotTagRow selected={spots} onToggle={onToggle} onCreate={onCreateSpot} />}
    </View>
  );
}

/**
 * A tag section's side padding — the form's own gutter, so its title and
 * search line up with the fields above. The tile strips bleed out past it to
 * the screen's edges.
 */
export const ROW_PAD = 12;

const styles = StyleSheet.create({
  // A grey rule between the sections, edge to edge.
  // Pulls the next section up a little: less room between the rule and its title.
  hr: { height: 1, marginTop: 12, marginBottom: -10 },
  // Full width, straight on the form's ground: no card, no margin of its own.
  row: {
    marginTop: 12,
    paddingHorizontal: ROW_PAD, paddingTop: 12, paddingBottom: 12,
  },
  // Just the title, in white — the accent colour lives on the chips and count
  // now, where it marks what's been tagged rather than decorating the card.
  rowHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 7,
    marginBottom: 12,
  },
  // The same as Optional Details' title above, so the form's section heads match.
  rowTitle:     { fontSize: 15, fontFamily: FONT_INTER.bold },
  countPill:    { minWidth: 18, height: 18, borderRadius: PILL_RADIUS, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
  countText:    { color: COLOR_WHITE, fontSize: 11, fontFamily: FONT_INTER.extrabold },

  chips:        { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  // A picture at the left end, the name, the X: padded less on the picture's
  // side, so it sits near the chip's round end.
  chip:         { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 4, paddingRight: 10, height: 30, borderRadius: PILL_RADIUS },
  chipThumb:    { width: 22, height: 22, borderRadius: 11 },
  chipGlyph:    { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  chipText:     { color: COLOR_WHITE, fontSize: 12, fontFamily: FONT_INTER.bold, maxWidth: 150 },

  // Outlined like the form's other fields.
  // The spot picker's search box (SpotPicker draws it) — the form-field look.
  inputBox:     { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderRadius: FORM_RADIUS },
  input:        { ...INPUT_TEXT, flex: 1, padding: 0 },

  // Raised for good, not only while the list shows — a zIndex that changes
  // re-orders the native views and the field loses focus mid-word.
  searchWrap:   { zIndex: 20, elevation: 20 },
  suggestHeader:{ fontSize: 11, fontFamily: FONT_INTER.bold, textTransform: 'uppercase', letterSpacing: 0.4, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 4 },

  tileInitials: { fontSize: 24, fontFamily: FONT_INTER.bold, letterSpacing: 0.5 },
});
