import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View, TouchableOpacity, StyleSheet, Modal, Pressable, FlatList, Keyboard, Platform,
} from 'react-native';
import { Text } from '../../theme/Text';
import { SearchField, Tabs, usePalette, RADIUS } from 'gandini';
import { useNavigation } from '@react-navigation/native';
import { useGroupSummary } from '../../providers/GroupSummaryProvider';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSearchQuery } from '../../api/apiService';
import KeyboardAvoidingView from '../../keyboard/KeyboardAvoidingView';
import MemberRow from '../members/MemberRow';
import { GandiniGarageCarCard } from '../gandini/feedCards';
import FeedItemCard from '../cards/FeedItemCard';
import EventGridCard from '../society/EventGridCard';
import RallyCard from '../rallys/RallyCard';
import GroupCard from '../groups/GroupCard';
import RouteCard from '../cards/RouteCard';
import ListingCard from '../marketplace/ListingCard';
import ArticleCard from '../articles/ArticleCard';
import { priceLabel } from '../marketplace/listingFormat';
import { stripHtml } from '../../utils/text';
import type { AppStackParamList } from '../../navigation/types';
import { withAlpha } from '../../theme/colors';
import { FONT_INTER } from '../../constants/fonts';

type NavProp = NativeStackNavigationProp<AppStackParamList>;

/** One row, whatever it turned out to be. */
type Hit = {
  id: string;
  kind: string;
  /** What the row is called, and what goes under it. */
  title: string;
  subtitle?: string;
  /** The record itself, for its type's card. */
  item: any;
  /** `openGroup` routes a group by membership — see GroupSummaryProvider. */
  go: (nav: NavProp, openGroup: (groupId: string) => void) => void;
};

/**
 * How each collection the server returns becomes a row.
 *
 * Ordered as it reads: people first, then the things they've made, then the
 * places they gather. The server's key is the contract — `label` in
 * horacio's searchController — so adding a collection there means adding a
 * line here and nothing else.
 */
const SECTIONS: {
  key: string;
  kind: string;
  toHit: (item: any) => Hit;
}[] = [
  {
    key: 'users', kind: 'Member',
    toHit: (u) => ({
      id: `user-${u.user_id}`, kind: 'Member',
      item: u,
      title: `@${u.username}`,
      go: (nav) => nav.navigate('UserDetail', { userId: u.user_id, username: u.username }),
    }),
  },
  {
    key: 'cars', kind: 'Car',
    toHit: (c) => ({
      id: `car-${c.internal_id}`, kind: 'Car',
      item: c,
      title: c.title || [c.year, c.make, c.model].filter(Boolean).join(' ') || 'Car',
      subtitle: c.title ? [c.year, c.make, c.model].filter(Boolean).join(' ') : c.type,
      go: (nav) => (nav as any).navigate('CarDetail', { carId: c.internal_id }),
    }),
  },
  {
    key: 'posts', kind: 'Post',
    toHit: (p) => ({
      id: `post-${p.internal_id}`, kind: 'Post',
      item: p,
      title: p.title || '(Untitled)',
      subtitle: p.body ? stripHtml(p.body) : undefined,
      go: (nav) => nav.navigate('PostDetailModal', { postId: p.internal_id }),
    }),
  },
  {
    key: 'events', kind: 'Event',
    toHit: (e) => ({
      id: `event-${e.internal_id}`, kind: 'Event',
      item: e,
      title: e.title || 'Event',
      subtitle: e.location || (e.body ? stripHtml(e.body) : undefined),
      go: (nav) => nav.navigate('EventDetailModal', { eventId: e.internal_id }),
    }),
  },
  {
    key: 'rallys', kind: 'Rally',
    toHit: (r) => ({
      id: `rally-${r.internal_id}`, kind: 'Rally',
      item: r,
      title: r.title || 'Rally',
      subtitle: r.location || (r.body ? stripHtml(r.body) : undefined),
      go: (nav) => nav.navigate('RallyDetailModal', { rallyId: r.internal_id }),
    }),
  },
  {
    key: 'groups', kind: 'Group',
    toHit: (g) => ({
      id: `group-${g.internal_id}`, kind: 'Group',
      item: g,
      title: g.title || 'Group',
      subtitle: g.subtitle || g.region || undefined,
      go: (_nav, openGroup) => openGroup(g.internal_id),
    }),
  },
  {
    key: 'routes', kind: 'Route',
    toHit: (r) => ({
      id: `route-${r.internal_id}`, kind: 'Route',
      item: r,
      title: r.title || 'Route',
      subtitle: [r.start_place, r.end_place].filter(Boolean).join(' → ') || undefined,
      go: (nav) => nav.navigate('RouteDetailModal', { routeId: r.internal_id }),
    }),
  },
  {
    /**
     * The marketplace. Its own kind rather than folded in with posts: a
     * listing is a different question ("can I buy this?") and the price is
     * what makes the row worth reading at a glance.
     */
    key: 'marketplace', kind: 'Listing',
    toHit: (l) => ({
      id: `listing-${l.internal_id}`, kind: 'Listing',
      item: l,
      title: l.title || 'Listing',
      subtitle: [
        priceLabel(l),
        l.sold ? 'Sold' : null,
        [l.year, l.make, l.model].filter(Boolean).join(' ') || null,
      ].filter(Boolean).join(' · ') || undefined,
      go: (nav) => nav.navigate('ListingDetailModal', { listingId: l.internal_id }),
    }),
  },
  {
    key: 'articles', kind: 'Article',
    toHit: (a) => ({
      id: `article-${a.internal_id}`, kind: 'Article',
      item: a,
      title: a.title || 'Article',
      subtitle: a.body ? stripHtml(a.body) : undefined,
      go: (nav) => nav.navigate('ArticleDetail', { articleId: a.internal_id }),
    }),
  },
];

