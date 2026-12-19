import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity, ScrollView, PixelRatio, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from '../../theme/Text';
import { Sparkles, ChevronRight } from 'lucide-react-native';
import SharedModal, { PANE_GRABBER_H, PANE_GUTTER } from './SharedModal';
import OrsGradient from './OrsGradient';
import { APP_VERSION } from '../../utils/appVersion';
import { latestChangelog, changelogBefore, EARLIEST_SHOWN, type ChangelogEntry } from '../../constants/changelog';
import { useGetChangelogQuery } from '../../api/apiService';
import {
  COMMON_RADIUS,
  PILL_RADIUS,
  COLOR_WHITE,
  SURFACE_BLACK,
} from '../../constants/config';
import { makeStyles, usePalette } from 'gandini';
import { withAlpha } from '../../theme/colors';
import { FONT_INTER, FONT_MONO, monoWeight } from '../../constants/fonts';

/**
 * The white surface, and the ink on it. Deliberately not from `useColors`: the
 * drawer is white-on-dark throughout, and this is the one light slab in its
 * footer, so its colours are the button's rather than the theme's.
 */
const BTN_BG = COLOR_WHITE;
const BTN_FG = SURFACE_BLACK;
const BTN_FG_MID = 'rgba(0,0,0,0.55)';
/**
 * The outlined button's border — 1.5, snapped to whole device pixels: at 3x a
 * bare 1.5 is 4.5px, and each edge rounded its own way, the sides thinner.
 */
export const OUTLINE_W = PixelRatio.roundToNearestPixel(1.5);
/** The gradient's edge — heavier than a white one, so its colours read at all. */
const GRADIENT_W = PixelRatio.roundToNearestPixel(2.5);

/*
 * Sheet colours, on SharedModal's pane ground, come from the theme (in
 * useStyles): the ink at full, 72% and 45%, and rules in the theme's solid
 * line and field-edge greys rather than ink at low alpha.
 */

/**
 * "What's new in 1.42", at the foot of the menu, and the panel it opens.
 *
 * Always there. When the running version has no notes written up yet (see
 * horacio's data/changelog.json), it offers the latest version that does, under
 * that version's own number — so it never promises news it doesn't have, and
 * never goes missing between a bump and its notes.
 *
 * The button owns its own modal so the drawer only has to place it. It used
 * to carry an unread dot, tracked per version in the keychain; that came out —
 * the button is at the foot of the menu, the version is in its label, and a
 * dot that everybody sees once and then has to dismiss was a chore, not a cue.
 */
export default function WhatsNewButton({ outline = false, style, render }: {
  /**
   * Outlined, the app's gradient as its border and white words on the
   * menu's ground — half of the menu's two-up row under Dashboard & Settings.
   */
  outline?: boolean;
  style?: StyleProp<ViewStyle>;
  /**
   * Draw the control yourself — a row in the menu's grouped list — given what
   * opens the notes and the version they're for. The sheet comes with it.
   */
  render?: (open: () => void, version: string) => React.ReactNode;
} = {}) {
  const styles = useStyles();
  const p = usePalette();
  // The notes come from horacio (constants/changelog); until they're in, or
  // offline with none cached, there's no button rather than an empty panel.
  const { data } = useGetChangelogQuery();
  const notes = data?.app ?? [];
  const entry = latestChangelog(notes, APP_VERSION);
  const [open, setOpen] = useState(false);
  if (!entry) return null;
  const { version } = entry;

  const sheet = (
    <WhatsNewSheet
      visible={open}
      onClose={() => setOpen(false)}
      version={version}
      entry={entry}
      notes={notes}
    />
  );

  if (render) {
    return <>{render(() => setOpen(true), version)}{sheet}</>;
  }

  if (outline) {
    return (
      <>
        <TouchableOpacity
          style={[styles.outlineBtn, style]}
          onPress={() => setOpen(true)}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={`What's new in version ${version}`}
        >
          {/* The gradient behind, the menu's ground over it inset by the
              border's width — so only a gradient edge shows. */}
          <OrsGradient />
          <View style={styles.outlineInner}>
            <Sparkles size={16} color={p.ink} strokeWidth={2.2} />
            <Text style={styles.outlineLabel} numberOfLines={1}>What's new</Text>
          </View>
        </TouchableOpacity>
        {sheet}
      </>
    );
  }

  return (
    <>
      <TouchableOpacity
        style={styles.btn}
        onPress={() => setOpen(true)}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={`What's new in version ${version}`}
      >
        {/* The same film as the logo and the add button, in its pale tone and
            at a little more strength — there's no brand fill under this one to
            tint it. First child, so the label and icons sit on top of it. */}
        {/* The app's gradient (ORS_GRADIENT), as the panel's version pills wear. */}
        <OrsGradient />
        <Sparkles size={17} color={BTN_FG} strokeWidth={2.2} />
        <View style={styles.btnText}>
          <Text style={styles.btnLabel} numberOfLines={1}>
            What's new in {version}
          </Text>
        </View>
        <ChevronRight size={16} color={BTN_FG_MID} strokeWidth={2.5} />
      </TouchableOpacity>
      {sheet}
    </>
  );
}

