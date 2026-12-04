import React, { useMemo, useRef, useState } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from '../../theme/Text';
import { Image } from '../ui/AppImage';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useSharedValue, useAnimatedStyle, withTiming, Easing } from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import UserByline from '../members/UserByline';
import MentionText from '../ui/MentionText';
import Badge, { TYPE_LABELS, CATEGORY_LABELS } from '../ui/Badge';
import PostActionRail from '../social/PostActionRail';
import { usePostLike } from '../../hooks/usePostLike';
import { useLikeState } from '../../hooks/useLikeState';
import PostOptionsButton from '../social/PostOptionsButton';
import PostOwnerMenu from '../social/PostOwnerMenu';
import { useSummary } from '../../providers/SummaryProvider';
import { userPreview } from '../members/UserSummaryModal';
import { Images } from 'lucide-react-native';
import MessageAboutListingButton from '../social/MessageAboutListingButton';
import { useGetUserByIdQuery, useGetLikeUsersQuery, useGetPostTagsQuery } from '../../api/apiService';
import { useAppSelector } from '../../store/store';
import { imageUrl } from '../../utils/image';
import { useRecordCar } from '../social/useRecordCar';
import RecordSentence from '../social/RecordSentence';
import { postMediaList } from '../../utils/postMedia';
import { LinearGradient } from 'expo-linear-gradient';
import PostMediaCarousel, { PageDots } from '../media/PostMediaCarousel';
import SourceAppChip from '../social/SourceAppChip';
import LikeBurst from '../social/LikeBurst';
import SpotResultBody, {
  SpotResultAction, SpotExpandButton, SpotDateBadge, SpotCollapse, spotHasSeveral,
} from '../feed/SpotResultBody';

import { colors, BADGE_COLORS, CATEGORY_BADGE_COLORS } from '../../constants/colors';
import { DIECAST_BLUE } from '../../constants/diecast';

/**
 * The feed card's ground — a shade under `colors.card` (SURFACE_MID).
 *
 * The feed is a column of these against the page's APP_BG, and at card grey
 * they ran together as one continuous slab. Staying under it gives each card an
 * edge without needing a rule to draw one. Lifted a shade from #161616, which
 * was close enough to the page to lose its edge on a dim screen; still under
 * #202020, which sat above `card` and made the posts the brightest things on
 * the page, when the photos in them should be.
 */
// A shade under SURFACE_MID (#262626), so the posts sit back a touch further.
const FEED_CARD_BG = '#222222';

/** Lines of description a card shows before it offers "more". */
const BODY_LINES = 2;
/** The same, on a post with no photo — the words are the whole post, so more of them show. */
const BODY_LINES_NO_MEDIA = 6;

/**
 * The visible lines, with their tail cut back to make room for "… more".
 *
 * The measuring twin reports the text of each line it laid out, so the
 * preview can be rebuilt from exactly the words the clamp would have shown,
 * minus the last few — about the width of the link in bold — cut back to a
 * word boundary so it never ends mid-word. Shorter than the line it replaces,
 * so it can't wrap; the link then rides the end of the second line instead of
 * sitting alone on a third.
 */
const MORE_ROOM = 10;
function clipForMore(lines: string[], room = MORE_ROOM): string {
  const shown = lines.join('').replace(/\s+$/, '');
  const cut = shown.slice(0, Math.max(0, shown.length - room));
  const atWord = cut.replace(/\S*$/, '').replace(/\s+$/, '');
  return atWord || cut;
}

/**
 * Words clamped to `lines`, with "… more" riding the end of the last line
 * when the clamp is hiding something.
 *
 * Tapping anywhere on the words does what "more" does while there's more to
 * show — one small underlined word is a hard target on a phone. Once it's all
 * showing (or it all fit), the tap goes to `onPress`, the card's destination.
 * It never re-collapses: closing under the finger that opened it is the wrong
 * surprise.
 *
 * Whether there's more is measured on an invisible, unclamped twin.
 * `onTextLayout` on the clamped copy reports only the lines it drew, so it
 * can't tell a post that happens to fit from one that was cut off. The twin
 * has the same text, style and width (absolute, both edges pinned), sits out
 * of flow, and unmounts once it has answered.
 */
/** How long the "more" opening takes. */
const EXPAND_MS = 260;