/**
 * Search, over whatever you were already looking at.
 *
 * A field on a blurred copy of the screen rather than a page of its own. Search
 * is something you do *while* somewhere, and pushing a route for it meant
 * leaving the place you were searching from and coming back to the top of it.
 * The blur keeps that place visible behind the answer, so dismissing puts you
 * back exactly where you were instead of re-entering.
 *
 * One type at a time, picked with the tabs (the types this search turned
 * up, the first shown to begin with) — each in the card it wears everywhere
 * else, gandini's where there is one.
 */
export default function SearchOverlay({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const p = usePalette();
  const navigation = useNavigation<NavProp>();
  const { openGroup } = useGroupSummary();

  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  /**
   * The type being shown — one at a time, picked with the tabs. Null until
   * picked: then the first type this search turned up (see `shown`).
   */
  const [kind, setKind] = useState<string | null>(null);

  // Typing is faster than the network. Without this every keystroke is a
  // request, and the answers arrive out of order.
  useEffect(() => {
    const id = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(id);
  }, [query]);

  /**
   * Back to empty — the query, the debounced copy of it, and the type filter.
   *
   * All three, because clearing only the field leaves `debounced` holding the
   * last search: the results below stay on screen and the tabs keep counting
   * a query that no longer exists.
   */
  const clear = useCallback(() => {
    setQuery('');
    setDebounced('');
    setKind(null);
  }, []);

  /**
   * Cleared on the way out *and* on the way in.
   *
   * Closing is the moment it's asked for, and that's what the prop change
   * below does. But the overlay never unmounts — it's a `Modal` inside a
   * header that lives on every screen — so its state outlives any single
   * close, and any path that gets it back on screen without `visible` having
   * cycled would reopen on the last search. Clearing on open too makes "fresh
   * every time" true by construction rather than by covering each route out.
   */
  useEffect(() => { clear(); }, [visible, clear]);

  const ready = debounced.length >= 2;
  const { data, isFetching } = useSearchQuery(debounced, { skip: !ready });

  /** How many of each type the current search found, for the tab labels. */
  const counts = useMemo<Record<string, number>>(() => {
    const out: Record<string, number> = {};
    if (!data) return out;
    for (const section of SECTIONS) {
      const rows = Array.isArray(data[section.key]) ? data[section.key] : [];
      if (rows.length > 0) out[section.kind] = rows.length;
    }
    return out;
  }, [data]);

  /**
   * The type on screen: the one picked, while this search still has it, else
   * the first it turned up, in SECTIONS' order (members, then cars …). No
   * "All": each type reads as its own list, in its own cards, and the tabs
   * move between them.
   */
  const present = SECTIONS.filter((sec) => counts[sec.kind]);
  const shown = kind && counts[kind] ? kind : present[0]?.kind ?? null;

  const hits = useMemo<Hit[]>(() => {
    if (!data || !shown) return [];
    const section = SECTIONS.find((sec) => sec.kind === shown)!;
    const rows = Array.isArray(data[section.key]) ? data[section.key] : [];
    // The server's order: newest first, and for members, the ones the search
    // names before the ones with that make in their garage. (Re-ranking by
    // title here used to undo the recency — the newest Porsche could sit
    // anywhere among the rest.)
    return rows.map(section.toHit);
  }, [data, shown]);

  const dismiss = (then?: () => void) => {
    Keyboard.dismiss();
    clear();
    onClose();
    then?.();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => dismiss()} statusBarTranslucent navigationBarTranslucent>
      {/* The screen behind, softened rather than replaced.
          `blurMethod` is what gives Android a real backdrop blur — without it
          expo-blur degrades to a flat wash there and the feed stays legible
          straight through the results. */}
      <Pressable
        // The page tone, nearly solid: the screen behind is only a hint. Dark,
        // that's near-black (it was the card grey at 0.88, and the feed read
        // through), so the card-grey results stand off it; light, the white
        // result cards do the same.
        style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(p.page, 0.95) }]}
        onPress={() => dismiss()}
      />

      {/* The sheet stops above the keyboard (keyboard/KeyboardAvoidingView), so
          the list scrolls inside a real viewport. */}
      <KeyboardAvoidingView
        style={[styles.sheet, { paddingTop: insets.top + 14 }]}
        pointerEvents="box-none"
      >
        {/* ── The field, and the way out beside it ──
            gandini's SearchField, as every list's search. The ✕ is its own
            control at the end of the row, not only the field's clear — that
            one turns into "clear" the moment you've typed anything. */}
        <View style={styles.topBar}>
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="Search"
            autoFocus
          />
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={() => dismiss()}
            hitSlop={12}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Close search"
          >
            <X size={22} color={p.ink} strokeWidth={2.4} />
          </TouchableOpacity>
        </View>

        {/* ── Filters ──
            Only the types this search actually turned up. A tab that leads to
            "nothing found" is a dead end, and which types are even present
            changes with every query. Main tabs, as on home: picking a type is
            choosing a kind of thing. The row scrolls, bled past the sheet's
            padding so it runs off the edge rather than stopping short of it. */}
        {ready && present.length > 0 && (
          <View style={styles.tabs}>
            {/* The home header's tabs (gandini's Tabs, on the buttons' corner). */}
            <Tabs
              items={present.map((sec) => ({ key: sec.kind, label: plural(sec.kind), count: counts[sec.kind] }))}
              value={shown ?? ''}
              onChange={setKind}
              inset={SHEET_PAD}
              corner="soft"
            />
          </View>
        )}

        {/* ── Results ── */}
        <FlatList
          // Without this the list sizes to its content and overflows the sheet
          // rather than scrolling within it — the reason it barely moved.
          style={styles.listFlex}
          data={hits}
          keyExtractor={(h) => h.id}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
          ListEmptyComponent={
            <Text style={[styles.empty, { color: p.muted }]}>
              {!ready
                ? 'Type at least two characters'
                : isFetching
                  ? 'Searching…'
                  : `Nothing found for “${debounced}”`}
            </Text>
          }
          renderItem={({ item }) => (
            <ResultCard hit={item} open={() => dismiss(() => item.go(navigation, openGroup))} />
          )}
        />
      </KeyboardAvoidingView>
    </Modal>
  );
}

