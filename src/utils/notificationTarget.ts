import type { AppStackParamList } from '../navigation/types';
import { dailyGamesParams } from '../components/games/openDailyGames';

export interface NotificationRef {
  type?: string;
  content_type?: string | null;
  content_id?: string | null;
  /** Only the in-app list has a populated sender; a push payload does not. */
  senderUserId?: string | null;
  /**
   * The notification's own payload. A message notice carries the thread and who
   * wrote it here; anything living inside a car or a group carries its parent's
   * id here too, because the content id alone can't reach those screens.
   */
  metadata?: Record<string, unknown> | null;
}

export type NavTarget = { name: keyof AppStackParamList; params: any };

/**
 * Where a notification points.
 *
 * Shared by the notifications list and the push-tap handler so both land on the
 * same screen — the server sends `content_type`/`content_id` in the push payload
 * precisely so a tap doesn't have to dump you on a list and make you find the
 * thing yourself.
 *
 * ## Every content type the server can send has to appear here
 *
 * It didn't, and that was the bug behind "the content doesn't load". The table
 * handled five types; the server sends around twenty, because a like or a
 * comment files its notification under the *entry type of whatever was liked* —
 * a mod, a car photo, a group discussion post, an article, a route. Everything
 * unlisted fell through to the default branch and opened the sender's profile,
 * which looks exactly like a broken link when you tapped "someone liked your
 * post".
 *
 * The list below is derived from every `entry_type` horacio writes. When a new
 * kind of thing becomes likeable or commentable, it belongs here on the same
 * commit — the default branch is a fallback, not a home.
 */

/** Things that live on a car. Reaching them means knowing the car, not the item. */
// A build sheet opens on its car's page, where its Build sheet button is (metadata.car_id).
const CAR_CHILD = new Set(['mod', 'cargallery', 'eventgallery', 'projectaddon', 'buildsheet']);

/** Group content, by the section of the group it belongs to. */
const GROUP_SECTION: Record<string, keyof AppStackParamList> = {
  group_discussion: 'GroupDiscussion',
  groupdiscussion:  'GroupDiscussion',
  group_news:       'GroupNews',
  groupnews:        'GroupNews',
  group_resource:   'GroupResources',
  groupresource:    'GroupResources',
};

