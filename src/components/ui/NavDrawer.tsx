import React, { useRef, useEffect, useCallback, useState } from 'react';
import {
  View, TouchableOpacity, StyleSheet, Modal, ScrollView, Linking, Alert,
} from 'react-native';
import { Text } from '../../theme/Text';
import { Image } from './AppImage';
import { LinearGradient } from 'expo-linear-gradient';
import { GarageRow, makeStyles, usePalette, type Palette } from 'gandini';
import { imageUrl, firstGalleryUrl } from '../../utils/image';
import { withAlpha } from '../../theme/colors';
import {
  Car, Users, X, Calendar, ChevronRight, UserRound, Bell, BellRing, CalendarCheck, CheckSquare, Mail, Settings, Bookmark, Sparkles, Package, ClipboardList,

} from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LogOut } from 'lucide-react-native';
import type { GrowOrigin } from './GrowPanel';
import SlidePanel from './SlidePanel';
import { useAppSelector, useAppDispatch } from '../../store/store';
import { useGetBadgesQuery, useGetMyEventsCountQuery, useGetUserGarageQuery } from '../../api/apiService';
import { useIsAppActive } from '../../hooks/useIsAppActive';
import MyEventsSheet from '../society/MyEventsSheet';
import MyGroupsSheet, { useMyGroupsCount } from '../groups/MyGroupsSheet';
import BookmarksSheet, { useBookmarkCount } from '../cars/BookmarksSheet';
import AllCarTasksSheet, { useAllCarTasksTally } from '../cars/AllCarTasksSheet';
import MyBuildSheetsSheet from '../../buildSheets/MyBuildSheetsSheet';
import { openNotificationsPanel, BADGE_MAX } from './NotificationsBell';
import { useEventSheet } from '../../providers/EventSheetProvider';
import { colors } from '../../constants/colors';
import { InstagramIcon, DiscordIcon, YouTubeIcon } from './BrandIcons';
import {
  CONFIG,
  COMMON_RADIUS,
  COLOR_BLACK,
  COLOR_LOGO_CREAM,
  COLOR_WHITE,
  COLOR_LIGHT_GREY,
} from '../../constants/config';
import ProPage from '../pro/ProPage';
import SharedModal, { PANE_GUTTER } from './SharedModal';
import InviteFriendModal from '../members/InviteFriendModal';
import SettingsPane from '../profile/SettingsPane';
import ProfileSetupCard from '../members/ProfileSetupCard';
import { CarCreateSheet } from '../../screens/garage/CarCreateScreen';
import { SummaryTouchable, type SummaryOrigin } from './SummaryModal';
import SteeringWheel from './SteeringWheel';
import WhatsNewButton from './WhatsNew';
import FeedbackModal from './FeedbackModal';
import { logout } from '../../store/authSlice';
import { useIsPro } from '../../hooks/useBrandColor';
import { ss } from '../../styles/shared';
import type { AppStackParamList } from '../../navigation/types';
import { FONT_INTER } from '../../constants/fonts'

type NavProp = NativeStackNavigationProp<AppStackParamList>;

/** How far the header's fade runs below its logo row. */
const HEADER_FADE_H = 10;
/** The header's fade: the panel's colour (the theme's page — PANE_BG on dark) to clear. */
const headerFade = (page: string) =>
  [withAlpha(page, 0.96), withAlpha(page, 0.8), withAlpha(page, 0)] as const;
/**
 * PRO's screens for the menu's Pro section: its landing, then PRO_SUBS
 * (components/sections/pro) in the header's order. Listed here rather than
 * imported — that module pulls in every PRO screen, which import the header,
 * which imports this.
 */
const PRO_MENU: { label: string; sub?: string }[] = [
  { label: 'Home' },
  { label: 'Videos', sub: 'videos' },
  { label: 'Games', sub: 'games' },
  { label: 'Finds', sub: 'finds' },
  { label: 'Routes', sub: 'routes' },
  { label: 'Marketplace', sub: 'market' },
];


/**
 * My Events — the events you've said you're interested in. Home went for good:
 * the feed is what closing the menu returns you to, so a tile for it was a
 * second way to do nothing.
 */
const SHOW_YOUR_EVENTS = true;

/**
 * The merch shop.
 *
 * Back on now that it has products of its own to sell — it lists from
 * horacio's /api/product and hands the buyer to the web to pay.
 */
const SHOW_SHOP = true;

/**
 * Dark palette, matched to the web drawer: white-on-dark rather than derived
 * from the brand fill.
 *
 * The panel was once translucent glass over the blurred app. Android never
 * sold it — expo-blur falls back to a thin scrim there, so the panel read as a
 * washed-out grey sheet with the feed showing through — and it turned out iOS
 * didn't either: a real blur behind 6% white still leaves the feed legible
 * through the menu, so the labels compete with whatever happens to be scrolled
 * behind them. Both platforms now get the near-solid slab and the heavier
 * backdrop. The blur stays: it's what keeps the edges of the screen from
 * reading as a flat black box.
 */