/**
 * A result as its type's own card — the one it wears everywhere else — rather
 * than a generic row. `open` closes the sheet first and then goes: iOS won't
 * push a screen while this Modal is still on its way out.
 */
function ResultCard({ hit, open }: { hit: Hit; open: () => void }) {
  const it = hit.item;
  const p = usePalette();
  switch (hit.kind) {
    // A member row's fill is a faint wash, made for a plain page. Over this
    // sheet the screen behind read straight through it, so here it sits on a
    // solid card.
    case 'Member':  return (
      <View style={[styles.solid, { backgroundColor: p.card }]}>
        {/* No margin of its own: the row fills the card exactly, one surface. */}
        <MemberRow user={it} onPress={open} style={styles.bare} />
      </View>
    );
    // A car as a garage shows it — not the feed's "@someone added a car" card.
    case 'Car':     return <GandiniGarageCarCard car={it} hideByline onPress={open} style={styles.flush} />;
    case 'Post':    return <FeedItemCard post={it} onPress={open} />;
    case 'Event':   return <EventGridCard event={it} onPress={open} />;
    case 'Rally':   return <RallyCard rally={it} onPress={open} />;
    case 'Group':   return <GroupCard group={it} onPress={open} />;
    case 'Route':   return <RouteCard route={it} onPress={open} />;
    case 'Listing': return <ListingCard listing={it} onPress={open} />;
    case 'Article': return <ArticleCard article={it} onPress={open} />;
    default:        return null;
  }
}

