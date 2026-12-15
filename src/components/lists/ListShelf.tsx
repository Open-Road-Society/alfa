import React from 'react';
import { View, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from '../../theme/Text';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronRight, Lock, Plus } from 'lucide-react-native';
import RowEndSpacer from '../ui/RowEndSpacer';
import { PhotoCard, SectionHeader } from 'gandini';
import { listPreviewPhotos } from './ListPreviewMosaic';
import type { SummaryOrigin } from '../ui/SummaryModal';
import { useColors } from '../../hooks/useColors';
import { useBrandColor, useBrandTextColor } from '../../hooks/useBrandColor';
import { useShelfWidths } from '../../hooks/useShelfWidths';
import type { List } from '../../types/api';
import { COMMON_RADIUS, COLOR_WHITE, COLOR_DARK_GREY } from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts'
import { PAGE_EDGE } from '../ui/headerMetrics';

/** As many as fit before "View all" is the better answer — same as PostStrip. */
export const LIST_SHELF_PREVIEW_COUNT = 6;

const CARD_GAP = 12;
/** The row's and title's inset: the page's one left edge (PAGE_EDGE), as PostStrip's. */
const ROW_PAD_LEFT = PAGE_EDGE;
/** The car page's shelves' card width — see `carShelf`. */
const CAR_CARD_WIDTH = 232;
/** Tall enough that the three-up mosaic's small tiles are still pictures, not swatches. */
/** The post cards' shade — see PostStrip's `cardBackground` on the profile. */
const CARD_BG = COLOR_DARK_GREY;

/**
 * A shelf of lists — a handful, sideways, with the rest behind "View all".
 *
 * The same shape RouteStrip and PostStrip give a page's drives and posts, used
 * on a profile (the member's lists) and on a car's page (that car's). Purely
 * presentational, for the same reason those are: the two hosts fetch different
 * things and mean different things by "add".
 *
 * Renders nothing when there's nothing to show *and* nothing to offer — an
 * empty shelf on somebody else's page reads as something failing to load. With
 * `onAdd` it stays, because for its owner the empty shelf is the invitation.
 */
