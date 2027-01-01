import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQuery, UPLOAD_TIMEOUT_MS } from './baseQuery';
import type {
  User, GarageCar, Post, Event, SocietyEvent, EventAttendee, Group, GroupMember, Article, CrossPosts,
  CarTask, CarJournalEntry, Mod, Message, Notification, Tag, PaginatedResponse, LikeInfo, LoginResponse,
  CarSpotToday, CarSpotDay, CarSpotDifficulty, SpotFeedToday, ConciergeRow, SponsoredAuction,
  GroupVoteResult,
  Rally, GroupDiscussionPost, GroupNewsPost, GroupResource, CarGalleryAlbum, GalleryItem, DiecastAnalysis,
  DrivingRoute, DrivingRouteDetail, RouteListParams, RouteVoteResult, NearbyPlace, RoutePlotPreview,
  FeedPreferences, FeedSort, FeedContent, CarActivityItem, PollSummary,
  DeclinedInvite, ReportableType, ShopProduct, ShopProductList, ShopCollection, NotificationType, NotificationSettings,
  PlacePrediction, PlaceDetail, GroupActivityItem, RecentPostPlace, PostMapPlace, PostMapParams,
  MonthlyUsage, HideMode, SetupPrompt, EventLocationParams,
  Listing, ListingMeta, ListingBrowseParams, ListingBrowseResponse,
  ListingDetailResponse, MyListingsResponse,
  MarketplaceThread, MarketplaceThreadPage, MarketplaceMessage,
  MarketplaceRoleFilter, MarketplaceUnreadCount, Badges,
  Alert, AlertsResponse, AlertMeta, AlertInput, AlertWriteResponse, AlertCounts, ModelBookmark, MakeBookmark, CarGeneration, CarTransferEntry, IapConfig, MemberSubscription, PostTaxonomy, HomeMessage } from '../types/api';
import type {
  CarToday, CarDay, CarDaysPage, CarPlay, CarCredit, CarStats, CarHistoryPage, CarLeaderboard,
  AuctionToday, AuctionDay, AuctionDaysPage, AuctionPlay, AuctionStats, AuctionLeaderboard, LeaderboardPeriod,
  HardToday, HardDay, HardDaysPage, HardPlay, HardStats, HardLeaderboard,
} from '../types/games';
import type { ProVideo, ProVideoMeta, ProVideoPage, ProVideoListParams, ProVideoFields, ProVideoTaggedParams } from '../types/proVideos';
import type { MarketplaceFind, MarketplaceFindPage, MarketplaceFindParams, MarketplaceFindSubmitResult, MarketplaceFindDigest, FindAlerts } from '../types/finds';
import { carScopeKey } from '../utils/carScope';
import type { ChangelogResponse } from '../constants/changelog';

/** GET api/pro/home — see getProHome. */
export interface ProHome {
  /**
   * The Pro-only group. A server from before the card fields arrived sends
   * only id, title, subtitle and image — the card then waits on getGroup.
   */
  group: (Pick<Group, 'internal_id' | 'title'> & Partial<Pick<Group, 'gallery' | 'banners' | 'region' | 'member_count' | 'membership'>> & {
    subtitle?: string | null; image?: string | null;
  }) | null;
  posts: Post[];
  cars: GarageCar[];
  /** Pro members you don't follow yet — Find Pro Members. */
  members?: User[];
}

/**
 * Every list a new discussion or resource lands in: its home, and each place it
 * was cross-posted to.
 */
const crossPostTags = <T extends 'GroupDiscussion' | 'GroupResources'>(
  type: T,
  { group_id, make, model, also_models, also_groups }: { group_id?: string; make?: string; model?: string } & CrossPosts,
) => [
  { type, id: group_id ?? carScopeKey(make, model) },
  ...(also_models ?? []).map((m) => ({ type, id: carScopeKey(m.make, m.model) })),
  ...(also_groups ?? []).map((id) => ({ type, id })),
];

/** A generation of a model that cars on the site belong to — for the brand page's tiles. */
export interface ModelGenerationCount {
  generation: string;
  generation_handle: string;
  qty: number;
  standalone?: boolean;
  sample_photos?: string[];
}

/**
 * Where horacio mounts the lists router.
 *
 * One constant rather than nine string literals, because this path has a
 * history: the router shipped with no mount in `server.js` at all, so every
 * call here 404'd. It's now mounted twice — `api/lists`, which this app and
 * murray were both written against, and `api/list`, the singular the rest of
 * the API uses. The plural stays: it's the one older builds in the wild call,
 * so it's the one that can never be dropped.
 */
const LIST_API = 'api/lists';

/** The fields of a direct message, whether sent as JSON or as FormData. */
export interface SendMessageArgs {
  recipient_id: string;
  subject?: string;
  body: string;
  parent_message_id?: string;
}

/** A model page's paragraph and stat tiles — see getModelProfile. */
export interface ModelProfile {
  description: string;
  stats: { label: string; value: string }[];
  source_title?: string;
  source_url?: string;
  /** Written by a member (and approved), not taken from the source. */
  description_edited?: boolean;
}

/** A member's proposed description for a model page — see getModelProposals. */
export interface ModelProposal {
  internal_id: string;
  proposer: { user_id: string; username?: string; profilePicture?: string; gallery?: any[] };
  current_description: string | null;
  proposed_description: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

/** One video on the society's YouTube channel — see getChannelVideos. */
export interface ChannelVideo {
  id: string;
  title: string;
  description?: string;
  /** Views on YouTube, from the channel feed; null when it didn't say. */
  views?: number | null;
  published_at?: string;
  thumbnail: string;
  url: string;
}

/** Items per page of a group's paged feeds — discussion, posts, news, resources. */
const DISCUSSION_PAGE = 15;
/** Cars per page of a group's cars — two columns' worth. */
const GROUP_CARS_PAGE = 24;

/** Days per page in a Daily Game's log (Past Games). */
const GAME_PAGE_SIZE = 20;

/**
 * A car play the server just answered with, written into the cached day it's
 * for — today's and the log's — rather than refetched. `credit` only when it
 * came with it.
 */
function writeCarPlay(dispatch: (action: any) => any, playDate: string, play: CarPlay, credit?: CarCredit | null) {
  dispatch(apiService.util.updateQueryData('getCarGameToday', undefined, (draft) => {
    if (draft.puzzle?.play_date === playDate) {
      draft.play = play;
      if (credit !== undefined) draft.credit = credit;
    }
  }));
  dispatch(apiService.util.updateQueryData('getCarGameDay', playDate, (draft) => {
    draft.play = play;
    if (credit !== undefined) draft.credit = credit;
  }));
}

/** writeCarPlay, for Guess the Car Hard's caches. */
function writeHardPlay(dispatch: (action: any) => any, playDate: string, play: HardPlay, credit?: CarCredit | null) {
  dispatch(apiService.util.updateQueryData('getHardGameToday', undefined, (draft) => {
    if (draft.puzzle?.play_date === playDate) {
      draft.play = play;
      if (credit !== undefined) draft.credit = credit;
    }
  }));
  dispatch(apiService.util.updateQueryData('getHardGameDay', playDate, (draft) => {
    draft.play = play;
    if (credit !== undefined) draft.credit = credit;
  }));
}

/** A page of "All events". */
interface AllEventsPage {
  entries: SocietyEvent[];
  total: number;
  has_more?: boolean;
  /** Every type in the range, whatever's narrowed. */
  categories?: string[];
}

export const apiService = createApi({
  reducerPath: 'apiService',
  baseQuery,
  tagTypes: [
    'CarJournal', 'RallyInterest', 'PostTaxonomy', 'CarTaxonomy',
    'User', 'Post', 'Cars', 'GarageCar', 'UserEntries', 'Like', 'Comment', 'PostBookmarks', 'GroupPostBookmarks', 'CarBookmarks',
    'ModelProfile', 'ModelProposals',
    'SocietyEvent', 'EventInterest',
    'Brands', 'Models', 'Articles', 'ArticleBlocks', 'Events', 'Projects',
    'Mods', 'CarGallery', 'CarTask', 'Message', 'Tags', 'Notifications',
    'CarFollow', 'Group', 'GroupMembers', 'GroupDiscussion', 'GroupNews',
    'GroupResources', 'Following', 'Rally', 'Marketplace', 'Stories', 'Podcasts', 'List',
    'Block', 'FlaggedContent', 'Route', 'SiteSettings', 'DeclinedInvites', 'Product',
    'ArchivedCars',
    /** The home feed's "played today" row — refreshed with the feed. */
    'SpotFeed',
    /**
     * Custom alerts. Its own tag, and also invalidated onto 'User' by every
     * write — the dashboard's usage panel reads the alert count off
     * `/api/users/usage`, so creating a rule has to move that bar too.
     */
    'Alert',
    // The marketplace's own collection. 'Marketplace' above still covers the
    // post-shaped listings that predate it — the migration hasn't run.
    'Listing',
    /**
     * Marketplace conversations, kept apart from 'Message' on purpose.
     *
     * The server stores them in their own collection so a marketplace message
     * can never land in the main inbox or its badge (see horacio's
     * models/MarketplaceThread). Sharing the 'Message' tag here would undo that
     * on the client: sending an offer would refetch the inbox, and the inbox's
     * unread query would be invalidated by a conversation it can't show.
     */
    'MarketplaceThread', 'MarketplaceUnread',
    /** The society's own auctions — the home feed's live banner and the concierge page's results. */
    'SponsoredAuction',
    /**
     * The PRO tab's Daily Games, one tag per game, told apart by id: 'TODAY',
     * 'DAYS', 'DAY:<date>', 'STATS', 'BOARD'.
     */
    'CarGame', 'AuctionGame', 'HardGame',
    /** Pro videos: one per video by id, and 'LIST' for every page of every filter. */
    'ProVideo',
    /** Marketplace finds (PRO › Marketplace › Finds): 'LIST'. */
    'MarketplaceFind',
    /** Home messages: 'CURRENT' (the banner's), 'LIST', and one per message by id. */
    'HomeMessage',
  ],
  endpoints: (builder) => ({

    // ── Auth / User ─────────────────────────────────────────────────────────

    getLoggedInUser: builder.query<User, void>({
      query: () => 'api/users/loggedInUser',
      // 'ME' as well: a change to your own account invalidates just this,
      // where a bare 'User' also refetched your usage, your stats and every
      // other member's profile in the cache.
      providesTags: ['User', { type: 'User', id: 'ME' }],
    }),

    getUserById: builder.query<User, string>({
      query: (userId) => `api/users/${userId}`,
      // A member's profile changes rarely; the default minute refetched it
      // every time a face scrolled back into view.
      keepUnusedDataFor: 15 * 60,
    }),

    /**
     * A member as a face and a name — what comment rows, liker faces, tags
     * and cards' owners draw: horacio's `/users/:id/card`, one read and a few
     * fields, where getUserById costs three queries and the member's whole
     * follower and garage arrays. An older server without it answers 404, and
     * then the full profile is asked for instead. Kept 15 minutes, as faces
     * repeat down a feed.
     */
    getUserCard: builder.query<User, string>({
      async queryFn(userId, _api, _extra, baseQuery) {
        const card = await baseQuery(`api/users/${encodeURIComponent(userId)}/card`);
        if (!card.error) return { data: card.data as User };
        // A server without the route answers 404 with an HTML page, which comes
        // back as a PARSING_ERROR carrying the 404 as originalStatus.
        const err = card.error as { status: unknown; originalStatus?: number };
        if (err.status !== 404 && err.originalStatus !== 404) return { error: card.error };
        const full = await baseQuery(`api/users/${encodeURIComponent(userId)}`);
        return full.error ? { error: full.error } : { data: full.data as User };
      },
      keepUnusedDataFor: 15 * 60,
    }),

    getPublicUser: builder.query<User, string>({
      query: (username) => `api/users/publicUserByUsername/${username}`,
    }),

    getPublicUserById: builder.query<User, string>({
      query: (userId) => `api/users/publicUserById/${userId}`,
    }),

    /**
     * What this member has used of their allowances, for the dashboard meters.
     *
     * Its own endpoint because it costs a count query — the profile is polled
     * constantly and shouldn't carry it. Tagged on 'Post' so publishing one
     * moves the bar without a manual refetch.
     */
    getUsage: builder.query<{
      posts: MonthlyUsage;
      /** Absent from servers older than the event limit. */
      events?: MonthlyUsage;
      /** Groups started — a standing total, 1 on basic. Absent from servers older than the group limit. */
      groups?: MonthlyUsage;
      /**
       * Marketplace listings this month. Absent from servers older than the
       * listing limit — everything that reads it treats missing as "ungated".
       * Diecast listings are Pro-only and aren't counted here.
       */
      listings?: MonthlyUsage;
      cars: { used: number; limit: number | null };
      /**
       * Custom alerts a member has standing.
       *
       * A standing count like cars, not a monthly allowance — an alert isn't
       * spent when it fires, so there's no `resets_at`. Unlike every other
       * meter here, `limit` is never null: Pro is capped at 20 too, so this
       * one is a fraction for everybody. Still optional, so a build talking to
       * a server without it falls back to `/api/alerts`'s own `counts`.
       */
      alerts?: AlertCounts;
      /**
       * One route on basic, unlimited on Pro — a standing count. `used` and
       * `limit` are absent from servers older than the basic allowance, where
       * routes were Pro-only. See useRouteAllowance.
       */
      routes: { pro_only: boolean; allowed: boolean; used?: number; limit?: number | null };
      /** Diecast listings are Pro-only. Absent from older servers. */
      diecast?: { pro_only: boolean; allowed: boolean };
      /** Member lists — creating one is Pro-only. Absent from older servers. */
      lists?: { allowed: boolean; used?: number; limit?: number | null };
      isPro: boolean;
    }, void>({
      query: () => 'api/users/usage',
      providesTags: ['User', 'Post', 'SocietyEvent', 'Listing', 'Alert', 'Group', 'Route'],
    }),

    getUserStats: builder.query<{
      postsCount: number; garageCarsCount: number; followersCount: number;
      followingCount: number; followedCarsCount: number; projectsCount: number;
      eventsCount: number; groupsCount: number;
    }, void>({
      query: () => 'api/users/stats',
      providesTags: ['User'],
    }),

    /**
     * Emails a friend a link to sign up. The server records the invite against
     * you, so their account can be connected to yours when they register.
     */
    inviteFriend: builder.mutation<{ success: boolean; email: string; resent: boolean }, { email: string }>({
      query: (body) => ({ url: 'api/users/invite', method: 'POST', body }),
    }),

    /**
     * "My car isn't in the list" — from inside the create form.
     *
     * The make/model lists come from a reference table, so a missing marque is
     * only ours to fix. This mails it in rather than making someone abandon
     * the car and find support afterwards.
     */
    requestCarModel: builder.mutation<{ success: boolean }, { message: string }>({
      query: (body) => ({ url: 'api/users/car-request', method: 'POST', body }),
    }),

    searchUsers: builder.query<PaginatedResponse<User>, string>({
      query: (q) => ({ url: 'api/users/search', params: { q } }),
    }),

    // `region` is a US region key — see constants/regions. It narrows on the
    // state in the member's cityState and composes with the search term.
    getUsers: builder.query<
      PaginatedResponse<User>,
      ({ page?: number; limit?: number; q?: string; /** Each member's cars and posts counts with them. */ counts?: 1 } & EventLocationParams) | void
    >({
      query: (args = {}) => {
        const { page = 0, limit = 20, q, ...location } = args ?? {};
        return {
          url: 'api/users',
          params: { page, limit, ...(q ? { q } : {}), ...location },
        };
      },
    }),

    /**
     * Members and cars picked from what you've liked and commented on — the
     * feed's suggestion rows put these first. Either list may be empty.
     */
    /** Your own post types and categories — the new-post form offers them. */
    getPostTaxonomy: builder.query<PostTaxonomy, void>({
      query: () => 'api/users/post-taxonomy',
      providesTags: ['PostTaxonomy'],
    }),
    /** Replaces the whole set. Applied to the cache at once, so the form doesn't wait. */
    updatePostTaxonomy: builder.mutation<PostTaxonomy, PostTaxonomy>({
      query: (body) => ({ url: 'api/users/post-taxonomy', method: 'PUT', body }),
      async onQueryStarted(body, { dispatch, queryFulfilled }) {
        const patch = dispatch(apiService.util.updateQueryData('getPostTaxonomy', undefined, () => body));
        try {
          const { data } = await queryFulfilled;
          dispatch(apiService.util.updateQueryData('getPostTaxonomy', undefined, () => data));
        } catch {
          patch.undo();
        }
      },
    }),

    /** Your own garage car types and categories — the car form offers them. */
    getCarTaxonomy: builder.query<PostTaxonomy, void>({
      query: () => 'api/users/car-taxonomy',
      providesTags: ['CarTaxonomy'],
    }),
    updateCarTaxonomy: builder.mutation<PostTaxonomy, PostTaxonomy>({
      query: (body) => ({ url: 'api/users/car-taxonomy', method: 'PUT', body }),
      async onQueryStarted(body, { dispatch, queryFulfilled }) {
        const patch = dispatch(apiService.util.updateQueryData('getCarTaxonomy', undefined, () => body));
        try {
          const { data } = await queryFulfilled;
          dispatch(apiService.util.updateQueryData('getCarTaxonomy', undefined, () => data));
        } catch {
          patch.undo();
        }
      },
    }),

    getEngagementSuggestions: builder.query<{ members: User[]; cars: GarageCar[] }, void>({
      query: () => 'api/users/suggestions',
    }),

    // ── Feed & Posts ────────────────────────────────────────────────────────

    getFeed: builder.query<PaginatedResponse<Post>, { page?: number; limit?: number; filter?: string }>({
      query: ({ page = 0, limit = 12, filter } = {}) => ({
        url: 'api/feed',
        params: { page, limit, filter },
      }),
      providesTags: ['Post'],
    }),

    getPosts: builder.query<PaginatedResponse<Post> & {
      /** Set when the server ranked this feed (`feed: 'home'`) rather than ordering it by date. */
      ranked?: boolean;
    }, {
      page?: number; limit?: number; type?: string; category?: string;
      username?: string; user_id?: string; make?: string; model?: string;
      car_id?: string; event_id?: string; group_id?: string; search?: string;
      filter?: string; sort?: string;
      /**
       * Home feed only: also return listings and want ads shared only to groups
       * you're a member of. The server answers per-viewer when this is set.
       */
      include_groups?: boolean;
      /**
       * The home feed. For a member who follows only a few people the server
       * ranks it — people you follow, your cars, near you, your groups,
       * engagement — rather than newest-first. See horacio's helpers/homeFeedRank.
       */
      feed?: 'home';
      /**
       * With `feed: 'home'`: the order the member picked (FeedPreferences.sort).
       * Anything but 'auto' replaces the ranking and the region scope above.
       */
      feed_sort?: FeedSort;
      /** Only posts carrying a poll — the profile's Polls shelf, with `user_id`. */
      has_poll?: boolean;
      /** Only posts made at this place — a place's own list. See PostPlace. */
      place_id?: string;
      /**
       * Where (Car Spotting): near a point or the member's zip, a state or a
       * region — a post made at a place there, or by a member who lives there.
       */
      near?: 'me'; near_lat?: number; near_lng?: number; radius?: number; state?: string; region?: string;
    }>({
      query: (params = {}) => ({
        url: 'api/post',
        params: { page: params.page ?? 0, limit: params.limit ?? 12, ...params },
      }),
      providesTags: ['Post'],
    }),

    /**
     * A car's records, newest first — the posts made on it and the ones that
     * tagged it (horacio's getCarFeed). Pages by `page`/`limit`, and narrows to
     * one `category` (Restoration, Service…) when given.
     */
    getCarFeed: builder.query<PaginatedResponse<Post>, {
      carId: string; page?: number; limit?: number; category?: string;
    }>({
      query: ({ carId, page = 0, limit = 12, category }) => ({
        url: `api/post/for-car/${carId}`,
        params: { page, limit, ...(category ? { category } : {}) },
      }),
      providesTags: ['Post'],
    }),

    getPost: builder.query<{ entry: Post; user: User }, string>({
      query: (id) => `api/post/single/${id}`,
      providesTags: (result, error, id) => [{ type: 'Post', id }],
    }),

    createPost: builder.mutation<Post, FormData>({
      query: (body) => ({ url: 'api/post/create', method: 'POST', body }),
      invalidatesTags: ['Post', 'UserEntries'],
    }),

    /**
     * The same create, refreshing nothing. The posting bar (utils/postUpload)
     * adds the photos after it and refreshes the feed once they're all on —
     * refreshed here, the post turned up in the feed without its photos while
     * the bar was still counting them.
     */
    createPostDeferred: builder.mutation<Post, FormData>({
      query: (body) => ({ url: 'api/post/create', method: 'POST', body }),
    }),

    // Direct-to-Mux: returns a one-time upload URL the client PUTs the video to.
    createMuxUploadUrl: builder.mutation<{ id: string; url: string }, void>({
      query: () => ({ url: 'api/post/mux/upload-url', method: 'POST' }),
    }),

    // Mobile: append one image to a post's gallery (sequential upload flow).
    addPostImage: builder.mutation<{ entry: Post; image: any }, FormData>({
      query: (body) => ({ url: 'api/post/mobile/add-image', method: 'POST', body }),
    }),

    analyzeDiecast: builder.mutation<{ result: DiecastAnalysis }, FormData>({
      query: (body) => ({ url: 'api/post/analyze-diecast', method: 'POST', body }),
    }),

    updatePost: builder.mutation<Post, FormData>({
      query: (body) => ({ url: 'api/post/update', method: 'POST', body }),
      invalidatesTags: ['Post', 'UserEntries'],
    }),

    deletePost: builder.mutation<void, { internal_id: string }>({
      query: (body) => ({ url: 'api/post/delete', method: 'POST', body }),
      invalidatesTags: ['Post', 'UserEntries'],
    }),

    // ── Polls ────────────────────────────────────────────────────────────────

    /**
     * Cast, or move, a vote. Both this and `unvotePoll` answer with the
     * post's fresh `poll_summary`, which is written straight into every cached
     * copy of the post rather than refetching the feed it sits in — see
     * `patchPollSummary`. The tap itself is applied optimistically first: the
     * bar filling is the feedback, and a round trip before it moves reads as
     * a dropped tap.
     *
     * No tag invalidation, on purpose. The feeds and shelves provide the bare
     * 'Post' tag, and RTK treats that as "any Post" — so even `{ type: 'Post',
     * id }` would refetch every list on screen for a change they've already
     * been handed. The response *is* the post's fresh state; writing it into
     * the caches is the refresh.
     */
    votePoll: builder.mutation<{ internal_id: string; poll_summary: PollSummary }, { postId: string; option_id: string }>({
      query: ({ postId, option_id }) => ({
        url: `api/post/${postId}/vote`, method: 'POST', body: { option_id },
      }),
      async onQueryStarted({ postId, option_id }, { dispatch, getState, queryFulfilled }) {
        const me = (getState() as { auth?: { userInfo?: User | null } }).auth?.userInfo ?? null;
        const undo = patchPollSummary(dispatch, getState, postId, (poll) =>
          moveVote(poll, option_id, me));
        try {
          const { data } = await queryFulfilled;
          if (data?.poll_summary) patchPollSummary(dispatch, getState, postId, () => data.poll_summary);
        } catch {
          undo();
        }
      },
    }),

    unvotePoll: builder.mutation<{ internal_id: string; poll_summary: PollSummary }, { postId: string }>({
      query: ({ postId }) => ({ url: `api/post/${postId}/vote`, method: 'DELETE' }),
      async onQueryStarted({ postId }, { dispatch, getState, queryFulfilled }) {
        const me = (getState() as { auth?: { userInfo?: User | null } }).auth?.userInfo ?? null;
        const undo = patchPollSummary(dispatch, getState, postId, (poll) => moveVote(poll, null, me));
        try {
          const { data } = await queryFulfilled;
          if (data?.poll_summary) patchPollSummary(dispatch, getState, postId, () => data.poll_summary);
        } catch {
          undo();
        }
      },
    }),

    // ── Car Spotter ─────────────────────────────────────────────────────────
    // The feed reads a shared result against the viewer's own game: whether
    // they've played today, and how they did on the day the post is about.
    // Both are protected routes any member may call; a member who hasn't
    // joined Car Spotter simply has no plays (see User.accounts).
    // One difficulty at a time: a post's easy game is compared with the
    // viewer's easy game, its hard with their hard.
    getCarSpotToday: builder.query<CarSpotToday, CarSpotDifficulty>({
      query: (difficulty) => ({ url: 'api/carspot/today', params: { difficulty } }),
    }),
    getCarSpotDay: builder.query<CarSpotDay, { date: string; difficulty: CarSpotDifficulty }>({
      query: ({ date, difficulty }) => ({ url: `api/carspot/days/${encodeURIComponent(date)}`, params: { difficulty } }),
    }),
    /**
     * The home feed's "played today" row: who you follow on ORS has played
     * today's car, hard car and auction, how they did, and how you did.
     */
    getSpotFeedToday: builder.query<SpotFeedToday, void>({
      query: () => 'api/carspot/feed/today',
      providesTags: ['SpotFeed'],
    }),

    // ── Daily Games (the PRO tab) ───────────────────────────────────────────
    // Car Spotter's car and auction games, played here now. Every member's
    // bearer token is enough — no Car Spotter account. The car's difficulty
    // is left to the server, which plays one (medium) for everyone.

    /** Today's car, my game of it, and when the next one starts. `puzzle` is null (or a 404) when none is scheduled. */
    getCarGameToday: builder.query<CarToday, void>({
      query: () => 'api/carspot/today',
      providesTags: [{ type: 'CarGame', id: 'TODAY' }],
    }),
    /** Every car day so far, newest first, with my play of each. */
    getCarGameDays: builder.infiniteQuery<CarDaysPage, void, number>({
      infiniteQueryOptions: {
        initialPageParam: 0,
        getNextPageParam: (lastPage, allPages, lastPageParam) => {
          const loaded = allPages.reduce((n, p) => n + (p.days?.length ?? 0), 0);
          if (!lastPage.days?.length || loaded >= lastPage.total) return undefined;
          return lastPageParam + 1;
        },
      },
      query: ({ pageParam }) => ({ url: 'api/carspot/days', params: { page: pageParam, limit: GAME_PAGE_SIZE } }),
      providesTags: [{ type: 'CarGame', id: 'DAYS' }],
    }),
    /** One day's car, to play late or look back on. */
    getCarGameDay: builder.query<CarDay & { today: string }, string>({
      query: (date) => `api/carspot/days/${encodeURIComponent(date)}`,
      providesTags: (_r, _e, date) => [{ type: 'CarGame', id: `DAY:${date}` }],
    }),
    /**
     * One guess. The play it answers with is written straight into the day's
     * cache rather than refetched, so the screen moves on without a beat of
     * the old state.
     */
    guessCarGame: builder.mutation<
      { play: CarPlay; credit?: CarCredit | null },
      ({ make: string; model: string } | { skip: true }) & { play_date: string; mode?: string; elapsed_ms?: number }
    >({
      query: (body) => ({ url: 'api/carspot/guess', method: 'POST', body }),
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          writeCarPlay(dispatch, arg.play_date, data.play, data.credit ?? null);
        } catch {
          // The screen shows the error.
        }
      },
      // Every guess moves the day's row along; a finished one also changes
      // the stats, the board and the home row, and brings the day's answer.
      invalidatesTags: (result, _e, arg) => {
        if (!result) return [];
        const tags: ({ type: 'CarGame'; id: string } | 'SpotFeed' | 'Comment')[] = [{ type: 'CarGame', id: 'DAYS' }];
        if (result.play.status !== 'playing') {
          // 'Comment': the answer was blocked out of the cards' comments until now.
          tags.push({ type: 'CarGame', id: 'STATS' }, { type: 'CarGame', id: 'BOARD' }, 'SpotFeed', 'Comment');
        }
        return tags;
      },
    }),
    /** Reveal the hint — after the screen's "are you sure?". Asking before a guess starts the game. */
    revealCarGameHint: builder.mutation<{ play: CarPlay }, { play_date: string; mode?: string }>({
      query: (body) => ({ url: 'api/carspot/hint', method: 'POST', body }),
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          writeCarPlay(dispatch, arg.play_date, data.play);
        } catch {
          // The screen shows the error.
        }
      },
      invalidatesTags: (result) => (result ? [{ type: 'CarGame', id: 'DAYS' }] : []),
    }),
    /** My car record. The stats ride on every history page; a one-row page is the cheapest read. */
    getCarGameStats: builder.query<CarStats, void>({
      query: () => ({ url: 'api/carspot/history', params: { page: 0, limit: 1 } }),
      transformResponse: (r: CarHistoryPage) => r.stats,
      providesTags: [{ type: 'CarGame', id: 'STATS' }],
    }),
    /** This week's car board (Pro members only, server-side): most solved, or the fastest single win. */
    /** The car's board, by most solved or fastest, over a window (week / month / year / all time). */
    getCarGameLeaderboard: builder.query<CarLeaderboard, { sort: 'best' | 'fastest'; period: LeaderboardPeriod }>({
      query: ({ sort, period }) => ({ url: 'api/carspot/leaderboard', params: { sort, period } }),
      providesTags: [{ type: 'CarGame', id: 'BOARD' }],
    }),