export function notificationTarget(n: NotificationRef): NavTarget | null {
  const id = n.content_id;
  const meta = (n.metadata ?? {}) as Record<string, any>;
  const kind = (n.content_type ?? '').toLowerCase();

  /**
   * A notice that asks you to change something on your own car — "set your
   * car's generation" (horacio's scripts/notify-generations-available.js).
   * The car's edit form, rather than its page. Filed against the car, so an
   * app from before this opens the car's page instead, where Edit is.
   */
  if (kind === 'garagecar' && meta.open === 'edit' && id) {
    return { name: 'CarCreate', params: { carId: id } };
  }

  /**
   * "Today's Daily Games are up" — the 9am push to Pro members (horacio's
   * helpers/proGamesReminder). PRO › Games, on the home screen.
   */
  if (n.type === 'pro_games_daily' || kind === 'pro_games') {
    return {
      name: 'MainTabs',
      params: { screen: 'FeedTab', params: { screen: 'Feed', params: dailyGamesParams() } },
    };
  }

  /**
   * A new marketplace find (horacio's helpers/findAlertNotify): PRO › Finds,
   * and the find in a panel over it (FeedScreen, FindDetailModal).
   * `pro_finds_new` is what the push was called before. A member
   * without Pro gets Marketplace Finds instead (FeedScreen does the swap).
   *
   * The once-a-day digest of them: PRO › Finds with the "New finds" modal over
   * it, a row per find (FindDigestModal). The id is the digest's bell row; an
   * older digest push that named a find instead gets the last day's.
   */
  if (n.type === 'marketplace_finds_digest') {
    return {
      name: 'MainTabs',
      params: {
        screen: 'FeedTab',
        params: { screen: 'Feed', params: { tab: 'pro', sub: 'finds', digestId: id ?? '', at: Date.now() } },
      },
    };
  }

  if (n.type === 'marketplace_finds' || n.type === 'pro_finds_new'
    || kind === 'marketplace_find' || kind === 'marketplace_finds') {
    return {
      name: 'MainTabs',
      params: {
        screen: 'FeedTab',
        params: { screen: 'Feed', params: { tab: 'pro', sub: 'finds', ...(id ? { findId: id } : null), at: Date.now() } },
      },
    };
  }

    // A message points at a conversation, not at a record — and it's the only
  // kind whose target needs a second id, since the thread alone doesn't say who
  // you're talking to.
  if (n.type === 'message' || kind === 'message') {
    const threadId = id ?? (meta.thread_id as string | undefined);
    if (!threadId) return null;
    return {
      name: 'MessageThread',
      params: { threadId, recipientId: n.senderUserId ?? (meta.sender_id as string | undefined) },
    };
  }

  /**
   * A refused join request goes nowhere on a tap.
   *
   * It's filed under the group, so without this it would fall into the `group`
   * case and open the group's page — for someone who was just told they can't
   * be a member of it. The admin's conversation was the other candidate, but a
   * push tap (or a stray tap on the row) dropping you into a compose screen
   * addressed to the person who turned you down is presumptuous; writing to
   * them is a choice, and the row's "Message admin" button is where it's made.
   * The row already says everything the notification has to say.
   */
  if (n.type === 'group_join_denied') return null;

  /**
   * A custom alert matched something.
   *
   * Nothing to do here in the normal case, and that's by design: the server
   * files the notification under the *matched content's* own type — a listing
   * alert arrives as `type: 'alert'`, `content_type: 'listing'` — so every one
   * of the twelve alert events falls through to the table below and lands on
   * the thing that matched, which is the only place worth landing.
   *
   * The guard is for the degenerate case. An alert whose `content_type` is
   * missing, or is the notification's own type, has no content to open, and
   * the default branch would send the member to the *poster's* profile —
   * which, for "your alert matched", is a stranger. The rule that fired is the
   * honest answer instead, and it's where you'd go to change it.
   */
  if (n.type === 'alert' && (!kind || kind === 'alert' || !id)) {
    return { name: 'Alerts', params: undefined };
  }

  /**
   * A liked comment. No screen opens a comment on its own; what opens is the
   * thing it was written on, which the server attaches as
   * `document_entry_type` / `document_id` (with that thing's own parent ids
   * merged in — see horacio/helpers/contentRef). So route as if the
   * notification were about the parent.
   */
  if (kind === 'comment') {
    const parentType = meta.document_entry_type as string | undefined;
    const parentId = meta.document_id as string | undefined;
    if (!parentType || !parentId) return null;
    return notificationTarget({ ...n, content_type: parentType, content_id: parentId });
  }

  if (n.type === 'follow' && kind !== 'garagecar') {
    const uid = n.senderUserId ?? id;
    return uid ? { name: 'UserDetail', params: { userId: uid } } : null;
  }

  /**
   * A mod, a car photo, an addon — the notification's id is the *item's*, and
   * no screen takes one. The car it belongs to is what can be opened, so the
   * server attaches `car_id` alongside; without it there's nowhere to go and
   * saying so beats opening the wrong car.
   */
  if (CAR_CHILD.has(kind)) {
    const carId = (meta.car_id as string | undefined) ?? undefined;
    return carId ? { name: 'CarDetail', params: { carId } } : null;
  }

  // Group content, same shape of problem: the item id can't open a screen, the
  // group id can. The section is chosen so you land where the item actually is.
  if (GROUP_SECTION[kind]) {
    const groupId = (meta.group_id as string | undefined) ?? undefined;
    if (groupId) return { name: GROUP_SECTION[kind], params: { groupId } };
    // Better the group's front page than the sender's profile.
    return id ? { name: 'GroupDetail', params: { groupId: id } } : null;
  }

  switch (kind) {
    // Every flavour of post is one record type behind one screen.
    case 'post':
    case 'note':
    case 'diecast':
      return id ? { name: 'PostDetailModal', params: { postId: id } } : null;

    /**
     * A listing — the marketplace's own record now, not a post.
     *
     * The server sends this for anything filed against a Listing (a group
     * hearing about one, a like, a comment). It opens the marketplace's summary
     * panel as a route.
     *
     * The id may still be a post: the migration out of Post hasn't run, so
     * notifications written before the split point at records the listing
     * endpoint has never heard of. That's handled where it can be — the detail
     * screen falls back to the post when the lookup 404s — rather than guessed
     * at here, because the id alone doesn't say which kind it is.
     */
    case 'listing':
    case 'want':
      return id ? { name: 'ListingDetailModal', params: { listingId: id } } : null;

    case 'garagecar':
    case 'car':
      if (!id) return null;
      // A new journal entry is filed against its car; the entry itself, in
      // `item_id`, opens over the car's page.
      if (meta.kind === 'journal' && meta.item_id) {
        return { name: 'CarDetail', params: { carId: id, journalId: meta.item_id } };
      }
      return { name: 'CarDetail', params: { carId: id } };

    // Something about an entry itself (a like, a comment): the same landing.
    case 'carjournal': {
      const carId = meta.car_id as string | undefined;
      if (!carId) return null;
      return { name: 'CarDetail', params: { carId, ...(id ? { journalId: id } : {}) } };
    }

    case 'user':      return id ? { name: 'UserDetail', params: { userId: id } } : null;
    case 'group':     return id ? { name: 'GroupDetail', params: { groupId: id } } : null;
    case 'article':   return id ? { name: 'ArticleDetail', params: { articleId: id } } : null;
    case 'route':     return id ? { name: 'RouteDetailModal', params: { routeId: id } } : null;
    case 'list':      return id ? { name: 'ListDetail', params: { listId: id } } : null;
    case 'project':   return id ? { name: 'ProjectDetail', params: { projectId: id } } : null;
    case 'rally':     return id ? { name: 'RallyDetailModal', params: { rallyId: id } } : null;

    // Two records, one destination: `event` is the legacy collection and
    // `society_event` the current one, and both open the same sheet.
    case 'event':
    case 'society_event':
      // A follower's "attending" notice names the date they're going — open on it.
      return id
        ? { name: 'SocietyEventDetail', params: { eventId: id, ...(typeof meta.day === 'string' ? { occurrenceDate: meta.day } : {}) } }
        : null;

    /**
     * A Pro video — a like or a comment on one. Its player is in the home
     * tab's stack, over the home screen (PRO › Videos is where it's opened
     * from in the app).
     */
    case 'provideo':
      return id
        ? { name: 'MainTabs', params: { screen: 'FeedTab', params: { screen: 'ProVideo', initial: false, params: { videoId: id } } } }
        : null;

    /**
     * A like, a comment or a mention on a marketplace find: the find's own
     * pane, its comments at the foot, over PRO › Finds — or, without Pro, over
     * the home header's Marketplace Finds (FeedScreen does the swap).
     */
    case 'marketplacefind':
      return {
        name: 'MainTabs',
        params: {
          screen: 'FeedTab',
          params: { screen: 'Feed', params: { tab: 'pro', sub: 'finds', ...(id ? { findThreadId: id } : null), at: Date.now() } },
        },
      };

    /**
     * A like or a comment on a member's Daily Games. Their card is at the top
     * of the home feed for the day it's about, and has no screen of its own.
     */
    case 'dailyplay':
      return {
        name: 'MainTabs',
        params: { screen: 'FeedTab', params: { screen: 'Feed', params: { tab: 'feed', at: Date.now() } } },
      };

    /** A video message from ORS — its list, playing that one. */
    case 'homemessage':
      return { name: 'HomeMessages', params: id ? { messageId: id } : undefined };

    /**
     * A photo spot lives on a map rather than on a screen of its own, so the
     * map is where a tap lands. It opens on the spot's own summary.
     */
    case 'photospot':
      return id
        ? { name: 'MainTabs', params: { screen: 'FeedTab', params: { screen: 'Feed', params: { tab: 'photography', spotId: id, at: Date.now() } } } }
        : null;

    /**
     * A model page's description — a member proposed one (to an admin, who
     * reviews it on the page), or heard it was approved or rejected. The page
     * is in the metadata; it lives in the Cars tab, over the Cars screen.
     */
    case 'model_page':
      return meta.make && meta.model
        ? {
          name: 'MainTabs',
          params: {
            screen: 'CarsTab',
            params: {
              screen: 'ModelDetail',
              initial: false,
              params: {
                brand: meta.make,
                model: meta.model,
                modelHandle: meta.model_handle,
                generation: meta.generation ?? undefined,
                generationHandle: meta.generation_handle ?? undefined,
                standalone: !!meta.standalone,
              },
            },
          },
        }
        : null;

    /**
     * A reply to a comment. The comment id opens nothing — what you want is the
     * thing being discussed, which the server attaches as the parent.
     */
    case 'comment': {
      const parentType = meta.parent_type as string | undefined;
      const parentId = meta.parent_id as string | undefined;
      if (parentType && parentId) {
        return notificationTarget({ content_type: parentType, content_id: parentId, metadata: meta });
      }
      return null;
    }

    default:
      /**
       * Unknown type. The sender's profile is a last resort and only when there
       * *is* a sender — it's the honest "something happened involving this
       * person" answer. Returning null instead leaves the tap doing nothing,
       * and the notifications list is already on screen in that case.
       */
      return n.senderUserId ? { name: 'UserDetail', params: { userId: n.senderUserId } } : null;
  }
}