const PRO_GOLD  = colors.pro;
/**
 * The drawer's ink and washes, from the theme: on dark exactly the white and
 * white-at-alpha they always were; on light the same steps of the dark ink.
 */
const drawerTones = (p: Palette) => ({
  TEXT_HI:    p.ink,
  TEXT_MID:   p.muted,
  TEXT_FAINT: withAlpha(p.ink, 0.45),
  CHIP_BG:    withAlpha(p.ink, 0.1),
});
/**
 * The wheel's own off-white, sampled from assets/logo.png.
 *
 * The wordmark beside it was pure white, which next to a warm cream read as
 * two different marks rather than one lockup.
 */
const LOGO_CREAM = COLOR_LOGO_CREAM;

/**
 * A titled group of rows on one rounded card — the Settings list's shape
 * (SettingsScreen), so the menu reads as a calm list rather than a wall of
 * tiles and outlined buttons in four different styles.
 */
function MenuGroup({ title, pro, children }: {
  title?: string;
  /** PRO's own heading: Pro red, bold, after the wheel. */
  pro?: boolean;
  children: React.ReactNode;
}) {
  const styles = useStyles();
  // Each row after the first ruled off from the one above, as in Settings.
  const rows = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={styles.group}>
      {title && pro ? (
        <View style={styles.groupTitlePro}>
          <SteeringWheel size={15} color={colors.pro} strokeWidth={2.4} />
          <Text style={[styles.groupTitle, styles.groupTitleProText]}>{title}</Text>
        </View>
      ) : title ? <Text style={styles.groupTitle}>{title}</Text> : null}
      <View style={styles.groupCard}>
        {rows.map((row, i) => (
          <View key={i} style={i > 0 && styles.groupRule}>{row}</View>
        ))}
      </View>
    </View>
  );
}

/**
 * One row of a MenuGroup: the icon, the label, a count when something's
 * waiting, and the chevron. `onPressOrigin` for the rows that open a panel
 * grown from where they were tapped (invite, bugs & requests).
 */
function MenuRow({ label, Icon, iconColor, bg, ink, count, onPress, onPressOrigin, a11y }: {
  label: string;
  /** None for a plain list of pages — The Society's. */
  Icon?: React.ComponentType<{ size: number; color: string; strokeWidth?: number }>;
  /** The icon's own colour, when it isn't the ink. */
  iconColor?: string;
  /** The row's own fill and words — PRO, Pro red lettered black. */
  bg?: string;
  ink?: string;
  count?: number;
  onPress?: () => void;
  onPressOrigin?: (origin: SummaryOrigin | null) => void;
  a11y?: string;
}) {
  const styles = useStyles();
  const p = usePalette();
  const inner = (
    <>
      {Icon ? <Icon size={19} color={iconColor ?? ink ?? p.ink} strokeWidth={2} /> : null}
      <Text style={[styles.rowTitle, ink ? { color: ink } : null]} numberOfLines={1}>{label}</Text>
      {count != null && count > 0 && (
        <View style={[styles.unreadPill, styles.rowCount]}>
          <Text style={styles.unreadPillText}>{count > 99 ? '99+' : count}</Text>
        </View>
      )}
      <ChevronRight size={18} color={ink ? withAlpha(ink, 0.55) : p.muted} />
    </>
  );
  const rowStyle = [styles.row, bg ? { backgroundColor: bg } : null];
  const label11y = a11y ?? (count ? `${label}, ${count}` : label);
  return onPressOrigin ? (
    <SummaryTouchable style={rowStyle} onPress={onPressOrigin} accessibilityLabel={label11y}>{inner}</SummaryTouchable>
  ) : (
    <TouchableOpacity style={rowStyle} onPress={onPress} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={label11y}>
      {inner}
    </TouchableOpacity>
  );
}

/**
 * One inbox shortcut: a circle with its label under it. Five share a row, so
 * the inbox costs one row's height rather than three.
 */
function InboxCircle({ label, Icon, count, cap = 99, onPress, first }: {
  label: string;
  Icon: React.ComponentType<{ size: number; color: string }>;
  /** Unread count — a bubble on the circle's corner when above zero (see useCountBadge). */
  count?: number;
  onPress: () => void;
  /** Past this it reads "N+" — Notices caps where the header's bell does (BADGE_MAX). */
  cap?: number;
  /** The leftmost column — no rule before it. */
  first?: boolean;
}) {
  const styles = useStyles();
  const p = usePalette();
  return (
    <TouchableOpacity
      style={[styles.circleBtn, !first && styles.circleRule]}
      onPress={onPress}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={count ? `${label}, ${count}` : label}
    >
      <View style={styles.circle}>
        <Icon size={23} color={p.ink} />
        {count != null && count > 0 && (
          <View style={[styles.unreadPill, styles.circleCount]}>
            <Text style={styles.unreadPillText}>{count > cap ? `${cap}+` : count}</Text>
          </View>
        )}
      </View>
      <Text style={styles.circleLabel} numberOfLines={1}>{label}</Text>
    </TouchableOpacity>
  );
}