function ClampedText({
  text: rawText, lines, expandable, startExpanded, wrapStyle, style, moreRoom, onPress,
}: {
  text: string;
  lines: number;
  /** Off for a title, which clamps but has nothing behind it to open. */
  expandable: boolean;
  startExpanded: boolean;
  wrapStyle: any;
  style: any;
  /** Characters cut from the last line to fit the link — wider for bigger type. */
  moreRoom: number;
  onPress?: () => void;
}) {
  // URLs shown as an underlined "View More" — swapped before layout, so the clamp
  // measures what's shown. See utils/linkify.
  const { text, urls } = useMemo(() => linkify(rawText), [rawText]);
  const [expanded, setExpanded] = useState(startExpanded);
  const [lineCount, setLineCount] = useState<number | null>(null);
  /** The first `lines` lines as laid out — what the clamped preview shows. */
  const [clip, setClip] = useState<string | null>(null);
  const truncated = expandable && !expanded && lineCount !== null && lineCount > lines;
  // Only when there's something to cut and the clip is known; otherwise the
  // native clamp does what it always did.
  const inlineMore = truncated && clip !== null;

  // The opening animates. On the tap, in the same render that lays the full
  // text in, the box is pinned at the clamped height (`held`, a plain style)
  // — so the full text can never show for a frame before its box is sized,
  // which is what a height set on the UI thread from the tap could let
  // happen. The full text then measures itself where it'll actually sit
  // (same box, same width, no twin guessing at it), and the box grows from
  // the clamped height to exactly that, the card below following. Once
  // grown, the box sizes itself again.
  const collapsedH = useRef<number | null>(null);
  const [held, setHeld] = useState<number | null>(null);
  /** Set on a tap to open, until the full text has laid out and the grow begins. */
  const growPending = useRef(false);
  /** -1 is "not animating": no height from here, the box's own (or `held`). */
  const boxH = useSharedValue(-1);
  const boxStyle = useAnimatedStyle(() => (boxH.value < 0 ? {} : { height: boxH.value, overflow: 'hidden' }));
  const release = () => { boxH.value = -1; setHeld(null); };
  const expand = () => {
    if (collapsedH.current != null) {
      growPending.current = true;
      setHeld(collapsedH.current);
      // Should the full text never report a new height (it measured the
      // same), don't leave the box pinned.
      setTimeout(() => { if (growPending.current) { growPending.current = false; release(); } }, 400);
    }
    setExpanded(true);
  };
  const onFullLayout = (h: number) => {
    if (!growPending.current) return;
    growPending.current = false;
    const from = collapsedH.current;
    if (from == null || h <= from + 0.5) { release(); return; }
    boxH.value = from;
    boxH.value = withTiming(h, { duration: EXPAND_MS, easing: Easing.out(Easing.cubic) }, () => {
      // Let the box size itself again, whether or not the grow finished.
      runOnJS(release)();
    });
  };
  const handlePress = truncated ? expand : onPress;

  return (
    <TouchableOpacity style={wrapStyle} onPress={handlePress} activeOpacity={0.95} disabled={!handlePress}>
      {/* No padding of its own, so the measuring twin below spans exactly the
          width the words lay out in, whatever the wrap's padding is. */}
      <View>
      <Animated.View
        style={[held != null && { height: held, overflow: 'hidden' }, boxStyle]}
        onLayout={expanded ? undefined : (e) => { collapsedH.current = e.nativeEvent.layout.height; }}
      >
        {/* The words' own height, free of the box's: what the grow runs to. */}
        <View onLayout={expanded ? (e) => onFullLayout(e.nativeEvent.layout.height) : undefined}>
        <MentionText
          text={inlineMore ? `${clipForMore([clip!], moreRoom)}… ` : text}
          links={urls}
          style={style}
          numberOfLines={expanded ? undefined : lines}
          trailing={inlineMore ? (
            <Text
              style={[style, styles.moreLink]}
              onPress={expand}
              accessibilityRole="button"
            >
              more
            </Text>
          ) : null}
        />
        </View>
      </Animated.View>
      {expandable && !expanded && lineCount === null && (
        <View
          style={styles.bodyMeasure}
          pointerEvents="none"
          aria-hidden
        >
          <MentionText
            text={text}
            style={style}
            links={urls}
            onTextLayout={(e) => {
              const laid: { text: string }[] = e.nativeEvent?.lines ?? [];
              setLineCount(laid.length);
              setClip(laid.slice(0, lines).map((l) => l.text).join(''));
            }}
          />
        </View>
      )}
      </View>
    </TouchableOpacity>
  );
}
import { useColors } from '../../hooks/useColors';
import type { FeedStackParamList } from '../../navigation/types';
import type { Post } from '../../types/api';
import { stripHtml } from '../../utils/text';
import { linkify } from '../../utils/linkify';
import { shortTimeAgo } from '../../utils/shortTimeAgo';
import PostContextRow, { usePostContextItems } from '../social/PostContextRow';
import PostPlaceLine from '../social/PostPlaceLine';
import LikersSheet from '../social/LikersSheet';
import PostPoll from '../social/PostPoll';
import { type SummaryOrigin } from '../ui/SummaryModal';
import {
  COMMON_RADIUS,
  FEED_CARD_GUTTER,
  PILL_RADIUS,
  COLOR_BLACK,
  COLOR_FOREST,
  COLOR_WHITE,
} from '../../constants/config';
import { FONT_INTER } from '../../constants/fonts'

type NavProp = NativeStackNavigationProp<FeedStackParamList>;


