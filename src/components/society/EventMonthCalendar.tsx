import React, { useMemo, useState } from 'react';
import { View, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from '../../theme/Text';
import OrsGradient from '../ui/OrsGradient';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useGetEventCalendarQuery, useGetRallysQuery } from '../../api/apiService';
import RallyDetailSheet from './RallyDetailSheet';
import { useColors } from '../../hooks/useColors';
import { useBrandColor, contrastText } from '../../hooks/useBrandColor';
import { toDayKey, isOrsEvent } from '../../constants/eventTypes';
import { calendarDate } from '../../utils/calendarDate';
import { rallyColors } from '../../utils/rally';
import type { SocietyEvent, Rally, EventLocationParams } from '../../types/api';
import { COMMON_RADIUS, COLOR_BLACK, COLOR_WHITE, COLOR_GRAY_79, GUTTER, ORS_GRADIENT } from '../../constants/config';
import { usePalette } from 'gandini';
import { withAlpha } from '../../theme/colors';
import { FONT_INTER } from '../../constants/fonts'

/** The most a day's count shows before it becomes "99+". */
const MAX_DAY_COUNT = 99;
/** The count's line — 16 tall, so a cell's date and count still fit its 50. */
const DAY_COUNT = 16;

/**
 * How far the phone's text size may grow the grid's numbers. The days are
 * fixed-size cells, a seventh of the card wide — past this, the largest text
 * sizes crowd the circle and the "+n" pills into the next day.
 */
const MAX_TEXT_SCALE = 1.2;

const WEEK_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/**
 * Day number on a day with nothing on (dark theme). Darker than the theme's
 * `grey`, which sat close enough to the near-white of a busy day that the
 * month read as one even block of numbers. Still clear on the card, just
 * clearly secondary. The light theme uses its `dim` ink.
 */
const EMPTY_DAY_DARK = COLOR_GRAY_79;

/** More rallys than a month will ever hold, so one page always covers it. */
const RALLY_LIMIT = 50;

/**
 * Livery for an ORS-sponsored event.
 *
 * Fixed, because unlike a rally these carry no colours of their own — and
 * deliberately nothing like any rally's, so the two kinds of painted day never
 * read as the same thing. Bright enough to take black — the date and the wheel both.
 */
const ORS_EVENT_GRADIENT = ORS_GRADIENT;

/**
 * A day given over to one thing.
 *
 * Rallys and ORS events don't get a dot — they take the whole cell, painted in
 * their colours with the club's mark on them. A dot the same size as a
 * cars-and-coffee dot said these were the same size of occasion, and they
 * aren't. The livery is what identifies the day, so "today" rings the tile
 * rather than repainting it.
 */
function PaintedDay({
  gradient,
  dayNumber,
  ringColor,
  otherEvents,
  markColor,
}: {
  gradient: [string, string];
  dayNumber: number;
  /** Set on today, which would otherwise have nowhere to show. */
  ringColor?: string;
  /** Anything else on this day the tile doesn't already stand for. */
  otherEvents: number;
  /** The club's mark in this colour rather than the tile's ink. */
  markColor?: string;
}) {
  const [from, to] = gradient;
  const ink = contrastText(from);

  return (
    <View style={[styles.paintedTile, !!ringColor && { borderWidth: 2, borderColor: ringColor }]}>
      <OrsGradient colors={[from, to]} />
      <Text maxFontSizeMultiplier={MAX_TEXT_SCALE} style={[styles.paintedDayText, { color: ink }]}>{dayNumber}</Text>
      <Image
        source={require('../../../assets/logo.png')}
        style={styles.paintedLogo}
        tintColor={markColor ?? ink}
      />
      {/* So a painted day never hides that something else is on. */}
      {otherEvents > 0 && (
        <View style={styles.paintedDots}>
          {Array.from({ length: Math.min(otherEvents, 3) }).map((_, i) => (
            <View key={i} style={[styles.paintedDot, { backgroundColor: ink }]} />
          ))}
        </View>
      )}
    </View>
  );
}

/**
 * Month grid with a coloured dot per event on a day. Weeks run Monday-first.
 *
 * The server returns occurrences already keyed by "YYYY-MM-DD", so repeating
 * events land on their days without the client understanding schedules.
 *
 * Two kinds of day are painted instead of dotted — see PaintedDay. A rally wins
 * over an ORS event on the same date: it's the rarer of the two, and only one
 * tile fits.
 */