/** A tab's name for its type: "Cars", "Members" — "Rallys" as the app spells it. */
function plural(kind: string): string {
  return kind === 'Rally' ? 'Rallys' : `${kind}s`;
}

/** The sheet's side padding — the tab row bleeds back out past it. */
const SHEET_PAD = 12;

const styles = StyleSheet.create({
  // A little extra dark over the blur — a plain blur of a bright feed is still
  // bright, and the field has to sit on something.
  scrim: { backgroundColor: 'rgba(0,0,0,0.45)' },
  /**
   * More shade on Android, and grey rather than black.
   *
   * Even with the experimental method Android's blur is weaker than the iOS
   * one, and where it isn't supported it falls back to nothing at all — so the
   * scrim has to carry the separation on its own. At 0.45 the feed behind was
   * still reading through the gaps between result rows.
   *
   * Near-opaque black made the result rows disappear into it: they sit on
   * `card`, and a card on pure black at 0.86 has almost no edge left. A light
   * grey at the same weight keeps the rows reading as objects on a surface,
   * and still buries whatever was on screen behind it.
   */
  // (The colour itself is applied inline, from the palette.)
  scrimAndroid: {},

  sheet: { flex: 1, paddingHorizontal: SHEET_PAD },
  // The field takes the row; the ✕ after it.
  topBar:   { flexDirection: 'row', alignItems: 'center', gap: 10 },
  closeBtn: { padding: 4 },


  listFlex: { flex: 1 },
  list: { paddingTop: 12, gap: 12 },
  // The feed's car card, without the feed's side inset — the sheet has its own.
  flush: { marginHorizontal: 0 },
  solid: { borderRadius: RADIUS.card, overflow: 'hidden' },
  bare: { margin: 0 },

  // Bled past the sheet's padding, so the row scrolls off the edge rather than stopping short.
  tabs: { marginHorizontal: -SHEET_PAD, marginTop: 14, marginBottom: 4 },

  empty: {
    textAlign: 'center', marginTop: 40,
    fontSize: 14, fontFamily: FONT_INTER.semibold,

  },
});