interface NavDrawerProps {
  visible: boolean;
  onClose: () => void;
  /**
   * Where the menu button sits on screen, measured at press time — the panel
   * grows out of that rectangle, the way the notifications bell's does.
   */
  origin?: GrowOrigin | null;
  /** My Garage: the header's own garage panel, once the menu's gone. */
  onOpenGarage: () => void;
}
/** The menu button's corner radius, which the growing box starts from. */
const BTN_RADIUS = 14;

export default function NavDrawer({ visible, onClose, origin, onOpenGarage }: NavDrawerProps) {
  const navigation = useNavigation<NavProp>();
  const styles = useStyles();
  const p = usePalette();
  const { TEXT_HI } = drawerTones(p);
  // The panel runs behind the system's bars (fullBleed), so the list scrolls
  // to the screen's very foot; the header and the list's end clear the bars here.
  const insets = useSafeAreaInsets();
  // Measured rather than assumed: the header carries the status-bar inset on
  // top of its own row, and the list has to start below whatever that adds up
  // to on this device.
  const { userInfo } = useAppSelector((s) => s.auth);
  const dispatch = useAppDispatch();
  const isPro = useIsPro();
  // Measured: the list starts under the floating header's logo row.
  const [headerH, setHeaderH] = useState(72);
  /** The header's mark and wordmark — Pro red, or the blue on a basic account. */
  const brandMark = isPro ? colors.pro : colors.primaryAlt;
  const isLoggedIn = useAppSelector((s) => s.auth.isLoggedIn);

  // The bell's own count, so the drawer and the header always agree.
  // One poll for every badge the chrome draws (see getBadges), paused in the background.
  const appActive = useIsAppActive();
  const { data: badges } = useGetBadgesQuery(undefined, {
    skip: !isLoggedIn,
    pollingInterval: appActive ? CONFIG.NOTIFICATION_POLL_INTERVAL : 0,
  });
  const notifCount = badges?.notifications ?? 0;
  // The same request the header's garage button makes.
  const { data: garage } = useGetUserGarageQuery(undefined, { skip: !isLoggedIn });
  const garageCars = garage?.entries ?? [];

  /**
   * Marketplace messages waiting on you.
   *
   * On the drawer's Marketplace tile because that's the way in from anywhere —
   * the marketplace has no tab of its own. Counted off the marketplace's own
   * threads, so it can never move the Messages badge beside it.
   */

  // Upcoming events you've flagged interest in — the bubble on "Your Events".
  const { data: myEventsData } = useGetMyEventsCountQuery(undefined, { skip: !isLoggedIn });
  const myEventsCount = myEventsData?.count ?? 0;
  const [myEventsOpen, setMyEventsOpen] = useState(false);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [partsOpen, setPartsOpen] = useState(false);
  const [buildSheetsOpen, setBuildSheetsOpen] = useState(false);
  const [myGroupsOpen, setMyGroupsOpen] = useState(false);
  const myGroupsCount = useMyGroupsCount();
  // The header's bookmarks pane, from here too — its tabs and its count.
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const bookmarkCount = useBookmarkCount();
  // Every car's tasks, for the All Car Tasks pill — how many open, and the pie.
  // Not until the menu's first opened: it's on every screen, and these ask for
  // two lists a car — a dozen requests each time the app started.
  const [seen, setSeen] = useState(visible);
  if (visible && !seen) setSeen(true);
  const taskTotals = useAllCarTasksTally(seen && isLoggedIn && isPro);
  // And their parts lists — how many parts are still to buy.
  const partTotals = useAllCarTasksTally(seen && isLoggedIn && isPro, 'part');
  const [proOpen, setProOpen] = useState(false);
  /** Open when non-null; the origin is the row the panel grows out of. */
  const [invite, setInvite] = useState<{ origin: SummaryOrigin | null } | null>(null);
  /** "Submit bugs & feature requests" — see FeedbackModal. */
  const [feedback, setFeedback] = useState<{ origin: SummaryOrigin | null } | null>(null);
  /** The add-a-car form, open over the menu — see the setup card below. */
  const [carFormOpen, setCarFormOpen] = useState(false);
  /** Dashboard & Settings, full screen over the menu — see SettingsPane. */
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { openEventSheet } = useEventSheet();

  /**
   * Set by SlidePanel once mounted — the panel owns the open/close animation
   * and hands this in, so every "leave the menu" path below goes through the
   * same collapse-then-go. Held in a ref so the callbacks defined here (which
   * are created before the panel renders) can reach it.
   */
  const leave = useRef<(run?: () => void) => void>(() => onClose());
  /** Close first, then navigate once the drawer is off-screen. */
  const closeThen = useCallback((go: () => void) => leave.current(go), []);
  const handleClose = useCallback(() => leave.current(), []);
  /** Leaving from inside the settings pane: it slides away, then the menu, then go. */
  const leaveFromSettings = useCallback((go: () => void) => {
    setSettingsOpen(false);
    setTimeout(() => closeThen(go), 350);
  }, [closeThen]);

  /**
   * Confirmed, because the control is now an icon rather than a labelled
   * button. A mis-tap next to the close X would otherwise end the session, and
   * getting back in means finding a password.
   */
  const handleLogout = useCallback(() => {
    Alert.alert('Log out?', "You'll need to sign in again.", [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: () => closeThen(() => dispatch(logout())),
      },
    ]);
  }, [closeThen, dispatch]);

  /** Home, on one of its header sections — the menu's section grid. */
  const openHomeTab = (tab: string, sub?: string) => closeThen(() => navigation.navigate('MainTabs', {
    screen: 'FeedTab',
    params: { screen: 'Feed', params: { tab, sub, at: Date.now() } },
  } as any));
  const goFeed = useCallback((screen: 'Feed' | 'Groups' | 'Articles' | 'Podcasts' | 'Search' | 'Dashboard' | 'Members' | 'Marketplace' | 'Brands') => {
    closeThen(() => navigation.navigate('MainTabs', {
      screen: 'FeedTab',
      params: { screen },
    } as any));
  }, [closeThen, navigation]);


  return (
    // A full-height pane in from the right, the app pushed left beside it —
    // see SlidePanel. (`origin` is kept for callers but no longer used: it
    // doesn't grow out of the button any more.)
    <SlidePanel visible={visible} onClose={onClose} fullBleed>
      {({ closeThen: panelClose }) => {
        leave.current = panelClose;
        return (
          <>
          <View style={ss.fill}>
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={[
                styles.scrollContent,
                // Below the whole header, fade included, so at rest nothing
                // sits under the gradient — only what's scrolled up does.
                { paddingTop: headerH, paddingBottom: 24 + insets.bottom },
              ]}
              showsVerticalScrollIndicator={false}
            >
              {/* What's left of setting up a profile, at the very top —
                  renders nothing once every step is done or dismissed. Pro members too: an account
                  can be paid for and still have no photo. */}
              {userInfo && (
                <ProfileSetupCard
                  // Photo and bio are done in sheets inside the card, and the
                  // car form now opens over the menu too: closing everything
                  // to push CarCreate dropped you back on whatever screen was
                  // under the drawer once the car was saved, with the rest of
                  // the checklist gone. Only a post still leaves — Create is a
                  // full-screen composer, not a sheet.
                  onGo={(step) => (
                    step === 'car'
                      ? setCarFormOpen(true)
                      : closeThen(() => navigation.navigate('Create'))
                  )}
                />
              )}

              {/* The head of the list, above your own account row. It's the
                  only gold in a white-on-dark drawer, so it reads as the one
                  offer rather than another destination — and it's gone entirely
                  for members who already have it, which puts the account row
                  back on top for everyone who's paid. */}
              {!isPro && (
                <TouchableOpacity
                  style={styles.proCallout}
                  onPress={() => setProOpen(true)}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel="Upgrade to Pro"
                >
                  <View style={styles.proCalloutIcon}>
                    <SteeringWheel size={26} color={COLOR_BLACK} strokeWidth={2.4} />
                  </View>
                  <View style={styles.proCalloutText}>
                    <Text style={styles.proCalloutTitle}>Upgrade to Pro</Text>
                  </View>
                  <ChevronRight size={16} color="rgba(0,0,0,0.5)" strokeWidth={3} />
                </TouchableOpacity>
              )}

              {/* Your inbox — the things that might be waiting for you, ahead
                  of the places you browse to: one dark card, four columns. */}
              <View style={styles.circleRow}>
                <InboxCircle
                  first
                  label="Messages"
                  Icon={Mail}
                  onPress={() => closeThen(() => navigation.navigate('Messages'))}
                />
                <InboxCircle
                  label="Notices"
                  Icon={Bell}
                  count={notifCount}
                  cap={BADGE_MAX}
                  // The header's own panel, grown from its bell, as if it had
                  // been tapped there — a couple of frames on, once the menu's
                  // Modal has gone (iOS won't present one over another). The
                  // screen is the fallback where no header bell is showing.
                  onPress={() => closeThen(() => requestAnimationFrame(() => requestAnimationFrame(() => {
                    if (!openNotificationsPanel()) navigation.navigate('Notifications');
                  })))}
                />
                <InboxCircle
                  label="Alerts"
                  Icon={BellRing}
                  onPress={() => closeThen(() => navigation.navigate('Alerts'))}
                />
                {SHOW_YOUR_EVENTS && (
                  <InboxCircle
                    label="My Events"
                    Icon={CalendarCheck}
                    count={myEventsCount}
                    onPress={() => setMyEventsOpen(true)}
                  />
                )}
              </View>

              {/* Your garage: your cars' photos, opening the header's own garage
                  panel. Two frames on, as Notices above. */}
              {garage ? (
                <View style={styles.garageRow}><GarageRow
                  cars={garageCars.map((car) => ({
                    key: car.internal_id,
                    photoUri: (car.profile_image ? imageUrl(car.profile_image, 'small') : firstGalleryUrl(car.gallery, 'small')) ?? null,
                  }))}
                  onPress={() => closeThen(() => requestAnimationFrame(() => requestAnimationFrame(onOpenGarage)))}
                /></View>
              ) : null}

              {/* Under the circles, the Settings list's shape: titled groups of
                  rows on rounded cards. Yours first, then the places to
                  browse, then the society's pages, then help and the app. */}
              <MenuGroup>
                <MenuRow label="My Groups" Icon={Users} count={myGroupsCount} onPress={() => setMyGroupsOpen(true)} />
                <MenuRow label="My Bookmarks" Icon={Bookmark} count={bookmarkCount} onPress={() => setBookmarksOpen(true)} />
                {isPro && (
                  <MenuRow label="My Tasks" Icon={CheckSquare} count={taskTotals.open} onPress={() => setTasksOpen(true)} />
                )}
                {isPro && (
                  <MenuRow label="My Parts Lists" Icon={Package} count={partTotals.open} onPress={() => setPartsOpen(true)} />
                )}
                {isPro && (
                  <MenuRow label="Build Sheets" Icon={ClipboardList} onPress={() => setBuildSheetsOpen(true)} />
                )}
                {userInfo && (
                  <MenuRow label="Dashboard & Settings" Icon={Settings} onPress={() => setSettingsOpen(true)} />
                )}
              </MenuGroup>

              {/* A Pro member's own section: PRO's screens (its header row —
                  PRO_SUBS), each a row in Pro red words, no icons. */}
              {isPro && (
                <MenuGroup title="Pro" pro>
                  {PRO_MENU.map((r) => (
                    <MenuRow key={r.label} label={r.label} ink={colors.pro} onPress={() => openHomeTab('pro', r.sub)} />
                  ))}
                </MenuGroup>
              )}

              {/* The home sections — the header's own tabs. Without Pro, PRO
                  leads them in Pro red, lettered black; a Pro member has the
                  section above instead. */}
              <MenuGroup title="Explore">
                {!isPro && (
                  <MenuRow label="PRO" Icon={SteeringWheel} bg={colors.pro} ink={COLOR_BLACK} onPress={() => openHomeTab('pro')} />
                )}
                <MenuRow label="Events" Icon={Calendar} onPress={() => openHomeTab('events')} />
                <MenuRow label="Cars" Icon={Car} onPress={() => openHomeTab('cars')} />
                <MenuRow label="Members" Icon={UserRound} onPress={() => openHomeTab('members')} />
              </MenuGroup>

              <MenuGroup title="The Society">
                <MenuRow label="About" onPress={() => closeThen(() => navigation.navigate('About'))} />
                <MenuRow label="Concierge" onPress={() => closeThen(() => navigation.navigate('Concierge'))} />
                <MenuRow label="Articles" onPress={() => goFeed('Articles')} />
                {/* The society's YouTube channel, watched in the app. */}
                <MenuRow label="ORS Videos"
                  onPress={() => closeThen(() => navigation.navigate('MainTabs', {
                    screen: 'FeedTab',
                    params: { screen: 'Videos' },
                  } as any))} />
                {SHOW_SHOP && (
                  <MenuRow label="Shop" onPress={() => closeThen(() => navigation.navigate('Shop'))} />
                )}
              </MenuGroup>

              {/* Help and the app itself. What's New brings its own sheet
                  (WhatsNewButton), drawn here as a row. */}
              <MenuGroup title="Help">
                <WhatsNewButton render={(open, version) => (
                  <MenuRow label={`What's new in ${version}`} Icon={Sparkles} onPress={open} />
                )} />
                <MenuRow label="Bugs & requests" onPressOrigin={(origin) => setFeedback({ origin })} a11y="Submit bugs and feature requests" />
                <MenuRow label="Support" onPress={() => closeThen(() => navigation.navigate('Support'))} />
                <MenuRow label="Invite a friend" onPressOrigin={(origin) => setInvite({ origin })} />
              </MenuGroup>

              <View style={styles.footer}>
                {/* The society's rooms elsewhere — above the small print,
                    below everything you can do in the app. As marks rather
                    than labelled tiles, since a logo names the place better
                    than the word does. They were standing in as a generic
                    chain link and a speech bubble, which said "a link" and "a
                    chat" without naming either. See BrandIcons. */}
                <View style={styles.socialRow}>
                  <TouchableOpacity
                    style={styles.socialBtn}
                    onPress={() => Linking.openURL('https://instagram.com/open.road.society/')}
                    activeOpacity={0.8}
                    accessibilityRole="link"
                    accessibilityLabel="Open Road Society on Instagram"
                  >
                    <InstagramIcon size={19} color={TEXT_HI} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.socialBtn}
                    onPress={() => Linking.openURL('https://discord.gg/MBHDngHvx')}
                    activeOpacity={0.8}
                    accessibilityRole="link"
                    accessibilityLabel="Open Road Society on Discord"
                  >
                    <DiscordIcon size={19} color={TEXT_HI} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.socialBtn}
                    onPress={() => Linking.openURL('https://www.youtube.com/@openroadsocietyco')}
                    activeOpacity={0.8}
                    accessibilityRole="link"
                    accessibilityLabel="Open Road Society on YouTube"
                  >
                    <YouTubeIcon size={19} color={TEXT_HI} />
                  </TouchableOpacity>

                  {/* Log out, quietly, on the end of this row.
                      It was a full-width outlined slab of its own, which gave
                      the least-used control in the menu the most weight in it
                      — and red made it look like something had gone wrong. As
                      a text button it's findable without announcing itself,
                      and the confirm dialog is still what actually protects
                      the tap. */}
                  {/* The version, then Log out, together at the row's end —
                      two small chips in the same style. The version is the one
                      piece of small print anyone goes looking for, usually to
                      read it out when something's wrong; it tracks app.json,
                      which `yarn bump` rewrites. */}
                  {/* The word, then the circle — one control, so either takes the tap. */}
                  <TouchableOpacity
                    style={styles.footerChips}
                    onPress={handleLogout}
                    activeOpacity={0.7}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="Log out"
                  >
                    <Text style={styles.logoutLabel}>Log out</Text>
                    <View style={styles.logoutBtn}>
                      <LogOut size={17} color={TEXT_HI} />
                    </View>
                  </TouchableOpacity>
                </View>

                <View style={styles.footerBottom}>
                  <Text style={styles.footerCopy}>© {new Date().getFullYear()} Open Road Society</Text>
                  <View style={styles.footerLinks}>
                    <TouchableOpacity onPress={() => Linking.openURL('https://openroadsociety.co/privacy-policy')} hitSlop={8}>
                      <Text style={styles.footerLink}>Privacy</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => Linking.openURL('https://openroadsociety.co/terms-of-service')} hitSlop={8}>
                      <Text style={styles.footerLink}>Terms</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </ScrollView>

            {/* Header, floating over the list, which runs to the panel's top
                beneath it. No solid bar: a fade from the panel's colour to
                clear, so the tiles dim as they pass under the logo. After the
                list so it paints on top; box-none so only its buttons take
                touches. */}
            <View
              style={[styles.panelHeader, { paddingTop: insets.top + 6 }]}
              pointerEvents="box-none"
              onLayout={(e) => setHeaderH(e.nativeEvent.layout.height)}
            >
              <LinearGradient
                colors={headerFade(p.page)}
                locations={[0, 0.55, 1]}
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
              />
              <View style={styles.titleRow}>
                <Image
                  source={require('../../../assets/logo.png')}
                  style={styles.titleLogo}
                  contentFit="contain"
                  // The mark is a flat cream wheel, so a tint recolours it
                  // cleanly — no second asset to keep in step with the palette.
                  tintColor={brandMark}
                />
                <Text
                  style={[styles.panelLogo, { color: brandMark }]}
                  numberOfLines={1}
                >
                  Open Road Society
                </Text>
                {/* A qualifier on the wordmark, not a second badge — hence
                    tight against it rather than out at the edge. The header's
                    own PRO mark is turned on its side to fit beside a small
                    logo; there's room for a pill here. In the Pro red,
                    lettered black, as murray's menu has it. */}
                {isPro && (
                  <View style={[styles.proPill, { backgroundColor: colors.pro }]}>
                    <Text style={styles.proPillText}>PRO</Text>
                  </View>
                )}
                <View style={styles.titleSpacer} />
                <TouchableOpacity
                  style={styles.closeBtn}
                  onPress={handleClose}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Close menu"
                >
                  <X size={20} color={TEXT_HI} strokeWidth={2.2} />
                </TouchableOpacity>
              </View>

            </View>

          </View>

          {/* Sheets that open over the menu. Rendered in here, inside
              SlidePanel's own Modal, on purpose: on iOS a Modal is presented
              by the nearest presented controller above it, so a sibling
              outside the panel would be asked of the root — which is busy
              showing the panel — and never appear. Inside, each stacks on
              top, the same way the setup card's photo and bio sheets do. */}
          {/* The PRO tab's page, in a sheet — the same content in both places. */}
          <SharedModal visible={proOpen} onClose={() => setProOpen(false)} fullHeight hideHeader>
            <ScrollView contentContainerStyle={styles.proSheet} showsVerticalScrollIndicator={false}>
              <ProPage />
            </ScrollView>
          </SharedModal>

      {/* Hosted in the drawer's own Modal rather than pushed as the CarCreate
          route. The drawer is an RN Modal, and on iOS a native-stack modal
          presents from beneath it — the form would open behind the menu. A
          Modal mounted in here stacks on top, the same way the setup card's
          photo and bio sheets do. Mounted only while open: the sheet runs its
          own close animation and reports back when it's gone. */}
      {carFormOpen && <CarCreateSheet onDismissed={() => setCarFormOpen(false)} />}

      <SettingsPane
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onLeave={leaveFromSettings}
      />

      <InviteFriendModal
        visible={!!invite}
        origin={invite?.origin}
        onClose={() => setInvite(null)}
      />

      <FeedbackModal
        visible={!!feedback}
        origin={feedback?.origin}
        onClose={() => setFeedback(null)}
      />

      <AllCarTasksSheet visible={tasksOpen} onClose={() => setTasksOpen(false)} />
      <AllCarTasksSheet kind="part" visible={partsOpen} onClose={() => setPartsOpen(false)} />
      <MyBuildSheetsSheet visible={buildSheetsOpen} onClose={() => setBuildSheetsOpen(false)} />

      <MyGroupsSheet
        visible={myGroupsOpen}
        onClose={() => setMyGroupsOpen(false)}
        onSelectGroup={(groupId) => {
          setMyGroupsOpen(false);
          // Close the drawer first, so the group opens on top rather than behind it.
          closeThen(() => navigation.navigate('GroupDetail', { groupId }));
        }}
      />

      {/* A row's page opens once the pane has gone — and the drawer with it, so it's on top. */}
      <BookmarksSheet visible={bookmarksOpen} onClose={() => setBookmarksOpen(false)} then={closeThen} />

      <MyEventsSheet
        visible={myEventsOpen}
        onClose={() => setMyEventsOpen(false)}
        onSelectEvent={(event) => {
          setMyEventsOpen(false);
          // Close the drawer first — the sheet lives at the root, so it would
          // otherwise open behind it.
          closeThen(() => openEventSheet({ eventId: event.internal_id }));
        }}
      />
          </>
        );
      }}
    </SlidePanel>
  );
}