export default function EventMonthCalendar({
  onSelectDay,
  category,
  location,
  matches,
  fill = false,
}: {
  onSelectDay: (date: Date, events: SocietyEvent[]) => void;
  /**
   * Fill the space it's given (a tablet's Calendar tab): the weeks share the
   * height, each day as tall as its share, the date centred in it.
   */
  fill?: boolean;
  category?: string;
  /** The Events screen's Location filter, so the month shows what the list does. */
  location?: EventLocationParams;
  /**
   * Events' search, applied to each day's events — the month has no search
   * of its own on the server, so what's typed narrows it here, as it does
   * the list and the map (murray's EventCalendar takes the same).
   */
  matches?: (event: SocietyEvent) => boolean;
}) {
  const colors = useColors();
  const p = usePalette();
  const brand = useBrandColor();
  const emptyDay = p.name === 'dark' ? EMPTY_DAY_DARK : p.dim;
  /** Today's tile is the theme's ink (white on dark); its number, the opposite. */
  const onToday = p.name === 'dark' ? COLOR_BLACK : COLOR_WHITE;
  /** Today's count: the opposite ink at 60% — #666 on the dark theme's white tile. */
  const todayCount = withAlpha(onToday, 0.6);
  const today = new Date();
  const [cursor, setCursor] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedRallyId, setSelectedRallyId] = useState<string | null>(null);

  const { data, isFetching } = useGetEventCalendarQuery({
    year: cursor.getFullYear(),
    month: cursor.getMonth(),
    ...(category ? { category } : {}),
    ...(location ?? {}),
  });

  // Note the +1: the events calendar takes a 0-indexed month and the rally
  // list a 1-indexed one. They are different endpoints with different habits.
  const { data: rallyData } = useGetRallysQuery({
    year: cursor.getFullYear(),
    month: cursor.getMonth() + 1,
    limit: RALLY_LIMIT,
  });

  const days = useMemo<Record<string, SocietyEvent[]>>(() => {
    const all = data?.days ?? {};
    if (!matches) return all;
    const out: Record<string, SocietyEvent[]> = {};
    for (const [key, list] of Object.entries(all)) {
      const kept = (list as SocietyEvent[]).filter(matches);
      if (kept.length) out[key] = kept;
    }
    return out;
  }, [data?.days, matches]);
  const todayKey = toDayKey(today);

  /** One rally per day — two on a date would be a smear at this size. */
  const rallysByDay = useMemo(() => {
    const map = new Map<string, Rally>();
    for (const rally of rallyData?.entries ?? []) {
      const day = calendarDate(rally.event_date);
      if (!day) continue;
      const key = toDayKey(day);
      if (!map.has(key)) map.set(key, rally);
    }
    return map;
  }, [rallyData]);

  const cells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    // getDay() is Sunday-first; shift so Monday is column 0.
    const lead = (new Date(year, month, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const out: (Date | null)[] = [];
    for (let i = 0; i < lead; i++) out.push(null);
    for (let d = 1; d <= daysInMonth; d++) out.push(new Date(year, month, d));
    while (out.length % 7 !== 0) out.push(null);
    return out;
  }, [cursor]);

  // A row per week, each day an equal share of it. Wrapping one flat run of
  // cells at a seventh each let a day spill onto the next row on some phones —
  // seven sevenths can come out a hair wider than the row — and every week
  // after it slid a column.
  const weeks = useMemo(() => {
    const out: (Date | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) out.push(cells.slice(i, i + 7));
    return out;
  }, [cells]);

  const shiftMonth = (delta: number) =>
    setCursor((c) => new Date(c.getFullYear(), c.getMonth() + delta, 1));

  const renderDay = (date: Date | null, i: number) => {
    if (!date) return <View key={`blank-${i}`} style={[styles.cell, fill && styles.cellFill]} />;

    const key = toDayKey(date);
    const dayEvents = days[key] ?? [];
    const isToday = key === todayKey;
    const hasEvents = dayEvents.length > 0;
    const ring = isToday ? colors.fg : undefined;

    const rally = rallysByDay.get(key);
    if (rally) {
      return (
        <TouchableOpacity
          key={key}
          style={[styles.cell, fill && styles.cellFill]}
          onPress={() => setSelectedRallyId(rally.internal_id)}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={`${date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })} — ${rally.title ?? 'Rally'}`}
        >
          <PaintedDay
            gradient={rallyColors(rally, brand)}
            dayNumber={date.getDate()}
            ringColor={ring}
            otherEvents={dayEvents.length}
          />
        </TouchableOpacity>
      );
    }

    const orsEvent = dayEvents.find(isOrsEvent);
    if (orsEvent) {
      return (
        <TouchableOpacity
          key={key}
          style={[styles.cell, fill && styles.cellFill]}
          onPress={() => onSelectDay(date, dayEvents)}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={`${date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })} — ${orsEvent.title ?? 'ORS event'}`}
        >
          <PaintedDay
            gradient={ORS_EVENT_GRADIENT}
            dayNumber={date.getDate()}
            ringColor={ring}
            // Just the wheel, in black: no dots for whatever else is on.
            otherEvents={0}
            markColor={COLOR_BLACK}
          />
        </TouchableOpacity>
      );
    }

    return (
      <TouchableOpacity
        key={key}
        style={[styles.cell, fill && styles.cellFill]}
        disabled={!hasEvents}
        onPress={() => onSelectDay(date, dayEvents)}
        activeOpacity={0.7}
      >
        {/* Today fills its whole cell — the same tile a painted day gets — in
            the theme's ink (white on dark), rather than a circle round the number. */}
        {/* A day with something on gets the same tile in the sunk ground. */}
        {isToday ? <View style={[styles.dayTile, { backgroundColor: p.ink }]} />
          : hasEvents ? <View style={[styles.dayTile, { backgroundColor: p.sunk }]} /> : null}
        <View style={styles.dayCircle}>
          <Text
            maxFontSizeMultiplier={MAX_TEXT_SCALE}
            style={[
              styles.dayText,
              // An empty day steps well back, so the days with something
              // on them are the ones the eye lands on.
              { color: isToday ? onToday : hasEvents ? colors.fg : emptyDay },
              (isToday || hasEvents) && { fontWeight: '800' },
            ]}
          >
            {date.getDate()}
          </Text>
        </View>

        {/* How many are on, in grey under the date — the tile already says
            there's something. Capped at "99+" so it never runs to three digits. */}
        <View style={styles.countRow}>
          {hasEvents ? (<>
            <CalendarDays size={11} color={isToday ? todayCount : p.inkSoft} strokeWidth={2.2} style={styles.countIcon} />
            <Text
              maxFontSizeMultiplier={MAX_TEXT_SCALE}
              style={[styles.countText, { color: isToday ? todayCount : p.inkSoft }]}
            >
              {dayEvents.length > MAX_DAY_COUNT ? `${MAX_DAY_COUNT}+` : dayEvents.length}
            </Text>
          </>) : null}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.wrap, fill && styles.wrapFill, { backgroundColor: colors.card }]}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => shiftMonth(-1)}
          style={[styles.navBtn, { backgroundColor: withAlpha(p.sunk, 0.45) }]}
          hitSlop={8}
        >
          <ChevronLeft size={16} color={colors.fg} />
        </TouchableOpacity>

        <Text style={[styles.monthLabel, { color: colors.fg }]}>
          {cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </Text>

        <TouchableOpacity
          onPress={() => shiftMonth(1)}
          style={[styles.navBtn, { backgroundColor: withAlpha(p.sunk, 0.45) }]}
          hitSlop={8}
        >
          <ChevronRight size={16} color={colors.fg} />
        </TouchableOpacity>
      </View>

      <View style={styles.weekHeader}>
        {WEEK_HEADERS.map((d) => (
          <Text maxFontSizeMultiplier={MAX_TEXT_SCALE} key={d} style={[styles.weekHeaderText, { color: colors.grey }]}>{d}</Text>
        ))}
      </View>

      <View style={[styles.grid, fill && styles.flex, isFetching && { opacity: 0.5 }]}>
        {weeks.map((week, w) => (
          <View key={w} style={[styles.week, fill && styles.flex]}>
            {week.map((date, i) => renderDay(date, i))}
          </View>
        ))}
      </View>

      <RallyDetailSheet rallyId={selectedRallyId} onClose={() => setSelectedRallyId(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap:   { borderRadius: 14, padding: 12, marginHorizontal: GUTTER },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  // Translucent sunk (black on the dark theme, applied inline) rather than a solid grey, so the circle reads as a dip in
  // the card instead of a second surface on it.
  navBtn: {
    width: 34, height: 34, borderRadius: COMMON_RADIUS, alignItems: 'center', justifyContent: 'center',
  },
  monthLabel: { fontSize: 17, fontFamily: FONT_INTER.bold },

  weekHeader: { flexDirection: 'row', marginBottom: 6 },
  weekHeaderText: {
    flex: 1, textAlign: 'center',
    fontSize: 10, fontFamily: FONT_INTER.extrabold, textTransform: 'uppercase', letterSpacing: 0.5,
  },

  grid: {},
  // `fill`: the card takes the room it's given, a tablet's gutter either side.
  wrapFill: { flex: 1, marginHorizontal: 16 },
  flex: { flex: 1 },
  cellFill: { height: undefined, minHeight: 50, justifyContent: 'center', paddingTop: 0 },
  week: { flexDirection: 'row' },
  // Seven per row; the fixed height keeps every week the same regardless of dots.
  // Circle and dots need 48 of it; the rest is only the gap between weeks.
  cell: { flex: 1, height: 50, alignItems: 'center', justifyContent: 'flex-start', paddingTop: 2 },
  dayCircle: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  dayText: { fontSize: 14 },
  // Tucked up under the date, a calendar mark before the number.
  countRow: { height: DAY_COUNT, marginTop: -7, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 },
  // Lifted to sit level with the digits' height rather than the line's.
  countIcon: { marginTop: -2 },
  countText: { fontSize: 13, lineHeight: DAY_COUNT, fontFamily: FONT_INTER.medium },

  dayTile:   { position: 'absolute', top: 2, left: 3, right: 3, bottom: 2, borderRadius: 9 },

  // A painted day fills its cell rather than sitting inside it — inset just
  // enough to stay a tile in a grid rather than a band across the week.
  paintedTile: {
    position: 'absolute', top: 2, left: 3, right: 3, bottom: 2,
    borderRadius: 9, overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center', gap: 2,
  },
  paintedDayText: { fontSize: 12, fontFamily: FONT_INTER.extrabold },
  paintedLogo:    { width: 16, height: 16, opacity: 0.95 },
  paintedDots:    { flexDirection: 'row', gap: 3, marginTop: 1 },
  paintedDot:     { width: 4, height: 4, borderRadius: 2, opacity: 0.85 },
});