/**
 * A release number, as a pill wearing the same film as the button that opens
 * the panel: the white surface, the pearl sheen over it, black text. So the
 * panel's badge and the menu's button read as the same object.
 */
function VersionPill({ version }: { version: string }) {
  const styles = useStyles();
  return (
    <View style={styles.versionPill}>
      {/* The app's gradient (ORS_GRADIENT), the version in black over it. */}
      <OrsGradient />
      <Text style={styles.versionText}>v{version}</Text>
    </View>
  );
}

/** One version's notes — one section per category, in the order the data lists them. */
function VersionNotes({ entry }: { entry: ChangelogEntry }) {
  const styles = useStyles();
  return (
    <>
      {entry.groups.map((group, gi) => (
        <View key={group.title ?? gi} style={[styles.group, gi > 0 && styles.groupSpaced]}>
          {group.title ? <Text style={styles.groupTitle}>{group.title}</Text> : null}
          {group.items.map((item) => (
            <View key={item} style={styles.item}>
              {/* A rule rather than a bullet glyph: the lines are sentences
                  and several of them wrap, and a dot leaves the second line
                  hanging under the marker instead of under the text. */}
              <View style={styles.itemRule} />
              <Text style={styles.itemText}>{item}</Text>
            </View>
          ))}
        </View>
      ))}
    </>
  );
}

/**
 * The notes themselves: this version's first, then every version back to
 * EARLIEST_SHOWN under an "Earlier" rule, each with its own version pill, so
 * someone who skipped a few updates still reads what changed.
 *
 * A sized sheet rather than full height: a short version's notes shouldn't open
 * a screen-tall panel with a hand's worth of empty black under them, and
 * SharedModal caps a long one at 90% and lets the list scroll.
 */
function WhatsNewSheet({ visible, onClose, version, entry, notes }: {
  visible: boolean;
  onClose: () => void;
  /** The version these notes are for — the running one, or the latest written up before it. */
  version: string;
  entry: ChangelogEntry;
  /** Every version's notes, for the "Earlier" ones under it. */
  notes: ChangelogEntry[];
}) {
  const styles = useStyles();
  const earlier = changelogBefore(notes, version);
  return (
    <SharedModal
      visible={visible}
      onClose={onClose}
      // No header and no X: the grabber closes it, and the title scrolls with
      // the notes, so it's read once and then gets out of the way.
      hideHeader
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle} numberOfLines={1}>What's new</Text>
          <VersionPill version={version} />
        </View>
        <Text style={styles.date}>{entry.date}</Text>
        <VersionNotes entry={entry} />

        {earlier.length > 0 && (
          <>
            <Text style={styles.earlierTitle}>Earlier versions</Text>
            {earlier.map((past) => (
              <View key={past.version} style={styles.earlier}>
                <View style={styles.earlierHead}>
                  <VersionPill version={past.version} />
                  <Text style={styles.earlierDate}>{past.date}</Text>
                </View>
                <VersionNotes entry={past} />
              </View>
            ))}
          </>
        )}

        <Text style={styles.footNote}>
          {earlier.length > 0
            ? `That's everything since ${EARLIEST_SHOWN}. Thanks for riding with us.`
            : "That's everything in this release. Thanks for riding with us."}
        </Text>
      </ScrollView>
    </SharedModal>
  );
}