interface FeedItemCardProps {
  post: Post;
  isLiked?: boolean;
  /**
   * Where tapping the card goes, when its host has somewhere to send it.
   *
   * The feed doesn't: everything a post has to say is on the card now — the
   * whole body opens in place, the comment button raises the thread, the
   * likers open a summary panel — so pushing a detail screen would land you on
   * the same content one screen deeper. Left undefined there, and a tap
   * expands the description instead.
   *
   * Surfaces with their own destination still pass one. A car's records open
   * that car's record pane, which is not this post on another screen.
   */
  onPress?: () => void;
  /** No longer used — the comment button opens its own panel (PostActionRail). Kept so hosts still compile. */
  onCommentPress?: () => void;
  /**
   * Whether this card is on screen. Forwarded to the media carousel so a
   * playing video stops when it scrolls away. Undefined means "don't manage
   * it" — surfaces without a list leave playback alone.
   */
  visible?: boolean;
  /** The group whose page this card is on, so its tile isn't shown — see PostContextRow. */
  omitGroupId?: string;
  /**
   * No card of its own — no fill, shadow or margin — for a host that is
   * already the card around it, like a summary panel.
   */
  bare?: boolean;
  /** The card's fill, for a host whose ground is the feed card's own — a group's page. */
  background?: string;
  /** The whole title and description, never clamped — for a sheet given over to the one post. */
  fullText?: boolean;
  /** No comment button — the comments are already under it (the post's detail pane). */
  hideComments?: boolean;
  /**
   * The owner's Edit, for a host that already holds the editor (the post's own
   * pane). Left out, Edit opens the post's pane with the editor up.
   */
  onEdit?: () => void;
  /** After the owner deletes it — the post's own pane closes itself. */
  onDeleted?: () => void;
  /**
   * Fills the column it's in — no feed gutter of its own around a car record —
   * for a host that already spaces its cards (a car's two-column Records grid).
   */
  noInset?: boolean;
}