export default function ListShelf({
  title,
  lists,
  total,
  onListPress,
  onViewAll,
  onAdd,
  addLabel = 'New list',
  emptyHint,
  carShelf = false,
}: {
  title: string;
  lists: List[];
  /** How many exist in total — "View all" only appears when there are more. */
  total?: number;
  /** `origin` is the card's rect, for the summary panel to grow out of. */
  onListPress: (list: List, origin: SummaryOrigin | null) => void;
  onViewAll?: () => void;
  /** The owner's way to make one. The host decides whether that's a form or the Pro pitch. */
  onAdd?: () => void;
  addLabel?: string;
  /** One line under the heading while the shelf is empty — only ever seen by the owner. */
  emptyHint?: string;
  /**
   * The car page's shelves' look (PostStrip / CarShelf there): a rule above,
   * a semibold heading, a round + for Add, and wider cards that are all
   * picture — the item count in a pill at the top, the title on a fade at the
   * foot.
   */
  carShelf?: boolean;
}) {
  const colors = useColors();
  const brand = useBrandColor();
  const brandText = useBrandTextColor();
  // 80% of the screen, so the next card peeks in; a lone card, the screen
  // less the row's two side margins.
  const { card: shelfCardWidth, single: singleWidth } = useShelfWidths(0.8, ROW_PAD_LEFT);

  if (lists.length === 0 && !onAdd) return null;
  const cardWidth = carShelf ? CAR_CARD_WIDTH : shelfCardWidth;
  const previewHeight = Math.round(cardWidth * 3 / 4);
  const hasMore = !!onViewAll && (total ?? lists.length) > lists.length;

  return (
    <View style={[styles.wrap, carShelf && [styles.ruled, { borderTopColor: colors.border }]]}>
      {/* gandini's section heading: the title, how many, View all, and the
          owner's Add new (empty, the panel below is the button — one is enough). */}
      <SectionHeader
        title={title}
        count={total ?? lists.length}
        onViewAll={hasMore ? onViewAll : undefined}
        onAdd={onAdd && lists.length > 0 ? onAdd : undefined}
        addLabel={addLabel}
        pad={{ x: 'lg', b: 'sm' }}
      />

      {lists.length === 0 ? (
        // Only the owner gets here (see the early return). A line of grey text
        // was easy to scroll past; a panel the width of the shelf, that opens
        // the form, says there's something to put here.
        <TouchableOpacity
          style={[styles.emptyPanel, { borderColor: colors.borderDark }]}
          onPress={onAdd}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={addLabel}
        >
          <View style={[styles.emptyIcon, { backgroundColor: brand }]}>
            <Plus size={18} color={brandText} strokeWidth={2.8} />
          </View>
          <View style={styles.emptyText}>
            <Text style={[styles.emptyTitle, { color: colors.fg }]}>{addLabel}</Text>
            {emptyHint ? <Text style={[styles.hint, { color: colors.grey }]}>{emptyHint}</Text> : null}
          </View>
        </TouchableOpacity>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}
          // Card-by-card rather than page-by-page, so the peek stays put.
          snapToInterval={cardWidth + CARD_GAP}
          scrollEnabled={lists.length > 1}
          snapToAlignment="start"
          decelerationRate="fast"
        >
          {lists.map((list) => {
            const count = list.item_count ?? (list.items ?? []).filter((i) => !i.deleted).length;
            return (
              // gandini's PhotoCard: what's on it as a mosaic (up to three of
              // its items' photos — see listPreviewPhotos), the title on the fade,
              // the count top left.
              <View key={list.internal_id} style={{ width: lists.length === 1 ? singleWidth : cardWidth }}>
                <PhotoCard
                  title={list.title}
                  photos={listPreviewPhotos(list)}
                  emptyIcon="images"
                  ratio={4 / 3}
                  badge={{
                    // Only ever sent to the author — nobody else receives a draft.
                    label: `${count} item${count === 1 ? '' : 's'}${list.status === 'draft' ? ' · Draft' : ''}`,
                    icon: list.private ? 'lock' : undefined,
                  }}
                  onPress={(origin: SummaryOrigin | null) => onListPress(list, origin)}
                  label={`${list.title}, ${count} item${count === 1 ? '' : 's'}`}
                />
              </View>
            );
          })}
          <RowEndSpacer width={ROW_PAD_LEFT} />
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingTop: 20 },
  head: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: PAGE_EDGE, paddingBottom: 10, gap: 12,
  },
  title:       { fontSize: 17, fontFamily: FONT_INTER.bold, flexShrink: 1 },
  headActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  addBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: COMMON_RADIUS,
  },
  addText:     { fontSize: 12, fontFamily: FONT_INTER.extrabold },
  viewAll:     { flexDirection: 'row', alignItems: 'center', gap: 2 },
  viewAllText: { fontSize: 13, fontFamily: FONT_INTER.bold },
  hint:        { fontSize: 13, lineHeight: 18 },
  emptyPanel: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    marginHorizontal: ROW_PAD_LEFT, padding: 16,
    borderRadius: COMMON_RADIUS, borderWidth: 1.5, borderStyle: 'dashed',
  },
  emptyIcon: {
    width: 40, height: 40, borderRadius: 20,
    alignItems: 'center', justifyContent: 'center',
  },
  emptyText:  { flex: 1, gap: 3 },
  emptyTitle: { fontSize: 15, fontFamily: FONT_INTER.bold },

  row:  { paddingLeft: ROW_PAD_LEFT, gap: CARD_GAP },
  card: {
    borderRadius: COMMON_RADIUS,
    borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden',
  },
  // Same padding and type as a post card's caption (PostStrip).
  cardText:  { padding: 10 },
  cardTitle: { fontSize: 13, fontFamily: FONT_INTER.semibold, lineHeight: 17 },
  countBadge: {
    position: 'absolute', left: 8, bottom: 8,
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999,
  },
  countBadgeText: { fontSize: 11, fontFamily: FONT_INTER.bold, color: COLOR_WHITE },

  // ── carShelf ──
  ruled: { marginTop: 26, paddingTop: 26, borderTopWidth: 1 },
  headCar: { paddingRight: 10 },
  titleCar: { fontFamily: FONT_INTER.semibold },
  addCircle: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  cardCar: { borderRadius: 14 },
  countBadgeTop: { top: 8, bottom: undefined },
  scrim: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '60%' },
  titleOver: {
    position: 'absolute', left: 10, right: 10, bottom: 9,
    fontSize: 14, fontFamily: FONT_INTER.semibold, lineHeight: 18, color: COLOR_WHITE,
  },
});