const useStyles = makeStyles((p) => {
  const { TEXT_HI, TEXT_MID, TEXT_FAINT, CHIP_BG } = drawerTones(p);
  return StyleSheet.create({
  // The Pro sheet: clear of its floating grabber, inset like the PRO tab.
  proSheet: { paddingTop: 40, paddingBottom: 40, paddingHorizontal: PANE_GUTTER + 12 },
  // The pane, its push and its wash are SlidePanel's; only what's drawn
  // inside the panel is styled here.
  // One line: the mark, the wordmark, and the X — on the panel itself.
  // Over the top of the list; the fade below the row is HEADER_FADE_H.
  panelHeader: {
    position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2,
    justifyContent: 'center',
    paddingHorizontal: 16, paddingTop: 14, paddingBottom: HEADER_FADE_H,
  },
  // A semi-transparent black disc behind the X.
  closeBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: withAlpha(p.sunk, 0.5),
    alignItems: 'center', justifyContent: 'center',
  },
  // A little air above it, clear of the panel's rounded top corners.
  titleRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 3,
  },
  // Takes whatever the wordmark and the pill leave, so the close X stays on
  // the edge rather than trailing the text.
  titleSpacer: { flex: 1 },
  titleLogo:  { width: 30, height: 30 },
  // `flex`, not `flexShrink` — it takes the room between the mark and the X,
  // so the X stays pinned to the edge whatever the wordmark does.
  // `flexShrink`, not `flex: 1` — with the pill beside it the wordmark takes
  // the room it needs and gives way first, instead of claiming the whole gap
  // and pushing the pill against the X.
  panelLogo:  { flexShrink: 1, fontSize: 19, fontFamily: FONT_INTER.semibold, letterSpacing: 0.3, color: LOGO_CREAM },
  proPill: {
    paddingHorizontal: 7, paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  proPillText: {
    fontSize: 10, fontFamily: FONT_INTER.extrabold, color: COLOR_BLACK,
    letterSpacing: 0.8,
  },
  scroll:        { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 20 },
  // The inbox circles, spread evenly across the row.
  // Ruled off above and below, with room inside, so the inbox reads as its
  // own band between the account cards and the tiles.
  // The inbox: one dark card (the old circles' well), laid out as the groups
  // below are but in columns — an icon over its label, ruled off side by side.
  circleRow:   {
    flexDirection: 'row', marginTop: 4,
    borderRadius: COMMON_RADIUS, overflow: 'hidden',
    backgroundColor: p.postCard, borderWidth: 1, borderColor: p.postLine,
  },
  garageRow:   { marginTop: 10 },
  circleBtn:   { flex: 1, alignItems: 'center', gap: 7, paddingVertical: 14 },
  circleRule:  { borderLeftWidth: 1, borderLeftColor: p.postLine },
  // Just the icon now, holding the count on its corner.
  circle:      { alignItems: 'center', justifyContent: 'center' },
  circleCount: { position: 'absolute', top: -8, right: -14 },
  circleLabel: { fontSize: 11, fontFamily: FONT_INTER.semibold, color: p.ink },

  // Every count in the menu is the app's "waiting for you" red — the bell's
  // bubble — a circle for one digit, stretching to a pill for more.
  unreadPill:   {
    minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6,
    // White with black figures on a soft shadow — the header bell's count,
    // a chip laid over what it counts.
    backgroundColor: COLOR_WHITE,
    shadowColor: COLOR_BLACK, shadowOpacity: 0.35, shadowRadius: 5, shadowOffset: { width: 0, height: 2 },
    elevation: 6,
    alignItems: 'center', justifyContent: 'center',
  },
  unreadPillText: { fontSize: 11.5, fontFamily: FONT_INTER.extrabold, color: COLOR_BLACK },
  // A row's count (bookmarks, tasks…): flat light grey — it sits in its row,
  // not laid over it, so no shadow.
  rowCount: { backgroundColor: COLOR_LIGHT_GREY, shadowOpacity: 0, elevation: 0 },

  // The Settings list's shape (SettingsScreen's group and row): a rounded
  // card of rows, each ruled off from the one above.
  group:      { marginTop: 20 },
  groupTitle: { fontSize: 13, fontFamily: FONT_INTER.medium, color: p.muted, marginBottom: 8, paddingHorizontal: 4 },
  groupTitlePro:     { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8, paddingHorizontal: 4 },
  groupTitleProText: { marginBottom: 0, paddingHorizontal: 0, color: colors.pro, fontFamily: FONT_INTER.bold },
  groupCard:  { borderRadius: COMMON_RADIUS, overflow: 'hidden', backgroundColor: p.card },
  groupRule:  { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.edge },
  row:        { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 13 },
  rowTitle:   { flex: 1, minWidth: 0, fontSize: 15, fontFamily: FONT_INTER.semibold, color: p.ink },

  socialRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  // Circles, the Log out circle's size.
  socialBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: CHIP_BG,
    alignItems: 'center', justifyContent: 'center',
  },
  // `marginLeft: auto` takes the gap between the marks and these, so the two
  // groups sit at opposite ends of the row rather than bunched together.
  footerChips: { flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: 'auto' },
  logoutLabel: { fontSize: 13, fontFamily: FONT_INTER.semibold, color: TEXT_MID },
  // A circle at the social marks' size, the icon alone.
  logoutBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: CHIP_BG,
    alignItems: 'center', justifyContent: 'center',
  },
  // Last thing in the list, under the groups: the society's marks, Log out
  // and the small print.
  footer:        { marginTop: 24, gap: 12 },
  footerBottom:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8 },
  footerLinks:   { flexDirection: 'row', gap: 12 },
  footerLink:    { fontSize: 12, color: TEXT_MID },
  footerCopy:    { fontSize: 12, color: TEXT_FAINT },
  proCallout: {
    flexDirection: 'row', alignItems: 'center', gap: 11,
    // No horizontal margin: this moved into the scroll list, whose content
    // already supplies the gutter, so its own 16 was doubling it and leaving
    // the callout inset from every tile below it.
    marginTop: 4, marginBottom: 10,
    paddingHorizontal: 13, paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: PRO_GOLD,
  },
  // The disc is barely wider than the wheel now — the ground is there to sit
  // it on, not to frame it.
  proCalloutIcon: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.12)',
    alignItems: 'center', justifyContent: 'center',
  },
  proCalloutText:  { flex: 1 },
  proCalloutTitle: { fontSize: 14, fontFamily: FONT_INTER.extrabold, color: COLOR_BLACK },
  proCalloutSub:   { fontSize: 11.5, color: 'rgba(0,0,0,0.65)', marginTop: 1 },

  });
});