const useStyles = makeStyles((p) => {
  const TEXT_HI = p.ink;
  const TEXT_MID = withAlpha(p.ink, 0.72);
  const TEXT_FAINT = withAlpha(p.ink, 0.45);
  const DIVIDER = p.line;
  const DIVIDER_STRONG = p.fieldEdge;
  return StyleSheet.create({
  btn: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    // The menu's slabs' height (NavDrawer's SLAB_H), so it reads as one of them.
    minHeight: 48,
    paddingHorizontal: 14, paddingVertical: 10,
    borderRadius: COMMON_RADIUS,
    backgroundColor: BTN_BG,
    // Clips the film to the corners, whatever the sheen's own radius rounds to.
    overflow: 'hidden',
  },
  btnText:  { flex: 1, minWidth: 0 },
  // The outlined form: the gradient shows only as its border.
  outlineBtn: { minHeight: 48, borderRadius: COMMON_RADIUS, padding: GRADIENT_W, overflow: 'hidden' },
  outlineInner: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingHorizontal: 10, borderRadius: COMMON_RADIUS - GRADIENT_W, backgroundColor: p.page,
  },
  outlineLabel: { flexShrink: 1, fontSize: 13, fontFamily: FONT_INTER.semibold, color: p.ink },
  btnLabel: { fontSize: 14, fontFamily: FONT_INTER.semibold, color: BTN_FG },

  // At the top of the scroll, ahead of the latest release's date and notes.
  headerRow:     { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  headerTitle:   { flexShrink: 1, fontSize: 22, fontFamily: FONT_MONO, fontWeight: monoWeight('700'), color: TEXT_HI },
  // The button's surface, at pill size. Clips the sheen to the corners.
  versionPill: {
    paddingHorizontal: 11, paddingVertical: 4,
    borderRadius: PILL_RADIUS,
    backgroundColor: BTN_BG,
    overflow: 'hidden',
  },
  versionText: {
    fontSize: 13, fontFamily: FONT_MONO, fontWeight: monoWeight('800'), letterSpacing: 0.2, color: BTN_FG,
    fontVariant: ['tabular-nums'],
  },

  scrollContent: { paddingHorizontal: PANE_GUTTER, paddingTop: PANE_GRABBER_H + 4, paddingBottom: 32 },
  date: {
    fontSize: 12, fontFamily: FONT_MONO, fontWeight: monoWeight('600'),
    color: TEXT_FAINT,
    marginBottom: 14,
  },

  group:       { gap: 8 },
  // A rule between sections, so a long list reads as parts rather than as one
  // run of sentences.
  groupSpaced: {
    marginTop: 18, paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: DIVIDER,
  },
  groupTitle: {
    fontSize: 16, fontFamily: FONT_MONO, fontWeight: monoWeight('700'), letterSpacing: -0.2,
    color: TEXT_HI,
    marginBottom: 2,
  },
  item: { flexDirection: 'row', gap: 10 },
  itemRule: {
    // Aligned with the middle of the first line rather than its top, which is
    // where the eye reads a marker as belonging to the line.
    width: 10, height: 1, marginTop: 9,
    backgroundColor: withAlpha(p.ink, 0.3),
  },
  itemText: { flex: 1, fontFamily: FONT_MONO, fontWeight: monoWeight(), fontSize: 14, lineHeight: 20, color: TEXT_MID },

  // The break between this release and the ones before it: a heavier rule
  // than the one between sections, and a heading, so the eye knows the
  // list has changed gear rather than just gone on.
  earlierTitle: {
    marginTop: 28, paddingTop: 18,
    borderTopWidth: 1, borderTopColor: DIVIDER_STRONG,
    fontSize: 12, fontFamily: FONT_MONO, fontWeight: monoWeight('700'), letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: TEXT_FAINT,
  },
  earlier:     { marginTop: 16 },
  // The pill, and the month under it.
  earlierHead: { alignItems: 'flex-start', gap: 6, marginBottom: 12 },
  earlierDate: {
    fontSize: 12, fontFamily: FONT_MONO, fontWeight: monoWeight('600'),
    color: TEXT_FAINT,
  },

  footNote: {
    marginTop: 22, paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: DIVIDER,
    fontFamily: FONT_MONO, fontWeight: monoWeight(), fontSize: 12, color: TEXT_FAINT,
  },
  });
});