export default function FeedItemCard({ post, isLiked, onPress, onCommentPress, visible, omitGroupId, bare = false, background, fullText = false, hideComments = false, onEdit, onDeleted, noInset = false }: FeedItemCardProps) {
  const colors = useColors();
  const navigation = useNavigation<NavProp>();
  const { userInfo } = useAppSelector((s) => s.auth);
  const hiddenIds = useAppSelector((s) => (s as any).moderation?.hiddenContentIds ?? []);
  const blockedUserIds = useAppSelector((s) => (s as any).moderation?.blockedUserIds ?? []);
  /** The same, for the tagged members' panel. */
  const [taggedOrigin, setTaggedOrigin] = useState<SummaryOrigin | null | undefined>(undefined);
  /** A spot result starts folded to its header row — see SpotExpandButton. */
  const [spotOpen, setSpotOpen] = useState(false);

  // Photos and videos are one ordered list — see utils/postMedia. This also
  // folds in posts whose video predates typed gallery entries, so the card
  // doesn't need a separate branch for them any more.
  /**
   * A shared Car Spotter result draws its own middle — the zoomed puzzle photo
   * and the guess grid — in place of the title, words and media. Its body is
   * the emoji version of that grid, for surfaces that can only show text, and
   * would only repeat it here. Needs the `carspot` summary to draw from; a
   * result without one falls back to an ordinary text post.
   */
  const spotResult = post.type === 'spot_result' && post.carspot ? post.carspot : null;
  // Two or three of the day's games: each answers for itself in its own
  // sub-card, and the footer keeps just the icons.
  const spotSeveral = !!spotResult && spotHasSeveral(spotResult);
  const media = spotResult ? [] : postMediaList(post);
  const hasMedia = media.length > 0;
  const bodyText = !spotResult && post.body ? stripHtml(post.body).trim() : '';

  /**
   * Like state, from the feed when the feed knows it.
   *
   * The feed endpoint sends `likers`, `isLiked` and the liker names it
   * batched server-side, so a card being scrolled past asks for nothing. Cards
   * rendered from endpoints that don't enrich fall through to the query.
   *
   * Over both: what this session knows (useLikeState) — a like you made here,
   * settled from the server's own liker list. The payload predates it, and a
   * card rebuilt from the payload used to forget it.
   */
  const known = useLikeState(post.internal_id);
  const fedLikers: string[] | null = Array.isArray(post.likers) ? post.likers : null;
  const { data: likeData } = useGetLikeUsersQuery(post.internal_id, {
    skip: !post.internal_id || !!fedLikers,
  });

  const likers = known?.users ?? likeData?.users ?? fedLikers ?? [];
  const likeCount = known?.count ?? likeData?.total ?? post.like_count ?? post.likeCount ?? 0;
  const iLiked = known
    ? known.liked
    : likeData
      // `likers` is capped in the feed payload, so membership only answers
      // the question once we hold the real list.
      ? !!userInfo?.user_id && likers.includes(userInfo.user_id)
      : (isLiked ?? post.isLiked ?? false);

  const fedUser = post.user ?? post.user_objectid;
  const { data: fetchedUser } = useGetUserByIdQuery(post.user_id, {
    skip: !post.user_id || !!fedUser?.username,
  });
  const user = fetchedUser ?? fedUser;
  const displayName = user?.username || 'Unknown';
  const entryType = post.entry_type ?? post.type ?? 'post';  // for LikeButton API calls
  const badgeType = post.type ?? post.entry_type ?? 'post';  // what the user actually chose
  const timeAgo = shortTimeAgo(post.created_at);
  const mediaCount = media.length;

  /** Whose summary panel is open, if any. */
  const { openUser } = useSummary();

  /**
   * Like, comment, share, bookmark — a column over the photo, or a row in the
   * footer when there's no photo to float over. See PostActionRail.
   */
  /**
   * The like, held once for both hearts — the rail's and the likes row's —
   * so tapping either moves both. See usePostLike.
   */
  const like = usePostLike({
    postId: post.internal_id,
    entryType,
    ownerId: post.user_id,
    initialLiked: iLiked,
    initialCount: likeCount,
  });

  /**
   * Double-tap anywhere on the card to like it — the heart blooms where you
   * are rather than only in the rail's corner. Only ever likes: a second
   * double tap on something you've liked does nothing, the way it does
   * everywhere else people do this. Nothing on your own post.
   *
   * On top of the card's own taps, not instead of them: the words, the
   * author and the buttons keep their single tap with no wait for a possible
   * second one. A photo has no single tap of its own in the feed, so there
   * the double tap is all there is.
   */
  const [burst, setBurst] = useState(0);
  const doubleTap = useMemo(() => {
    const onDoubleTap = () => { if (like.like()) setBurst((n) => n + 1); };
    // A short leash on movement, so the start of a scroll or a swipe through
    // the photos is never counted as one of the taps.
    return Gesture.Tap().numberOfTaps(2).maxDelay(260).maxDistance(12).onEnd((_e, ok) => {
      if (ok) runOnJS(onDoubleTap)();
    });
  }, [like]);

  /**
   * Members tagged in it, for the rail. The feed sends tags with the post;
   * elsewhere they're asked for — the same request PostContextRow makes, so
   * it's shared rather than repeated.
   */
  const inlineTags = Array.isArray(post.tags) ? post.tags : null;
  const { data: fetchedTags } = useGetPostTagsQuery(post.internal_id, {
    skip: !!inlineTags || !post.internal_id,
  });
  const taggedIds = useMemo(
    () => [...new Set(
      (inlineTags ?? fetchedTags ?? [])
        .filter((t: any) => t.tag_entry_type === 'user' && t.tag_internal_id)
        .map((t: any) => t.tag_internal_id as string),
    )],
    [inlineTags, fetchedTags],
  );
  /**
   * A car record about a tagged car says so in the header, with the car's
   * photo tucked behind the author's — see useRecordCar. Its tile below would
   * only repeat it, so it's left out.
   */
  const record = useRecordCar(post);
  const omitCarId = record?.carId ?? null;
  /** Whether the context row under the post draws any tiles — the place line closes up under them. */
  const hasContextTiles = usePostContextItems(post, omitGroupId, true, omitCarId).length > 0;

  const rail = (vertical: boolean) => (
    <PostActionRail
      post={post}
      entryType={entryType}
      like={like}
      likers={likers}
      tagged={taggedIds}
      onOpenTagged={(origin) => setTaggedOrigin(origin)}
      vertical={vertical}
      // A game result isn't something to come back to.
      bookmark={!spotResult}
      comments={!hideComments}
    />
  );

  const isListing = post.type === 'listing' || post.type === 'want';
  const isDiecast = post.category === 'diecast';
  const cardBg = isDiecast ? DIECAST_BLUE : background ?? FEED_CARD_BG;
  const fgColor = isDiecast ? COLOR_WHITE : colors.fg;
  const mutedColor = isDiecast ? 'rgba(255,255,255,0.7)' : colors.muted;
  // The place line, a step brighter than the muted ink so it reads as a tag, not a footnote.
  const placeColor = isDiecast ? mutedColor : colors.grey;
  const isPoll = !!post.poll_summary;
  // A description under a title: a lighter grey than the muted ink, at full strength.
  const descColor = isDiecast ? mutedColor : colors.grey;
  // The time and the menu take the description's ink: the row's furniture
  // reads at one level, under the name.
  const timeColor = mutedColor;

  // When it was posted, and the ⋯ menu — the header's right end, or, on a
  // game result, the top of its opened part.
  const postMenu = userInfo?.user_id === post.user_id ? (
    <PostOwnerMenu postId={post.internal_id} post={post} color={mutedColor} onEdit={onEdit} onDeleted={onDeleted} />
  ) : (
    <PostOptionsButton postId={post.internal_id} author={user} size={18} color={mutedColor} />
  );
  // Grouped, and tighter than the header's own gap: the time is short now
  // ("3h"), and left at the header's spacing it floated off on its own.
  const postMeta = (
    <View style={styles.meta}>
      <Text style={[styles.time, { color: timeColor }]}>{timeAgo}</Text>
      {postMenu}
    </View>
  );
  const typeBadge = BADGE_COLORS[badgeType] ?? BADGE_COLORS.default;
  const categoryBadge = post.category
    ? (CATEGORY_BADGE_COLORS[post.category] ?? CATEGORY_BADGE_COLORS.default)
    : null;

  // Hidden (reported) or from a blocked user — return after all hooks to keep hook order stable.
  if (hiddenIds.includes(post.internal_id) || (post.user_id && blockedUserIds.includes(post.user_id))) return null;

  return (
    /**
     * A plain View, not a TouchableOpacity.
     *
     * The card used to be one big press target with the gallery inside it, and
     * on Android the outer touchable wins the responder negotiation against a
     * nested horizontal list often enough that swiping between a post's photos
     * mostly didn't work. Opening the post is now attached to the regions that
     * are only ever tapped — the words, and the single-image hero — leaving the
     * gallery's own gesture uncontested.
     */
    <GestureDetector gesture={doubleTap}>
    <View style={[styles.card, { backgroundColor: cardBg }, bare && styles.cardBare, record && !bare && !noInset && styles.cardInset]}>
      {/* Header — avatar/name tap navigates to profile */}
      <View style={[styles.header, bare && styles.headerBare]}>
        {/* The author half is the link; the menu is not. Its own touchable, so
            tapping ⋯ doesn't also navigate to whoever posted. */}
        {/* 30, not 36: the avatar is the tallest thing in the row, so it
            sets the header's height. */}
        <UserByline
          user={user}
          // A car record's is larger, with its car's photo beside it.
          size={record ? 46 : 30}
          name={displayName}
          gap={7}
          color={fgColor}
          // Folded to one row for a game result; a post's name may wrap.
          numberOfLines={spotResult ? 1 : 0}
          style={styles.headerAuthor}
          behind={record ? record.photo : undefined}
          ring={cardBg}
          // Two lines: the car's name is the end of the sentence, and cut off
          // it's the part lost.
          sub={record ? <RecordSentence parts={record.parts} carId={record.carId} style={[styles.recordLine, { color: fgColor }]} /> : undefined}
          // A summary over the feed, not a push to the profile. "Who is that"
          // is a glance, and answering it with a whole screen cost you the
          // scroll position you were reading from. The panel carries its own
          // View Profile for when the glance isn't enough.
          onPress={(o) => user?.user_id && openUser(user.user_id, o, userPreview(user))}
        >
          {/* A game result says what it is in the header, so folded
              down to this one row it still reads as something. */}
          {spotResult ? <Text style={[styles.played, { color: mutedColor }]} numberOfLines={1}>played Guess the car</Text> : null}
        </UserByline>
        {spotResult ? (
          <>
            <SpotDateBadge carspot={spotResult} />
            <SpotExpandButton open={spotOpen} onToggle={() => setSpotOpen((o) => !o)} color={mutedColor} />
          </>
        ) : postMeta}
      </View>

      {/* A game result's folded row is just who and when it was played; the
          menu comes with the rest of it, beside the like. */}
      {spotResult ? (
        <SpotCollapse open={spotOpen}>
          <SpotResultBody carspot={spotResult} author={user} action={spotSeveral} />
          <PostContextRow post={post} omitGroupId={omitGroupId} />
          <View style={styles.footerRow}>
            {/* A spot result's way into the game leads the row; the icons keep
                the right. */}
            <View style={styles.footerLeft}>
              {spotSeveral ? null : <SpotResultAction carspot={spotResult} author={user} />}
            </View>
            {rail(false)}
            {postMenu}
          </View>
        </SpotCollapse>
      ) : null}

      {/* The title, or the body standing in for it when there isn't one.
          Without a picture the words are the whole card, and at the size that
          sits under a photo they read as a caption for something missing.

          Padding lives on the wrapper, not the text: MentionText hands its
          style down to each inline segment, and a mention carrying the card's
          horizontal padding would sit in a gap of its own. */}
      {/* Where the post was made, when it wasn't made here. Under the author,
          because it's about the post's origin the way the author is, and
          above the post itself so it doesn't read as part of what was said. */}
      {/* Not on a spot result: the result body says where it's from, and
          offers its own way into the app. */}
      {post.source_app && !spotResult ? (
        <SourceAppChip app={post.source_app} sourceId={post.source_id} style={styles.sourceChip} />
      ) : null}


      {/* The words: the title, or the description standing in for one, then
          a taste of the description under a title. Whichever is the
          description clamps with a "more" — tapping the words opens them in
          place when they were cut off, and goes on to the post when there's
          nothing more to show. */}
      {/* A title with no description under it is the post's words — what
          "what's on your mind?" asks for — so it's set as a description: its
          size, its clamp, its "more". Only with both does the title stay a
          title, with the description beneath. */}
      {/* A body with no title — what the form writes now it has no title
          field — is the same thing, and set the same way. Either alone is
          the whole post, so in white at full strength and a step larger than
          a description under a title. */}
      {!spotResult && !!post.title !== !!bodyText ? (
        <ClampedText
          text={post.title || bodyText}
          lines={hasMedia ? BODY_LINES : BODY_LINES_NO_MEDIA}
          expandable
          startExpanded={fullText}
          wrapStyle={styles.titleAsBodyWrap}
          style={[hasMedia ? styles.wordsAlone : styles.wordsAloneNoMedia, { color: COLOR_WHITE }]}
          moreRoom={MORE_ROOM}
          onPress={onPress}
        />
      ) : !spotResult && (post.title || bodyText) && (
        <ClampedText
          text={post.title || bodyText}
          lines={hasMedia ? 2 : 5}
          // A title is a title; only the description has more to give.
          expandable={!post.title}
          startExpanded={fullText}
          wrapStyle={hasMedia ? styles.titleWrap : styles.titleAloneWrap}
          style={[hasMedia ? styles.title : styles.titleAlone, { color: COLOR_WHITE }]}
          moreRoom={hasMedia ? 12 : 16}
          onPress={onPress}
        />
      )}

      {post.title && bodyText ? (
        <ClampedText
          text={bodyText}
          lines={hasMedia ? BODY_LINES : BODY_LINES_NO_MEDIA}
          expandable
          startExpanded={fullText}
          wrapStyle={[styles.bodyPreviewWrap, isPoll && styles.bodyPreviewWrapPoll]}
          style={[styles.bodyPreview, !hasMedia && styles.bodyPreviewNoMedia, { color: descColor }]}
          moreRoom={MORE_ROOM}
          onPress={onPress}
        />
      ) : null}

      {/* The poll, when the post has one — under the words and above the
          picture, because the question is what the words were leading up
          to. Renders nothing without a summary. */}
      {post.poll_summary ? <PostPoll post={post} style={styles.poll} /> : null}

      {/* The post's media — photos and videos in one strip, each slide at
          its own shape. */}
      {hasMedia && (
          <View style={[styles.mediaFrame, bare && styles.mediaFrameBare, !spotResult && !!(post.title || bodyText) && !post.poll_summary && styles.mediaFrameUnderText]}>
            <PostMediaCarousel
              media={media}
              // The box is exactly the shape of the slide on show — its photo's
              // own ratio, uncropped — easing between shapes as you swipe. See
              // PostMediaCarousel.
              adaptiveHeight
              exactShape
              // Dots at the foot of the photo, back again. The count badge says
              // how many there are and opens the viewer; it can't say which one
              // you're on, and without that a swipe gave no sign it had
              // landed anywhere. The carousel's dots are the same small
              // white/translucent row this card drew before it had one.
              visible={visible}
              // With no destination to go to, a tap on a photo opens the photo
              // — the same viewer the gallery badge opens. A video's first tap
              // is still its own: it starts playback.
              // A host with somewhere to go keeps the tap. Otherwise a photo has
              // no tap at all: a closer look is a pinch (below), and a double
              // tap is a like.
              onPressItem={onPress}
              pinchZoom
              // Dots drawn here, beside the gallery count, not at the foot's centre.
              showPageIndicator={false}
              overlay={({ active }) =>
                <>
                  {/* Type + category badges — top left, color coded */}
                  <View style={styles.imageBadgesLeft} pointerEvents="none">
                    <View style={[styles.imgBadge, { backgroundColor: typeBadge.bg }]}>
                      <Text style={[styles.imgBadgeText, { color: typeBadge.fg }]}>{TYPE_LABELS[badgeType] ?? badgeType}</Text>
                    </View>
                    {categoryBadge ? (
                      <View style={[styles.imgBadge, { backgroundColor: categoryBadge.bg }]}>
                        <Text style={[styles.imgBadgeText, { color: categoryBadge.fg }]}>{CATEGORY_LABELS[post.category!] ?? post.category}</Text>
                      </View>
                    ) : null}
                  </View>
                  {/* Price — top right.
                      `box-none` rather than `none`: the gallery count is a
                      button now, so the column has to let touches reach it
                      while still passing everything else through to the
                      carousel underneath. */}
                  <View style={styles.imageBadgesRight} pointerEvents="box-none">
                    {post.price ? (
                      <View style={styles.priceBadge} pointerEvents="none">
                        <Text style={styles.priceBadgeText}>${Number(post.price).toLocaleString()}</Text>
                      </View>
                    ) : null}
                  </View>
                  {/* A wash from the bottom-right corner, black fading to
                      nothing along the diagonal, so the rail's white icons
                      read over a bright photo. Under the controls. */}
                  <LinearGradient
                    colors={['rgba(0,0,0,0.45)', 'rgba(0,0,0,0.2)', 'rgba(0,0,0,0)']}
                    locations={[0, 0.45, 1]}
                    start={{ x: 1, y: 1 }}
                    end={{ x: 0.2, y: 0.2 }}
                    style={StyleSheet.absoluteFill}
                    pointerEvents="none"
                  />
                  {/* Bottom left: the gallery count, and the page dots
                      straight after it. A label now, not a button — the
                      photos are swiped through and pinched into right here. */}
                  {mediaCount > 1 && (
                    <View style={styles.galleryRow} pointerEvents="none">
                      <View
                        style={styles.multiImgBadge}
                        accessibilityLabel={`${mediaCount} photos`}
                      >
                        <Images size={16} color={COLOR_WHITE} strokeWidth={2} />
                        {/* The dots, in the pill — one per photo, so they're
                            the count too, and say which one you're on. */}
                        <PageDots count={mediaCount} active={active} />
                      </View>
                    </View>
                  )}
                  {/* The actions, down the right of the photo. */}
                  <View style={styles.rail} pointerEvents="box-none">{rail(true)}</View>
                </>
              }
            />
          </View>
      )}

      {/* Message the seller about a marketplace listing */}
      {isListing && user?.user_id && userInfo?.user_id !== post.user_id && (
        <View style={styles.messageWrap}>
          <MessageAboutListingButton sellerId={user.user_id} sellerUsername={user.username} listingTitle={post.title} />
        </View>
      )}

      {/* Liked-by row */}
      {/* What this post is attached to — its group, and whoever and whatever
          is tagged in it. Below the post rather than above it: the post is
          what you came to read, and this lands where "and where was this?"
          actually occurs to you. Above the likes, which belong with the
          actions they came from. */}
      {/* A spot result's sits in its opening part, above. */}
      {/* Members tagged in it are on the rail now (the tag and faces), not tiles here. */}
      {/* Tighter under the tiles when the place line follows them. */}
      {spotResult ? null : (
        <PostContextRow
          post={post}
          omitGroupId={omitGroupId}
          omitUsers
          omitCarId={omitCarId}
          tight={!!(post.place?.place_id && post.place.name)}
        />
      )}

      {/* Where it was made, under the post and whatever's tagged in it — a
          footnote, so small and in the muted ink. A tap opens the place, with
          every post made there; the line owns that panel. */}
      {/* Closer under the tiles when there are any — they already leave room. */}
      {/* No photo to carry the actions: they close the card instead, on the
          place line's row, pushed right — on their own there when there's no place. */}
      {spotResult ? null : hasMedia ? (
        <PostPlaceLine place={post.place} color={placeColor} style={[styles.placeLine, hasContextTiles && styles.placeLineUnderTiles]} />
      ) : (
        <View style={styles.footerRow}>
          <PostPlaceLine place={post.place} color={placeColor} style={styles.placeInline} />
          <View style={styles.footerActions}>{rail(false)}</View>
        </View>
      )}


      <LikersSheet
        entryId={post.internal_id}
        userIds={taggedIds}
        title="Tagged"
        visible={taggedOrigin !== undefined}
        origin={taggedOrigin}
        onClose={() => setTaggedOrigin(undefined)}
      />

      <LikeBurst trigger={burst} />
    </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  cardBare: { backgroundColor: 'transparent', marginVertical: 0, shadowOpacity: 0, elevation: 0, borderRadius: 0 },
  card: {
    // The card is full-bleed, so this rounds against the page rather than
    // inside a gutter — enough to read as a card, short of the point where a
    // tile cropped by the screen edge starts to look like a mistake.
    borderRadius: COMMON_RADIUS,
    marginVertical: 6,
    overflow: 'hidden',
    shadowColor: COLOR_BLACK, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
  },
  header:      { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingTop: 12, paddingBottom: 10, gap: 8 },
  // In a panel, nearer its top — the panel's own edge is the room above —
  // and in from the side far enough that the avatar clears its rounded corner.
  headerBare:  { paddingTop: 8, paddingHorizontal: 16 },
  // Takes the row, so the timestamp and the menu stay pinned right.
  headerAuthor: { flex: 1 },
  played:      { fontSize: 14, fontFamily: FONT_INTER.medium },
  // A car record's sentence under the name, as the mod and gallery cards word theirs.
  recordLine:  { fontSize: 12.5, lineHeight: 17, marginTop: 1 },
  // A car record's card sits in the feed's gutter, as a mod or gallery card does.
  cardInset:   { marginHorizontal: FEED_CARD_GUTTER },
  username:    { fontSize: 12, marginTop: 1 },
  time:        { fontSize: 11, fontStyle: 'italic' },
  meta:        { flexDirection: 'row', alignItems: 'center', gap: 2 },
  // The words run to 95% of the card, ending short of its right edge.
  titleWrap:      { width: '95%', paddingLeft: 8, paddingBottom: 10 },
  title:          { fontSize: 14, fontFamily: FONT_INTER.semibold, lineHeight: 20 },
  titleAloneWrap: { width: '95%', paddingLeft: 8, paddingTop: 2, paddingBottom: 12 },
  titleAlone:     { fontSize: 18, fontFamily: FONT_INTER.bold, lineHeight: 24 },
  bodyPreviewWrap:{ width: '95%', paddingLeft: 8, paddingBottom: 10, marginTop: -6 },
  // A title set as a description: the description's own wrap, without the
  // tuck up under a title that isn't there.
  titleAsBodyWrap:{ width: '95%', paddingLeft: 8, paddingTop: 2, paddingBottom: 10 },
  // Grey under the white title, so the title still leads it.
  bodyPreview:    { fontSize: 13, lineHeight: 18 },
  // The post's words with nothing over or under them.
  wordsAlone:     { fontSize: 15, lineHeight: 21 },
  // No photo: the words are all there is to look at, so a step larger.
  wordsAloneNoMedia: { fontSize: 17, lineHeight: 24 },
  bodyPreviewNoMedia: { fontSize: 15, lineHeight: 21 },
  // A poll's description, tucked closer under the title.
  bodyPreviewWrapPoll: { marginTop: -10 },
  /**
   * Same width as the real one, invisible, out of flow. Its parent is a
   * padding-free View around the words, so 0 on each side is exactly their
   * column — no reliance on how Yoga treats the wrap's padding for an absolute
   * child, which got it 16pt wide and a line short.
   */
  bodyMeasure: {
    position: 'absolute', left: 0, right: 0, top: 0,
    opacity: 0,
  },
  // Underlined and on its own line: inline it would have to sit inside the
  // clamped Text, where it'd be the first thing the clamp cut off.
  // Inline at the end of the preview's last line, in the preview's own size.
  // The words' own weight and colour — just underlined, so it still reads as a link.
  moreLink: { textDecorationLine: 'underline' },

  image:       { width: '100%' },
  // Rounded all round, the card's radius — a tile set into the card between
  // the words above it and what's under it.
  mediaFrame: { borderRadius: COMMON_RADIUS, overflow: 'hidden' },
  // Square in a panel: it runs edge to edge there, and rounded it read as a
  // card inside the card.
  mediaFrameBare: { borderRadius: 0 },
  // A little more air between the post's words and its photos.
  mediaFrameUnderText: { marginTop: 6 },

  imageBadgesLeft: {
    position: 'absolute', top: 10, left: 10, flexDirection: 'row', gap: 5, flexWrap: 'wrap',
  },
  // Solid: the type and category in their own colours, not the photo's.
  imgBadge:   {
    backgroundColor: COLOR_BLACK,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: PILL_RADIUS,
  },
  imgBadgeText: { color: COLOR_WHITE, fontSize: 10, fontFamily: FONT_INTER.bold, letterSpacing: 0.3 },

  // Bottom left: the gallery count, then the page dots.
  galleryRow: {
    position: 'absolute', left: 10, bottom: 10,
    // Tight: the dots belong to the count beside them.
    flexDirection: 'row', alignItems: 'center', gap: 4,
  },
  imageBadgesRight: {
    position: 'absolute', top: 10, right: 10, alignItems: 'flex-end', gap: 5,
  },
  priceBadge:    {
    backgroundColor: COLOR_FOREST,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: PILL_RADIUS,
    shadowColor: COLOR_BLACK, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4
  },
  priceBadgeText: { fontSize: 13, fontFamily: FONT_INTER.extrabold, color: COLOR_BLACK },
  multiImgBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(0,0,0,0.4)',
    // Roomier than it was — it's a target, not a label, and at 11×7 around a
    // two-character count it was a very small thing to hit. `hitSlop` widens
    // the touch area again beyond what's drawn.
    paddingHorizontal: 13, paddingVertical: 9,
    borderRadius: PILL_RADIUS,
  },
  // Not bold: at 800 the count read as loudly as the post's own title.

  messageWrap: { paddingHorizontal: 8, paddingTop: 10 },
  // Tucked up under the author row; the card's own inset on the left.
  sourceChip:  { marginLeft: 8, marginTop: -2, marginBottom: 10 },
  poll:        { paddingHorizontal: 8, paddingBottom: 0, marginTop: -4 },
  // The card's own inset; under the photo or the tags, and room under it in
  // case the card ends here.
  placeLine:   { marginLeft: 12, marginRight: 8, marginTop: 10, marginBottom: 8 },
  placeLineUnderTiles: { marginTop: 4 },
  footerRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end',
    paddingHorizontal: 8, paddingTop: 8, paddingBottom: 8, gap: 8,
  },
  // The place line's own inset (12) less the row's padding; shrinks before the actions do.
  placeInline: { marginLeft: 4, alignSelf: 'center', flexShrink: 1 },
  // Takes the spare room on its left, so it stays right whether or not a place is there.
  footerActions: { marginLeft: 'auto' },
  // Takes the row so the menu stays pinned right on a card with no likes.
  footerLeft:  { flex: 1, minWidth: 0 },
  // Over the photo, anchored at its bottom right.
  rail: { position: 'absolute', right: 4, bottom: 4 },
});

