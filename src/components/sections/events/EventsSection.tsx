import React, { useState } from 'react';
import { View, StyleSheet, type ScrollView } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Button, Tabs, type TabItem } from 'gandini';
import { Text } from '../../../theme/Text';
import { EventsView } from '../../society/EventsView';
import EventsMapScreen from './EventsMapScreen';
import EventsCalendarScreen from './EventsCalendarScreen';
import { useUnderTabsStyle } from '../../ui/headerTabsBox';
import EventsTools from './EventsTools';
import { useEventsFilter } from './useEventsFilter';
import { ProUpsellModal } from '../../pro/ProUpsell';
import { useGetUsageQuery } from '../../../api/apiService';
import { useAppSelector } from '../../../store/store';
import { useColors } from '../../../hooks/useColors';
import { FONT_INTER } from '../../../constants/fonts';
import { GUTTER, COLOR_WHITE, EVENT_LIMIT_BASIC, EVENT_LIMIT_PRO } from '../../../constants/config';

export type EventsViewKey = 'list' | 'map' | 'calendar';

/**
 * Events' views, in the switch's order. The list first and the default —
 * what's coming up, as cards — with the map and the month a switch away.
 * murray's EventsSection has the same three, in the same order.
 */
const EVENTS_VIEWS: TabItem[] = [
  { key: 'list', label: 'List' },
  { key: 'map', label: 'Map' },
  { key: 'calendar', label: 'Calendar' },
];

/**
 * "Upcoming Events", with Create event at its right. Over the map its words go white, on the
 * dark fade (MapTopFade). The List · Map · Calendar switch moved under the
 * search (EventsViewSwitch, in EventsTools) — beside the title it crowded
 * the row and pushed the search further down the map.
 */
export function EventsHeading({ overMap = false }: { overMap?: boolean }) {
  const colors = useColors();
  const underTabs = useUnderTabsStyle();
  return (
    <View style={[styles.head, underTabs]} pointerEvents="box-none">
      <Text style={[styles.title, { color: overMap ? COLOR_WHITE : colors.fg }]} numberOfLines={1}>Upcoming Events</Text>
      <CreateEventButton />
    </View>
  );
}

/**
 * "Create event", where Photography has its Pin button. Any signed-in member
 * can put one on the calendar. At a basic member's limit it says so, instead
 * of opening a form the server would refuse.
 */
function CreateEventButton() {
  const nav = useNavigation();
  const { userInfo } = useAppSelector((s) => s.auth);
  const isPro = userInfo?.accountType === 'pro' || userInfo?.accountType === 'admin';
  const { data: usage } = useGetUsageQuery(undefined, { skip: !userInfo?.user_id || isPro, refetchOnMountOrArgChange: 60 });
  const [upsell, setUpsell] = useState(false);
  if (!userInfo?.user_id) return null;
  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        tone={isPro ? 'pro' : undefined}
        icon="plus"
        label="Create event"
        onPress={() => (!isPro && usage?.events?.reached ? setUpsell(true) : (nav as any).navigate('SocietyEventCreate'))}
      />
      <ProUpsellModal
        visible={upsell}
        onClose={() => setUpsell(false)}
        title="More events with Pro"
        message={`A basic membership includes ${EVENT_LIMIT_BASIC} event, and you've created yours. Remove it to make room for another, or go Pro for up to ${EVENT_LIMIT_PRO}.`}
      />
    </>
  );
}

/**
 * The List · Map · Calendar switch — gandini's small Tabs, `fill` so it's a
 * plain row sized to its tabs rather than the scrolling track.
 */
function EventsViewSwitch({ view, onView }: { view: EventsViewKey; onView: (next: EventsViewKey) => void }) {
  return <Tabs size="sm" fill items={EVENTS_VIEWS} value={view} onChange={(k) => onView(k as EventsViewKey)} />;
}

/**
 * The Events tab: no options row under the header any more (ORS Rallys is a
 * main tab of its own), just one heading with the List · Map · Calendar
 * switch, then the shared tools row (EventsTools), then the view. The view
 * is the home screen's state, not this pane's: while it's the map, the
 * header drops its ground and the tabs sit on their own track over it
 * (FeedScreen's `clearGround`).
 *
 * The search, the filter and the date range are held here (useEventsFilter)
 * and shared by all three views, so they carry across a switch and each view
 * shows only what matches — as murray's EventsSection does. Only the
 * showing view is mounted, as Photography's map and list are.
 */
export default function EventsSection({ view, onView, headerPad, bottomPad, onScroll, scrollRef }: {
  view: EventsViewKey;
  onView: (next: EventsViewKey) => void;
  headerPad: number;
  bottomPad: number;
  onScroll: (e: any) => void;
  /** The list's scroller, for the home screen's tap-to-top. */
  scrollRef: React.RefObject<ScrollView | null>;
  /** Whether the pane is on screen. */
  active?: boolean;
}) {
  const filter = useEventsFilter(view);
  const overMap = view === 'map';
  const top = (
    <>
      <EventsHeading overMap={overMap} />
      {/* No date range on the calendar: it pages by month. The view switch
          rides under the search, at the left of the filters. */}
      <EventsTools filter={filter} range={view !== 'calendar'} leading={<EventsViewSwitch view={view} onView={onView} />} />
    </>
  );
  if (view === 'map') {
    return <EventsMapScreen headerPad={headerPad} bottomPad={bottomPad} top={top} filter={filter} />;
  }
  if (view === 'calendar') {
    return <EventsCalendarScreen headerPad={headerPad} bottomPad={bottomPad} onScroll={onScroll} top={top} filter={filter} />;
  }
  return <EventsView headerPad={headerPad} onScroll={onScroll} scrollRef={scrollRef} top={top} filter={filter} />;
}

const styles = StyleSheet.create({
  // Photography's heading row: snug under the header's tabs.
  head: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12,
    paddingHorizontal: GUTTER, paddingTop: 6, paddingBottom: 6,
  },
  title: { fontSize: 20, fontFamily: FONT_INTER.bold, flexShrink: 1 },
});