    // Guess the Car Hard (`api/carspot/hard`): the car's endpoints, one for
    // one, with a guess that names a generation and a year too.

    /** Today's hard car, my game of it, and when the next one starts. */
    getHardGameToday: builder.query<HardToday, void>({
      query: () => 'api/carspot/hard/today',
      providesTags: [{ type: 'HardGame', id: 'TODAY' }],
    }),
    getHardGameDays: builder.infiniteQuery<HardDaysPage, void, number>({
      infiniteQueryOptions: {
        initialPageParam: 0,
        getNextPageParam: (lastPage, allPages, lastPageParam) => {
          const loaded = allPages.reduce((n, p) => n + (p.days?.length ?? 0), 0);
          if (!lastPage.days?.length || loaded >= lastPage.total) return undefined;
          return lastPageParam + 1;
        },
      },
      query: ({ pageParam }) => ({ url: 'api/carspot/hard/days', params: { page: pageParam, limit: GAME_PAGE_SIZE } }),
      providesTags: [{ type: 'HardGame', id: 'DAYS' }],
    }),
    getHardGameDay: builder.query<HardDay & { today: string; close_years?: number }, string>({
      query: (date) => `api/carspot/hard/days/${encodeURIComponent(date)}`,
      providesTags: (_r, _e, date) => [{ type: 'HardGame', id: `DAY:${date}` }],
    }),
    /**
     * One guess — every unfound field, each time. Written straight into the
     * day's cache, as the car's is; a 409 (a racing guess landed first) is
     * the screen's to refetch.
     */
    guessHardGame: builder.mutation<
      { play: HardPlay; credit?: CarCredit | null },
      ({ make: string; model: string; generation?: string | null; year: number | null } | { skip: true })
      & { play_date: string; mode?: string; elapsed_ms?: number }
    >({
      query: (body) => ({ url: 'api/carspot/hard/guess', method: 'POST', body }),
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          writeHardPlay(dispatch, arg.play_date, data.play, data.credit ?? null);
        } catch {
          // The screen shows the error.
        }
      },
      invalidatesTags: (result) => {
        if (!result) return [];
        const tags: ({ type: 'HardGame'; id: string } | 'SpotFeed' | 'Comment')[] = [{ type: 'HardGame', id: 'DAYS' }];
        if (result.play.status !== 'playing') {
          tags.push({ type: 'HardGame', id: 'STATS' }, { type: 'HardGame', id: 'BOARD' }, 'SpotFeed', 'Comment');
        }
        return tags;
      },
    }),
    revealHardGameHint: builder.mutation<{ play: HardPlay }, { play_date: string; mode?: string }>({
      query: (body) => ({ url: 'api/carspot/hard/hint', method: 'POST', body }),
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          writeHardPlay(dispatch, arg.play_date, data.play);
        } catch {
          // The screen shows the error.
        }
      },
      invalidatesTags: (result) => (result ? [{ type: 'HardGame', id: 'DAYS' }] : []),
    }),
    /** My hard-car record — the car's shape, from its own endpoint. */
    getHardGameStats: builder.query<HardStats, void>({
      query: () => 'api/carspot/hard/stats',
      providesTags: [{ type: 'HardGame', id: 'STATS' }],
    }),
    /** The hard car's board — the car's rows, ranked by points. */
    getHardGameLeaderboard: builder.query<HardLeaderboard, { sort: 'best' | 'fastest'; period: LeaderboardPeriod }>({
      query: ({ sort, period }) => ({ url: 'api/carspot/hard/leaderboard', params: { sort, period } }),
      providesTags: [{ type: 'HardGame', id: 'BOARD' }],
    }),

    /** Today's auction and my guess at it. */
    getAuctionGameToday: builder.query<AuctionToday, void>({
      query: () => 'api/carspot/auction/today',
      providesTags: [{ type: 'AuctionGame', id: 'TODAY' }],
    }),
    getAuctionGameDays: builder.infiniteQuery<AuctionDaysPage, void, number>({
      infiniteQueryOptions: {
        initialPageParam: 0,
        getNextPageParam: (lastPage, allPages, lastPageParam) => {
          const loaded = allPages.reduce((n, p) => n + (p.days?.length ?? 0), 0);
          if (!lastPage.days?.length || loaded >= lastPage.total) return undefined;
          return lastPageParam + 1;
        },
      },
      query: ({ pageParam }) => ({ url: 'api/carspot/auction/days', params: { page: pageParam, limit: GAME_PAGE_SIZE } }),
      providesTags: [{ type: 'AuctionGame', id: 'DAYS' }],
    }),
    getAuctionGameDay: builder.query<AuctionDay & { today: string }, string>({
      query: (date) => `api/carspot/auction/days/${encodeURIComponent(date)}`,
      providesTags: (_r, _e, date) => [{ type: 'AuctionGame', id: `DAY:${date}` }],
    }),
    /** The one guess. Written straight into today's (or that day's) cache, so the reveal shows at once. */
    playAuctionGame: builder.mutation<{ play: AuctionPlay }, { play_date: string; guess: number; elapsed_ms?: number }>({
      query: (body) => ({ url: 'api/carspot/auction/play', method: 'POST', body }),
      async onQueryStarted({ play_date }, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(apiService.util.updateQueryData('getAuctionGameToday', undefined, (draft) => {
            if (draft.puzzle?.play_date === play_date) draft.play = data.play;
          }));
          dispatch(apiService.util.updateQueryData('getAuctionGameDay', play_date, (draft) => {
            draft.play = data.play;
          }));
        } catch {
          // The screen shows the error.
        }
      },
      // A refused guess (already played elsewhere) refetches the day instead.
      invalidatesTags: (result, _e, { play_date }) => (result
        ? [
          { type: 'AuctionGame' as const, id: 'DAYS' }, { type: 'AuctionGame' as const, id: 'STATS' },
          { type: 'AuctionGame' as const, id: 'BOARD' }, 'SpotFeed' as const,
        ]
        : [{ type: 'AuctionGame' as const, id: 'TODAY' }, { type: 'AuctionGame' as const, id: `DAY:${play_date}` }]),
    }),
    getAuctionGameStats: builder.query<AuctionStats, void>({
      query: () => 'api/carspot/auction/stats',
      providesTags: [{ type: 'AuctionGame', id: 'STATS' }],
    }),
    /** The auction's board over a window (week / month / year / all time). */
    getAuctionGameLeaderboard: builder.query<AuctionLeaderboard, LeaderboardPeriod>({
      query: (period) => ({ url: 'api/carspot/auction/leaderboard', params: { period } }),
      providesTags: [{ type: 'AuctionGame', id: 'BOARD' }],
    }),

    // ── Concierge ───────────────────────────────────────────────────────────
    /** The concierge page's rows, in the admin's order. Managed from the web dashboard. */
    getConciergeRows: builder.query<{ entries: ConciergeRow[] }, void>({
      query: () => 'api/concierge',
    }),

    // ── Sponsored auctions ──────────────────────────────────────────────────
    /**
     * The society's auctions still running, the soonest to end first — the
     * home feed's banner. Callers refetch on mount and poll, so one the admin
     * adds shows up without a restart.
     */
    getLiveSponsoredAuctions: builder.query<{ entries: SponsoredAuction[] }, void>({
      query: () => 'api/sponsored-auctions/live',
      providesTags: [{ type: 'SponsoredAuction', id: 'LIVE' }],
    }),
    /** The society's auctions that have ended, the latest first — the concierge page's results. */
    getPastSponsoredAuctions: builder.query<{ entries: SponsoredAuction[]; total: number }, { limit?: number } | void>({
      query: (args) => ({ url: 'api/sponsored-auctions/past', params: args?.limit ? { limit: args.limit } : undefined }),
      providesTags: [{ type: 'SponsoredAuction', id: 'PAST' }],
    }),

    // ── Likes ────────────────────────────────────────────────────────────────

    getLikeInfo: builder.query<LikeInfo, string>({
      query: (entryId) => `api/likes/info/${entryId}`,
      providesTags: (result, error, id) => [{ type: 'Like', id }],
    }),

    getPostCounts: builder.query<{ likes: number; comments: number }, string>({
      query: (entryId) => `api/likes/counts/${entryId}`,
      providesTags: (result, error, id) => [{ type: 'Like', id }],
    }),

    getBatchLikes: builder.mutation<Record<string, LikeInfo>, string[]>({
      query: (ids) => ({ url: 'api/likes/batch', method: 'POST', body: { document_ids: ids } }),
    }),

    likeEntry: builder.mutation<void, { document_id: string; document_entry_type: string }>({
      query: (body) => ({ url: 'api/likes/like', method: 'POST', body }),
      invalidatesTags: (result, error, { document_id }) => [{ type: 'Like', id: document_id }],
    }),

    unlikeEntry: builder.mutation<void, { document_id: string; document_entry_type: string }>({
      query: (body) => ({ url: 'api/likes/unlike', method: 'POST', body }),
      invalidatesTags: (result, error, { document_id }) => [{ type: 'Like', id: document_id }],
    }),

    getLikeUsers: builder.query<{ users: string[]; total: number }, string>({
      query: (entryId) => `api/likes/users/${entryId}`,
      providesTags: (result, error, id) => [{ type: 'Like', id }],
    }),

    // ── Comments ─────────────────────────────────────────────────────────────

    getComments: builder.query<{ entries: any[] }, { type: string; id: string; page?: number; limit?: number }>({
      query: ({ type, id, page = 0, limit = 20 }) =>
        `api/comment/${type}/${id}/${page}/none/${limit}`,
      providesTags: (result, error, { id }) => [{ type: 'Comment', id }],
    }),

    getCommentReplies: builder.query<{ entries: any[] }, { type: string; id: string }>({
      query: ({ type, id }) => ({
        url: 'api/comment/replies',
        params: { document_id: id, document_entry_type: type },
      }),
      providesTags: (result, error, { id }) => [{ type: 'Comment', id }],
    }),

    /**
     * How many comments something has, right now.
     *
     * Not something cards ask for on their own — the list payloads already
     * carry `comment_count`, and a request per card in a scrolling feed would
     * be exactly the cost those payloads exist to avoid. It's fetched by the
     * create/delete mutations below, for the one document whose count they just
     * changed, and CommentButton picks the result up from the cache in place of
     * the payload's snapshot. See CommentButton.
     *
     * Keyed on the id alone: a button knows which document it counts but not
     * always the type its comments were filed under, and ids are unique across
     * types anyway. The type still goes to the server when the caller has one,
     * because builds of the API before the count endpoint was loosened reject a
     * request without it.
     *
     * No tags, deliberately. The mutations refetch this explicitly once they've
     * landed; if it also provided 'Comment', the blanket invalidation they fire
     * would race that refetch and could drop the entry while no card holds it.
     */
    getCommentCount: builder.query<number, { id: string; type?: string }>({
      query: ({ id, type }) => ({
        url: 'api/comment/count',
        params: { entry_id: id, ...(type ? { entry_type: type } : {}) },
      }),
      serializeQueryArgs: ({ queryArgs }) => ({ id: queryArgs.id }),
      transformResponse: (res: { count?: number }) => res?.count ?? 0,
      // A number per document you've commented on this session — nothing to
      // economise on, and dropping it after the default minute would put a
      // card scrolled back into view on its stale payload count again.
      keepUnusedDataFor: 60 * 60,
    }),

    createComment: builder.mutation<any, FormData>({
      query: (body) => ({ url: 'api/comment/create', method: 'POST', body }),
      invalidatesTags: ['Comment'],
      // The server answers with the comment it saved, which names the document
      // — easier than reading it back out of a FormData.
      async onQueryStarted(_body, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          const entry = data?.entry;
          if (!entry?.document_id) return;
          dispatch(apiService.endpoints.getCommentCount.initiate(
            { id: entry.document_id, type: entry.document_entry_type },
            { subscribe: false, forceRefetch: true },
          ));
        } catch { /* the caller reports the failure */ }
      },
    }),

    /** Your own comment's new words (the server only matches yours). */
    updateComment: builder.mutation<any, { id: string; body: string }>({
      query: ({ id, body }) => ({ url: 'api/comment/update', method: 'POST', body: { internal_id: id, body } }),
      invalidatesTags: ['Comment'],
    }),

    /**
     * Deletes your own comment. `removed: true` in the response means it had
     * replies and was tombstoned in place rather than taken away — see the
     * server's deleteEntry.
     *
     * Pass the object form where you know what the comment was on, so the count
     * shown on that thing's card can be refreshed; the bare id still works and
     * just leaves counts alone.
     */
    deleteComment: builder.mutation<
      { success: boolean; removed: boolean },
      string | { id: string; documentId?: string; documentType?: string }
    >({
      // `internal_id` is what the server reads; the old `comment_id` key meant
      // this silently matched nothing and reported success.
      query: (arg) => ({
        url: `api/comment/delete`,
        method: 'POST',
        body: { internal_id: typeof arg === 'string' ? arg : arg.id },
      }),
      invalidatesTags: ['Comment'],
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        if (typeof arg === 'string' || !arg.documentId) return;
        try {
          await queryFulfilled;
          dispatch(apiService.endpoints.getCommentCount.initiate(
            { id: arg.documentId, type: arg.documentType },
            { subscribe: false, forceRefetch: true },
          ));
        } catch { /* the caller reports the failure */ }
      },
    }),

    // ── Cars / Garage ────────────────────────────────────────────────────────

    // `make`/`model` are only honoured alongside `filter: 'related'`, and match
    // against the handle forms (`make_handle`) rather than the display names.
    getCars: builder.query<
      PaginatedResponse<GarageCar>,
      { page?: number; limit?: number; filter?: string; make?: string; model?: string; generation?: string; username?: string; user_id?: string; search?: string; /** A car to leave out, and out of the total. */ omit?: string } & EventLocationParams
    >({
      query: (params = {}) => ({
        url: 'api/garage',
        params: { page: params.page ?? 0, limit: params.limit ?? 12, ...params },
      }),
      providesTags: ['Cars'],
    }),

    getCar: builder.query<GarageCar, string>({
      query: (id) => `api/garage/${id}`,
      providesTags: (result, error, id) => [{ type: 'GarageCar', id }],
    }),

    getCarWithUser: builder.query<GarageCar, string>({
      query: (id) => `api/car/withUser/${id}`,
      transformResponse: (response: { entry: GarageCar; user: any }) => ({
        ...response.entry,
        user: response.user,
      }),
      providesTags: (result, error, id) => [{ type: 'GarageCar', id }],
    }),

    getUserGarage: builder.query<{ entries: GarageCar[] }, void>({
      query: () => 'api/protected/all/garage',
      providesTags: ['GarageCar'],
    }),

    getFollowingGarage: builder.query<{ entries: GarageCar[]; total: number }, {
      page?: number; limit?: number;
      /** 'all' — everyone's newest cars, not only people you follow. The home feed's "All recent" and "Most popular". */
      scope?: 'all';
    }>({
      query: ({ page = 0, limit = 12, scope } = {}) => ({
        url: 'api/garage/following',
        params: { page, limit, ...(scope ? { scope } : {}) },
      }),
      // The endpoint answers with `cars`, not `entries`.
      transformResponse: (r: any): { entries: GarageCar[]; total: number } => {
        const entries = r?.entries ?? r?.cars ?? [];
        return { entries, total: r?.total ?? entries.length };
      },
      providesTags: ['Cars'],
    }),

    createCar: builder.mutation<GarageCar, FormData>({
      query: (body) => ({ url: 'api/car/create', method: 'POST', body }),
      invalidatesTags: ['GarageCar', 'Cars'],
    }),

    // A car's photo and details travel beyond the garage lists — the feed's
    // car cards, followed cars, group car rows — so all of those refetch too,
    // or they keep showing the old photo until the app restarts.
    updateCar: builder.mutation<GarageCar, FormData>({
      query: (body) => ({ url: 'api/car/update', method: 'POST', body }),
      invalidatesTags: ['GarageCar', 'Cars', 'Post', 'CarFollow', 'Group'],
    }),

    deleteCar: builder.mutation<void, { internal_id: string }>({
      query: (body) => ({ url: 'api/car/delete', method: 'POST', body }),
      invalidatesTags: ['GarageCar', 'Cars'],
    }),

    /**
     * The gentler answers to "delete this car" — see the car's `archived`
     * field. Each invalidates both garage lists, since every one of them moves
     * a car between the two.
     */
    getArchivedGarage: builder.query<{ entries: GarageCar[] }, void>({
      query: () => 'api/protected/archived/garage',
      providesTags: ['ArchivedCars'],
    }),

    archiveCar: builder.mutation<{ entry: GarageCar }, { internal_id: string }>({
      query: (body) => ({ url: 'api/car/archive', method: 'POST', body }),
      invalidatesTags: ['GarageCar', 'Cars', 'ArchivedCars'],
    }),

    restoreCar: builder.mutation<{ entry: GarageCar }, { internal_id: string }>({
      query: (body) => ({ url: 'api/car/restore', method: 'POST', body }),
      invalidatesTags: ['GarageCar', 'Cars', 'ArchivedCars'],
    }),

    transferCar: builder.mutation<{ entry: GarageCar }, { internal_id: string; user_id: string }>({
      query: (body) => ({ url: 'api/car/transfer', method: 'POST', body }),
      invalidatesTags: ['GarageCar', 'Cars', 'ArchivedCars'],
    }),

    // Answering an offer settles the notification that carried it, so the
    // buttons on that card stop being live.
    acceptCarTransfer: builder.mutation<{ entry: GarageCar }, { internal_id: string }>({
      query: (body) => ({ url: 'api/car/transfer/accept', method: 'POST', body }),
      invalidatesTags: ['GarageCar', 'Cars', 'ArchivedCars', 'Notifications'],
    }),

    // Also the sender's cancel — the server accepts either side.
    declineCarTransfer: builder.mutation<{ entry: GarageCar }, { internal_id: string }>({
      query: (body) => ({ url: 'api/car/transfer/decline', method: 'POST', body }),
      invalidatesTags: ['GarageCar', 'Cars', 'ArchivedCars', 'Notifications'],
    }),

    getPendingCarTransfers: builder.query<{ entries: GarageCar[] }, void>({
      query: () => 'api/car/transfers/pending',
      providesTags: ['ArchivedCars'],
    }),

    /** Every handover to or from me — offers still out, and ones accepted. */
    getCarTransfers: builder.query<{ entries: CarTransferEntry[] }, void>({
      query: () => 'api/car/transfers',
      providesTags: ['ArchivedCars'],
    }),

    /**
     * A model's generations, oldest first — empty for a model with only one,
     * which is the form's cue to leave its generation field out.
     */
    getCarGenerations: builder.query<CarGeneration[], { make: string; model: string }>({
      query: (params) => ({ url: 'api/cars/generations', params }),
      transformResponse: (r: { generations?: CarGeneration[] }) => r.generations ?? [],
      keepUnusedDataFor: 3600,
    }),

    /**
     * A model page's profile — a short factual paragraph and stat tiles, from
     * Wikipedia (horacio's seed-model-profiles). Null until one's been written.
     */
    getModelProfile: builder.query<ModelProfile | null, { make: string; model: string; generation?: string }>({
      query: (params) => ({ url: 'api/cars/profile', params }),
      transformResponse: (r: { profile?: ModelProfile | null }) => r.profile ?? null,
      keepUnusedDataFor: 3600,
      providesTags: ['ModelProfile'],
    }),

    /**
     * Propose a model page's description — a new one, or an edit. Reviewed by
     * an admin, who's notified; the proposer hears the outcome.
     */
    proposeModelDescription: builder.mutation<
      { success: boolean; proposal_id: string; replaced: boolean },
      { make: string; model: string; generation?: string; standalone?: boolean; description: string }
    >({
      query: (body) => ({ url: 'api/model-proposals', method: 'POST', body }),
      invalidatesTags: ['ModelProposals'],
    }),

    /** A model page's pending proposals — admins only. */
    getModelProposals: builder.query<ModelProposal[], { make: string; model: string; generation?: string }>({
      query: (params) => ({ url: 'api/model-proposals/page', params }),
      transformResponse: (r: { proposals?: ModelProposal[] }) => r.proposals ?? [],
      providesTags: ['ModelProposals'],
    }),

    /** Approve (writes the description to the page) or reject a proposal — admins only. */
    reviewModelProposal: builder.mutation<{ success: boolean; status: string }, { id: string; approve: boolean }>({
      query: ({ id, approve }) => ({ url: `api/model-proposals/${encodeURIComponent(id)}/${approve ? 'approve' : 'reject'}`, method: 'POST' }),
      invalidatesTags: ['ModelProposals', 'ModelProfile'],
    }),

    /** Every make, with what the Brands screen's cards show. */
    getCarBrandSummaries: builder.query<{
      make: string; make_handle: string; qty: number;
      /** Distinct models of this make on the site. */
      model_count?: number;
      /** Up to three of its public cars' photos, picked at random per request. */
      sample_photos?: string[];
    }[], void>({
      query: () => 'api/garage/brands/all',
      transformResponse: (response: { brands: any[] }) => response.brands ?? [],
      providesTags: ['Brands'],
    }),

    getCarBrands: builder.query<string[], void>({
      query: () => 'api/garage/brands/all',
      transformResponse: (response: { brands: { make: string; make_handle: string; qty: number }[] }) =>
        response.brands.map((b) => b.make),
      providesTags: ['Brands'],
    }),

    /** An admin's chosen banner for a make (or model) page — `GET /api/cars/banner`; null when there isn't one. */
    getCarBanner: builder.query<string | null, { make: string; model?: string; generation?: string }>({
      query: ({ make, model, generation }) => ({ url: 'api/cars/banner', params: { make, ...(model ? { model } : {}), ...(generation ? { generation } : {}) } }),
      transformResponse: (r: { banner?: { filename?: string } | null }) => r?.banner?.filename ?? null,
    }),

    getCarModels: builder.query<{ model: string; model_handle: string; qty: number; sample_photos?: string[]; generations?: ModelGenerationCount[] }[], string>({
      query: (brand) => `api/garage/brands/brand/${encodeURIComponent(brand)}/models`,
      transformResponse: (response: { models: { model: string; model_handle: string; qty?: number; sample_photos?: string[]; generations?: ModelGenerationCount[] }[] }) =>
        response.models.map((m) => ({ model: m.model, model_handle: m.model_handle, qty: m.qty ?? 0, sample_photos: m.sample_photos, generations: m.generations ?? [] })),
      providesTags: (result, error, brand) => [{ type: 'Models', id: brand }],
    }),

    /**
     * Every make on the reference list — what the make field may hold.
     *
     * Not `getCarBrands`: that one is the makes members have actually put in
     * garages, with counts, and it drives the brand pages. A car being created
     * picks from the full list (the `cars` collection), so the first Luscombe
     * on the site isn't blocked by nobody having entered one before.
     *
     * Fetched whole (about a hundred names) and filtered as you type, so a
     * keystroke never waits on the network. Held for an hour once unused: the
     * list changes by hand, rarely.
     */
    getCarMakeOptions: builder.query<string[], void>({
      query: () => 'api/cars/makes',
      transformResponse: (response: { makes: string[] }) => response.makes ?? [],
      keepUnusedDataFor: 3600,
    }),

    /**
     * The models of one make from the reference list — what the model field may
     * hold once a make is picked. Whole list per make (Ford's is the longest, at
     * under two hundred), filtered locally like the makes.
     */
    getCarModelOptions: builder.query<string[], string>({
      query: (make) => ({ url: 'api/cars/models', params: { make } }),
      transformResponse: (response: { models: string[] }) => response.models ?? [],
      keepUnusedDataFor: 3600,
    }),

    followCar: builder.mutation<void, { car_id: string }>({
      query: (body) => ({ url: 'api/carfollow/follow-car', method: 'POST', body }),
      invalidatesTags: ['CarFollow'],
    }),

    unfollowCar: builder.mutation<void, { car_id: string }>({
      query: (body) => ({ url: 'api/carfollow/unfollow-car', method: 'POST', body }),
      invalidatesTags: ['CarFollow'],
    }),

    getCarFollowers: builder.query<{ entries: User[]; total: number }, string>({
      query: (carId) => `api/carfollow/car-followers/${carId}/0/none/50`,
      transformResponse: (r: any): { entries: User[]; total: number } => {
        const list = Array.isArray(r) ? r : r?.followers ?? r?.entries ?? [];
        // Followers may come back as raw follow records with a populated user.
        const entries = list.map((f: any) => f?.user ?? f).filter(Boolean);
        return { entries, total: r?.total ?? entries.length };
      },
      providesTags: (result, error, id) => [{ type: 'CarFollow', id: `followers-${id}` }],
    }),

    getCarFollowStatus: builder.query<{ following: boolean }, string>({
      query: (carId) => `api/protected/carfollow/car-follow-status/${carId}`,
      // Backend returns { isFollowing }, older/other endpoints use { following } — normalize.
      transformResponse: (r: any): { following: boolean } => ({
        following: !!(r?.following ?? r?.isFollowing),
      }),
      providesTags: (result, error, id) => [{ type: 'CarFollow', id }],
    }),

    // Lightweight follower-count for cards/rows — reuses the followers route with limit 1.
    getCarFollowerCount: builder.query<number, string>({
      query: (carId) => `api/carfollow/car-followers/${carId}/0/none/1`,
      transformResponse: (r: any): number =>
        r?.total ?? (Array.isArray(r?.followers) ? r.followers.length : 0),
      providesTags: (result, error, id) => [{ type: 'CarFollow', id: `count-${id}` }],
    }),

    // Mods and galleries added to cars the user follows — merged into the home
    // feed beside posts and garage additions.
    getFollowedCarActivity: builder.query<{ entries: CarActivityItem[]; total: number }, {
      limit?: number;
      /** 'all' — mods and galleries on anyone's cars, not only ones you follow. */
      scope?: 'all';
    } | void>({
      query: ({ limit = 20, scope } = {}) => ({
        url: 'api/carfollow/activity',
        params: { limit, ...(scope ? { scope } : {}) },
      }),
      transformResponse: (r: any): { entries: CarActivityItem[]; total: number } => {
        const entries = (r?.entries ?? []).filter((e: any) => e?.car);
        return { entries, total: r?.total ?? entries.length };
      },
      // Follow a car, or add a mod/gallery to one, and this list is stale.
      providesTags: ['CarFollow', 'Mods', 'CarGallery'],
    }),

    /**
     * Anyone's posts that tagged this car — distinct from its records, which
     * are the owner's own posts filed against it.
     */
    getCarTaggedPosts: builder.query<{ entries: Post[]; total: number }, { carId: string; page?: number; limit?: number }>({
      query: ({ carId, page = 0, limit = 12 }) => ({
        url: `api/car/${carId}/tagged-posts`,
        params: { page, limit },
      }),
      providesTags: (result, error, { carId }) => [{ type: 'Tags', id: `car-${carId}` }],
    }),

    // Cars the logged-in user follows (Dashboard "Followed Cars").
    getFollowedCars: builder.query<{ entries: GarageCar[]; total: number }, void>({
      query: () => 'api/carfollow/followed-cars/0/none/50',
      transformResponse: (r: any): { entries: GarageCar[]; total: number } => {
        const entries = r?.entries ?? r?.cars ?? [];
        return { entries, total: r?.total ?? entries.length };
      },
      providesTags: ['CarFollow'],
    }),

    // ── Car Galleries ────────────────────────────────────────────────────────

    getCarGalleries: builder.query<{ entries: CarGalleryAlbum[] }, string>({
      query: (carId) => `api/car/galleries/${carId}`,
      providesTags: (result, error, carId) => [{ type: 'CarGallery', id: carId }],
    }),

    /** A page of a car's albums, newest first, with the whole count. */
    getCarGalleriesPage: builder.query<{ entries: CarGalleryAlbum[]; total: number }, { carId: string; page: number; limit: number }>({
      query: ({ carId, page, limit }) => ({ url: `api/car/galleries/${carId}`, params: { page, limit } }),
      providesTags: (result, error, { carId }) => [{ type: 'CarGallery', id: carId }],
    }),

    createCarGallery: builder.mutation<{ _id: string }, FormData>({
      query: (body) => ({ url: 'api/cargallery/create', method: 'POST', body }),
      invalidatesTags: (result, error, body) => {
        const carId = (body as any).get?.('car_id');
        return carId ? [{ type: 'CarGallery', id: carId }] : [];
      },
    }),

    // ── Car Mods ─────────────────────────────────────────────────────────────

    getCarMods: builder.query<{ entries: Mod[] }, string>({
      query: (carId) => `api/car/mods/${carId}`,
      providesTags: (result, error, carId) => [{ type: 'CarGallery', id: `mods-${carId}` }],
    }),

    /** A page of a car's journal, newest first, with the whole count. */
    getCarJournal: builder.query<{ entries: CarJournalEntry[]; total: number }, { carId: string; page: number; limit: number }>({
      query: ({ carId, page, limit }) => ({ url: `api/car-journal/car/${carId}`, params: { page, limit } }),
      providesTags: (result, error, { carId }) => [{ type: 'CarJournal', id: carId }],
    }),

    /** One entry — what a follower's "new journal entry" notification opens over the car. */
    getCarJournalEntry: builder.query<CarJournalEntry, string>({
      query: (id) => `api/car-journal/entry/${id}`,
      providesTags: (result) => (result ? [{ type: 'CarJournal', id: result.car_id }] : []),
    }),

    /** FormData: `car_id`, `title`, `body`, and `gallery` files. Owner or co-owner only. */
    createCarJournalEntry: builder.mutation<CarJournalEntry, FormData>({
      query: (body) => ({ url: 'api/car-journal/create', method: 'POST', body }),
      invalidatesTags: (result, error, body) => {
        const carId = (body as any).get?.('car_id');
        return carId ? [{ type: 'CarJournal', id: carId }] : [];
      },
    }),

    /**
     * FormData: `internal_id`, `title`, `body`, new `gallery` files, and the
     * gallery's `modifyImage:remove:<i>` / `modifyImage:order` as everywhere.
     * `car_id` rides along only to say which journal to refetch.
     */
    updateCarJournalEntry: builder.mutation<CarJournalEntry, FormData>({
      query: (body) => ({ url: 'api/car-journal/update', method: 'POST', body }),
      invalidatesTags: (result, error, body) => {
        const carId = result?.car_id ?? (body as any).get?.('car_id');
        return carId ? [{ type: 'CarJournal', id: carId }] : [];
      },
    }),

    deleteCarJournalEntry: builder.mutation<{ success: boolean }, { internal_id: string; car_id: string }>({
      query: ({ internal_id }) => ({ url: 'api/car-journal/delete', method: 'POST', body: { internal_id } }),
      invalidatesTags: (result, error, { car_id }) => [{ type: 'CarJournal', id: car_id }],
    }),

    /** A page of a car's mods, newest first, with the whole count. */
    getCarModsPage: builder.query<{ entries: Mod[]; total: number }, { carId: string; page: number; limit: number }>({
      query: ({ carId, page, limit }) => ({ url: `api/car/mods/${carId}`, params: { page, limit } }),
      providesTags: (result, error, { carId }) => [{ type: 'CarGallery', id: `mods-${carId}` }],
    }),

    createMod: builder.mutation<{ _id: string }, FormData>({
      query: (body) => ({ url: 'api/mod/create', method: 'POST', body }),
      invalidatesTags: (result, error, body) => {
        const carId = (body as any).get?.('car_id');
        return carId ? [{ type: 'CarGallery', id: `mods-${carId}` }] : [];
      },
    }),

    updateMod: builder.mutation<Mod, FormData>({
      query: (body) => ({ url: 'api/mod/update', method: 'POST', body }),
      invalidatesTags: (result, error, body) => {
        const carId = (body as any).get?.('car_id');
        return carId ? [{ type: 'CarGallery', id: `mods-${carId}` }] : ['CarGallery'];
      },
    }),

    deleteMod: builder.mutation<void, { internal_id: string }>({
      query: (body) => ({ url: 'api/mod/delete', method: 'POST', body }),
      invalidatesTags: ['CarGallery'],
    }),

    updateCarGallery: builder.mutation<CarGalleryAlbum, FormData>({
      query: (body) => ({ url: 'api/cargallery/update', method: 'POST', body }),
      invalidatesTags: (result, error, body) => {
        const carId = (body as any).get?.('car_id');
        return carId ? [{ type: 'CarGallery', id: carId }] : ['CarGallery'];
      },
    }),

    deleteCarGallery: builder.mutation<void, { internal_id: string }>({
      query: (body) => ({ url: 'api/cargallery/delete', method: 'POST', body }),
      invalidatesTags: ['CarGallery'],
    }),

    // ── Car Galleries — mobile sequential upload flow ─────────────────────────
    // One image per request so we can show real progress and never hit multer's
    // per-field maxCount. The screen orchestrates these and invalidates the
    // CarGallery tag once the whole sequence finishes.

    createCarGalleryShell: builder.mutation<
      { _id: string; entry: CarGalleryAlbum },
      { car_id: string; title: string; type?: string; body?: string; private?: boolean }
    >({
      query: (body) => ({ url: 'api/cargallery/mobile/create', method: 'POST', body }),
    }),

    addCarGalleryImage: builder.mutation<{ entry: CarGalleryAlbum; image: GalleryItem }, FormData>({
      query: (body) => ({ url: 'api/cargallery/mobile/add-image', method: 'POST', body }),
    }),

    removeCarGalleryImages: builder.mutation<
      { entry: CarGalleryAlbum },
      { internal_id: string; filenames: string[] }
    >({
      query: (body) => ({ url: 'api/cargallery/mobile/remove-image', method: 'POST', body }),
    }),

    updateCarGalleryMeta: builder.mutation<
      { entry: CarGalleryAlbum },
      { internal_id: string; title?: string; type?: string; body?: string; private?: boolean }
    >({
      query: (body) => ({ url: 'api/cargallery/mobile/update-meta', method: 'POST', body }),
    }),

    // ── Car Tasks ────────────────────────────────────────────────────────────

    getCarTasks: builder.query<{ entries: CarTask[] }, string>({
      query: (carId) => `api/cartask/car/${carId}`,
      providesTags: (result, error, carId) => [{ type: 'CarTask', id: carId }],
    }),

    getArchivedCarTasks: builder.query<{ entries: CarTask[] }, string>({
      query: (carId) => `api/cartask/car/${carId}/archived`,
      providesTags: (result, error, carId) => [{ type: 'CarTask', id: `${carId}-archived` }],
    }),

    createCarTask: builder.mutation<CarTask, Partial<CarTask>>({
      query: (body) => ({ url: 'api/cartask/create', method: 'POST', body }),
      invalidatesTags: (result, error, { car_id }) => [{ type: 'CarTask', id: car_id }],
    }),

    updateCarTask: builder.mutation<CarTask, Partial<CarTask> & { internal_id: string }>({
      query: (body) => ({ url: 'api/cartask/update', method: 'POST', body }),
      invalidatesTags: (result, error, { car_id }) => [{ type: 'CarTask', id: car_id }],
    }),

    // `completed` is optional — omitting it makes the server flip the current value.
    toggleCarTask: builder.mutation<CarTask, { internal_id: string; car_id: string; completed?: boolean }>({
      query: (body) => ({ url: 'api/cartask/toggle-completion', method: 'POST', body }),
      // Ticking a box is the one interaction that has to feel instant — the
      // checkbox is the feedback, and waiting a round trip for it to fill makes
      // a tap feel dropped. Only applied when the caller states the intended
      // value; a bare toggle leaves the server to decide and we can't guess.
      async onQueryStarted({ internal_id, car_id, completed }, { dispatch, queryFulfilled }) {
        if (completed === undefined) return;
        const undo = dispatch(
          apiService.util.updateQueryData('getCarTasks', car_id, (draft) => {
            const task = draft.entries.find((t) => t.internal_id === internal_id);
            if (task) task.completed = completed;
          }),
        );
        try {
          await queryFulfilled;
        } catch {
          undo.undo();
        }
      },
      invalidatesTags: (result, error, { car_id }) => [{ type: 'CarTask', id: car_id }],
    }),

    updateCarTaskPositions: builder.mutation<void, { tasks: { internal_id: string; position: number; category?: string }[]; car_id: string }>({
      query: (body) => ({ url: 'api/cartask/update-positions', method: 'POST', body }),
      invalidatesTags: (result, error, { car_id }) => [{ type: 'CarTask', id: car_id }],
    }),

    deleteCarTask: builder.mutation<void, { taskId: string; car_id: string }>({
      // `/delete/:taskId`, not `/:taskId` — the bare path matches no route, so
      // every delete came back 404 and the task stayed put.
      query: ({ taskId }) => ({ url: `api/cartask/delete/${taskId}`, method: 'DELETE' }),
      // The archived list is a separate cache entry and holds tasks too, so a
      // delete from it has to drop that entry as well.
      invalidatesTags: (result, error, { car_id }) => [
        { type: 'CarTask', id: car_id },
        { type: 'CarTask', id: `${car_id}-archived` },
      ],
    }),

    // ── Events ───────────────────────────────────────────────────────────────

    // ── Society events (rebuilt model) ───────────────────────────────────
    // Occurrences are expanded server-side from each event's schedule, so a
    // "first and third Saturday" event arrives with real dates like any other.
    getUpcomingEvents: builder.query<
      { entries: SocietyEvent[]; total: number; near_unavailable?: boolean },
      ({ limit?: number; category?: string; days?: number } & EventLocationParams) | void
    >({
      query: (params) => ({ url: 'api/events/upcoming', params: params ?? {} }),
      providesTags: ['SocietyEvent'],
    }),

    /** "All events": every upcoming event once, on its next date, a page at a time — searched and narrowed by the server. */
    getAllEvents: builder.infiniteQuery<AllEventsPage, { days: number; category?: string; q?: string }, number>({
      infiniteQueryOptions: {
        initialPageParam: 0,
        // A server that predates `once` sends no `has_more`: one page.
        getNextPageParam: (lastPage, _all, lastPageNo) => (lastPage.has_more ? lastPageNo + 1 : undefined),
      },
      query: ({ queryArg, pageParam }) => ({ url: 'api/events/upcoming', params: { ...queryArg, once: 1, limit: 24, page: pageParam } }),
      providesTags: ['SocietyEvent'],
    }),

    /** The same events, all of them, as just what the map draws. */
    getEventPins: builder.query<{ entries: SocietyEvent[]; total: number }, { days: number }>({
      query: (params) => ({ url: 'api/events/upcoming', params: { ...params, pins: 1 } }),
      providesTags: ['SocietyEvent'],
    }),

    getEventCalendar: builder.query<
      { year: number; month: number; days: Record<string, SocietyEvent[]>; total: number; near_unavailable?: boolean },
      { year: number; month: number; category?: string } & EventLocationParams
    >({
      query: (params) => ({ url: 'api/events/calendar', params }),
      providesTags: ['SocietyEvent'],
    }),

    /**
     * Regions and states with something coming up, for the events Location
     * filter — which reads `states`. A server from before states sends only
     * `regions`, and the filter then offers every state.
     */
    getEventRegions: builder.query<{
      regions: { key: string; label: string; count: number }[];
      states?: { code: string; name: string; count: number }[];
    }, void>({
      query: () => 'api/events/regions',
      providesTags: ['SocietyEvent'],
    }),

    /** An event — answered for `day` ("YYYY-MM-DD") when given: who's going that date. */
    getSocietyEvent: builder.query<SocietyEvent, string | { id: string; day?: string }>({
      query: (arg) => typeof arg === 'string'
        ? `api/events/${arg}`
        : { url: `api/events/${arg.id}`, params: arg.day ? { day: arg.day } : {} },
      providesTags: (r, e, arg) => [{ type: 'SocietyEvent', id: typeof arg === 'string' ? arg : arg.id }],
    }),

    /** Everyone going on one date of an event — its next, without `day`. */
    getEventInterestedUsers: builder.query<{ entries: EventAttendee[]; total: number; day?: string }, string | { id: string; day?: string }>({
      query: (arg) => typeof arg === 'string'
        ? `api/events/${arg}/interested`
        : { url: `api/events/${arg.id}/interested`, params: { limit: 200, ...(arg.day ? { day: arg.day } : {}) } },
      providesTags: (r, e, arg) => [{ type: 'EventInterest', id: typeof arg === 'string' ? arg : arg.id }],
    }),

    getEventTaggedPosts: builder.query<{ entries: Post[]; total: number }, string>({
      query: (id) => `api/events/${id}/tagged-posts`,
    }),

    getMyEvents: builder.query<{ entries: SocietyEvent[]; total: number; upcoming_count: number }, void>({
      query: () => 'api/events/mine/interested',
      providesTags: ['EventInterest'],
    }),

    getMyEventsCount: builder.query<{ count: number }, void>({
      query: () => 'api/events/mine/count',
      providesTags: ['EventInterest'],
    }),

    /** Attend, or stop attending, one date of an event. */
    toggleEventInterest: builder.mutation<
      { is_interested: boolean; interested_count: number; day?: string; car_id?: string | null },
      /** `car_id` — the garage car you're bringing, when attending. Ignored when un-attending. */
      { event_id: string; day?: string; car_id?: string | null }
    >({
      query: (body) => ({ url: 'api/events/interest', method: 'POST', body }),
      invalidatesTags: (r, e, { event_id }) => [{ type: 'SocietyEvent', id: event_id }, 'EventInterest', 'SocietyEvent'],
    }),

    /** Change the car you're bringing to a date you're attending — null for none. */
    setEventAttendingCar: builder.mutation<{ day: string; car_id: string | null }, { event_id: string; day: string; car_id: string | null }>({
      query: (body) => ({ url: 'api/events/interest/car', method: 'POST', body }),
      invalidatesTags: (r, e, { event_id }) => [{ type: 'SocietyEvent', id: event_id }, 'EventInterest', 'SocietyEvent'],
    }),

    /**
     * The newest version in this platform's store — see horacio's
     * helpers/storeVersions. `version` null means unknown: don't prompt.
     */
    /**
     * The release notes — horacio's data/changelog.json, shared with the
     * website. The menu's What's new reads `app`.
     */
    getChangelog: builder.query<ChangelogResponse, void>({
      query: () => ({ url: 'api/changelog' }),
    }),

    getLatestAppVersion: builder.query<{ platform: string; version: string | null; url: string | null }, 'ios' | 'android'>({
      query: (platform) => ({ url: 'api/app/latest-version', params: { platform } }),
    }),

    createSocietyEvent: builder.mutation<SocietyEvent, FormData>({
      query: (body) => ({ url: 'api/events/create', method: 'POST', body }),
      invalidatesTags: ['SocietyEvent'],
    }),

    updateSocietyEvent: builder.mutation<SocietyEvent, FormData>({
      query: (body) => ({ url: 'api/events/update', method: 'POST', body }),
      invalidatesTags: ['SocietyEvent'],
    }),

    deleteSocietyEvent: builder.mutation<void, string>({
      query: (internal_id) => ({ url: 'api/events/delete', method: 'POST', body: { internal_id } }),
      invalidatesTags: ['SocietyEvent', 'EventInterest'],
    }),

    // ── Driving routes ──────────────────────────────────────────────────────
    // Reads are open to everyone; creating is pro-only and enforced by the API.

    getRoutes: builder.query<{ entries: DrivingRoute[]; total: number; near_unavailable?: boolean }, RouteListParams | void>({
      query: (params) => ({ url: 'api/routes', params: (params ?? {}) as Record<string, any> }),
      providesTags: ['Route'],
    }),

    // Proxied through our API so the maps key never ships in the app binary.
    getNearbyPlaces: builder.query<{ places: NearbyPlace[] }, { lat: number; lng: number }>({
      query: ({ lat, lng }) => ({ url: 'api/routes/nearby', params: { lat, lng } }),
    }),

    /**
     * Suggested names for a drive's two ends, for prefilling the save screen.
     * Reverse geocoding, so it answers with a town rather than a business.
     */
    getRouteEndpointNames: builder.query<
      { start: string | null; end: string | null },
      { start_lat: number; start_lng: number; end_lat: number; end_lng: number }
    >({
      query: (params) => ({ url: 'api/routes/endpoint-names', params }),
    }),

    getRoute: builder.query<DrivingRouteDetail, string>({
      query: (id) => `api/routes/${id}`,
      providesTags: (result, error, id) => [{ type: 'Route', id }],
    }),

    createRoute: builder.mutation<DrivingRoute, FormData>({
      query: (body) => ({ url: 'api/routes/create', method: 'POST', body }),
      invalidatesTags: ['Route', 'UserEntries'],
    }),

    /**
     * The roads through a set of pins, for the plotting screen's live preview.
     * A mutation rather than a query: every call is a billed Directions
     * request on the server, so it fires when the pins change and never on a
     * cache miss of its own accord.
     */
    plotRoute: builder.mutation<RoutePlotPreview, { waypoints: { lat: number; lng: number }[] }>({
      query: (body) => ({ url: 'api/routes/plot', method: 'POST', body }),
    }),

    updateRoute: builder.mutation<{ entry: DrivingRoute }, FormData>({
      query: (body) => ({ url: 'api/routes/update', method: 'POST', body }),
      invalidatesTags: ['Route'],
    }),

    deleteRoute: builder.mutation<void, string>({
      query: (internal_id) => ({ url: 'api/routes/delete', method: 'POST', body: { internal_id } }),
      invalidatesTags: ['Route', 'UserEntries'],
    }),

    // Up and down, like a group discussion post: pressing your current side
    // again removes the vote, pressing the other side switches it. The old
    // thumbs-up /vote and /unvote still exist server-side for older builds.
    upvoteRoute: builder.mutation<RouteVoteResult, string>({
      query: (internal_id) => ({ url: 'api/routes/upvote', method: 'POST', body: { internal_id } }),
      invalidatesTags: (result, error, id) => [{ type: 'Route', id }, 'Route'],
    }),

    downvoteRoute: builder.mutation<RouteVoteResult, string>({
      query: (internal_id) => ({ url: 'api/routes/downvote', method: 'POST', body: { internal_id } }),
      invalidatesTags: (result, error, id) => [{ type: 'Route', id }, 'Route'],
    }),

    // "I drove this" — add yourself to a route's drivers (or change your
    // time, day and conditions), and take yourself off again. Each answers
    // with the route as the detail reads it.
    addRouteDriver: builder.mutation<{ entry: DrivingRoute }, {
      internal_id: string; duration_ms?: number | null; driven_on?: string | null; conditions?: string[];
    }>({
      query: (body) => ({ url: 'api/routes/drivers', method: 'POST', body }),
      invalidatesTags: (result, error, arg) => [{ type: 'Route', id: arg.internal_id }],
    }),

    removeRouteDriver: builder.mutation<{ entry: DrivingRoute }, string>({
      query: (internal_id) => ({ url: 'api/routes/drivers/remove', method: 'POST', body: { internal_id } }),
      invalidatesTags: (result, error, id) => [{ type: 'Route', id }],
    }),

    // Photos along the way, from the owner or anyone else, optionally at a
    // pit stop (`pit_stop_id` in the form). The list is invalidated too: the
    // first photo on a route without one becomes its card's picture.
    addRoutePhotos: builder.mutation<{ entry: DrivingRoute }, { internal_id: string; body: FormData }>({
      query: ({ body }) => ({ url: 'api/routes/photos', method: 'POST', body }),
      invalidatesTags: (result, error, arg) => [{ type: 'Route', id: arg.internal_id }, 'Route'],
    }),

    removeRoutePhoto: builder.mutation<{ entry: DrivingRoute }, { internal_id: string; filename: string }>({
      query: (body) => ({ url: 'api/routes/photos/remove', method: 'POST', body }),
      invalidatesTags: (result, error, arg) => [{ type: 'Route', id: arg.internal_id }, 'Route'],
    }),

    getEvents: builder.query<PaginatedResponse<Event>, { page?: number; limit?: number; group_id?: string }>({
      query: (params = {}) => ({ url: 'api/event', params: { page: params.page ?? 0, limit: params.limit ?? 12, ...params } }),
      providesTags: ['Events'],
    }),

    getEvent: builder.query<Event, string>({
      query: (id) => `api/event/detail/${id}`,
      transformResponse: (response: { entry: Event } | Event) =>
        'entry' in response ? response.entry : response,
      providesTags: (result, error, id) => [{ type: 'Events', id }],
    }),

    attendEvent: builder.mutation<void, { event_id: string }>({
      query: (body) => ({ url: 'api/event/attend', method: 'POST', body }),
      invalidatesTags: ['Events'],
    }),

    declineEvent: builder.mutation<void, { event_id: string }>({
      query: (body) => ({ url: 'api/event/decline', method: 'POST', body }),
      invalidatesTags: ['Events'],
    }),

    createEvent: builder.mutation<Event, FormData>({
      query: (body) => ({ url: 'api/event/create', method: 'POST', body }),
      invalidatesTags: ['Events'],
    }),

    // ── Groups ───────────────────────────────────────────────────────────────

    getGroups: builder.query<PaginatedResponse<Group>, { page?: number; limit?: number }>({
      query: ({ page = 0, limit = 12 } = {}) => `api/group/${page}/none/${limit}`,
      providesTags: ['Group'],
    }),

    getGroup: builder.query<Group, string>({
      query: (id) => `api/group/detail/${id}`,
      transformResponse: (response: any): Group => response?.entry ?? response,
      providesTags: (result, error, id) => [{ type: 'Group', id }],
    }),

    getUserGroups: builder.query<Group[], string>({
      query: (userId) => `api/group/user/${userId}/groups`,
      transformResponse: (response: any): Group[] =>
        Array.isArray(response) ? response : response?.groups ?? response?.entries ?? [],
      providesTags: ['Group'],
    }),

    /**
     * Start a group. Multipart, because a cover photo rides along with it.
     *
     * The server makes the creator an admin of the new group in the same call,
     * so nothing else has to happen for them to be able to run it.
     *
     * An optional `invite_user_ids` field (a JSON array) invites those members
     * once the group is saved; `invited` is how many invitations went out —
     * anyone already in the group, or an invite that failed, is skipped.
     */
    createGroup: builder.mutation<{ _id: string; invited?: number }, FormData>({
      query: (body) => ({ url: 'api/group/create', method: 'POST', body }),
      // Both listings on the groups screen change: the new group belongs in
      // "My Groups" straight away, and it joins the public list too. Both are
      // provided by 'Group', so the one tag refreshes each of them.
      invalidatesTags: ['Group', 'GroupMembers'],
    }),

    /**
     * Edit a group — its name, its images, whatever the settings sheet offers.
     *
     * Multipart, because the same call carries the group's picture and banner.
     * The server writes every field it names from the body rather than patching
     * the ones it was given, so the caller has to send the group's current
     * values alongside whatever it's changing, or the omitted ones are cleared.
     * Admin-only, enforced server-side.
     */
    updateGroup: builder.mutation<Group, FormData>({
      query: (body) => ({ url: 'api/group/update', method: 'POST', body }),
      invalidatesTags: ['Group'],
    }),

    /**
     * Delete a group outright.
     *
     * Admin-only, and the server cascades: memberships, discussion threads, news and
     * resources go with it, posts that lived only here are deleted, and cars,
     * events and rallies merely lose the association. Irreversible.
     */
    deleteGroup: builder.mutation<void, string>({
      query: (groupId) => ({
        url: 'api/group/delete',
        method: 'POST',
        body: { internal_id: groupId },
      }),
      // Everything the group touched can have changed, so the caches that could
      // still be holding its rows are dropped rather than surgically patched.
      invalidatesTags: ['Group', 'GroupMembers', 'Post', 'Notifications'],
    }),

    /**
     * "Tell me when Pro is available."
     *
     * Idempotent on the server — a second tap answers the same 200 with
     * `alreadyRegistered`, so the button can be pressed twice without the
     * waiting list gaining a duplicate.
     */
    registerProInterest: builder.mutation<{ registered: boolean; alreadyRegistered: boolean }, void>({
      query: () => ({ url: 'api/billing/pro-interest', method: 'POST' }),
      // Refetches the profile, which carries `proInterest` — that's what makes
      // the answer survive closing the sheet and opening it again.
      invalidatesTags: [{ type: 'User', id: 'ME' }],
    }),

    /**
     * In-app purchase of Pro. `enabled` comes from the server, so selling can
     * be switched on (or limited to testers) without shipping a build. Tagged
     * 'User' so it refetches alongside the profile after a purchase.
     */
    getIapConfig: builder.query<IapConfig, void>({
      query: () => 'api/billing/iap/config',
      providesTags: ['User'],
    }),

    /**
     * A store purchase (or restore), checked with Apple/Google by horacio and
     * applied. The transaction is only finished once this succeeds. Refetches
     * the profile, which is where the new `accountType` arrives.
     */
    verifyIapPurchase: builder.mutation<
      { accountType: User['accountType']; subscription: MemberSubscription },
      { platform: 'ios' | 'android'; purchaseToken: string }
    >({
      query: (body) => ({ url: 'api/billing/iap/verify', method: 'POST', body }),
      invalidatesTags: ['User'],
    }),

    getGroupMembers: builder.query<GroupMember[], string>({
      query: (groupId) => `api/group/${groupId}/members`,
      transformResponse: (response: any): GroupMember[] =>
        Array.isArray(response) ? response : response?.members ?? response?.entries ?? [],
      providesTags: (result, error, id) => [{ type: 'GroupMembers', id }],
    }),

    // Every membership change also invalidates 'Group': the group document and
    // the group cards carry a member count and the viewer's own membership, so
    // refreshing only the roster leaves those disagreeing with it.
    /**
     * Ask to join a group, optionally bringing a car with you.
     *
     * `car_id` is held against the pending membership and applied when an
     * admin approves — see the server's joinGroup/approveMember.
     */
    joinGroup: builder.mutation<void, string | { groupId: string; car_id?: string }>({
      query: (arg) => {
        const { groupId, car_id } = typeof arg === 'string' ? { groupId: arg, car_id: undefined } : arg;
        return {
          url: `api/group/${groupId}/join`,
          method: 'POST',
          body: car_id ? { car_id } : {},
        };
      },
      invalidatesTags: ['GroupMembers', 'Group'],
    }),

    /**
     * Groups the viewer could join, the ones suiting a car first.
     *
     * Excludes every group they already have any standing with, so nothing
     * here is a dead end.
     */
    getJoinableGroups: builder.query<
      { entries: Group[]; total: number },
      { make?: string; model?: string; q?: string; limit?: number } | void
    >({
      query: (args) => ({ url: 'api/group/joinable', params: args ?? {} }),
      providesTags: ['Group'],
    }),

    leaveGroup: builder.mutation<void, string>({
      query: (groupId) => ({ url: `api/group/${groupId}/leave`, method: 'DELETE' }),
      invalidatesTags: ['GroupMembers', 'Group'],
    }),

    approveGroupMember: builder.mutation<void, { groupId: string; userId: string }>({
      query: ({ groupId, userId }) => ({ url: `api/group/${groupId}/approve/${userId}`, method: 'POST' }),
      invalidatesTags: ['GroupMembers', 'Group', 'Notifications'],
    }),

    rejectGroupMember: builder.mutation<void, { groupId: string; userId: string }>({
      query: ({ groupId, userId }) => ({ url: `api/group/${groupId}/reject/${userId}`, method: 'POST' }),
      invalidatesTags: ['GroupMembers', 'Group', 'Notifications'],
    }),

    /**
     * Promote a member to admin, or demote one back.
     *
     * PATCH rather than POST: it changes one field of a membership that already
     * exists. The server refuses to strip the group's last admin, which is the
     * check that matters — a group with no admin can't be administered back.
     */
    updateGroupMemberType: builder.mutation<void, { groupId: string; userId: string; memberType: 'admin' | 'basic' }>({
      query: ({ groupId, userId, memberType }) => ({
        url: `api/group/${groupId}/member/${userId}`,
        method: 'PATCH',
        body: { member_type: memberType },
      }),
      invalidatesTags: ['GroupMembers', 'Group'],
    }),

    /**
     * Remove someone from a group. Admin-only, and the server refuses to let
     * the last admin remove themselves.
     */
    removeGroupMember: builder.mutation<void, { groupId: string; userId: string }>({
      query: ({ groupId, userId }) => ({ url: `api/group/${groupId}/remove/${userId}`, method: 'DELETE' }),
      invalidatesTags: ['GroupMembers', 'Group'],
    }),

    // ── Invitations ──────────────────────────────────────────────────────
    // The mirror of the join request: an admin asks a member in, and the
    // member answers from their notifications.

    inviteGroupMember: builder.mutation<void, { groupId: string; userId: string }>({
      query: ({ groupId, userId }) => ({ url: `api/group/${groupId}/invite/${userId}`, method: 'POST' }),
      invalidatesTags: ['GroupMembers', 'Group'],
    }),

    /** Accepting is joining: the server sends an invited member straight to active. */
    acceptGroupInvite: builder.mutation<void, string>({
      query: (groupId) => ({ url: `api/group/${groupId}/join`, method: 'POST' }),
      invalidatesTags: ['GroupMembers', 'Group', 'Notifications'],
    }),

    declineGroupInvite: builder.mutation<void, string>({
      query: (groupId) => ({ url: `api/group/${groupId}/decline-invite`, method: 'POST' }),
      invalidatesTags: ['GroupMembers', 'Group', 'Notifications', 'DeclinedInvites'],
    }),

    /**
     * Groups you turned down.
     *
     * A decline is now a standing "no" the group can't invite past, so it needs
     * somewhere to be seen and undone — otherwise it's a decision with no way
     * back.
     */
    getDeclinedInvites: builder.query<{ entries: DeclinedInvite[] }, void>({
      query: () => 'api/group/invitations/declined',
      providesTags: ['DeclinedInvites'],
    }),

    /** Lift a decline, so the group can ask again. Does not rejoin you. */
    allowGroupInvites: builder.mutation<void, string>({
      query: (groupId) => ({ url: `api/group/${groupId}/decline-invite`, method: 'DELETE' }),
      invalidatesTags: ['DeclinedInvites', 'GroupMembers'],
    }),

    // ── Rallys ───────────────────────────────────────────────────────────────

    getRallys: builder.query<PaginatedResponse<Rally>, {
      page?: number; limit?: number; time_filter?: 'upcoming' | 'past';
      /** Both required together — the server pairs them into a month range. */
      year?: number; month?: number;
      /** Only the rallys attached to this group. */
      group_id?: string;
    }>({
      query: ({ page = 0, limit = 12, time_filter, year, month, group_id } = {}) => ({
        url: 'api/rally',
        params: {
          page, limit,
          ...(time_filter ? { time_filter } : {}),
          ...(year && month ? { year, month } : {}),
          ...(group_id ? { group_id } : {}),
        },
      }),
      providesTags: ['Rally'],
    }),

    getRally: builder.query<Rally, string>({
      query: (id) => `api/rally/detail/${id}`,
      transformResponse: (response: { entry: Rally } | Rally) =>
        'entry' in response ? response.entry : response,
      providesTags: (result, error, id) => [{ type: 'Rally', id }],
    }),

    attendRally: builder.mutation<void, { rally_id: string }>({
      query: (body) => ({ url: 'api/rally/attend', method: 'POST', body }),
      invalidatesTags: ['Rally'],
    }),

    /** "I'm interested" in a rally — on, or off again. Puts it in My Events. */
    toggleRallyInterest: builder.mutation<{ is_interested: boolean; interested_count: number }, { rally_id: string }>({
      query: (body) => ({ url: 'api/rally/interest', method: 'POST', body }),
      invalidatesTags: ['RallyInterest'],
    }),

    /** The rallys you're interested in — My Events' rally half. */
    getMyRallys: builder.query<{ entries: Rally[]; total: number; upcoming_count: number }, void>({
      query: () => 'api/rally/mine/interested',
      providesTags: ['RallyInterest'],
    }),

    declineRally: builder.mutation<void, { rally_id: string }>({
      query: (body) => ({ url: 'api/rally/decline', method: 'POST', body }),
      invalidatesTags: ['Rally'],
    }),

    /**
     * Admins (and the organiser who created it) only — horacio 403s anyone
     * else, so the screens gate the control on `accountType` for looks and let
     * the server be the one that decides.
     */
    deleteRally: builder.mutation<void, string>({
      query: (internal_id) => ({ url: 'api/rally/delete', method: 'POST', body: { internal_id } }),
      invalidatesTags: ['Rally'],
    }),

    // ── Shop ─────────────────────────────────────────────────────────────────
    // Products come from the Shopify store, read through horacio's proxy
    // (services/shopify.js there). Read-only: products are edited in the
    // Shopify admin, and buying happens on Shopify at the URL each product
    // carries — see ShopScreen for why the purchase leaves the app.

    getProducts: builder.query<ShopProductList, { limit?: number; collection?: string } | void>({
      query: ({ limit = 100, collection } = {}) => ({
        url: 'api/shop/products',
        params: { limit, ...(collection ? { collection } : {}) },
      }),
      providesTags: ['Product'],
    }),

    /** The store's collections — its categories, set up in the Shopify admin. */
    getShopCollections: builder.query<ShopCollection[], void>({
      query: () => 'api/shop/collections',
      transformResponse: (r: { entries: ShopCollection[] }) => r.entries ?? [],
      providesTags: ['Product'],
    }),

    getProduct: builder.query<ShopProduct, string>({
      query: (handle) => `api/shop/products/${handle}`,
      transformResponse: (r: { entry: ShopProduct }) => r.entry,
      providesTags: (_r, _e, handle) => [{ type: 'Product', id: handle }],
    }),

    // ── Calendar ──────────────────────────────────────────────────────────────

    getCalendarEvents: builder.query<{ entries: Event[]; total: number }, { year: number; month: number; group_id?: string }>({
      query: (params) => ({ url: 'api/event/calendar', params }),
      providesTags: ['Events'],
    }),

    // ── Group Discussion ──────────────────────────────────────────────────────

    getGroupDiscussion: builder.query<{ entries: GroupDiscussionPost[] }, { groupId: string; page?: number; limit?: number }>({
      query: ({ groupId, page = 0, limit = 30 }) => ({
        url: `api/groupdiscussion/${page}/none/${limit}`,
        params: { group_id: groupId },
      }),
      providesTags: (result, error, { groupId }) => [{ type: 'GroupDiscussion', id: groupId }],
    }),

    /**
     * A group's discussion, a page at a time — the group page's Discussion
     * tab, which scrolls on through all of it. The server pages by offset
     * (how many to skip), so the next page starts after everything loaded so
     * far; a short page means there's no more. `q` searches titles and bodies
     * on the server. Shares the GroupDiscussion tag, so posting a thread
     * refetches every loaded page.
     */
    getGroupDiscussionFeed: builder.infiniteQuery<
      { entries: GroupDiscussionPost[] },
      { groupId: string; q?: string },
      number
    >({
      infiniteQueryOptions: {
        initialPageParam: 0,
        getNextPageParam: (lastPage, _all, lastOffset) =>
          (lastPage.entries?.length ?? 0) < DISCUSSION_PAGE ? undefined : lastOffset + lastPage.entries.length,
      },
      query: ({ queryArg, pageParam }) => ({
        url: `api/groupdiscussion/${pageParam}/none/${DISCUSSION_PAGE}`,
        params: { group_id: queryArg.groupId, ...(queryArg.q ? { q: queryArg.q } : {}) },
      }),
      providesTags: (result, error, { groupId }) => [{ type: 'GroupDiscussion', id: groupId }],
    }),

    /** A group's news, a page at a time, searchable — see getGroupDiscussionFeed. */
    getGroupNewsFeed: builder.infiniteQuery<{ entries: GroupNewsPost[] }, { groupId: string; q?: string }, number>({
      infiniteQueryOptions: {
        initialPageParam: 0,
        getNextPageParam: (lastPage, _all, lastOffset) =>
          (lastPage.entries?.length ?? 0) < DISCUSSION_PAGE ? undefined : lastOffset + lastPage.entries.length,
      },
      query: ({ queryArg, pageParam }) => ({
        url: `api/groupnews/${pageParam}/none/${DISCUSSION_PAGE}`,
        params: { group_id: queryArg.groupId, ...(queryArg.q ? { q: queryArg.q } : {}) },
      }),
      providesTags: (result, error, { groupId }) => [{ type: 'GroupNews', id: groupId }],
    }),

    /** A group's resources, a page at a time, searchable — see getGroupDiscussionFeed. */
    getGroupResourcesFeed: builder.infiniteQuery<{ entries: GroupResource[] }, { groupId: string; q?: string; category?: string }, number>({
      infiniteQueryOptions: {
        initialPageParam: 0,
        getNextPageParam: (lastPage, _all, lastOffset) =>
          (lastPage.entries?.length ?? 0) < DISCUSSION_PAGE ? undefined : lastOffset + lastPage.entries.length,
      },
      query: ({ queryArg, pageParam }) => ({
        url: `api/groupresource/${pageParam}/none/${DISCUSSION_PAGE}`,
        params: { group_id: queryArg.groupId, ...(queryArg.q ? { q: queryArg.q } : {}), ...(queryArg.category ? { category: queryArg.category } : {}) },
      }),
      providesTags: (result, error, { groupId }) => [{ type: 'GroupResources', id: groupId }],
    }),

    /** A group's events, a page at a time, searchable — pages by number with a total. */
    getGroupEventsFeed: builder.infiniteQuery<PaginatedResponse<Event>, { groupId: string; q?: string }, number>({
      infiniteQueryOptions: {
        initialPageParam: 0,
        getNextPageParam: (lastPage, allPages, lastPageNo) => {
          const loaded = allPages.reduce((n, p) => n + (p.entries?.length ?? 0), 0);
          return (lastPage.entries?.length ?? 0) > 0 && loaded < (lastPage.total ?? 0) ? lastPageNo + 1 : undefined;
        },
      },
      query: ({ queryArg, pageParam }) => ({
        url: 'api/event',
        params: { group_id: queryArg.groupId, page: pageParam, limit: DISCUSSION_PAGE, ...(queryArg.q ? { q: queryArg.q } : {}) },
      }),
      providesTags: ['Events'],
    }),

    /** A group's routes, best-voted first, a page at a time, searchable. */
    getGroupRoutesFeed: builder.infiniteQuery<{ entries: DrivingRoute[]; total: number }, { groupId: string; q?: string }, number>({
      infiniteQueryOptions: {
        initialPageParam: 0,
        getNextPageParam: (lastPage, allPages, lastPageNo) => {
          const loaded = allPages.reduce((n, p) => n + (p.entries?.length ?? 0), 0);
          return (lastPage.entries?.length ?? 0) > 0 && loaded < (lastPage.total ?? 0) ? lastPageNo + 1 : undefined;
        },
      },
      query: ({ queryArg, pageParam }) => ({
        url: 'api/routes',
        params: { group_id: queryArg.groupId, sort: 'votes', page: pageParam, limit: DISCUSSION_PAGE, ...(queryArg.q ? { q: queryArg.q } : {}) },
      }),
      providesTags: ['Route'],
    }),

    /**
     * A group's cars, a page at a time — the group page's Cars tab, which
     * scrolls on through all of them. Pages by number with a total, as
     * `api/post` does.
     */
    getGroupCarsFeed: builder.infiniteQuery<{ entries: GarageCar[]; total: number }, { groupId: string }, number>({
      infiniteQueryOptions: {
        initialPageParam: 0,
        getNextPageParam: (lastPage, allPages, lastPageNo) => {
          const loaded = allPages.reduce((n, p) => n + (p.entries?.length ?? 0), 0);
          return (lastPage.entries?.length ?? 0) > 0 && loaded < (lastPage.total ?? 0) ? lastPageNo + 1 : undefined;
        },
      },
      query: ({ queryArg, pageParam }) => ({
        url: `api/garage/group/${queryArg.groupId}`,
        params: { page: pageParam, limit: GROUP_CARS_PAGE },
      }),
      providesTags: (result, error, { groupId }) => [{ type: 'Cars', id: groupId }],
    }),

    /**
     * A group's posts, a page at a time, searchable. Unlike the group lists
     * above, `api/post` pages by page number and says how many there are in
     * all, so the next page is simply the one after while there are more.
     */
    getGroupPostsFeed: builder.infiniteQuery<PaginatedResponse<Post>, { groupId: string; q?: string }, number>({
      infiniteQueryOptions: {
        initialPageParam: 0,
        getNextPageParam: (lastPage, allPages, lastPageNo) => {
          const loaded = allPages.reduce((n, p) => n + (p.entries?.length ?? 0), 0);
          return (lastPage.entries?.length ?? 0) > 0 && loaded < (lastPage.total ?? 0) ? lastPageNo + 1 : undefined;
        },
      },
      query: ({ queryArg, pageParam }) => ({
        url: 'api/post',
        params: { group_id: queryArg.groupId, page: pageParam, limit: DISCUSSION_PAGE, ...(queryArg.q ? { search: queryArg.q } : {}) },
      }),
      providesTags: ['Post'],
    }),

    /**
     * A car model's discussion — the group kind, on a make + model's page and
     * open to anyone. Cached under carScopeKey so its mutations can refresh it.
     */
    getModelDiscussion: builder.query<{ entries: GroupDiscussionPost[] }, { make: string; model: string; page?: number; limit?: number }>({
      query: ({ make, model, page = 0, limit = 50 }) => ({
        url: `api/groupdiscussion/${page}/none/${limit}`,
        params: { make, model },
      }),
      providesTags: (result, error, { make, model }) => [{ type: 'GroupDiscussion', id: carScopeKey(make, model) }],
    }),

    /** In a group (`group_id`) or on a car model (`make` + `model`) — one or the other. */
    createGroupDiscussionPost: builder.mutation<void, { group_id?: string; make?: string; model?: string; title: string; body: string; url?: string; category?: string } & CrossPosts>({
      query: (body) => ({ url: 'api/groupdiscussion/create', method: 'POST', body }),
      invalidatesTags: (result, error, arg) => crossPostTags('GroupDiscussion', arg),
    }),

    /**
     * The same create, multipart — for a post with photos. The server reads
     * the fields off the form and the files under `gallery`; the ids ride
     * alongside only so the right list is invalidated.
     */
    createGroupDiscussionPostForm: builder.mutation<void, { group_id?: string; make?: string; model?: string; form: FormData } & CrossPosts>({
      query: ({ form }) => ({ url: 'api/groupdiscussion/create', method: 'POST', body: form, timeout: UPLOAD_TIMEOUT_MS }),
      invalidatesTags: (result, error, arg) => crossPostTags('GroupDiscussion', arg),
    }),

    /**
     * Author or group admin, enforced server-side. Multipart, from the same
     * form as the create (GroupCreateSheet): title, body, category, url, the
     * photos it keeps as `existing_gallery` and any new ones under `gallery`.
     * `group_id` rides alongside only for the caller's bookkeeping.
     */
    updateGroupDiscussionPost: builder.mutation<{ entry?: GroupDiscussionPost }, { internal_id: string; group_id: string; form: FormData }>({
      query: ({ form }) => ({ url: 'api/groupdiscussion/update', method: 'POST', body: form, timeout: UPLOAD_TIMEOUT_MS }),
      // Every list of them, not just its home's: a cross-posted one is in
      // others too (see crossPostTags), and an edit is rare enough to refetch for.
      invalidatesTags: ['GroupDiscussion'],
    }),

    deleteGroupDiscussionPost: builder.mutation<void, { internal_id: string; group_id: string }>({
      query: ({ internal_id }) => ({ url: 'api/groupdiscussion/delete', method: 'POST', body: { internal_id } }),
      // Every list of them, not just its home's: a cross-posted one is in
      // others too (see crossPostTags), and an edit is rare enough to refetch for.
      invalidatesTags: ['GroupDiscussion'],
    }),

    // Both endpoints toggle: voting the same way twice clears your vote, and
    // voting the other way switches it. `group_id` is only for invalidation.
    /**
     * Voting on group content.
     *
     * `'Group'` is invalidated alongside the section's own tag because the
     * home feed's group-activity row is tagged that way — without it a vote
     * cast from the feed left the count on screen unchanged.
     */
    upvoteGroupDiscussionPost: builder.mutation<GroupVoteResult, { internal_id: string; group_id: string }>({
      query: ({ internal_id }) => ({ url: 'api/groupdiscussion/upvote', method: 'POST', body: { internal_id } }),
      invalidatesTags: (r, e, { group_id }) => [{ type: 'GroupDiscussion', id: group_id }, 'Group'],
    }),

    downvoteGroupDiscussionPost: builder.mutation<GroupVoteResult, { internal_id: string; group_id: string }>({
      query: ({ internal_id }) => ({ url: 'api/groupdiscussion/downvote', method: 'POST', body: { internal_id } }),
      invalidatesTags: (r, e, { group_id }) => [{ type: 'GroupDiscussion', id: group_id }, 'Group'],
    }),

    upvoteGroupResource: builder.mutation<GroupVoteResult, { internal_id: string; group_id: string }>({
      query: ({ internal_id }) => ({ url: 'api/groupresource/upvote', method: 'POST', body: { internal_id } }),
      invalidatesTags: (r, e, { group_id }) => [{ type: 'GroupResources', id: group_id }, 'Group'],
    }),

    downvoteGroupResource: builder.mutation<GroupVoteResult, { internal_id: string; group_id: string }>({
      query: ({ internal_id }) => ({ url: 'api/groupresource/downvote', method: 'POST', body: { internal_id } }),
      invalidatesTags: (r, e, { group_id }) => [{ type: 'GroupResources', id: group_id }, 'Group'],
    }),

    upvoteGroupNews: builder.mutation<GroupVoteResult, { internal_id: string; group_id: string }>({
      query: ({ internal_id }) => ({ url: 'api/groupnews/upvote', method: 'POST', body: { internal_id } }),
      invalidatesTags: (r, e, { group_id }) => [{ type: 'GroupNews', id: group_id }, 'Group'],
    }),

    downvoteGroupNews: builder.mutation<GroupVoteResult, { internal_id: string; group_id: string }>({
      query: ({ internal_id }) => ({ url: 'api/groupnews/downvote', method: 'POST', body: { internal_id } }),
      invalidatesTags: (r, e, { group_id }) => [{ type: 'GroupNews', id: group_id }, 'Group'],
    }),

    // ── Group News ────────────────────────────────────────────────────────────

    getGroupNews: builder.query<{ entries: GroupNewsPost[] }, { groupId: string; page?: number; limit?: number }>({
      query: ({ groupId, page = 0, limit = 30 }) => ({
        url: `api/groupnews/${page}/none/${limit}`,
        params: { group_id: groupId },
      }),
      providesTags: (result, error, { groupId }) => [{ type: 'GroupNews', id: groupId }],
    }),

    // Admin-only server-side; the UI hides the entry point for everyone else.
    createGroupNewsPost: builder.mutation<void, { group_id: string; title: string; body: string; url?: string }>({
      query: (body) => ({ url: 'api/groupnews/create', method: 'POST', body }),
      invalidatesTags: (result, error, { group_id }) => [{ type: 'GroupNews', id: group_id }],
    }),
    /** Multipart, with the item's one picture under `file` — see groupNews' uploadSingle. */
    createGroupNewsPostForm: builder.mutation<void, { group_id: string; form: FormData }>({
      query: ({ form }) => ({ url: 'api/groupnews/create', method: 'POST', body: form, timeout: UPLOAD_TIMEOUT_MS }),
      invalidatesTags: (result, error, { group_id }) => [{ type: 'GroupNews', id: group_id }],
    }),

    // ── Group Resources ───────────────────────────────────────────────────────

    /** The resource categories a group has something filed under — the Resources tab's filter (horacio's getCategories). */
    getGroupResourceCategories: builder.query<{ categories: string[] }, string>({
      query: (groupId) => ({ url: 'api/groupresource/categories', params: { group_id: groupId } }),
      providesTags: (result, error, groupId) => [{ type: 'GroupResources', id: groupId }],
    }),

    getGroupResources: builder.query<{ entries: GroupResource[] }, { groupId: string; page?: number; limit?: number }>({
      query: ({ groupId, page = 0, limit = 30 }) => ({
        url: `api/groupresource/${page}/none/${limit}`,
        params: { group_id: groupId },
      }),
      providesTags: (result, error, { groupId }) => [{ type: 'GroupResources', id: groupId }],
    }),

    /** A car model's resources — see getModelDiscussion. */
    getModelResources: builder.query<{ entries: GroupResource[] }, { make: string; model: string; page?: number; limit?: number }>({
      query: ({ make, model, page = 0, limit = 50 }) => ({
        url: `api/groupresource/${page}/none/${limit}`,
        params: { make, model },
      }),
      providesTags: (result, error, { make, model }) => [{ type: 'GroupResources', id: carScopeKey(make, model) }],
    }),

    /** In a group (`group_id`) or on a car model (`make` + `model`) — one or the other. */
    createGroupResource: builder.mutation<void, { group_id?: string; make?: string; model?: string; title: string; body: string; url?: string; category?: string } & CrossPosts>({
      query: (body) => ({ url: 'api/groupresource/create', method: 'POST', body }),
      invalidatesTags: (result, error, arg) => crossPostTags('GroupResources', arg),
    }),
    /** Multipart, with photos under `gallery` — as the discussion's. */
    createGroupResourceForm: builder.mutation<void, { group_id?: string; make?: string; model?: string; form: FormData } & CrossPosts>({
      query: ({ form }) => ({ url: 'api/groupresource/create', method: 'POST', body: form, timeout: UPLOAD_TIMEOUT_MS }),
      invalidatesTags: (result, error, arg) => crossPostTags('GroupResources', arg),
    }),

    /**
     * The groups about a make, or a make + model — model groups first, then
     * make-wide ones. Public groups only.
     */
    getGroupsForCar: builder.query<{ entries: Group[] }, { make: string; model?: string }>({
      query: (params) => ({ url: 'api/group/for-car', params }),
      providesTags: ['Group'],
    }),

    // Same rules as the discussion one. An empty `url` clears the link.
    updateGroupResource: builder.mutation<{ entry?: GroupResource }, { internal_id: string; group_id: string; form: FormData }>({
      query: ({ form }) => ({ url: 'api/groupresource/update', method: 'POST', body: form, timeout: UPLOAD_TIMEOUT_MS }),
      // Every list of them, not just its home's: a cross-posted one is in
      // others too (see crossPostTags), and an edit is rare enough to refetch for.
      invalidatesTags: ['GroupResources'],
    }),

    deleteGroupResource: builder.mutation<void, { internal_id: string; group_id: string }>({
      query: ({ internal_id }) => ({ url: 'api/groupresource/delete', method: 'POST', body: { internal_id } }),
      // Every list of them, not just its home's: a cross-posted one is in
      // others too (see crossPostTags), and an edit is rare enough to refetch for.
      invalidatesTags: ['GroupResources'],
    }),

    // ── Articles ─────────────────────────────────────────────────────────────

    getArticles: builder.query<PaginatedResponse<Article>, { page?: number; limit?: number }>({
      query: ({ page = 0, limit = 12 } = {}) => ({
        url: 'api/article',
        params: { page, limit },
      }),
      providesTags: ['Articles'],
    }),

    getArticle: builder.query<Article, string>({
      query: (id) => `api/article/detail/${id}`,
      transformResponse: (response: any): Article => response?.entry ?? response,
      providesTags: (result, error, id) => [{ type: 'Articles', id }],
    }),

    getArticleBlocks: builder.query<{ blocks: any[] }, string>({
      query: (articleId) => `api/articleblock/byarticle/${articleId}`,
      providesTags: (result, error, id) => [{ type: 'ArticleBlocks', id }],
    }),

    // ── Notifications ─────────────────────────────────────────────────────────

    getNotifications: builder.query<{ notifications: Notification[]; total: number }, { limit?: number; offset?: number; unread_only?: boolean }>({
      query: (params = {}) => ({ url: 'api/notifications', params }),
      providesTags: ['Notifications'],
    }),

    getUnreadNotificationCount: builder.query<{ count: number }, void>({
      query: () => 'api/notifications/unread-count',
      providesTags: ['Notifications'],
    }),

    /**
     * The bell, the inbox and the marketplace counts in one answer — the poll
     * the chrome runs. It carries all three tags, so reading anything in any
     * of them refreshes it the way the three single counts used to refresh.
     */
    getBadges: builder.query<Badges, void>({
      query: () => 'api/notifications/badges',
      providesTags: ['Notifications', 'Message', 'MarketplaceUnread'],
    }),

    markNotificationRead: builder.mutation<void, string>({
      query: (id) => ({ url: `api/notifications/${id}/read`, method: 'PATCH' }),
      invalidatesTags: ['Notifications'],
    }),

    /** `keepPending` leaves requests still awaiting an answer unread — the list's "Archive all". */
    markAllNotificationsRead: builder.mutation<void, { keepPending?: boolean } | void>({
      query: (arg) => ({
        url: 'api/notifications/read-all',
        method: 'PATCH',
        params: arg?.keepPending ? { keep_pending: 1 } : undefined,
      }),
      invalidatesTags: ['Notifications'],
    }),

    archiveNotification: builder.mutation<void, string>({
      query: (id) => ({ url: `api/notifications/${id}/archive`, method: 'PATCH' }),
      invalidatesTags: ['Notifications'],
    }),

    archiveAllNotifications: builder.mutation<void, void>({
      query: () => ({ url: 'api/notifications/archive-all', method: 'PATCH' }),
      invalidatesTags: ['Notifications'],
    }),

    deleteNotification: builder.mutation<void, string>({
      query: (id) => ({ url: `api/notifications/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Notifications'],
    }),

    deleteAllNotifications: builder.mutation<void, void>({
      query: () => ({ url: 'api/notifications/delete-all', method: 'DELETE' }),
      invalidatesTags: ['Notifications'],
    }),

    /** The Archived tab's clear: every read notification, removed from the database. */
    deleteReadNotifications: builder.mutation<void, void>({
      query: () => ({ url: 'api/notifications/delete-read', method: 'DELETE' }),
      invalidatesTags: ['Notifications'],
    }),

    // ── Messages ─────────────────────────────────────────────────────────────

    getMessages: builder.query<PaginatedResponse<Message>, { page?: number; limit?: number }>({
      query: ({ page = 0, limit = 20 } = {}) => ({ url: 'api/message', params: { page, limit } }),
      providesTags: ['Message'],
    }),

    getMessageThread: builder.query<Message[], string>({
      query: (threadId) => `api/message/thread/${threadId}`,
      transformResponse: (response: any): Message[] =>
        Array.isArray(response) ? response : response?.entries ?? [],
      providesTags: (result, error, id) => [{ type: 'Message', id }],
    }),

    getUnreadMessageCount: builder.query<{ count: number }, void>({
      query: () => 'api/message/unread/count',
      providesTags: ['Message'],
    }),

    /**
     * JSON for a plain message, multipart when there's a photo. `POST
     * /api/message/create` takes both: up to four images on the `gallery`
     * field, and `body` may be empty when one is attached. A plain reply is
     * the common case and shouldn't pay for a form encoding — the caller
     * builds the FormData only when it has a file to put in it.
     */
    sendMessage: builder.mutation<Message, SendMessageArgs | FormData>({
      query: (data) => ({ url: 'api/message/create', method: 'POST', body: data }),
      invalidatesTags: ['Message'],
    }),

    markMessageRead: builder.mutation<void, string>({
      query: (id) => ({ url: `api/message/${id}/read`, method: 'PUT' }),
      invalidatesTags: ['Message'],
    }),

    deleteMessage: builder.mutation<void, string>({
      query: (id) => ({ url: `api/message/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Message'],
    }),

    deleteMessageThread: builder.mutation<void, string>({
      query: (threadId) => ({ url: `api/message/thread/${threadId}`, method: 'DELETE' }),
      invalidatesTags: ['Message'],
    }),

    searchMessageUsers: builder.query<User[], string>({
      query: (q) => ({ url: 'api/message/users/search', params: { q } }),
      transformResponse: (response: any): User[] =>
        Array.isArray(response) ? response : response?.entries ?? [],
    }),

    // ── Follow ────────────────────────────────────────────────────────────────

    getFollowStatus: builder.query<{ isFollowing: boolean }, string>({
      query: (username) => `api/protected/followstatus/${username}`,
      providesTags: (result, error, username) => [{ type: 'Following', id: username }],
    }),

    /**
     * Follow status for many people at once — one request for a whole list,
     * instead of one per row. Provides the same per-username tags a single
     * status query does, so following someone refreshes both.
     */
    getFollowStatuses: builder.query<{ statuses: Record<string, boolean> }, string[]>({
      query: (usernames) => ({
        url: 'api/follow/statuses',
        method: 'POST',
        body: { usernames },
      }),
      providesTags: (result, error, usernames) => [
        { type: 'Following' as const, id: 'LIST' },
        ...usernames.map((u) => ({ type: 'Following' as const, id: u })),
      ],
    }),

    followUser: builder.mutation<void, string>({
      query: (username) => ({ url: `api/follow/set-following`, method: 'POST', body: { username } }),
      invalidatesTags: (result, error, username) => [{ type: 'Following', id: username }, { type: 'Following', id: 'LIST' }],
    }),

    unfollowUser: builder.mutation<void, string>({
      query: (username) => ({ url: `api/follow/set-unfollowing`, method: 'POST', body: { username } }),
      invalidatesTags: (result, error, username) => [{ type: 'Following', id: username }, { type: 'Following', id: 'LIST' }],
    }),

    getUserFollowers: builder.query<{ entries: User[]; total: number }, { userId: string; index?: number; limit?: number }>({
      query: ({ userId, index = 0, limit = 50 }) => `api/follow/user/${userId}/followers/${index}/${limit}`,
      providesTags: [{ type: 'Following', id: 'LIST' }],
    }),

    getUserFollowing: builder.query<{ entries: User[]; total: number }, { userId: string; index?: number; limit?: number }>({
      query: ({ userId, index = 0, limit = 50 }) => `api/follow/user/${userId}/following/${index}/${limit}`,
      providesTags: [{ type: 'Following', id: 'LIST' }],
    }),

    // ── Tags ──────────────────────────────────────────────────────────────────

    getTagsByPost: builder.query<Tag[], string>({
      query: (postId) => `api/tags/post/${postId}`,
      providesTags: (result, error, id) => [{ type: 'Tags', id }],
    }),

    /**
     * Who and what you've tagged before.
     *
     * No longer suggestions — the tag picker is search-only now. These stay
     * because the edit forms (PostEditSheet, RouteSaveScreen) use them as an
     * id → label pool for the tags a post or route already carries, which the
     * tag records themselves don't name.
     */
    getPreviouslyTaggedUsers: builder.query<{ users: User[]; total: number }, number | void>({
      query: (limit = 12) => `api/tags/previously-tagged/users?limit=${limit ?? 12}`,
    }),

    getPreviouslyTaggedCars: builder.query<{ cars: GarageCar[]; total: number }, number | void>({
      query: (limit = 12) => `api/tags/previously-tagged/cars?limit=${limit ?? 12}`,
    }),

    getPreviouslyTaggedEvents: builder.query<{ events: Event[]; total: number }, number | void>({
      query: (limit = 12) => `api/tags/previously-tagged/events?limit=${limit ?? 12}`,
    }),

    // `entity_type` selects which collection the id is looked up in — posts by
    // default, or 'article' / 'route' / 'photospot'. The Tag records themselves
    // are generic, which is why a photo spot can reuse this untouched.
    syncPostTags: builder.mutation<void, {
      post_id: string;
      tagged_users: string[];
      tagged_cars: string[];
      tagged_events: string[];
      tagged_groups?: string[];
      /** Photo spots — the places a post was shot at. */
      tagged_photospots?: string[];
      entity_type?: 'post' | 'article' | 'route' | 'photospot';
    }>({
      query: (body) => ({ url: 'api/tags/sync', method: 'POST', body }),
      invalidatesTags: (result, error, { post_id }) => [{ type: 'Post', id: `tags-${post_id}` }],
    }),

    /** Photo spots this member has tagged before, most recent first — the spot picker's "Recent". */
    getPreviouslyTaggedPhotoSpots: builder.query<{ spots: { internal_id: string; title?: string }[]; total: number }, number | void>({
      query: (limit = 12) => `api/tags/previously-tagged/photospots?limit=${limit ?? 12}`,
      providesTags: ['Tags'],
    }),

    getPostTags: builder.query<{ tag_internal_id: string; tag_entry_type: string }[], string>({
      query: (postId) => `api/tags/post/${postId}`,
      transformResponse: (r: any) => (Array.isArray(r) ? r : r?.tags ?? []),
      providesTags: (result, error, postId) => [{ type: 'Post', id: `tags-${postId}` }],
    }),

    /**
     * Recent posts across every group the member belongs to.
     *
     * Feeds the home feed's group row. Tagged 'Group' so posting into a group
     * refreshes it — the author's own posts are filtered out server-side, but
     * anyone else's should turn up without a manual pull.
     */
    getGroupActivity: builder.query<{ entries: GroupActivityItem[] }, { limit?: number } | void>({
      query: (params) => ({ url: 'api/group/activity', params: params ?? {} }),
      providesTags: ['Group'],
    }),

    // ── Address lookup ────────────────────────────────────────────────────────

    /**
     * Predictions for a partly-typed address or venue.
     *
     * `session` groups a whole typing-then-picking interaction into one billable
     * Google session — the same token must go out with the `getPlaceDetails`
     * call that follows, or every keystroke is billed separately. `useAddressSearch`
     * owns that token; nothing else should call this directly.
     */
    searchPlaces: builder.query<{ predictions: PlacePrediction[] }, {
      q: string; session: string; lat?: number; lng?: number;
    }>({
      query: (params) => ({ url: 'api/places/search', params }),
    }),

    /** The coordinate behind a chosen prediction — a prediction has none. */
    getPlaceDetails: builder.query<{ place: PlaceDetail | null }, {
      place_id: string; session: string;
    }>({
      query: (params) => ({ url: 'api/places/details', params }),
    }),

    // ── Post places ───────────────────────────────────────────────────────────

    /** The places you've posted at, latest first — the composer's recents. */
    getRecentPostPlaces: builder.query<{ places: RecentPostPlace[] }, void>({
      query: () => 'api/post/places/recent',
      providesTags: ['Post'],
    }),

    /** Places inside a map's bounds that posts were made at, one per place. */
    getPostMapPlaces: builder.query<{ places: PostMapPlace[] }, PostMapParams>({
      query: (params) => ({ url: 'api/post/places/map', params }),
      providesTags: ['Post'],
    }),

    // ── Search ────────────────────────────────────────────────────────────────

    search: builder.query<any, string>({
      query: (q) => `api/search/${encodeURIComponent(q)}`,
    }),

    // ── User settings ─────────────────────────────────────────────────────────

    /**
     * The rows the notification table renders.
     *
     * Served rather than hardcoded, so adding a notification type is one entry
     * in horacio's helpers/notificationPrefs and both apps pick it up without
     * a release.
     */
    getNotificationTypes: builder.query<{ types: NotificationType[] }, void>({
      query: () => 'api/users/settings/notification-types',
    }),

    /** Per-type push/email preferences. Writes to the authenticated user. */
    updateNotificationSettings: builder.mutation<
      { success: boolean; notificationSettings: NotificationSettings },
      NotificationSettings
    >({
      query: (notificationSettings) => ({
        url: 'api/users/settings/update/notifications',
        method: 'POST',
        body: { notificationSettings: JSON.stringify(notificationSettings) },
      }),
      invalidatesTags: ['User', { type: 'MarketplaceFind', id: 'ALERTS' }],
    }),

    updateUserSetting: builder.mutation<{ success: boolean; message?: string }, { type: string; [key: string]: any }>({
      query: ({ type, ...body }) => ({
        url: `api/users/settings/update/${type}`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [{ type: 'User', id: 'ME' }],
    }),

    /**
     * Dismissals of the home feed's suggestion rows and feature banner.
     * Only the keys you send are written; the rest are left as they were.
     */
    updateFeedPreferences: builder.mutation<
      { success: boolean; feedPreferences: FeedPreferences },
      {
        hideSuggestedMembers?: HideMode;
        hideSuggestedCars?: HideMode;
        /** Adds one step to the dismissed set; the server never removes any. */
        dismissSetupPrompt?: SetupPrompt;
        /** The home feed's order. */
        sort?: FeedSort;
        /** Kinds of row switched on or off — merged key by key, never replaced. */
        content?: Partial<FeedContent>;
      }
    >({
      query: (body) => ({
        url: 'api/users/settings/update/feedPreferences',
        method: 'POST',
        body,
      }),
      // Applied locally before the request leaves. Dismissing a feed module is a
      // "make this go away" gesture, and waiting out a round trip plus a refetch
      // leaves the thing you just closed sitting there long enough to tap again.
      // The patch is undone if the write fails, so the row reappears rather than
      // lying about being hidden.
      async onQueryStarted(patch, { dispatch, queryFulfilled }) {
        const undo = dispatch(
          apiService.util.updateQueryData('getLoggedInUser', undefined, (draft) => {
            draft.feedPreferences = { ...draft.feedPreferences };
            for (const key of ['hideSuggestedMembers', 'hideSuggestedCars'] as const) {
              const mode = patch[key];
              if (mode === undefined) continue;
              draft.feedPreferences[key] = mode;
              // Mirrors the server's SUGGESTIONS_HIDE_DAYS so the optimistic
              // state and the confirmed one agree on when the row comes back.
              draft.feedPreferences[`${key}Until`] = mode === 'temporary'
                ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
                : null;
            }
            if (patch.dismissSetupPrompt) {
              const dismissed = new Set(draft.feedPreferences.dismissedSetupPrompts ?? []);
              dismissed.add(patch.dismissSetupPrompt);
              draft.feedPreferences.dismissedSetupPrompts = [...dismissed];
            }
            if (patch.sort) draft.feedPreferences.sort = patch.sort;
            if (patch.content) {
              draft.feedPreferences.content = { ...draft.feedPreferences.content, ...patch.content };
            }
          }),
        );
        try {
          await queryFulfilled;
        } catch {
          undo.undo();
        }
      },
      invalidatesTags: [{ type: 'User', id: 'ME' }],
    }),

    updateUserSettingImage: builder.mutation<User, { type: string; formData: FormData }>({
      query: ({ type, formData }) => ({
        url: `api/users/settings/update/${type}`,
        method: 'POST',
        body: formData,
      }),
      invalidatesTags: [{ type: 'User', id: 'ME' }],
    }),

    checkUsername: builder.mutation<{ msg: 'true' | 'false' }, { username: string }>({
      query: (body) => ({ url: 'api/users/checkUsername', method: 'POST', body }),
    }),

    checkEmail: builder.mutation<{ msg: 'true' | 'false' }, { email: string }>({
      query: (body) => ({ url: 'api/users/checkEmail', method: 'POST', body }),
    }),

    // Groups a car belongs to — both explicitly filed (car.group_id) and by its
    // owner's membership in a group whose make/model the car matches. The
    // second kind never writes to the car, so `car.group_id` alone undercounts.
    getCarGroups: builder.query<{ entries: Group[]; total: number }, string>({
      query: (carId) => `api/garage/${carId}/groups`,
      transformResponse: (response: any): { entries: Group[]; total: number } => {
        const entries = Array.isArray(response) ? response : response?.entries ?? [];
        return { entries, total: response?.total ?? entries.length };
      },
      providesTags: ['Group'],
    }),

    getGroupCars: builder.query<{ entries: GarageCar[] }, string>({
      query: (groupId) => `api/garage/group/${groupId}`,
      transformResponse: (response: any): { entries: GarageCar[] } => ({
        entries: Array.isArray(response) ? response : response?.entries ?? [],
      }),
      providesTags: (result, error, id) => [{ type: 'Cars', id }],
    }),

    /**
     * Ask the owner of a photo-less car to add some. Once per asker per car —
     * a repeat answers `already: true` and sends nothing.
     */
    requestCarPhotos: builder.mutation<{ success: boolean; already: boolean }, string>({
      query: (carId) => ({ url: `api/car/${encodeURIComponent(carId)}/request-photos`, method: 'POST' }),
    }),

    /**
     * Bookmark a car model, or un-bookmark it — a toggle. Applied to the
     * profile in the cache first, so the button and the menu's row change on
     * the tap; undone if the server refuses.
     */
    toggleModelBookmark: builder.mutation<
      { bookmarked: boolean; modelBookmarks: ModelBookmark[] },
      { make: string; model: string; model_handle: string; generation?: string | null; generation_handle?: string | null; standalone?: boolean }
    >({
      query: (body) => ({ url: 'api/users/model-bookmarks', method: 'POST', body }),
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        const patch = dispatch(apiService.util.updateQueryData('getLoggedInUser', undefined, (draft) => {
          const list = draft.modelBookmarks ?? [];
          const same = (b: ModelBookmark) => b.model_handle === arg.model_handle
            && b.make.toLowerCase() === arg.make.toLowerCase()
            && (b.generation_handle || null) === (arg.generation_handle || null);
          draft.modelBookmarks = list.some(same) ? list.filter((b) => !same(b)) : [arg, ...list];
        }));
        try {
          const { data } = await queryFulfilled;
          dispatch(apiService.util.updateQueryData('getLoggedInUser', undefined, (draft) => {
            draft.modelBookmarks = data.modelBookmarks;
          }));
        } catch {
          patch.undo();
        }
      },
    }),

    /**
     * Bookmark a car make, or un-bookmark it — like the model bookmarks: the
     * cached profile's list is changed on the tap, then replaced by the
     * server's, and undone if it refuses.
     */
    toggleMakeBookmark: builder.mutation<{ bookmarked: boolean; makeBookmarks: MakeBookmark[] }, { make: string }>({
      query: (body) => ({ url: 'api/users/make-bookmarks', method: 'POST', body }),
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        const same = (b: MakeBookmark) => b.make.toLowerCase() === arg.make.toLowerCase();
        const patch = dispatch(apiService.util.updateQueryData('getLoggedInUser', undefined, (draft) => {
          const list = draft.makeBookmarks ?? [];
          draft.makeBookmarks = list.some(same)
            ? list.filter((b) => !same(b))
            : [{ make: arg.make, make_handle: arg.make.toLowerCase().replace(/[^a-z0-9]+/g, '-') }, ...list];
        }));
        try {
          const { data } = await queryFulfilled;
          dispatch(apiService.util.updateQueryData('getLoggedInUser', undefined, (draft) => {
            draft.makeBookmarks = data.makeBookmarks;
          }));
        } catch {
          patch.undo();
        }
      },
    }),

    /**
     * Bookmark a post, or un-bookmark it — a toggle, like the model bookmarks.
     * Applied to the profile's list in the cache first, so the icon fills on
     * the tap; undone if the server refuses. The menu's list refetches.
     */
    togglePostBookmark: builder.mutation<
      { bookmarked: boolean; bookmark_count: number; postBookmarks: string[] },
      { post_id: string }
    >({
      query: (body) => ({ url: 'api/users/post-bookmarks', method: 'POST', body }),
      invalidatesTags: ['PostBookmarks'],
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        const patch = dispatch(apiService.util.updateQueryData('getLoggedInUser', undefined, (draft) => {
          const list = draft.postBookmarks ?? [];
          draft.postBookmarks = list.includes(arg.post_id)
            ? list.filter((id) => id !== arg.post_id)
            : [arg.post_id, ...list];
        }));
        try {
          const { data } = await queryFulfilled;
          dispatch(apiService.util.updateQueryData('getLoggedInUser', undefined, (draft) => {
            draft.postBookmarks = data.postBookmarks;
          }));
        } catch {
          patch.undo();
        }
      },
    }),

    /** The society's YouTube channel, newest first — the ORS Videos screen. See horacio's helpers/youtubeFeed. */
    getChannelVideos: builder.query<{ channel_id: string; entries: ChannelVideo[] }, void>({
      query: () => 'api/videos',
      // The server caches for fifteen minutes; asking more often gets the same list.
      keepUnusedDataFor: 900,
    }),

    /**
     * Bookmark a group post (a discussion, news or resource), or un-bookmark
     * it — togglePostBookmark's twin: the profile's list changes in the cache
     * first, so the icon fills on the tap; undone if the server refuses.
     */
    toggleGroupPostBookmark: builder.mutation<
      { bookmarked: boolean; groupPostBookmarks: string[] },
      { kind: GroupActivityItem['kind']; item_id: string }
    >({
      query: (body) => ({ url: 'api/users/group-post-bookmarks', method: 'POST', body }),
      invalidatesTags: ['GroupPostBookmarks'],
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        const patch = dispatch(apiService.util.updateQueryData('getLoggedInUser', undefined, (draft) => {
          const list = draft.groupPostBookmarks ?? [];
          draft.groupPostBookmarks = list.includes(arg.item_id)
            ? list.filter((id) => id !== arg.item_id)
            : [arg.item_id, ...list];
        }));
        try {
          const { data } = await queryFulfilled;
          dispatch(apiService.util.updateQueryData('getLoggedInUser', undefined, (draft) => {
            draft.groupPostBookmarks = data.groupPostBookmarks;
          }));
        } catch {
          patch.undo();
        }
      },
    }),

    /** The group posts you've bookmarked, newest bookmark first — Bookmarks › Groups. */
    getGroupPostBookmarks: builder.query<{ entries: GroupActivityItem[] }, void>({
      query: () => 'api/users/group-post-bookmarks',
      providesTags: ['GroupPostBookmarks'],
    }),

    /** The posts you've bookmarked, newest bookmark first — the menu's Bookmarks › Posts. */
    getPostBookmarks: builder.query<{ entries: Post[] }, void>({
      query: () => 'api/users/post-bookmarks',
      providesTags: ['PostBookmarks'],
    }),

    /**
     * Bookmark another member's car, or un-bookmark it — a toggle, like the
     * post bookmarks: applied to the profile's list in the cache first, so the
     * icon fills on the tap; undone if the server refuses.
     */
    /** Bookmark or un-bookmark an event — horacio's toggleEventBookmark. Fills at once, settles to the answer. */
    toggleEventBookmark: builder.mutation<
      { bookmarked: boolean; eventBookmarks: string[] },
      { event_id: string }
    >({
      query: (body) => ({ url: 'api/users/event-bookmarks', method: 'POST', body }),
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        const patch = dispatch(apiService.util.updateQueryData('getLoggedInUser', undefined, (draft: any) => {
          const list: string[] = draft.eventBookmarks ?? [];
          draft.eventBookmarks = list.includes(arg.event_id)
            ? list.filter((id) => id !== arg.event_id)
            : [arg.event_id, ...list];
        }));
        try {
          const { data } = await queryFulfilled;
          dispatch(apiService.util.updateQueryData('getLoggedInUser', undefined, (draft: any) => {
            draft.eventBookmarks = data.eventBookmarks;
          }));
        } catch {
          patch.undo();
        }
      },
    }),
    toggleCarBookmark: builder.mutation<
      { bookmarked: boolean; carBookmarks: string[] },
      { car_id: string }
    >({
      query: (body) => ({ url: 'api/users/car-bookmarks', method: 'POST', body }),
      invalidatesTags: ['CarBookmarks'],
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        const patch = dispatch(apiService.util.updateQueryData('getLoggedInUser', undefined, (draft) => {
          const list = draft.carBookmarks ?? [];
          draft.carBookmarks = list.includes(arg.car_id)
            ? list.filter((id) => id !== arg.car_id)
            : [arg.car_id, ...list];
        }));
        try {
          const { data } = await queryFulfilled;
          dispatch(apiService.util.updateQueryData('getLoggedInUser', undefined, (draft) => {
            draft.carBookmarks = data.carBookmarks;
          }));
        } catch {
          patch.undo();
        }
      },
    }),

    /** The cars you've bookmarked, newest bookmark first — the bookmarks panel's Cars. */
    getCarBookmarks: builder.query<{ entries: GarageCar[] }, void>({
      query: () => 'api/users/car-bookmarks',
      providesTags: ['CarBookmarks'],
    }),

    /** The same ask, of a member with no profile photo. Once per asker per member. */
    requestProfilePhoto: builder.mutation<{ success: boolean; already: boolean }, string>({
      query: (userId) => ({ url: `api/users/request-photo/${encodeURIComponent(userId)}`, method: 'POST' }),
    }),

    updateCarGroup: builder.mutation<void, { carId: string; groupId: string | null }>({
      query: ({ carId, groupId }) => {
        const fd = new FormData();
        fd.append('internal_id', carId);
        fd.append('group_id', groupId ?? '');
        return { url: 'api/car/update', method: 'POST', body: fd };
      },
      invalidatesTags: ['GarageCar', 'Cars'],
    }),

    deleteAccount: builder.mutation<void, void>({
      query: () => ({ url: 'api/users/account', method: 'DELETE' }),
    }),

    registerDeviceToken: builder.mutation<void, { token: string; platform: string }>({
      query: (body) => ({ url: 'api/users/device-token', method: 'POST', body }),
    }),

    // ── Stories ─────────────────────────────────────────────────────────────

    getStoriesFeed: builder.query<{ stories: Post[] }, void>({
      query: () => 'api/stories/feed',
      providesTags: ['Stories'],
    }),

    markStoriesSeen: builder.mutation<{ ok: boolean }, { story_ids: string[] }>({
      query: (body) => ({ url: 'api/stories/mark-seen', method: 'POST', body }),
      invalidatesTags: ['Stories'],
    }),

    // ── Site Settings ────────────────────────────────────────────────────────

    getSiteSettings: builder.query<{
      featured_cars?: GarageCar[];
      featured_users?: User[];
    }, void>({
      query: () => 'api/site-settings',
      providesTags: ['SiteSettings'],
    }),

    /**
     * Admin: the featured rows on the Members and Cars screens. Each saves its
     * whole list — array order is display order — so adding, removing and
     * reordering are all this one call.
     */
    updateFeaturedUsers: builder.mutation<{ success: boolean; featured_users: string[] }, string[]>({
      query: (user_ids) => ({ url: 'api/site-settings/featured-users', method: 'POST', body: { user_ids } }),
      invalidatesTags: ['SiteSettings'],
    }),

    updateFeaturedCars: builder.mutation<{ success: boolean; featured_cars: string[] }, string[]>({
      query: (car_ids) => ({ url: 'api/site-settings/featured-cars', method: 'POST', body: { car_ids } }),
      invalidatesTags: ['SiteSettings'],
    }),

    // ── Podcasts ─────────────────────────────────────────────────────────────

    getPodcasts: builder.query<import('../types/api').Podcast[], void>({
      query: () => 'api/podcasts',
      providesTags: ['Podcasts'],
    }),

    getPodcast: builder.query<{ podcast: import('../types/api').Podcast; episodes: import('../types/api').PodcastEpisode[] }, string>({
      query: (id) => `api/podcasts/${id}`,
      providesTags: (result, error, id) => [{ type: 'Podcasts' as const, id }],
    }),

    // ── Lists ─────────────────────────────────────────────────────────────────
    //
    // Every path goes through LIST_API, defined above `createApi`, because
    // the mount point is the one thing about this feature that has moved
    // between the three repos — see the constant.

    /**
     * A member's lists, or one car's.
     *
     * `car_id` is three-valued and the difference matters: left out, the server
     * answers with every list the member has; `'none'` is only the ones not
     * attached to a car, which is what a profile shows; a car's id is that
     * car's lists, which is what its page shows. A profile asking without it
     * would repeat "5 mods I want to do next year" beside "Top 5 designers".
     *
     * Open to anyone — reading a list is not the Pro part, making one is. The
     * read is optionally authenticated (baseQuery sends the token whenever
     * there is one), which is how an author gets their own private and draft
     * lists back; each carries `private` and `status` so they can be badged.
     * Zero-based `page`, and `limit` tops out at 50 server-side.
     *
     * `car_id=<id>` only returns lists written by that car's *current* owner
     * or co-owner — a list stays with its author when a car changes hands.
     */
    getLists: builder.query<
      PaginatedResponse<import('../types/api').List>,
      { user_id?: string; car_id?: string; page?: number; limit?: number; search?: string }
    >({
      query: (params = {}) => ({ url: LIST_API, params }),
      providesTags: ['List'],
    }),

    getList: builder.query<import('../types/api').List, string>({
      query: (id) => `${LIST_API}/single/${id}`,
      providesTags: (result, error, id) => [{ type: 'List' as const, id }],
    }),

    /**
     * Pro only: a basic member is refused with 403 `pro_required`, the same
     * shape a diecast listing's refusal takes. `car_id` in the form attaches
     * the list to one of the member's own garage cars (403 `car_not_owned`
     * otherwise). Pro has a ceiling too — 50 lists, 403 `list_limit_reached` —
     * which is about document size, not membership, so it's an alert and not
     * an upsell.
     */
    createList: builder.mutation<{ _id: string; entry: import('../types/api').List }, FormData>({
      query: (formData) => ({ url: `${LIST_API}/create`, method: 'POST', body: formData }),
      invalidatesTags: ['List'],
    }),

    /** Not Pro-gated — a lapsed Pro keeps the lists they made and can still tend them. */
    updateList: builder.mutation<import('../types/api').List, FormData>({
      query: (formData) => ({ url: `${LIST_API}/update`, method: 'POST', body: formData }),
      invalidatesTags: ['List'],
    }),

    deleteList: builder.mutation<{ success: boolean }, { internal_id: string }>({
      query: (body) => ({ url: `${LIST_API}/delete`, method: 'POST', body }),
      invalidatesTags: ['List'],
    }),

    /**
     * `link` is normalised server-side (a bare domain gets `https://`) and
     * refused with 400 `invalid_link` when it can't be; `link_label` is cut to
     * 30 characters. A full list — 50 items — is 403 `list_item_limit_reached`.
     */
    createListItem: builder.mutation<{ item: import('../types/api').ListItem; list_id: string }, FormData>({
      query: (formData) => ({ url: `${LIST_API}/items/create`, method: 'POST', body: formData }),
      invalidatesTags: ['List'],
    }),

    /**
     * Edits one item in place. The photo follows the app-wide gallery protocol:
     * a new file is appended, and `modifyImage:remove:0` names the one it
     * replaces — without it the old photo stays first and keeps being shown.
     * `link` left out is left alone; sent empty, it clears the link and its label.
     */
    updateListItem: builder.mutation<{ item: import('../types/api').ListItem; list_id: string }, FormData>({
      query: (formData) => ({ url: `${LIST_API}/items/update`, method: 'POST', body: formData }),
      invalidatesTags: ['List'],
    }),

    deleteListItem: builder.mutation<{ success: boolean }, { list_id: string; item_internal_id: string }>({
      query: (body) => ({ url: `${LIST_API}/items/delete`, method: 'POST', body }),
      invalidatesTags: ['List'],
    }),

    reorderListItems: builder.mutation<{ success: boolean }, { list_id: string; item_order: string[] }>({
      query: (body) => ({ url: `${LIST_API}/items/reorder`, method: 'POST', body }),
      invalidatesTags: ['List'],
    }),

    // ── Reports ─────────────────────────────────────────────────────────────

    createReport: builder.mutation<void, { content_type: ReportableType; content_id: string; reason?: string }>({
      query: (body) => ({ url: 'api/reports/create', method: 'POST', body }),
      invalidatesTags: ['FlaggedContent', 'Post', 'Cars', 'Comment'],
    }),

    /** "Submit bugs & feature requests", from the menu — emailed to the team. */
    sendFeedback: builder.mutation<{ ok: boolean }, { message: string; app?: string; version?: string; platform?: string }>({
      query: (body) => ({ url: 'api/reports/feedback', method: 'POST', body }),
    }),

    getFlaggedContent: builder.query<{ posts: any[]; cars: any[]; comments: any[]; users: any[] }, void>({
      query: () => 'api/reports/flagged',
      // Backend returns a flat { entries } list where each item is tagged with
      // _content_type; group it into the shape the dashboard expects.
      transformResponse: (r: any): { posts: any[]; cars: any[]; comments: any[]; users: any[] } => {
        const entries: any[] = Array.isArray(r?.entries) ? r.entries : (Array.isArray(r) ? r : []);
        const byType = (t: string) => entries.filter((e) => e?._content_type === t);
        return {
          posts: byType('post'),
          cars: byType('garagecar'),
          comments: byType('comment'),
          users: byType('user'),
        };
      },
      providesTags: ['FlaggedContent'],
    }),

    removeContent: builder.mutation<void, { content_type: 'post' | 'car' | 'comment' | 'user'; content_id: string }>({
      query: (body) => ({ url: 'api/reports/remove', method: 'POST', body }),
      invalidatesTags: ['FlaggedContent', 'Post', 'Cars', 'Comment'],
    }),

    restoreContent: builder.mutation<void, { content_type: 'post' | 'car' | 'comment' | 'user'; content_id: string }>({
      query: (body) => ({ url: 'api/reports/restore', method: 'POST', body }),
      invalidatesTags: ['FlaggedContent', 'Post', 'Cars', 'Comment'],
    }),

    // ── Block ─────────────────────────────────────────────────────────────────

    blockUser: builder.mutation<void, { blocked_id: string }>({
      query: (body) => ({ url: 'api/block/block', method: 'POST', body }),
      invalidatesTags: ['Block'],
    }),

    unblockUser: builder.mutation<void, { blocked_id: string }>({
      query: (body) => ({ url: 'api/block/unblock', method: 'POST', body }),
      invalidatesTags: ['Block'],
    }),

    getBlockedUsers: builder.query<{ entries: User[] }, void>({
      query: () => 'api/block/blocked-users',
      providesTags: ['Block'],
    }),

    // ── Marketplace (listings) ────────────────────────────────────────────────
    /**
     * The marketplace's own collection — see horacio's models/Listing.js.
     *
     * Deliberately uncached on the server, because nearly every answer depends
     * on who is asking: which listings fit a car in *your* garage, how far they
     * are from *your* zip, which of *your* groups they were posted into.
     *
     * Tagged as a list plus one tag per listing, so a price drop or a sold
     * toggle refetches the browse without every screen having to know about it.
     */
    getListings: builder.query<ListingBrowseResponse, ListingBrowseParams | void>({
      query: (params) => ({
        url: 'api/marketplace',
        params: { page: 0, limit: 12, ...(params ?? {}) },
      }),
      providesTags: (result) => [
        { type: 'Listing' as const, id: 'LIST' },
        ...(result?.entries ?? []).map((e) => ({ type: 'Listing' as const, id: e.internal_id })),
      ],
    }),

    /**
     * The filter vocabulary. Fetched rather than hardcoded so the app's
     * categories and condition labels can't drift from the collection's.
     * Never changes between deploys, so it's asked for once and cached.
     */
    getListingMeta: builder.query<ListingMeta, void>({
      query: () => 'api/marketplace/meta',
    }),

    getListing: builder.query<ListingDetailResponse, string>({
      query: (id) => `api/marketplace/${id}`,
      providesTags: (result, error, id) => [{ type: 'Listing', id }],
    }),

    /** The seller's own — active listings, want ads and what's sold. */
    getMyListings: builder.query<MyListingsResponse, void>({
      query: () => 'api/marketplace/mine',
      providesTags: [{ type: 'Listing', id: 'MINE' }],
    }),

    // Multipart, like posts: the photos come up with the form, under `gallery`.
    createListing: builder.mutation<{ _id: string; entry: Listing }, FormData>({
      query: (body) => ({ url: 'api/marketplace/create', method: 'POST', body }),
      invalidatesTags: [{ type: 'Listing', id: 'LIST' }, { type: 'Listing', id: 'MINE' }, 'UserEntries'],
    }),

    /** Partial-safe on the server: a field the form didn't send keeps its value. */
    updateListing: builder.mutation<{ success: string; entry: Listing }, FormData>({
      query: (body) => ({ url: 'api/marketplace/update', method: 'POST', body }),
      // The id isn't readable off a FormData, so the whole list goes — an edit
      // is rare enough that refetching the page you're on is the cheap answer.
      invalidatesTags: [{ type: 'Listing', id: 'LIST' }, { type: 'Listing', id: 'MINE' }],
    }),

    deleteListing: builder.mutation<{ success: boolean }, { internal_id: string }>({
      query: (body) => ({ url: 'api/marketplace/delete', method: 'POST', body }),
      invalidatesTags: (result, error, { internal_id }) => [
        { type: 'Listing', id: internal_id },
        { type: 'Listing', id: 'LIST' },
        { type: 'Listing', id: 'MINE' },
      ],
    }),

    /**
     * Mark sold, or put it back up. A toggle when `sold` is left out, which is
     * what the button wants; passed explicitly when the caller knows the way.
     */
    markListingSold: builder.mutation<
      { success: boolean; internal_id: string; sold: boolean; sold_at: string | null },
      { id: string; sold?: boolean }
    >({
      query: ({ id, ...body }) => ({ url: `api/marketplace/${id}/sold`, method: 'POST', body }),
      invalidatesTags: (result, error, { id }) => [
        { type: 'Listing', id },
        { type: 'Listing', id: 'LIST' },
        { type: 'Listing', id: 'MINE' },
      ],
    }),


    // ── Marketplace (conversations) ───────────────────────────────────────────
    /**
     * A marketplace conversation is not an inbox message.
     *
     * Everything below talks to /api/marketplace/messages, which is its own
     * collection with its own unread counters — so none of it invalidates
     * 'Message' and none of it moves the inbox badge. That containment is the
     * point of the split on the server, and it only holds if the client keeps
     * the two apart too.
     *
     * The tag shape: the threads list provides `MarketplaceThread/LIST`, each
     * open conversation provides `MarketplaceThread/<id>`, and the badge
     * provides 'MarketplaceUnread'. A reply therefore refreshes the one
     * conversation, the list that previews it, and the count — and nothing else.
     */
    getMarketplaceThreads: builder.query<
      { total: number; page: number; limit: number; entries: MarketplaceThread[] },
      {
        /** 'as_seller' is "people asking about my things"; 'as_buyer' the reverse. */
        role?: MarketplaceRoleFilter;
        /** One listing's conversations — "who's interested in this?" */
        listing_id?: string;
        page?: number;
        limit?: number;
        include_archived?: boolean;
      } | void
    >({
      query: (params) => ({
        url: 'api/marketplace/messages/threads',
        params: { page: 0, limit: 20, ...(params ?? {}) },
      }),
      providesTags: (result) => [
        { type: 'MarketplaceThread' as const, id: 'LIST' },
        ...(result?.entries ?? []).map((t) => ({
          type: 'MarketplaceThread' as const, id: t.internal_id,
        })),
      ],
    }),

    /**
     * One conversation's messages, oldest→newest within a page.
     *
     * Page 0 is the *newest* page, so paging back walks up the history.
     *
     * Fetching this marks the viewer's messages read server-side, which no
     * `providesTags` can express — a query can't invalidate. Hence the manual
     * invalidation once it lands: the badge and the list both changed as a
     * result of reading, and neither would know. It can't loop, because the
     * tags it clears are not the one this query provides.
     */
    getMarketplaceThread: builder.query<
      MarketplaceThreadPage,
      { threadId: string; page?: number; limit?: number }
    >({
      query: ({ threadId, page = 0, limit = 30 }) => ({
        url: `api/marketplace/messages/threads/${threadId}`,
        params: { page, limit },
      }),
      providesTags: (result, error, { threadId }) => [
        { type: 'MarketplaceThread', id: threadId },
      ],
      async onQueryStarted(arg, { dispatch, getState, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          /**
           * Only when this read actually cleared something — an open thread
           * polls every few seconds, and invalidating on each poll would
           * refetch the list and the badge forever for nothing.
           *
           * The messages are the tell, not `thread.unread_count`: the server
           * marks them read *after* it has selected the page but *before* it
           * builds the thread view, so the count always comes back zero while
           * the entries still carry the state they were in when we asked.
           */
          const myId = (getState() as { auth?: { userInfo?: { user_id?: string } } })
            .auth?.userInfo?.user_id;
          const cleared = data.entries.some((m) => !m.read && m.sender_id !== myId);
          if (!cleared) return;
          dispatch(apiService.util.invalidateTags([
            'MarketplaceUnread',
            { type: 'MarketplaceThread', id: 'LIST' },
          ]));
        } catch {
          // A failed read leaves the count as it was, which is correct.
        }
      },
    }),

    /**
     * Start (or reopen) the conversation about a listing, with its first
     * message. The caller is always the buyer; the server returns the existing
     * thread when there is one, so "get in touch" is safe to press twice.
     *
     * Takes FormData when a photo is coming with it — one file on the `gallery`
     * field, the same part name the rest of the app uses — and a plain object
     * otherwise, which is the normal case.
     */
    startMarketplaceThread: builder.mutation<
      { created: boolean; thread: MarketplaceThread; entry: MarketplaceMessage },
      { listing_id: string; body: string } | FormData
    >({
      query: (body) => ({ url: 'api/marketplace/messages/threads', method: 'POST', body }),
      invalidatesTags: [
        { type: 'MarketplaceThread', id: 'LIST' },
        'MarketplaceUnread',
      ],
    }),

    /** Reply. `data` is FormData when a photo is attached, a plain body if not. */
    sendMarketplaceMessage: builder.mutation<
      { entry: MarketplaceMessage; thread: MarketplaceThread },
      { threadId: string; data: { body: string } | FormData }
    >({
      query: ({ threadId, data }) => ({
        url: `api/marketplace/messages/threads/${threadId}/messages`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (result, error, { threadId }) => [
        { type: 'MarketplaceThread', id: threadId },
        { type: 'MarketplaceThread', id: 'LIST' },
        // Sending doesn't change *my* count, but the thread's preview and order
        // change for both of us, and the badge is cheap to re-ask for.
        'MarketplaceUnread',
      ],
    }),

    /** Mark read without fetching the messages — for a list row you've opened. */
    markMarketplaceThreadRead: builder.mutation<
      { success: boolean; thread_id: string; unread_count: number },
      string
    >({
      query: (threadId) => ({
        url: `api/marketplace/messages/threads/${threadId}/read`,
        method: 'POST',
      }),
      invalidatesTags: (result, error, threadId) => [
        { type: 'MarketplaceThread', id: threadId },
        { type: 'MarketplaceThread', id: 'LIST' },
        'MarketplaceUnread',
      ],
    }),

    /**
     * Leave the conversation. Archive for the caller only — the other side
     * keeps their copy, and the next message brings this one back.
     */
    leaveMarketplaceThread: builder.mutation<{ success: boolean; thread_id: string }, string>({
      query: (threadId) => ({
        url: `api/marketplace/messages/threads/${threadId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (result, error, threadId) => [
        { type: 'MarketplaceThread', id: threadId },
        { type: 'MarketplaceThread', id: 'LIST' },
        'MarketplaceUnread',
      ],
    }),

    /**
     * The marketplace badge, with a per-listing breakdown.
     *
     * Polled by its callers at CONFIG.NOTIFICATION_POLL_INTERVAL, the way the
     * bell polls its own count. `by_listing` is what lets a seller's row say
     * how many people are waiting on that one listing without a call per row.
     */
    getMarketplaceUnreadCount: builder.query<MarketplaceUnreadCount, void>({
      query: () => 'api/marketplace/messages/unread/count',
      providesTags: ['MarketplaceUnread'],
    }),

    // ── Custom alerts ───────────────────────────────────────────────────────

    /**
     * This member's standing rules, with where they stand against the cap.
     *
     * `counts` rides along with the list rather than being a second request:
     * the one screen that shows the rules is the same screen that has to know
     * whether another one may be added, and the list's own count is the
     * authority even on a server whose `/api/users/usage` hasn't grown an
     * `alerts` key yet.
     */
    getAlerts: builder.query<AlertsResponse, void>({
      query: () => 'api/alerts',
      providesTags: (result) => [
        { type: 'Alert' as const, id: 'LIST' },
        ...(result?.entries ?? []).map((a) => ({ type: 'Alert' as const, id: a.internal_id })),
      ],
    }),

    /**
     * The rule-builder vocabulary — every event, which filters each takes, and
     * the option lists behind those filters.
     *
     * Fetched rather than hardcoded for the same reason the marketplace's meta
     * is: the categories and condition labels an alert matches on are the
     * collection's, and a second copy in the app drifts. Never changes between
     * deploys, so it's asked for once and cached.
     */
    getAlertMeta: builder.query<AlertMeta, void>({
      query: () => 'api/alerts/meta',
      keepUnusedDataFor: 3600,
    }),

    /**
     * Refused with 403 `alert_limit_reached` over the cap — the same shape the
     * marketplace's `listing_limit_reached` uses, and handled the same way.
     */
    createAlert: builder.mutation<AlertWriteResponse, AlertInput>({
      query: (body) => ({ url: 'api/alerts', method: 'POST', body }),
      invalidatesTags: [{ type: 'Alert', id: 'LIST' }, 'User'],
    }),

    updateAlert: builder.mutation<AlertWriteResponse, { id: string } & Partial<AlertInput>>({
      query: ({ id, ...body }) => ({ url: `api/alerts/${id}`, method: 'PUT', body }),
      invalidatesTags: (result, error, { id }) => [
        { type: 'Alert', id },
        { type: 'Alert', id: 'LIST' },
      ],
    }),

    /**
     * On or off without deleting it — the switch on each row.
     *
     * A toggle when `enabled` is left out, which is what the switch wants;
     * passed explicitly when the caller already knows the way, exactly as
     * `markListingSold` works.
     */
    toggleAlert: builder.mutation<
      { success: boolean; entry: Alert },
      { id: string; enabled?: boolean }
    >({
      query: ({ id, ...body }) => ({ url: `api/alerts/${id}/toggle`, method: 'POST', body }),
      invalidatesTags: (result, error, { id }) => [
        { type: 'Alert', id },
        { type: 'Alert', id: 'LIST' },
      ],
    }),

    deleteAlert: builder.mutation<{ success: boolean; counts?: AlertCounts }, string>({
      query: (id) => ({ url: `api/alerts/${id}`, method: 'DELETE' }),
      // 'User' as well: deleting frees a slot, and the dashboard's usage bar
      // is what tells the member they have one again.
      invalidatesTags: (result, error, id) => [
        { type: 'Alert', id },
        { type: 'Alert', id: 'LIST' },
        'User',
      ],
    }),

    // ── Pro home ────────────────────────────────────────────────────────────

    /**
     * The PRO tab's Home (Pro members only): the Pro-only group, if this
     * server has one (null until it does), and the latest posts and garage
     * cars from Pro members — shaped as `api/post` and `api/garage` entries.
     * On the post and car tags, so a new post or car (or an edit) refreshes it.
     */
    /** Find Pro Members' search: Pro members matching `q` (2+ characters), each with whether you follow them. */
    searchProMembers: builder.query<{ members: (User & { following?: boolean })[] }, string>({
      query: (q) => ({ url: 'api/pro/members/search', params: { q } }),
    }),

    getProHome: builder.query<ProHome, void>({
      query: () => 'api/pro/home',
      // Kept for a while unwatched — leaving the PRO tab and coming back shouldn't start over.
      keepUnusedDataFor: 30 * 60,
      providesTags: ['Post', 'GarageCar', 'Cars', 'Group'],
    }),
    /** Every Pro member's public post, newest first, a page at a time — Home's "Pro Member Updates" View all. */
    getProPosts: builder.query<PaginatedResponse<Post>, { page?: number; limit?: number }>({
      query: ({ page = 0, limit = 12 }) => ({ url: 'api/pro/posts', params: { page, limit } }),
      providesTags: ['Post'],
    }),
    /** Every Pro member's public garage car, newest first, a page at a time — Home's "Pro Member Cars" View all. */
    getProCars: builder.query<PaginatedResponse<GarageCar>, { page?: number; limit?: number }>({
      query: ({ page = 0, limit = 12 }) => ({ url: 'api/pro/cars', params: { page, limit } }),
      providesTags: ['GarageCar', 'Cars'],
    }),

    // ── Marketplace finds ───────────────────────────────────────────────────
    // Facebook Marketplace links shared in from a phone. Sending them isn't
    // the app's job (a share-menu shortcut does it, with a key) — only the feed.

    /** PRO › Marketplace › Finds, newest share first, a page at a time (from 0). */
    getMarketplaceFinds: builder.infiniteQuery<MarketplaceFindPage, MarketplaceFindParams | void, number>({
      infiniteQueryOptions: {
        initialPageParam: 0,
        getNextPageParam: (lastPage, _all, lastPageNo) => (lastPage.has_more ? lastPageNo + 1 : undefined),
      },
      query: ({ queryArg, pageParam }) => ({ url: 'api/finds', params: { ...(queryArg || {}), page: pageParam } }),
      providesTags: [{ type: 'MarketplaceFind', id: 'LIST' }],
    }),

    /** The latest few finds, for members without Pro (FindsTeaser). */
    getMarketplaceFindsPreview: builder.query<{ entries: MarketplaceFind[] }, void>({
      query: () => 'api/finds/preview',
      providesTags: [{ type: 'MarketplaceFind', id: 'LIST' }],
    }),

    /** One find — what a push or a notification about one opens (FindDetailModal, FindPane). */
    getMarketplaceFind: builder.query<MarketplaceFind, string>({
      query: (id) => `api/finds/${encodeURIComponent(id)}`,
      providesTags: (_r, _e, id) => [{ type: 'MarketplaceFind', id }],
    }),

    /** The daily digest's "New finds" modal — the finds one digest named ('' for the last day's). */
    getMarketplaceFindDigest: builder.query<MarketplaceFindDigest, string>({
      query: (id) => ({ url: 'api/finds/digest', params: id ? { id } : {} }),
      providesTags: [{ type: 'MarketplaceFind', id: 'LIST' }],
    }),

    /** "Submit your marketplace find" — a Facebook share link, from a Pro member. */
    submitMarketplaceFind: builder.mutation<MarketplaceFindSubmitResult, { url: string }>({
      query: (body) => ({ url: 'api/finds/submit', method: 'POST', body }),
      invalidatesTags: [{ type: 'MarketplaceFind', id: 'LIST' }],
    }),

    /** "Be notified of new finds" — on/off and where. */
    getFindAlerts: builder.query<FindAlerts, void>({
      query: () => 'api/finds/alerts',
      providesTags: [{ type: 'MarketplaceFind', id: 'ALERTS' }],
    }),
    // The switch is a notification-settings row too, so the settings screen re-reads.
    updateFindAlerts: builder.mutation<FindAlerts, Partial<Pick<FindAlerts, 'enabled' | 'area' | 'delivery' | 'digest_hour' | 'time_zone'>>>({
      query: (body) => ({ url: 'api/finds/alerts', method: 'PUT', body }),
      async onQueryStarted(patch, { dispatch, queryFulfilled }) {
        const undo = dispatch(apiService.util.updateQueryData('getFindAlerts', undefined, (d) => { Object.assign(d, patch); }));
        try {
          const { data } = await queryFulfilled;
          dispatch(apiService.util.updateQueryData('getFindAlerts', undefined, () => data));
        } catch { undo.undo(); }
      },
      invalidatesTags: [{ type: 'User', id: 'ME' }],
    }),

    /**
     * Save a find to your bookmarks, or take it off (a toggle). The heart and
     * the count move on the tap, in every list and the pane (patchFind), and
     * go back if the server says no.
     */
    toggleFindBookmark: builder.mutation<{ bookmarked: boolean; bookmark_count: number }, string>({
      query: (id) => ({ url: `api/finds/${encodeURIComponent(id)}/bookmark`, method: 'POST' }),
      async onQueryStarted(id, { dispatch, getState, queryFulfilled }) {
        const undo = patchFind(dispatch, getState, id, (f) => {
          f.bookmarked = !f.bookmarked;
          f.bookmark_count = Math.max(0, (f.bookmark_count ?? 0) + (f.bookmarked ? 1 : -1));
        });
        try {
          const { data } = await queryFulfilled;
          patchFind(dispatch, getState, id, (f) => { f.bookmarked = data.bookmarked; f.bookmark_count = data.bookmark_count; });
        } catch { undo(); }
      },
    }),

    /** Admins only — taking one down. */
    deleteMarketplaceFind: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `api/finds/${encodeURIComponent(id)}`, method: 'DELETE' }),
      invalidatesTags: [{ type: 'MarketplaceFind', id: 'LIST' }],
    }),

    // ── Pro videos ──────────────────────────────────────────────────────────
    // The upload itself isn't here — it's a long-running job that outlives
    // any screen, in utils/proVideoUpload. These are the reads and the edits.

    /** Limits, categories, sorts. Changes with a deploy, not a session. */
    getProVideoMeta: builder.query<ProVideoMeta, void>({
      query: () => 'api/pro-videos/meta',
      keepUnusedDataFor: 60 * 60,
    }),

    /** The Videos pane's list, a page at a time (pages count from 0). */
    getProVideos: builder.infiniteQuery<ProVideoPage, ProVideoListParams, number>({
      infiniteQueryOptions: {
        initialPageParam: 0,
        getNextPageParam: (lastPage, _all, lastPageNo) => (lastPage.has_more ? lastPageNo + 1 : undefined),
      },
      query: ({ queryArg, pageParam }) => ({
        url: 'api/pro-videos',
        params: proVideoParams(queryArg, pageParam),
      }),
      providesTags: (result) => [
        { type: 'ProVideo', id: 'LIST' },
        ...(result?.pages ?? []).flatMap((p) => p.entries.map((v) => ({ type: 'ProVideo' as const, id: v.internal_id }))),
      ],
    }),

    /**
     * A member's, car's or event's Pro videos — the ones tagged with it, and
     * for a member their own too. Anyone can list them; for someone who isn't
     * Pro they come back `locked`, with no playback id.
     */
    /**
     * The newest Pro videos from people you follow — the home feed's Pro
     * video cards. Pro only (the server's proOnly; skip it for anyone else).
     */
    getFollowingProVideos: builder.query<ProVideoPage, { limit?: number } | void>({
      query: (a) => ({ url: 'api/pro-videos', params: { following: '1', limit: (a && a.limit) || 12 } }),
      providesTags: (result) => [
        { type: 'ProVideo', id: 'LIST' },
        ...(result?.entries ?? []).map((v) => ({ type: 'ProVideo' as const, id: v.internal_id })),
      ],
    }),

    getTaggedProVideos: builder.query<ProVideoPage & { locked: boolean }, ProVideoTaggedParams & { limit?: number }>({
      query: (params) => ({ url: 'api/pro-videos/tagged', params: { limit: 12, ...params } }),
      providesTags: (result) => [
        { type: 'ProVideo', id: 'LIST' },
        ...(result?.entries ?? []).map((v) => ({ type: 'ProVideo' as const, id: v.internal_id })),
      ],
    }),

    getProVideo: builder.query<ProVideo, string>({
      query: (id) => `api/pro-videos/${id}`,
      providesTags: (result, error, id) => [{ type: 'ProVideo', id }],
    }),

    updateProVideo: builder.mutation<ProVideo, { id: string } & Partial<ProVideoFields>>({
      query: ({ id, ...body }) => ({ url: `api/pro-videos/${id}`, method: 'PATCH', body }),
      invalidatesTags: (result, error, { id }) => [{ type: 'ProVideo', id }, { type: 'ProVideo', id: 'LIST' }],
    }),

    deleteProVideo: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `api/pro-videos/${id}`, method: 'DELETE' }),
      invalidatesTags: [{ type: 'ProVideo', id: 'LIST' }],
    }),

    /** Once per watch — the server ignores your own. No tags: a view count doesn't need to move under you. */
    countProVideoView: builder.mutation<void, string>({
      query: (id) => ({ url: `api/pro-videos/${id}/view`, method: 'POST' }),
    }),

    /**
     * Save it or unsave it — a toggle. Flipped in every cached copy on the
     * tap, and put back if the server says no; the server's count is written
     * in when it answers. No tags: invalidating 'LIST' would refetch every
     * page of every filter on each tap — the Saved list refetches when it's
     * opened instead (see VideosScreen).
     */
    toggleProVideoBookmark: builder.mutation<{ bookmarked: boolean; bookmark_count: number }, string>({
      query: (id) => ({ url: `api/pro-videos/${id}/bookmark`, method: 'POST' }),
      async onQueryStarted(id, { dispatch, getState, queryFulfilled }) {
        const undo = patchProVideoCaches(dispatch, getState, id, (v) => {
          v.bookmarked = !v.bookmarked;
          v.bookmark_count = Math.max(0, (v.bookmark_count ?? 0) + (v.bookmarked ? 1 : -1));
        });
        try {
          const { data } = await queryFulfilled;
          patchProVideoCaches(dispatch, getState, id, (v) => {
            v.bookmarked = data.bookmarked;
            v.bookmark_count = data.bookmark_count;
          });
        } catch {
          undo();
        }
      },
    }),

    // ── Home messages ────────────────────────────────────────────────────────

    /** The banner's message — null when there's none, or it's been dismissed. */
    getCurrentHomeMessage: builder.query<{ message: HomeMessage | null }, void>({
      query: () => 'api/home-messages/current',
      providesTags: [{ type: 'HomeMessage', id: 'CURRENT' }],
    }),

    /** Every message, newest first — the menu's Messages. */
    getHomeMessages: builder.query<{ entries: HomeMessage[] }, void>({
      query: () => 'api/home-messages',
      providesTags: [{ type: 'HomeMessage', id: 'LIST' }],
    }),

    getHomeMessage: builder.query<HomeMessage, string>({
      query: (id) => `api/home-messages/${id}`,
      providesTags: (result, error, id) => [{ type: 'HomeMessage', id }],
    }),

    /** Close the banner on this message for good. Gone at once; back if the server says no. */
    dismissHomeMessage: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `api/home-messages/${id}/dismiss`, method: 'POST' }),
      async onQueryStarted(id, { dispatch, queryFulfilled }) {
        const patch = dispatch(apiService.util.updateQueryData('getCurrentHomeMessage', undefined, (draft) => {
          if (draft.message?.internal_id === id) draft.message = null;
        }));
        try { await queryFulfilled; } catch { patch.undo(); }
      },
    }),

    /** Once per watch. Not a dismissal — only the banner's ✕ is. */
    countHomeMessageView: builder.mutation<void, string>({
      query: (id) => ({ url: `api/home-messages/${id}/view`, method: 'POST' }),
    }),

    /** Save it or unsave it, flipped in every cached copy on the tap. */
    toggleHomeMessageBookmark: builder.mutation<{ bookmarked: boolean; bookmark_count: number }, string>({
      query: (id) => ({ url: `api/home-messages/${id}/bookmark`, method: 'POST' }),
      async onQueryStarted(id, { dispatch, getState, queryFulfilled }) {
        const undo = patchHomeMessageCaches(dispatch, getState, id, (m) => {
          m.bookmarked = !m.bookmarked;
          m.bookmark_count = Math.max(0, (m.bookmark_count ?? 0) + (m.bookmarked ? 1 : -1));
        });
        try {
          const { data } = await queryFulfilled;
          patchHomeMessageCaches(dispatch, getState, id, (m) => {
            m.bookmarked = data.bookmarked;
            m.bookmark_count = data.bookmark_count;
          });
        } catch {
          undo();
        }
      },
    }),

  }),
});

/**
 * Change one home message wherever it's cached — the banner's, the list's and
 * its own — so a like or a save shows on the banner, the list and the player
 * at once. Hands back an undo.
 */
export function patchHomeMessageCaches(
  dispatch: (action: any) => any,
  getState: () => any,
  id: string,
  change: (m: HomeMessage) => void,
): () => void {
  const patches: { undo: () => void }[] = [];
  patches.push(dispatch(apiService.util.updateQueryData('getCurrentHomeMessage', undefined, (draft) => {
    if (draft.message?.internal_id === id) change(draft.message);
  })));
  patches.push(dispatch(apiService.util.updateQueryData('getHomeMessages', undefined, (draft) => {
    const m = draft.entries.find((e) => e.internal_id === id);
    if (m) change(m);
  })));
  if (apiService.util.selectCachedArgsForQuery(getState(), 'getHomeMessage').includes(id)) {
    patches.push(dispatch(apiService.util.updateQueryData('getHomeMessage', id, (draft) => { change(draft); })));
  }
  return () => patches.forEach((p) => p.undo());
}

/** The list's filters as query params — only what's set, and flags as '1'. */
function proVideoParams(a: ProVideoListParams, page: number): Record<string, string | number> {
  const out: Record<string, string | number> = { page, limit: 12 };
  if (a.sort) out.sort = a.sort;
  if (a.category) out.category = a.category;
  if (a.make) out.make = a.make;
  if (a.model) out.model = a.model;
  if (a.length) out.length = a.length;
  if (a.q?.trim()) out.q = a.q.trim();
  if (a.user_id) out.user_id = a.user_id;
  if (a.mine) out.mine = '1';
  if (a.bookmarked) out.bookmarked = '1';
  return out;
}

/**
 * Change one video wherever it's cached — its own query and every page of
 * every filtered list holding it — so a like, a save or a status change
 * shows on the card and the player at once. Hands back an undo.
 */
export function patchProVideoCaches(
  dispatch: (action: any) => any,
  getState: () => any,
  id: string,
  change: (v: ProVideo) => void,
): () => void {
  const patches: { undo: () => void }[] = [];
  patches.push(dispatch(apiService.util.updateQueryData('getProVideo', id, (draft) => { change(draft); })));
  const state = getState();
  for (const arg of apiService.util.selectCachedArgsForQuery(state, 'getProVideos')) {
    patches.push(dispatch(apiService.util.updateQueryData('getProVideos', arg, (draft) => {
      for (const page of draft.pages) {
        const v = page.entries.find((e) => e.internal_id === id);
        if (v) change(v);
      }
    })));
  }
  // The plain lists: the feed's, and a member's, car's, model's or event's page.
  for (const endpoint of ['getFollowingProVideos', 'getTaggedProVideos'] as const) {
    for (const arg of apiService.util.selectCachedArgsForQuery(state, endpoint)) {
      patches.push(dispatch(apiService.util.updateQueryData(endpoint, arg as any, (draft: ProVideoPage) => {
        const v = draft.entries.find((e) => e.internal_id === id);
        if (v) change(v);
      })));
    }
  }
  return () => patches.forEach((p) => p.undo());
}


// ── Poll cache helpers ───────────────────────────────────────────────────────

/** Where a post can be cached, by endpoint and by how the post is reached. */
type PostListEndpoint = 'getFeed' | 'getPosts';

/**
 * Rewrite one post's `poll_summary` in every cache entry that holds it.
 *
 * A post lives in several places at once — the home feed, a profile's posts
 * query, its own detail — and a vote has to move all of them or the same poll
 * shows two different tallies a scroll apart. Each cached argument set of the
 * list endpoints is patched in turn, then the detail entry. The list tag is
 * deliberately not invalidated for this: that would refetch every feed on
 * screen for a change it has just been handed.
 *
 * Returns one function that undoes every patch it made.
 */
/**
 * Change one find wherever it's cached — every page of every Finds list, the
 * digest, and its own detail — so a like or a bookmark made in the pane shows
 * on the card under it without a refetch. Returns the undo.
 */
export function patchFind(
  dispatch: (action: any) => any,
  getState: () => unknown,
  id: string,
  update: (find: MarketplaceFind) => void,
): () => void {
  const undos: (() => void)[] = [];
  const state = getState() as Parameters<typeof apiService.util.selectCachedArgsForQuery>[0];
  for (const args of apiService.util.selectCachedArgsForQuery(state, 'getMarketplaceFinds')) {
    const patch = dispatch(apiService.util.updateQueryData('getMarketplaceFinds', args as any, (draft) => {
      for (const page of draft.pages ?? []) {
        const f = page.entries?.find((e) => e.internal_id === id);
        if (f) update(f);
      }
    }));
    undos.push(() => patch.undo());
  }
  for (const args of apiService.util.selectCachedArgsForQuery(state, 'getMarketplaceFindDigest')) {
    const patch = dispatch(apiService.util.updateQueryData('getMarketplaceFindDigest', args as any, (draft) => {
      const f = draft.entries?.find((e) => e.internal_id === id);
      if (f) update(f);
    }));
    undos.push(() => patch.undo());
  }
  const preview = dispatch(apiService.util.updateQueryData('getMarketplaceFindsPreview', undefined, (draft) => {
    const f = draft.entries?.find((e) => e.internal_id === id);
    if (f) update(f);
  }));
  undos.push(() => preview.undo());
  const detail = dispatch(apiService.util.updateQueryData('getMarketplaceFind', id, (draft) => { update(draft); }));
  undos.push(() => detail.undo());
  return () => undos.forEach((undo) => undo());
}

function patchPollSummary(
  dispatch: (action: any) => any,
  getState: () => unknown,
  postId: string,
  update: (poll: PollSummary) => PollSummary,
): () => void {
  const undos: (() => void)[] = [];
  const state = getState() as Parameters<typeof apiService.util.selectCachedArgsForQuery>[0];

  const lists: PostListEndpoint[] = ['getFeed', 'getPosts'];
  for (const endpoint of lists) {
    for (const args of apiService.util.selectCachedArgsForQuery(state, endpoint)) {
      const patch = dispatch(
        apiService.util.updateQueryData(endpoint, args as any, (draft) => {
          const post = draft.entries?.find((p) => p.internal_id === postId);
          if (post?.poll_summary) post.poll_summary = update(post.poll_summary);
        }),
      );
      undos.push(() => patch.undo());
    }
  }

  const detail = dispatch(
    apiService.util.updateQueryData('getPost', postId, (draft) => {
      if (draft.entry?.poll_summary) draft.entry.poll_summary = update(draft.entry.poll_summary);
    }),
  );
  undos.push(() => detail.undo());

  return () => undos.forEach((undo) => undo());
}

/**
 * The viewer's vote moved to `optionId` — or withdrawn, when null — before the
 * server has said so.
 *
 * Counts follow the vote; so does the viewer's face in the option's avatar
 * stack, which is why the caller passes who they are. The faces are a capped
 * page, so the stack only grows when there's room and the total is what's
 * trusted for "+N".
 */
function moveVote(poll: PollSummary, optionId: string | null, me: User | null): PollSummary {
  const from = poll.my_option_id;
  if (from === optionId) return poll;
  const myId = me?.user_id;
  const voter = me
    ? {
        user_id: me.user_id, username: me.username,
        gallery: me.gallery, profilePicture: me.profilePicture, avatarColor: me.avatarColor,
      }
    : null;

  const options = poll.options.map((o) => {
    if (o.internal_id === from) {
      return {
        ...o,
        count: Math.max(0, o.count - 1),
        voter_total: Math.max(0, o.voter_total - 1),
        voters: o.voters.filter((v) => v.user_id !== myId),
      };
    }
    if (o.internal_id === optionId) {
      return {
        ...o,
        count: o.count + 1,
        voter_total: o.voter_total + 1,
        voters: voter && o.voters.length < 12 ? [voter, ...o.voters] : o.voters,
      };
    }
    return o;
  });

  const delta = (optionId ? 1 : 0) - (from ? 1 : 0);
  return { ...poll, options, my_option_id: optionId, total_votes: Math.max(0, poll.total_votes + delta) };
}

// Export hooks
export const {
  useGetChangelogQuery,
  useGetPreviouslyTaggedPhotoSpotsQuery,
  useGetLoggedInUserQuery,
  useGetUserByIdQuery,
  useGetUserCardQuery,
  useGetPublicUserQuery,
  useLazyGetPublicUserQuery,
  useGetPublicUserByIdQuery,
  useGetUserStatsQuery,
  useGetUsageQuery,
  useInviteFriendMutation,
  useSearchUsersQuery,
  useRequestCarModelMutation,
  useGetUsersQuery,
  useGetEngagementSuggestionsQuery,
  useGetPostTaxonomyQuery,
  useUpdatePostTaxonomyMutation,
  useGetCarTaxonomyQuery,
  useUpdateCarTaxonomyMutation,
  useGetFeedQuery,
  useGetPostsQuery,
  useGetCarFeedQuery,
  useGetPostQuery,
  useCreatePostMutation,
  useCreateMuxUploadUrlMutation,
  useAddPostImageMutation,
  useUpdatePostMutation,
  useDeletePostMutation,
  useVotePollMutation,
  useUnvotePollMutation,
  useGetLikeInfoQuery,
  useGetPostCountsQuery,
  useGetBatchLikesMutation,
  useLikeEntryMutation,
  useUnlikeEntryMutation,
  useGetLikeUsersQuery,
  useGetCarSpotTodayQuery,
  useGetCarSpotDayQuery,
  useGetSpotFeedTodayQuery,
  useGetCarGameTodayQuery,
  useGetCarGameDaysInfiniteQuery,
  useGetCarGameDayQuery,
  useGuessCarGameMutation,
  useRevealCarGameHintMutation,
  useGetCarGameStatsQuery,
  useGetCarGameLeaderboardQuery,
  useGetAuctionGameTodayQuery,
  useGetAuctionGameDaysInfiniteQuery,
  useGetAuctionGameDayQuery,
  usePlayAuctionGameMutation,
  useGetAuctionGameStatsQuery,
  useGetAuctionGameLeaderboardQuery,
  useGetHardGameTodayQuery,
  useGetHardGameDaysInfiniteQuery,
  useGetHardGameDayQuery,
  useGuessHardGameMutation,
  useRevealHardGameHintMutation,
  useGetHardGameStatsQuery,
  useGetHardGameLeaderboardQuery,
  useGetConciergeRowsQuery,
  useGetLiveSponsoredAuctionsQuery,
  useGetPastSponsoredAuctionsQuery,
  useGetCommentsQuery,
  useGetCommentRepliesQuery,
  useGetCommentCountQuery,
  useRequestCarPhotosMutation,
  useRequestProfilePhotoMutation,
  useToggleModelBookmarkMutation,
  useToggleMakeBookmarkMutation,
  useTogglePostBookmarkMutation,
  useGetPostBookmarksQuery,
  useToggleGroupPostBookmarkMutation,
  useGetGroupPostBookmarksQuery,
  useToggleCarBookmarkMutation,
  useToggleEventBookmarkMutation,
  useGetCarBookmarksQuery,
  useGetChannelVideosQuery,
  useCreateCommentMutation,
  useDeleteCommentMutation,
  useUpdateCommentMutation,
  useGetCarsQuery,
  useGetCarQuery,
  useGetCarWithUserQuery,
  useGetUserGarageQuery,
  useAnalyzeDiecastMutation,
  useGetFollowingGarageQuery,
  useCreateCarMutation,
  useUpdateCarMutation,
  useDeleteCarMutation,
  useGetArchivedGarageQuery,
  useArchiveCarMutation,
  useRestoreCarMutation,
  useTransferCarMutation,
  useAcceptCarTransferMutation,
  useDeclineCarTransferMutation,
  useGetPendingCarTransfersQuery,
  useGetCarTransfersQuery,
  useGetCarBrandsQuery,
  useGetCarBrandSummariesQuery,
  useGetCarGenerationsQuery,
  useGetModelProfileQuery,
  useProposeModelDescriptionMutation,
  useGetModelProposalsQuery,
  useReviewModelProposalMutation,
  useGetCarBannerQuery,
  useGetCarModelsQuery,
  useGetCarMakeOptionsQuery,
  useGetCarModelOptionsQuery,
  useFollowCarMutation,
  useUnfollowCarMutation,
  useGetCarFollowStatusQuery,
  useGetCarFollowersQuery,
  useGetCarFollowerCountQuery,
  useGetCarTaggedPostsQuery,
  useGetFollowedCarsQuery,
  useGetFollowedCarActivityQuery,
  useGetCarGalleriesQuery,
  useCreateCarGalleryMutation,
  useGetCarModsQuery,
  useGetCarModsPageQuery,
  useGetCarJournalQuery,
  useGetCarJournalEntryQuery,
  useCreateCarJournalEntryMutation,
  useUpdateCarJournalEntryMutation,
  useDeleteCarJournalEntryMutation,
  useGetCarGalleriesPageQuery,
  useCreateModMutation,
  useUpdateModMutation,
  useDeleteModMutation,
  useUpdateCarGalleryMutation,
  useDeleteCarGalleryMutation,
  useCreateCarGalleryShellMutation,
  useAddCarGalleryImageMutation,
  useRemoveCarGalleryImagesMutation,
  useUpdateCarGalleryMetaMutation,
  useGetCarTasksQuery,
  useGetArchivedCarTasksQuery,
  useCreateCarTaskMutation,
  useUpdateCarTaskMutation,
  useToggleCarTaskMutation,
  useUpdateCarTaskPositionsMutation,
  useDeleteCarTaskMutation,
  useGetUpcomingEventsQuery,
  useGetAllEventsInfiniteQuery,
  useGetEventPinsQuery,
  useGetEventCalendarQuery,
  useGetSocietyEventQuery,
  useGetEventRegionsQuery,
  useGetEventInterestedUsersQuery,
  useGetEventTaggedPostsQuery,
  useGetMyEventsQuery,
  useGetMyEventsCountQuery,
  useToggleEventInterestMutation,
  useSetEventAttendingCarMutation,
  useGetLatestAppVersionQuery,
  useCreateSocietyEventMutation,
  useUpdateSocietyEventMutation,
  useDeleteSocietyEventMutation,
  useGetEventsQuery,
  useGetEventQuery,
  useAttendEventMutation,
  useDeclineEventMutation,
  useCreateEventMutation,
  useGetGroupsQuery,
  useGetGroupQuery,
  useGetUserGroupsQuery,
  useCreateGroupMutation,
  useUpdateGroupMutation,
  useDeleteGroupMutation,
  useRegisterProInterestMutation,
  useGetIapConfigQuery,
  useGetGroupDiscussionFeedInfiniteQuery,
  useGetGroupNewsFeedInfiniteQuery,
  useGetGroupResourcesFeedInfiniteQuery,
  useGetGroupPostsFeedInfiniteQuery,
  useGetGroupCarsFeedInfiniteQuery,
  useGetGroupEventsFeedInfiniteQuery,
  useGetGroupRoutesFeedInfiniteQuery,
  useVerifyIapPurchaseMutation,
  useGetGroupMembersQuery,
  useJoinGroupMutation,
  useGetJoinableGroupsQuery,
  useRemoveGroupMemberMutation,
  useUpdateGroupMemberTypeMutation,
  useInviteGroupMemberMutation,
  useAcceptGroupInviteMutation,
  useDeclineGroupInviteMutation,
  useGetDeclinedInvitesQuery,
  useAllowGroupInvitesMutation,
  useLeaveGroupMutation,
  useApproveGroupMemberMutation,
  useRejectGroupMemberMutation,
  useGetArticlesQuery,
  useGetArticleQuery,
  useGetArticleBlocksQuery,
  useGetNotificationsQuery,
  useGetUnreadNotificationCountQuery,
  useGetBadgesQuery,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
  useArchiveNotificationMutation,
  useArchiveAllNotificationsMutation,
  useDeleteNotificationMutation,
  useDeleteAllNotificationsMutation,
  useDeleteReadNotificationsMutation,
  useGetMessagesQuery,
  useGetMessageThreadQuery,
  useGetUnreadMessageCountQuery,
  useSendMessageMutation,
  useMarkMessageReadMutation,
  useDeleteMessageMutation,
  useDeleteMessageThreadMutation,
  useSearchMessageUsersQuery,
  useGetProductsQuery,
  useGetShopCollectionsQuery,
  useGetProductQuery,
  useGetRallysQuery,
  useGetRallyQuery,
  useAttendRallyMutation,
  useToggleRallyInterestMutation,
  useGetMyRallysQuery,
  useDeclineRallyMutation,
  useDeleteRallyMutation,
  useGetCalendarEventsQuery,
  useGetGroupDiscussionQuery,
  useGetGroupNewsQuery,
  useGetGroupResourcesQuery,
  useGetGroupResourceCategoriesQuery,
  useGetModelResourcesQuery,
  useGetModelDiscussionQuery,
  useGetGroupsForCarQuery,
  useGetFollowStatusQuery,
  useFollowUserMutation,
  useUnfollowUserMutation,
  useGetFollowStatusesQuery,
  useGetUserFollowersQuery,
  useGetUserFollowingQuery,
  useGetTagsByPostQuery,
  useGetPreviouslyTaggedUsersQuery,
  useGetPreviouslyTaggedCarsQuery,
  useGetPreviouslyTaggedEventsQuery,
  useSyncPostTagsMutation,
  useGetPostTagsQuery,
  useGetGroupActivityQuery,
  useLazySearchPlacesQuery,
  useGetRecentPostPlacesQuery,
  useGetPostMapPlacesQuery,
  useLazyGetPlaceDetailsQuery,
  useSearchQuery,
  useUpdateUserSettingMutation,
  useGetNotificationTypesQuery,
  useUpdateNotificationSettingsMutation,
  useUpdateUserSettingImageMutation,
  useUpdateFeedPreferencesMutation,
  useCheckUsernameMutation,
  useCheckEmailMutation,
  useGetGroupCarsQuery,
  useGetCarGroupsQuery,
  useCreateGroupDiscussionPostMutation,
  useCreateGroupDiscussionPostFormMutation,
  useUpdateGroupDiscussionPostMutation,
  useDeleteGroupDiscussionPostMutation,
  useUpvoteGroupDiscussionPostMutation,
  useDownvoteGroupDiscussionPostMutation,
  useUpvoteGroupResourceMutation,
  useDownvoteGroupResourceMutation,
  useUpvoteGroupNewsMutation,
  useDownvoteGroupNewsMutation,
  useCreateGroupNewsPostMutation,
  useCreateGroupNewsPostFormMutation,
  useCreateGroupResourceMutation,
  useCreateGroupResourceFormMutation,
  useUpdateGroupResourceMutation,
  useDeleteGroupResourceMutation,
  useUpdateCarGroupMutation,
  useDeleteAccountMutation,
  useRegisterDeviceTokenMutation,
  useGetStoriesFeedQuery,
  useMarkStoriesSeenMutation,
  useGetSiteSettingsQuery,
  useUpdateFeaturedUsersMutation,
  useUpdateFeaturedCarsMutation,
  useGetPodcastsQuery,
  useGetPodcastQuery,
  useGetListsQuery,
  useGetListQuery,
  useCreateListMutation,
  useUpdateListMutation,
  useDeleteListMutation,
  useCreateListItemMutation,
  useUpdateListItemMutation,
  useDeleteListItemMutation,
  useReorderListItemsMutation,
  useCreateReportMutation,
  useSendFeedbackMutation,
  useGetFlaggedContentQuery,
  useRemoveContentMutation,
  useRestoreContentMutation,
  useBlockUserMutation,
  useUnblockUserMutation,
  useGetBlockedUsersQuery,
  useGetRoutesQuery,
  useGetNearbyPlacesQuery,
  useGetRouteEndpointNamesQuery,
  useGetRouteQuery,
  useCreateRouteMutation,
  usePlotRouteMutation,
  useUpdateRouteMutation,
  useDeleteRouteMutation,
  useUpvoteRouteMutation,
  useDownvoteRouteMutation,
  useAddRouteDriverMutation,
  useRemoveRouteDriverMutation,
  useAddRoutePhotosMutation,
  useRemoveRoutePhotoMutation,
  useGetListingsQuery,
  useGetListingMetaQuery,
  useGetListingQuery,
  useGetMyListingsQuery,
  useCreateListingMutation,
  useUpdateListingMutation,
  useDeleteListingMutation,
  useMarkListingSoldMutation,
  useGetMarketplaceThreadsQuery,
  useLazyGetMarketplaceThreadsQuery,
  useGetMarketplaceThreadQuery,
  useStartMarketplaceThreadMutation,
  useSendMarketplaceMessageMutation,
  useMarkMarketplaceThreadReadMutation,
  useLeaveMarketplaceThreadMutation,
  useGetMarketplaceUnreadCountQuery,
  // Custom alerts
  useGetAlertsQuery,
  useGetAlertMetaQuery,
  useCreateAlertMutation,
  useUpdateAlertMutation,
  useToggleAlertMutation,
  useDeleteAlertMutation,
  // Pro home
  useGetProHomeQuery,
  useGetProPostsQuery,
  useGetProCarsQuery,
  useSearchProMembersQuery,
  // Marketplace finds
  useGetMarketplaceFindsInfiniteQuery,
  useToggleFindBookmarkMutation,
  useGetMarketplaceFindQuery,
  useGetMarketplaceFindsPreviewQuery,
  useGetMarketplaceFindDigestQuery,
  useSubmitMarketplaceFindMutation,
  useGetFindAlertsQuery,
  useUpdateFindAlertsMutation,
  useDeleteMarketplaceFindMutation,
  // Pro videos
  useGetProVideoMetaQuery,
  useGetProVideosInfiniteQuery,
  useGetFollowingProVideosQuery,
  useGetProVideoQuery,
  useGetTaggedProVideosQuery,
  useUpdateProVideoMutation,
  useDeleteProVideoMutation,
  useCountProVideoViewMutation,
  useToggleProVideoBookmarkMutation,
  useGetCurrentHomeMessageQuery,
  useGetHomeMessagesQuery,
  useGetHomeMessageQuery,
  useDismissHomeMessageMutation,
  useCountHomeMessageViewMutation,
  useToggleHomeMessageBookmarkMutation,
} = apiService;
