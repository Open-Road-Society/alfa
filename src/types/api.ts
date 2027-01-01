// Core API response types matching Horacio's data models

/** One of the buttons a member puts under their bio. */
export interface ProfileLink {
  title: string;
  url: string;
}

/**
 * A member's social accounts — handles, not URLs (see utils/socials, which
 * builds the links), plus a website URL. Empty string or missing = not set.
 */
export interface ProfileSocials {
  facebook?: string;
  instagram?: string;
  youtube?: string;
  website?: string;
}

/** A bookmarked car make — see horacio's User.makeBookmarks. */
export interface MakeBookmark {
  make: string;
  make_handle: string;
  created_at?: string;
}

/** A bookmarked car model — see horacio's User.modelBookmarks. */
export interface ModelBookmark {
  make: string;
  model: string;
  model_handle: string;
  /** One generation of the model — the 993 rather than every 911. */
  generation?: string | null;
  generation_handle?: string | null;
  /** "<make> <generation>" reads on its own — for the title. */
  standalone?: boolean;
  created_at?: string;
}

export interface User {
  _id?: string;
  /** On a member list asked for with `counts` — an older server leaves them out. */
  cars_count?: number;
  posts_count?: number;
  user_id: string;
  username: string;
  firstName: string;
  lastName: string;
  email?: string;
  bio?: string;
  /**
   * Member-authored links, rendered as buttons under the bio. Ordered — the
   * array order is the display order — and rewritten wholesale on save.
   */
  links?: ProfileLink[];
  /** Social handles and website, shown as icon buttons on their profile. */
  socials?: ProfileSocials;
  cityState?: string;
  /**
   * Only ever on your own profile — no listing returns another member's. It's
   * what their city, region, map tile and "near me" point are derived from.
   */
  zip?: number | null;
  /**
   * Whether a zip is on file — what your own profile sends in place of the zip.
   * False for Google and Apple sign-ins until they add one; see AccountPrompt.
   */
  hasZip?: boolean;
  /**
   * Still the username Apple or Google sign-in made up (`hd6kktm2sc_404`) —
   * your own profile only. See AccountPrompt.
   */
  hasTempUsername?: boolean;
  /** Which sign-in made it, when `hasTempUsername`. */
  tempUsernameFrom?: 'apple' | 'google' | null;
  /**
   * An unverified address on an account new enough to need verifying — your
   * own profile only. While true, EmailVerificationGate covers the app.
   */
  needsEmailVerification?: boolean;
  /**
   * A rendered map of the general region this member is in, stored once on the
   * server. Their zip is never exposed — see horacio's userRegionMap.
   */
  regionMap?: { filename?: string } | null;
  profilePicture?: string;
  /**
   * The ground this member's initials sit on when they have no photo. Absent on
   * accounts created before the field existed — Avatar derives the same colour
   * from user_id in that case. See utils/avatarColor.
   */
  avatarColor?: string;
  gallery?: GalleryItem[];
  banners?: GalleryItem[];
  accountType?: 'admin' | 'pro' | 'basic';
  /**
   * They've asked to be told when Pro opens. Set once and never cleared, so the
   * upsell can stop offering a button they've already pressed.
   */
  proInterest?: boolean;
  /**
   * The paid membership behind `accountType`, if there is one — renewal date,
   * whether it's cancelling, and which store to manage it in. `accountType`
   * is still what every Pro gate reads. See horacio's helpers/entitlements.
   */
  subscription?: MemberSubscription;
  standing?: string;
  displayMode?: 'light' | 'dark';
  /** The colour theme they picked: dark, light or the device's. Null/absent: never picked (dark). */
  theme?: 'dark' | 'light' | 'system' | null;
  followersCount?: number;
  followingCount?: number;
  emailSettings?: EmailSettings;
  feedPreferences?: FeedPreferences;
  /** Car models you've bookmarked, newest first — your own profile only. */
  modelBookmarks?: ModelBookmark[];
  /** Car makes you've bookmarked, newest first — your own profile only. */
  makeBookmarks?: MakeBookmark[];
  /** internal_ids of the posts you've bookmarked, newest first — your own profile only. */
  postBookmarks?: string[];
  /** internal_ids of the group posts (discussions, news, resources) you've bookmarked — your own profile only. */
  groupPostBookmarks?: string[];
  /** internal_ids of other members' cars you've bookmarked, newest first — your own profile only. */
  carBookmarks?: string[];
  allowEmail?: boolean;
  memberNumber?: number;
  created_at?: string;
  userToken?: string;
  /** Per-type push/email preferences — see NotificationSettings. */
  notificationSettings?: NotificationSettings;
  /**
   * The user_id of the member whose invite brought them in. Only on your own
   * profile; the home feed's suggestions put that member and their cars first.
   */
  invited_by?: string | null;
  /**
   * Which of the ORS apps this member has joined. Missing on accounts from
   * before the field existed, which the server treats as `['ors']`. alfa never
   * sends an app header, so signing in here is what tags an account 'ors'.
   */
  accounts?: ('ors' | 'photo' | 'spot')[];
}

export type HideMode = 'none' | 'temporary' | 'permanent';

/**
 * The steps of "Finish setting up your profile", plus 'username' — the
 * one-time rename offer to an Apple sign-in. Mirrors horacio's SETUP_PROMPTS.
 */
export type SetupPrompt = 'photo' | 'bio' | 'car' | 'post' | 'username'
  /** A whole setup card, dismissed with its Dismiss — the profile's, the menu's, the car page's. */
  | 'profileCard' | 'menuCard' | 'carCard';

/** Per-user dismissals of the home feed's promotional modules. */
export interface FeedPreferences {
  /** Both suggestion rows at once — what builds before per-row hiding wrote. */
  hideSuggestions?: HideMode;
  /** Set only for a temporary hide; the rows return once it passes. */
  hideSuggestionsUntil?: string | null;
  hideSuggestedMembers?: HideMode;
  hideSuggestedMembersUntil?: string | null;
  hideSuggestedCars?: HideMode;
  hideSuggestedCarsUntil?: string | null;
  /** Steps of the menu's profile setup card this member has dismissed. */
  dismissedSetupPrompts?: SetupPrompt[];
  /** The home feed's order. Missing on an account the backfill hasn't reached: read as 'auto'. */
  sort?: FeedSort;
  /** Which kinds of row the home feed carries. A missing key is on. */
  content?: Partial<FeedContent>;
}

/**
 * The home feed's order — horacio's helpers/feedPrefs.
 *   auto      — ranked by who you follow and what you're into (the default)
 *   recent    — everything, newest first, follows ignored
 *   popular   — most liked and commented-on first
 *   following — only people you follow, newest first
 */
export type FeedSort = 'auto' | 'recent' | 'popular' | 'following';

/** The kinds of row the home feed mixes — one switch each. */
export type FeedContentKey = 'posts' | 'cars' | 'mods' | 'galleries' | 'routes' | 'spots' | 'groups';
export type FeedContent = Record<FeedContentKey, boolean>;

export interface EmailSettings {
  userComments?: boolean;
  userLikes?: boolean;
  followerActivity?: boolean;
  userFollowed?: boolean;
  mentions?: boolean;
}

/**
 * One piece of a post's media — a photo or a video.
 *
 * Photos and videos share this list so a post can carry both, in the order the
 * author arranged them. `type` is optional because entries written before video
 * lived here don't have it; absent means photo. Read this through
 * `utils/postMedia`, which resolves the order and the legacy shapes rather than
 * leaving every screen to guess.
 */
export interface GalleryItem {
  filename?: string;
  _id?: string;
  internal_id?: string;
  /** Absent on entries predating mixed media — treat as 'image'. */
  type?: 'image' | 'video';
  /** Position in the post's media, authored order. */
  index?: number;
  /** Mux playback id. Null until the asset finishes encoding. */
  video_id?: string | null;
  /** Mux direct-upload id, kept so the playback id can be matched back to it. */
  upload_id?: string;
  status?: 'processing' | 'ready' | 'failed';
}

export interface ListItem {
  internal_id: string;
  title: string;
  description?: string;
  gallery?: GalleryItem[];
  /**
   * Somewhere to go for more — the designer's Wikipedia page, the part's
   * product page. Rendered as a small button, never as a bare URL. The server
   * normalises it to a full http(s) URL before storing; it's checked again
   * before opening, because a tap hands it to the OS.
   */
  link?: string | null;
  /** The button's words. Absent means "use a default" — see utils/listLinks. */
  link_label?: string | null;
  deleted?: boolean;
  created_at?: string;
  updated_at?: string;
}

/** The car a list is attached to, as much of it as a list needs to name it. */
export interface ListCarSummary {
  internal_id: string;
  title?: string;
  year?: string;
  make?: string;
  model?: string;
}

export interface List {
  _id?: string;
  internal_id: string;
  title: string;
  body?: string;
  category?: string;
  private?: boolean;
  gallery?: GalleryItem[];
  items?: ListItem[];
  item_count?: number;
  user_id: string;
  user?: User;
  /**
   * Set when the list belongs to one of its author's garage cars ("5 mods I
   * want to do next year") rather than to the author at large. Such a list
   * shows on the car's page and is left off the profile.
   */
  car_id?: string | null;
  /**
   * The server's summary of that car. Null whenever `car_id` is — and also
   * when the car has been deleted, or is private or archived to this viewer.
   * `car_id` set never implies `car` is.
   */
  car?: ListCarSummary | null;
  /** `'draft'` lists only ever come back to their author. */
  status?: 'draft' | 'published' | string;
  created_at?: string;
  updated_at?: string;
}

/**
 * One handover to or from the signed-in member (api/car/transfers): an offer
 * still out, or one accepted. `car` is the car as it is now — null once it's
 * been deleted, when `car_name` still says what it was.
 */
export interface CarTransferEntry {
  internal_id: string;
  car_id: string;
  car_name?: string;
  status: 'pending' | 'accepted';
  /** outgoing: I offered it. incoming: it was offered to me. */
  direction: 'outgoing' | 'incoming';
  requested_at?: string;
  resolved_at?: string;
  car: GarageCar | null;
  other_user: User | null;
}

export interface GarageCar {
  /** How much is logged against it — sent with a list of cars; an older server leaves them out. */
  mods_count?: number;
  galleries_count?: number;
  tagged_posts_count?: number;
  _id?: string;
  internal_id: string;
  user_id: string;
  /** The page's banner — the wide photo across its top, as a group's and a model's. Set by its owner. */
  banners?: GalleryItem[] | null;
  title?: string;
  year?: string;
  make?: string;
  model?: string;
  trim?: string;
  /** Which generation of its model — "993", "E30", "Mk2" — for models with more than one. */
  generation?: string | null;
  generation_handle?: string | null;
  make_handle?: string;
  model_handle?: string;
  color?: string;
  engine?: string;
  horsepower?: string;
  torque?: string;
  mileage?: string;
  vin?: string;
  condition?: string;
  type?: string;
  category?: string;
  body?: string;
  gallery?: GalleryItem[];
  profile_image?: string;
  featured?: boolean;
  private?: boolean;
  created_at?: string;
  updated_at?: string;
  coowner_id?: string;
  group_id?: string;
  /**
   * The region the car's owner is in, attached by the listing — a car has no
   * location of its own. Feeds the little map on a car card.
   */
  owner_region?: string;
  /**
   * Put away rather than deleted: off every listing, restorable from the
   * dashboard. A car offered to someone is archived at the same time, so
   * "pending transfer" is `archived` plus a `transfer_to_id`.
   */
  archived?: boolean;
  archived_at?: string;
  transfer_to_id?: string;
  transfer_from_id?: string;
  transfer_requested_at?: string;
  // populated
  user?: User;
  /** Sent on lists and the summary: how many follow this car. */
  followersCount?: number;
  /** Sent on lists and the summary when signed in: whether *you* follow it. */
  following?: boolean;
  coowner?: User;
  /**
   * Engagement on the car itself, batched by the endpoints that list cars.
   * The same document the car's own page counts, so a like in the feed shows
   * on the car and the other way round.
   */
  like_count?: number;
  isLiked?: boolean;
  comment_count?: number;
}

/**
 * Something added to a car — a mod or a gallery — carrying the car it belongs
 * to. What the feed shows for cars you follow.
 */
export interface CarActivityItem {
  kind: 'mod' | 'gallery';
  internal_id: string;
  /**
   * The stored type — "mod" or "cargallery" — which is what likes and comments
   * are keyed by. Distinct from `kind`, which is this endpoint's own shorthand
   * for the client; keying interactions off `kind` would file a gallery's
   * likes against a document nothing else refers to.
   */
  entry_type?: string;
  title?: string | null;
  body?: string | null;
  type?: string | null;
  gallery?: GalleryItem[];
  created_at?: string;
  /**
   * Who added it — a co-owner as often as the owner. Kept for galleries made
   * since the server began recording it; null otherwise, and the card falls
   * back to the car's owner.
   */
  user_id?: string | null;
  car: GarageCar;
  /** Batched by the endpoint — see horacio's getFollowedCarActivity. */
  like_count?: number;
  isLiked?: boolean;
  comment_count?: number;
}

export interface DiecastAnalysis {
  isModelCar: boolean;
  brand?: string;
  make?: string;
  model?: string;
  series?: string;
  year?: number;
  condition?: string;
  rarity?: string;
  in_packaging?: boolean;
  is_limited_edition?: boolean;
  estimatedValueLow?: number;
  estimatedValueHigh?: number;
  suggestedTitle?: string;
  suggestedDescription?: string;
  aiNotes?: string;
  ebayAvgPrice?: number;
  ebayListingCount?: number;
  ebayQuery?: string;
}

export interface Post {
  _id?: string;
  internal_id: string;
  /** Where it was made — see PostPlace. */
  place?: PostPlace | null;
  user_id: string;
  entry_type?: string;
  type?: string;
  category?: string;
  title?: string;
  body?: string;
  gallery?: GalleryItem[];
  video_id?: string;
  price?: string;
  sold?: boolean;
  car_id?: string;
  event_id?: string;
  /** Legacy single group. `group_ids` is what the create form writes now. */
  group_id?: string;
  group_ids?: string[];
  /** A group post that was pushed to the public feed as well. */
  also_public?: boolean;
  make?: string;
  model?: string;
  year?: string;
  condition?: string;
  /** Odometer reading, as typed. Shown on the post detail as an odometer. */
  mileage?: string;
  // The rest of the optional details a post can carry. The create form has
  // always sent these; the type only ever declared some of them, which is part
  // of why the edit form quietly dropped them.
  trim?: string;
  vin?: string;
  part_number?: string;
  // diecast listing fields
  diecast_brand?: string;
  diecast_rarity?: string;
  in_packaging?: boolean;
  is_limited_edition?: boolean;
  ai_notes?: string;
  estimated_value_low?: number;
  estimated_value_high?: number;
  featured?: boolean;
  created_at?: string;
  updated_at?: string;
  /** Posted by an admin as ORS itself — see horacio's helpers/adminPost. */
  admin_post?: boolean;
  // populated
  user?: User;
  user_objectid?: User;
  // snake_case from feed/list endpoints
  like_count?: number;
  comment_count?: number;
  /** How many members have it bookmarked — see horacio's Post.bookmark_count. */
  bookmark_count?: number;
  // camelCase aliases (some endpoints may use these)
  likeCount?: number;
  commentCount?: number;
  isLiked?: boolean;
  /**
   * Like state batched by the feed endpoint, so cards don't each fetch it.
   *
   * `likers` is capped — enough for the "liked by" line, not the full list —
   * which is why `isLiked` is sent separately rather than inferred from it.
   * `liker_names` maps the ids that line prints to their usernames.
   */
  likers?: string[];
  liker_names?: Record<string, string>;
  /** Who and what is tagged in this post — batched by the feed endpoint. */
  tags?: Tag[];
  /**
   * The poll on this post, tallied for the viewer, or null when it has none.
   *
   * Sent with every read of a post — feed, list and detail — so a card can draw
   * the poll without a second request. See PollSummary.
   */
  poll_summary?: PollSummary | null;
  /**
   * The poll as stored — ids, labels and settings, with the vote arrays
   * stripped server-side. `poll_summary` is what every surface draws from;
   * this is for the edit sheet, which has to send options back *by id* so a
   * relabel isn't mistaken for a removal (see PollInput).
   */
  poll?: StoredPoll | null;
  // stories
  seen?: boolean;
  /**
   * The sibling app this post was shared from, when it wasn't made here.
   * Absent on native ORS posts. Drives the "Shared from …" chip — see
   * constants/sourceApps.
   */
  source_app?: 'photo' | 'spot' | null;
  /** The photo gallery / Car Spotter play it was shared from; what the chip deep-links to. */
  source_id?: string | null;
  /** Only on `type: 'spot_result'` — the game summary SpotResultBody draws. */
  carspot?: CarSpotSummary | null;
}

/** Car Spotter's three daily cars — each its own game. Missing means medium (before there were three). */
export type CarSpotDifficulty = 'easy' | 'medium' | 'hard';

/** One game on a shared day post — one per difficulty the member shared. */
export interface CarSpotSharedResult {
  difficulty: CarSpotDifficulty;
  play_id?: string | null;
  attempts: number;
  won: boolean;
  time_ms?: number | null;
  /** They revealed the puzzle's hint — shown on the card, and it loses a tie. */
  hint_used?: boolean;
  grid: [boolean, boolean][];
  image: string;
  focus_x: number;
  focus_y: number;
  zoom: number;
}

/**
 * A member's Car Spotter day, as it rides on a shared post: one post per day,
 * with every difficulty they shared in `results`. The flat fields are the
 * first game shared — all a post from before difficulties has.
 *
 * Deliberately no make/model: a result can be posted the day it's played, and
 * the feed must not spoil the puzzle for anyone who hasn't.
 */
export interface CarSpotSummary {
  puzzle_number: number;
  /** 'YYYY-MM-DD' in the game's own timezone. */
  play_date: string;
  difficulty?: CarSpotDifficulty;
  /** Every game of the day shared, easy to hard. Missing on posts from before difficulties. */
  results?: CarSpotSharedResult[];
  attempts: number;
  won: boolean;
  /** One entry per guess: [make right, model right]. */
  grid: [boolean, boolean][];
  /** S3 filename of the puzzle photo — pass through imageUrl(). */
  image: string;
  /** The point the puzzle zooms in on, 0..1 of the photo's width/height. */
  focus_x: number;
  focus_y: number;
  /** How far in the puzzle starts, 1.5–8. */
  zoom: number;
  /** How long the game took, in ms. Missing on results shared before it was sent. */
  time_ms?: number | null;
  hint_used?: boolean;
}

/**
 * One member's play of one day's puzzle, as the Car Spotter endpoints return
 * it (horacio's playPublic). Only the fields the feed compares on.
 */
export interface CarSpotPlay {
  internal_id: string;
  play_date: string;
  puzzle_number: number;
  status: 'playing' | 'won' | 'lost';
  attempts: number;
  max_attempts: number;
  late: boolean;
  /** How long the game took, in ms — null for a late game or one from before it was timed. */
  time_ms?: number | null;
  /** Whether they revealed the hint. */
  hint_used?: boolean;
  /** Each guess, and which half of it was right. */
  guesses?: { make_correct: boolean; model_correct: boolean }[];
}

/** GET api/carspot/today — today's puzzle and my play of it, if any. */
export interface CarSpotToday {
  play: CarSpotPlay | null;
}

/** GET api/carspot/days/:date — one puzzle day, my play of it, and which day is today. */
export interface CarSpotDay {
  play_date: string;
  puzzle_number: number;
  play: CarSpotPlay | null;
  /** 'YYYY-MM-DD' in the game's timezone — the only clock the game runs on. */
  today: string;
}

/** The Daily Games, as the home feed's "played today" row names them. Trivia was retired. */
export type SpotGameKind = 'car' | 'auction' | 'hard';

/** A finished car game, spoiler-free: how it went, not what the car was. */
export interface SpotDayCar {
  difficulty: CarSpotDifficulty;
  won: boolean;
  attempts: number;
  hint_used: boolean;
  time_ms: number | null;
  /** One entry per guess: [make right, model right]. */
  grid: [boolean, boolean][];
  /** Yours only: whether it's on your card in the home feed. */
  shared?: boolean;
}

/**
 * A day's auction guess — its 0–100 score and how far off it was, in percent
 * (positive is over). Never the guess itself, which with the percentage
 * would give the price away.
 */
export interface SpotDayAuction { score: number; off_pct: number | null; bullseye: boolean; shared?: boolean }

/** A finished Guess the Car Hard game, spoiler-free. */
export interface SpotDayHard {
  won: boolean;
  attempts: number;
  hint_used: boolean;
  time_ms: number | null;
  score: number | null;
  /** One row per guess: make · model · generation · year, each hit, close (the year only) or miss. */
  grid: ('hit' | 'close' | 'miss')[][];
  shared?: boolean;
}

/** One member's Car Spotter day: each game null when it wasn't played. */
export interface SpotDayGames {
  car: SpotDayCar | null;
  auction: SpotDayAuction | null;
  /** Left out by a server from before the game. */
  hard?: SpotDayHard | null;
}

/** GET api/carspot/feed/today — today's games every Pro member has shared to the home feed (Pro only), and all of yours. `trivia` comes back null and is ignored. */
export interface SpotFeedToday {
  /** 'YYYY-MM-DD' in the game's timezone. */
  date: string;
  /** Pro members who've shared at least one of today's games, only those games, the latest share first. */
  players: (SpotDayGames & SpotDayEngagement & { user: User; played_at: string | null })[];
  me: SpotDayGames & SpotDayEngagement;
}

/** A member's day as something to like and comment on, filed under 'dailyplay'. Left out by an older server. */
export interface SpotDayEngagement {
  /** The day's own id, made from the date and the member. */
  internal_id?: string;
  like_count?: number;
  isLiked?: boolean;
  /** Who's liked it, by user_id — the first dozen. */
  likers?: string[];
  comment_count?: number;
}

// ── Polls ────────────────────────────────────────────────────────────────────

/**
 * What the create and edit forms send as the multipart `poll` field, as a
 * JSON string.
 *
 * On create the options are plain labels and the server mints ids. On an
 * edit they go back as `{ internal_id, label }` for every option the post
 * already had: the server keeps an option's votes by id, and an option with
 * votes that arrives unmatched makes it refuse the whole update rather than
 * throw those votes away. A new option added in the edit is still a string.
 */
export interface PollInput {
  question?: string;
  /** 2–6 options, in the order they'll be shown. */
  options: (string | { internal_id: string; label: string })[];
  /** Whether a member can move their vote to another option. Server default: true. */
  allow_change?: boolean;
  /** Hide who voted — the summary's `voters` come back empty. */
  anonymous?: boolean;
  /** ISO date after which the poll only shows results. */
  closes_at?: string | null;
}

/** The poll as the server returns it on a post — see `Post.poll`. */
export interface StoredPoll {
  question?: string | null;
  options: { internal_id: string; label: string }[];
  allow_change: boolean;
  anonymous: boolean;
  closes_at?: string | null;
}

/**
 * Someone who picked an option — the subset of a member the avatar stack and
 * the voter list need, sent inline so neither has to look anyone up.
 */
export interface PollVoter {
  user_id: string;
  username?: string;
  gallery?: { filename?: string }[] | null;
  profilePicture?: string | null;
  avatarColor?: string | null;
}

export interface PollOptionSummary {
  internal_id: string;
  label: string;
  count: number;
  /** A page of the people who chose this — capped (≤12); `voter_total` is all of them. */
  voters: PollVoter[];
  voter_total: number;
}

/**
 * A post's poll, tallied for whoever is asking.
 *
 * `my_option_id` is the viewer's own vote, which is what decides whether the
 * card shows plain choices or filled result bars. `closed` folds the closing
 * date in server-side so the client never compares clocks.
 */
export interface PollSummary {
  question?: string | null;
  total_votes: number;
  /**
   * The viewer's vote. Null when they haven't — and also null on lists the
   * server caches without a viewer (a plain `GET /api/post?user_id=`, a car's
   * feed). The home feed, the detail, `has_poll` lists and the vote responses
   * all resolve it.
   */
  my_option_id: string | null;
  closed: boolean;
  allow_change: boolean;
  /** No faces on the options — `voters` is empty on every one. */
  anonymous: boolean;
  closes_at?: string | null;
  options: PollOptionSummary[];
}

export interface StoryGroup {
  userId: string;
  user: User;
  stories: Post[];
  allSeen: boolean;
}

// ── Marketplace ──────────────────────────────────────────────────────────────

/** 'sale' — I have this. 'want' — I'm looking for this. */
export type ListingKind = 'sale' | 'want';

/** How the price works. 'amount' uses `price`; the other two ignore it. */
export type ListingPriceMode = 'amount' | 'free' | 'trade';

/** Pickup only, will ship, or either. */
export type ListingShipping = 'pickup' | 'ship' | 'both';

/**
 * How a browse is ordered. 'match' is the default and is the whole point of
 * the marketplace: listings that fit a car in your garage float to the top,
 * nearest first underneath.
 */
export type ListingSort = 'match' | 'recent' | 'price_asc' | 'price_desc' | 'distance';

/**
 * A thing for sale, or a thing wanted.
 *
 * Its own collection on the server rather than a Post with `type: 'listing'` —
 * which is why `price` is a number here and `condition` is a 0-5 index rather
 * than whatever the seller typed. See horacio's models/Listing.js.
 *
 * The old post-shaped listings still exist (the migration hasn't run), so
 * anything that can be handed either still goes through `Post`.
 */
export interface Listing {
  _id?: string;
  internal_id: string;
  user_id: string;
  entry_type?: string;
  status?: 'published' | 'draft';
  private?: boolean;

  kind: ListingKind;
  /** One of ListingMeta.categories — 'car', 'part', 'diecast' and so on. */
  category: string;
  title?: string;
  body?: string;
  gallery?: GalleryItem[];

  /** 0-5, indexing ListingMeta.conditions. Sale only, and genuinely optional. */
  condition?: number | null;
  price?: number | null;
  /** What it was before the seller dropped it — shown as a price cut. */
  previous_price?: number | null;
  obo?: boolean;
  price_mode?: ListingPriceMode;
  /** Want ads only: the top of the buyer's range. */
  willing_to_pay?: number | null;
  shipping?: ListingShipping;

  /** The garage car this is for, when the seller picked one. */
  car_id?: string | null;
  make?: string | null;
  model?: string | null;
  make_handle?: string | null;
  model_handle?: string | null;
  /** One generation of the model ("993"), when it has more than one. */
  generation?: string | null;
  generation_handle?: string | null;
  year?: string | null;
  trim?: string | null;
  color?: string | null;
  vin?: string | null;
  mileage?: string | null;
  part_number?: string | null;

  /** Nested, not spread across the top level — only a diecast listing has them. */
  diecast?: {
    brand?: string | null;
    rarity?: string | null;
    in_packaging?: boolean;
    is_limited_edition?: boolean;
    /** Written by the AI analysis step. */
    ai_notes?: string | null;
    estimated_value_low?: number | null;
    estimated_value_high?: number | null;
  } | null;

  /** A listing has a location of its own — usually, but not always, the seller's. */
  zip?: string | null;
  cityState?: string | null;
  state?: string | null;
  region?: string | null;
  location_lat?: number | null;
  location_lng?: number | null;

  /** Empty means public; with `also_public` false it's those groups only. */
  group_ids?: string[];
  also_public?: boolean;

  sold?: boolean;
  sold_at?: string | null;

  created_at?: string;
  updated_at?: string;

  // ── Added by the server per request, not stored ─────────────────────────
  user?: User;
  like_count?: number;
  comment_count?: number;
  has_liked?: boolean;
  tags?: Tag[];
  /** True when this fits a car the viewer owns — what the default sort floats. */
  matches_garage?: boolean;
  /** Only present when the browse was measured from somewhere. */
  distance_miles?: number;
}

/**
 * The filter vocabulary, straight from the server.
 *
 * Fetched rather than hardcoded so the marketplace's categories and condition
 * labels can't drift between the app and the collection they describe.
 */
export interface ListingMeta {
  kinds: ListingKind[];
  categories: string[];
  /** Six labels, worst to best: index is the stored `condition`. */
  conditions: string[];
  price_modes: ListingPriceMode[];
  shipping: ListingShipping[];
  default_radius_miles: number;
  max_radius_miles: number;
}

/** Everything the browse endpoint takes. Location comes from useLocationFilter. */
export interface ListingBrowseParams extends EventLocationParams {
  kind?: ListingKind;
  /** Comma-separated on the wire — one or several category keys. */
  category?: string;
  q?: string;
  min_price?: number;
  max_price?: number;
  /** A floor on the 0-5 scale: "Good or better". */
  condition_min?: number;
  shipping?: ListingShipping;
  group_id?: string;
  user_id?: string;
  /** One make, a model of it, a generation of that — names or handles. */
  make?: string;
  model?: string;
  generation?: string;
  /** Omitted excludes sold; 'true' shows only sold; 'all' shows both. */
  sold?: 'true' | 'all';
  sort?: ListingSort;
  page?: number;
  limit?: number;
}

/** What the browse endpoint answers with. */
export interface ListingBrowseResponse {
  entries: Listing[];
  total: number;
  sort: ListingSort;
  /** Near me was asked for and the viewer has no zip to measure from. */
  near_unavailable?: boolean;
}

/** The detail endpoint: the listing plus everything it points at. */
export interface ListingDetailResponse {
  entry: Listing;
  user: User | null;
  /** The garage car it's tagged to, when there is one. */
  car: GarageCar | null;
  /** The groups it was posted into — only the ones still around. */
  groups: Group[];
  like_count: number;
  comment_count: number;
  has_liked: boolean;
  tags: Tag[];
}

/** The seller's dashboard, split server-side so the app makes one call. */
export interface MyListingsResponse {
  listings: Listing[];
  wants: Listing[];
  sold: Listing[];
  counts: { listings: number; wants: number; sold: number; total: number };
}

export interface Event {
  _id?: string;
  internal_id: string;
  user_id: string;
  title?: string;
  body?: string;
  gallery?: GalleryItem[];
  event_date?: string;
  event_time?: string;
  location?: string;
  location_lat?: number;
  location_lng?: number;
  type?: string;
  category?: string;
  featured?: boolean;
  created_at?: string;
  user?: User;
}

/**
 * Society event — the rebuilt model. When it happens is a schedule, not a date
 * column, so `occurrence_date` is what the server computed for a given day and
 * `next_occurrence` is the soonest one still ahead.
 */
/** The car an attendee is bringing — just enough for a thumbnail and a name. */
export interface AttendeeCar {
  internal_id: string;
  title?: string;
  year?: string;
  make?: string;
  model?: string;
  profile_image?: string | null;
  gallery?: GalleryItem[];
}

/** Someone attending an event date, and the car they're bringing (null for none). */
export type EventAttendee = User & { car?: AttendeeCar | null };

export interface SocietyEvent {
  _id?: string;
  internal_id: string;
  user_id: string;
  entry_type?: string;
  title?: string;
  body?: string;
  gallery?: GalleryItem[];
  category?: string;

  frequency?: 'single' | 'weekly' | 'biweekly' | 'monthly' | 'annually';
  date?: string;
  /** Single events only: the last day of a multi-day event, inclusive. */
  end_date?: string | null;
  weekdays?: number[];
  week_ordinals?: number[];
  day_of_month?: number;
  anchor_date?: string;
  until_date?: string;
  exceptions?: string[];
  start_time?: string;
  end_time?: string;

  /** Set on expanded rows: the date this particular occurrence falls on. */
  occurrence_date?: string;
  /** "YYYY-MM-DD" for the occurrence. */
  day?: string;
  next_occurrence?: string | null;
  /** Human-readable schedule, e.g. "Every other Sunday". */
  schedule_label?: string;

  location?: string;
  location_url?: string;
  location_lat?: number;
  location_lng?: number;
  location_place_id?: string;
  /** Typed "City, ST", used to place an event whose address wasn't picked. */
  location_city_state?: string;
  /** Resolved by the server from the place — never typed. */
  location_zip?: string;
  location_state?: string;
  /** Key from constants/regions; what the Location filter matches on. */
  region?: string;

  group_id?: string;
  event_organizer?: string;
  /** Officially run or backed by ORS — earns the "ORS Event" badge. */
  ors_sponsored?: boolean;
  /** The ORS team is attending this date — "ORS will be attending". */
  ors_attending?: boolean;
  /** The date the interest fields answer for, "YYYY-MM-DD". */
  interest_day?: string | null;
  interested_count?: number;
  is_interested?: boolean;
  /** A few profiles for the avatar stack on cards, each with the car they're bringing. */
  interested_preview?: EventAttendee[];
  /** The car the viewer said they're bringing on this date — null for none. */
  my_car_id?: string | null;
  created_at?: string;
  user?: User;
}

/** One car a group is about — a make, or one model of it. See horacio's helpers/groupCars. */
export interface GroupCar {
  make: string;
  model?: string | null;
  /** One generation of the model — "993" of a 911. Describes the group; it's still on the model's page. */
  generation?: string | null;
}

export interface Group {
  _id?: string;
  internal_id: string;
  user_id: string;
  /** The car make it's about, if any — and optionally one model of it. The first of `group_cars`, mirrored. */
  group_make?: string | null;
  group_model?: string | null;
  /** Every car it's about — makes, each optionally one model. See utils/groupCars. */
  group_cars?: GroupCar[];
  title?: string;
  body?: string;
  subtitle?: string;
  gallery?: GalleryItem[];
  banners?: GalleryItem[];
  region?: string;
  type?: string;
  category?: string;
  created_at?: string;
  membership?: { member_type: 'basic' | 'admin'; status: string };
  member_count?: number;
  /** Hidden from the public list — members join by invitation. */
  private?: boolean;
}

export interface GroupMember {
  _id?: string;
  user_id: string;
  group_id: string;
  member_type: 'basic' | 'admin';
  status: 'active' | 'pending' | 'invited' | 'declined';
  created_at?: string;
  declined_at?: string;
  user?: User;
}

export interface Article {
  _id?: string;
  internal_id: string;
  user_id: string;
  title?: string;
  body?: string;
  gallery?: GalleryItem[];
  banners?: GalleryItem[];
  type?: string;
  category?: string;
  car_id?: string;
  created_at?: string;
  user?: User;
}

/** One day of a rally's itinerary. */
/**
 * A post from one of your groups, as the home feed sees it.
 *
 * Three collections flattened into one shape by the server — `kind` is the only
 * thing that says which, and it decides both the card's label and which section
 * of the group "view more" opens.
 */
export interface GroupActivityItem {
  internal_id: string;
  kind: 'discussion' | 'news' | 'resource';
  group_id: string;
  user_id: string;
  title?: string;
  body?: string;
  category?: string;
  url?: string;
  gallery?: GalleryItem[];
  upvotes?: number;
  downvotes?: number;
  /** Likes and comments, from horacio's enrichEntries — see GroupItemActions. */
  like_count?: number;
  comment_count?: number;
  isLiked?: boolean;
  likers?: string[];
  created_at?: string;
  user?: {
    user_id: string;
    username?: string;
    profile?: string[];
    gallery?: GalleryItem[];
    accountType?: string;
  } | null;
  group?: { internal_id: string; title?: string; gallery?: GalleryItem[] } | null;
}

/**
 * One row in an address field's suggestion list.
 *
 * `primary` and `secondary` arrive already split — the venue name and the
 * address under it — rather than as one string to re-split on a comma, which
 * gets it wrong for any place whose name contains one.
 */
export interface PlacePrediction {
  place_id: string;
  primary: string;
  secondary: string | null;
  description: string;
}

/** A chosen prediction, resolved to somewhere a pin can go. */
export interface PlaceDetail {
  place_id: string;
  name: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
}

/**
 * Where a post was made — a Google place, picked in the composer's "Add a
 * location". Stored on the post as picked; `place_id` is what groups posts
 * into one place.
 */
export interface PostPlace {
  place_id: string;
  name: string;
  address?: string | null;
  lat: number;
  lng: number;
}

/** A place you've posted at before — the composer's recent places. */
export interface RecentPostPlace extends PostPlace {
  last_used: string;
}

/** A place on the posts map: one pin, however many posts were made there. */
export interface PostMapPlace extends PostPlace {
  count: number;
  latest_at: string;
  /** A photo from its latest post with one — a filename, for imageUrl. */
  cover?: string | null;
}

/** The posts map's filters, as query params. */
export interface PostMapParams {
  north: number; south: number; east: number; west: number;
  /** How far back: '' (any time), 'week', 'month' or 'year'. */
  since?: '' | 'week' | 'month' | 'year';
  /** Whose posts: everyone's, the people you follow (and you), or only yours. */
  who?: 'everyone' | 'following' | 'mine';
}

/**
 * The events Location filter, as query params. `near_lat`/`near_lng` is the
 * device's position; `near: 'me'` asks the server to use the member's saved
 * zip instead; `region` is a key from constants/regions.
 */
export interface EventLocationParams {
  region?: string;
  near?: 'me';
  near_lat?: number;
  near_lng?: number;
  radius?: number;
}

/**
 * Where a member stands against an allowance that resets on the 1st — posts
 * and events. `limit` and `resets_at` are null for Pro.
 */
export interface MonthlyUsage {
  used: number;
  limit: number | null;
  remaining: number | null;
  reached: boolean;
  resets_at: string | null;
  /** The reset as a calendar date, `YYYY-MM-DD` — always the 1st. Absent from older servers. */
  resets_on?: string | null;
  isPro: boolean;
}

export interface RallyDay {
  title?: string;
  subtitle?: string;
  date?: string | null;
  description?: string;
  /** Mirrors a gallery entry's shape rather than being a bare filename. */
  image?: { filename?: string } | null;
}

export interface RallyFaqItem {
  question: string;
  answer?: string;
}

export interface Rally {
  _id?: string;
  internal_id: string;
  user_id: string;
  title?: string;
  body?: string;
  gallery?: GalleryItem[];
  hero_image?: string;
  /**
   * Route or venue map — one image, shown as its own section. A filename in the
   * images bucket, same as hero_image.
   */
  map_image?: string;
  event_date?: string;
  /**
   * The last day of the run; absent on a one-day rally. `event_dates` holds
   * every day of the span expanded out, which is what the calendars read.
   */
  end_date?: string | null;
  event_dates?: string[];
  event_time?: string;
  location?: string;
  location_url?: string;
  location_lat?: number;
  location_lng?: number;
  location_place_id?: string;
  group_id?: string;
  slots_available?: number;
  attendee_limit?: number;
  /** An Airtable form URL — the rally's registration form. */
  form_id?: string;
  /** The itinerary — one entry per day of the run, in order. */
  days?: RallyDay[];
  /** Admin-authored FAQ, rendered as accordions. Array order is display order. */
  faqs?: RallyFaqItem[];
  /** Populated by the server from `attending_members`. */
  attending_members_data?: User[];
  /** Where in the country it runs — a key from constants/regions, set by hand on the rally form. */
  region?: string | null;
  /**
   * Rally livery, `#rrggbb`. Paints the rally's calendar tile as a gradient.
   * Either may be absent — see rallyColors() in utils/rally.
   */
  primary_color?: string | null;
  secondary_color?: string | null;
  attending_members?: string[];
  type?: string;
  category?: string;
  featured?: boolean;
  created_at?: string;
  user?: User;
}

/**
 * A car model's page that a group discussion or resource also shows on. Still
 * one item — one thread, one set of votes — listed in more than one place.
 */
export interface CrossModel {
  make: string;
  model: string;
  make_handle?: string;
  model_handle?: string;
}

/** Where a new discussion or resource also goes, asked for when it's posted. */
export interface CrossPosts {
  also_models?: CrossModel[];
  also_groups?: string[];
}

export interface GroupDiscussionPost {
  _id?: string;
  internal_id: string;
  user_id: string;
  /**
   * The group it lives in — or null for a post on a car model's page, which
   * carries `make` and `model` instead.
   */
  group_id?: string | null;
  make?: string | null;
  model?: string | null;
  /** Model pages a group post was cross-posted to — see CrossPosts. */
  also_models?: CrossModel[];
  /** Groups a model-page post was cross-posted to. */
  also_groups?: string[];
  title?: string;
  body?: string;
  gallery?: GalleryItem[];
  type?: string;
  category?: string;
  /** Its optional link — http(s), checked by the server. */
  url?: string;
  upvotes?: number;
  downvotes?: number;
  /**
   * Who voted and which way, so the thumbs can show *your* vote.
   *
   * Without it the client couldn't tell an unvoted post from one you'd already
   * voted on, and since the server toggles, pressing up twice made the count
   * go down — which read as the feature being broken.
   */
  votes?: { user_id: string; vote_type: 'up' | 'down' }[];
  created_at?: string;
  user?: User;
}

export interface GroupNewsPost {
  _id?: string;
  internal_id: string;
  user_id: string;
  group_id: string;
  title?: string;
  body?: string;
  gallery?: GalleryItem[];
  category?: string;
  url?: string;
  image?: string;
  upvotes?: number;
  downvotes?: number;
  /**
   * Who voted and which way, so the thumbs can show *your* vote.
   *
   * Without it the client couldn't tell an unvoted post from one you'd already
   * voted on, and since the server toggles, pressing up twice made the count
   * go down — which read as the feature being broken.
   */
  votes?: { user_id: string; vote_type: 'up' | 'down' }[];
  created_at?: string;
  user?: User;
}

export interface GroupResource {
  _id?: string;
  internal_id: string;
  user_id: string;
  /**
   * The group it lives in — or null for a post on a car model's page, which
   * carries `make` and `model` instead.
   */
  group_id?: string | null;
  make?: string | null;
  model?: string | null;
  /** Model pages a group post was cross-posted to — see CrossPosts. */
  also_models?: CrossModel[];
  /** Groups a model-page post was cross-posted to. */
  also_groups?: string[];
  title?: string;
  body?: string;
  gallery?: GalleryItem[];
  type?: string;
  category?: string;
  url?: string;
  upvotes?: number;
  downvotes?: number;
  /** See GroupDiscussionPost.votes. */
  votes?: { user_id: string; vote_type: 'up' | 'down' }[];
  created_at?: string;
  user?: User;
}

export interface CarGalleryAlbum {
  _id?: string;
  internal_id: string;
  car_id: string;
  user_id?: string;
  title?: string;
  body?: string;
  type?: string;
  gallery?: GalleryItem[];
  created_at?: string;
  /** Batched by the car's mods/galleries endpoints — see withEngagement. */
  like_count?: number;
  isLiked?: boolean;
  comment_count?: number;
}

export interface CarTask {
  _id?: string;
  internal_id: string;
  car_id: string;
  user_id?: string;
  title?: string;
  body?: string;
  /** Optional reference — a parts listing, a discussion thread, a how-to. */
  link?: string;
  status?: string;
  completed?: boolean;
  position?: number;
  category?: string;
  /** Optional — null when the task has none. */
  priority?: 'critical' | 'high' | 'medium' | 'low' | null;
  /** Photos of the job — shown when the task is opened out. */
  gallery?: GalleryItem[] | null;
  created_at?: string;
}

export interface Mod {
  _id?: string;
  internal_id: string;
  car_id: string;
  user_id?: string;
  title?: string;
  body?: string;
  type?: string;
  category?: string;
  gallery?: GalleryItem[];
  status?: string;
  created_at?: string;
  /** Batched by the car's mods/galleries endpoints — see withEngagement. */
  like_count?: number;
  isLiked?: boolean;
  comment_count?: number;
}

/**
 * An entry in a car's journal — a note, a memory, a bit of its history,
 * written by its owner. Just a title, the words and photos. See horacio's
 * models/CarJournal.
 */
export interface CarJournalEntry {
  internal_id: string;
  car_id: string;
  user_id?: string;
  title?: string;
  body?: string;
  gallery?: GalleryItem[];
  created_at?: string;
  updated_at?: string;
}

export interface Message {
  _id?: string;
  internal_id: string;
  thread_id: string;
  sender_id: string;
  recipient_id: string;
  subject?: string;
  /** Empty when the message is a photo alone. */
  body?: string;
  /** Up to four photos, sent on the `gallery` part — same shape as a comment's. */
  gallery?: GalleryItem[];
  /** Inbox rows only: the body, or "📷 Photo" for a message with none. */
  preview?: string;
  read?: boolean;
  created_at?: string;
  sender?: User;
  recipient?: User;
}

export interface Notification {
  _id?: string;
  internal_id: string;
  recipient_id: string;
  sender_id?: string;
  type: string;
  content_type?: string;
  content_id?: string;
  message: string;
  read_status?: boolean;
  archived?: boolean;
  createdAt?: string;
  sender?: User;
  /** On a liked comment: what the comment said (the server reads it live). */
  comment_preview?: string;
  /**
   * Free-form payload per notification type. `resolution` is stamped by the
   * server when a request that carried buttons has been settled — every admin
   * holds their own copy of a group join request, so this is how a copy learns
   * that someone else already answered it.
   */
  metadata?: {
    resolution?: 'approved' | 'denied' | 'accepted' | 'declined';
    resolved_by?: string;
    resolved_at?: string;
    /**
     * On `group_join_denied`: the admin who turned the request down, so the
     * row can offer to message them without relying on the populated sender.
     */
    admin_user_id?: string;
    admin_username?: string;
    group_id?: string;
    group_title?: string;
    [key: string]: unknown;
  };
}

export interface Tag {
  _id?: string;
  internal_id: string;
  post_id: string;
  tag_internal_id: string;
  tag_entry_type: 'car' | 'user';
  tagged_user?: User;
  tagged_car?: GarageCar;
}

// ── Driving routes ───────────────────────────────────────────────────────────

/** Derived stats. Computed server-side from the recorded track — see
 *  horacio/helpers/routeGeometry.js. All distances in metres, speeds in m/s. */
export interface RouteStats {
  distance_meters: number;
  duration_ms: number;
  /** Time spent moving; excludes stops. */
  moving_ms: number;
  /** Averaged over moving time, not elapsed. */
  avg_speed: number;
  max_speed: number;
  elevation_gain: number;
  /** Degrees of turning per kilometre. */
  turn_per_km: number;
  /** turn_per_km normalised to 0-100. */
  curviness: number;
  bounds?: { min_lat: number; max_lat: number; min_lng: number; max_lng: number };
  start_point?: { lat: number; lng: number };
  end_point?: { lat: number; lng: number };
  sample_count?: number;
}

/** A place near the driver, offered when naming a pit stop. */
export interface NearbyPlace {
  place_id: string;
  name: string;
  category?: string | null;
  lat?: number;
  lng?: number;
  /** Metres from the driver. */
  distance?: number | null;
}

/** Somewhere worth stopping, dropped while recording. */
export interface RoutePitStop {
  /** Stable handle — what a photo's `pit_stop_id` points at. */
  id?: string;
  lat: number;
  lng: number;
  t?: number;
  label?: string;
  note?: string;
  place_id?: string;
}

/** What the drive was like — see constants/routeConditions. */
export type RouteCondition =
  | 'day' | 'night' | 'dusk' | 'sunny' | 'overcast' | 'rainy'
  | 'foggy' | 'snowy' | 'icy' | 'wet' | 'windy' | 'traffic';

/**
 * Someone who drove a route: the creator (always first) or anyone who's said
 * "I drove this" since. Everything but who is optional.
 */
export interface RouteDriver {
  user_id: string;
  duration_ms?: number | null;
  driven_on?: string | null;
  conditions?: RouteCondition[];
  added_at?: string;
  is_creator?: boolean;
  /** The quickest logged time, when more than one driver gave one. */
  is_fastest?: boolean;
  user?: User | null;
}

/**
 * A photo in a route's gallery. The owner's own (from the save form) carry no
 * `user_id`; one anyone else added carries theirs, and `user` on the detail.
 */
export interface RouteGalleryItem extends GalleryItem {
  user_id?: string;
  user?: User | null;
  /** The pit stop it was taken at, if any — a `RoutePitStop.id`. */
  pit_stop_id?: string;
  added_at?: string;
}

/** One leg of a route's directions: a road, how far along it, how you joined. */
export interface RouteStep {
  road: string;
  meters: number;
  /** 'continue' | 'left' | 'right' | 'slight left' | 'sharp right' | … */
  turn?: string | null;
}

export interface DrivingRoute {
  _id?: string;
  internal_id: string;
  user_id: string;
  entry_type?: 'route';
  title?: string;
  body?: string;
  gallery?: RouteGalleryItem[];
  private?: boolean;

  /**
   * How the shape was made. `recorded` (or absent, for every route before the
   * field existed) means the phone rode along and every stat was measured.
   * `plotted` means the ends and the roads between were marked on a map after
   * the fact: distance and shape are real, and time, speed and elevation are
   * null — nothing was there to measure them. See `isPlottedRoute`.
   */
  source?: 'recorded' | 'plotted';
  /** A plotted route's pins in order: start, roads pulled through, finish. */
  waypoints?: { lat: number; lng: number }[];
  /** The day a plotted drive happened, if the member said. ISO date. */
  driven_on?: string | null;
  /** Encoded polyline (precision 5) of the simplified path. */
  polyline?: string;
  /** Speed (m/s) at each polyline point, same length and order. Drives the
   *  red→green speed gradient on traces and maps. Empty on a plotted route. */
  speed_profile?: number[];
  stats?: RouteStats;

  /**
   * The named roads this drive followed, resolved once when the route was saved
   * and stored server-side. Reading them costs no map API calls.
   */
  directions?: RouteStep[];
  pit_stops?: RoutePitStop[];
  directions_status?: 'pending' | 'ready' | 'unavailable';

  /** Creator's subjective 1-5 rating, shown next to the computed curviness. */
  technical_rating?: number;
  surface?: 'paved' | 'mixed' | 'dirt';
  start_place?: string;
  end_place?: string;
  car_id?: string;
  /** The creator's conditions on the drive. */
  conditions?: RouteCondition[];
  /** Everyone who drove it, the creator first. Detail responses only. */
  drivers?: RouteDriver[];

  /**
   * Groups the route was shared into, the way a post carries them. With groups
   * and `also_public` false it lives only in those groups. On the detail
   * response this also includes groups attached by the older group Tag.
   */
  group_ids?: string[];
  also_public?: boolean;

  /** The score — upvotes minus downvotes — which the "Top" sort orders by. */
  vote_count?: number;
  upvotes?: number;
  downvotes?: number;
  /** The viewer's own vote. Only present when the request was signed in. */
  user_vote?: RouteVote;
  like_count?: number;
  has_liked?: boolean;
  /** Same as has_liked — the name the like rail reads elsewhere. */
  isLiked?: boolean;
  /** The newest likers' ids, up to twelve — the faces beside the heart. */
  likers?: string[];
  comment_count?: number;

  created_at?: string;
  updated_at?: string;
}

export type RouteVote = 'up' | 'down' | null;

/**
 * Whether a route was plotted rather than driven with the phone recording.
 * The timed stats on a plotted route are null, so anything that prints a
 * duration or a speed asks this first.
 */
export const isPlottedRoute = (route?: Pick<DrivingRoute, 'source'> | null) => route?.source === 'plotted';

/** What POST /api/routes/plot returns: the roads through a set of pins. */
export interface RoutePlotPreview {
  polyline: string;
  stats: RouteStats;
  /** Under the shortest distance the server will save. */
  too_short: boolean;
}

/** What GET /api/routes/:id returns. */
export interface DrivingRouteDetail {
  entry: DrivingRoute;
  user?: User;
  /** The score. */
  vote_count: number;
  upvotes?: number;
  downvotes?: number;
  user_vote?: RouteVote;
  /** Legacy: whether your vote is an upvote. Prefer `user_vote`. */
  has_voted: boolean;
  like_count?: number;
  has_liked?: boolean;
  likers?: string[];
  comment_count?: number;
}

/** What POST /api/routes/upvote and /downvote return. */
export interface RouteVoteResult {
  action: string;
  score: number;
  vote_count: number;
  upvotes: number;
  downvotes: number;
  user_vote: RouteVote;
}

export type RouteSort = 'recent' | 'votes' | 'likes' | 'distance' | 'curviness' | 'duration';

/** Query params accepted by GET /api/routes.
 *  `min_distance`/`max_distance` are in KILOMETRES — the API multiplies by 1000
 *  to compare against `stats.distance_meters`. The UI works in miles, so it
 *  converts before calling. */
export interface RouteListParams {
  page?: number;
  limit?: number;
  sort?: RouteSort;
  user_id?: string;
  scope?: 'protected';
  /** The home feed's order, for its routes: only from people you follow when the feed is. */
  feed_scope?: 'auto' | 'following';
  surface?: string;
  car_id?: string;
  /** Routes shared into this group — powers the group's Routes section. */
  group_id?: string;
  min_distance?: number;
  max_distance?: number;
  min_curviness?: number;
  max_curviness?: number;
  min_technical?: number;
  /** Matched against the title and both ends' place names. */
  q?: string;
  /** The shared Location filter — see useLocationFilter. */
  near?: 'me';
  radius?: number;
  region?: string;
}

// Paginated response envelope
/** A Shopify CDN image. Append `?width=<n>` to have Shopify resize it. */
export interface ShopImage {
  url: string;
  alt: string;
  width?: number;
  height?: number;
}

/** One buyable option of a product — a size, a colourway. */
export interface ShopVariant {
  /** Shopify gid, `gid://shopify/ProductVariant/…`. */
  id: string;
  internal_id: string;
  numeric_id: string;
  /** "S", "Black / XL". */
  label: string;
  sku?: string | null;
  /** Whole currency units, not cents. */
  price: number | null;
  compare_at_price?: number | null;
  currency?: string | null;
  available: boolean;
  inStock: boolean;
  options: { name: string; value: string }[];
  image?: ShopImage | null;
  /** Shopify checkout with this variant already in the cart. */
  checkout_url: string;
}

/**
 * A product in the merch shop, as horacio flattens it from Shopify
 * (horacio/services/shopify.js). Products are managed in the Shopify admin;
 * the app only reads them and sends buyers to `url` / `checkout_url`.
 */
export interface ShopProduct {
  /** Shopify gid, `gid://shopify/Product/…`. */
  id: string;
  /** The handle again — what lists key on. */
  internal_id: string;
  /** Shopify's URL segment; the product page is `url`. */
  handle: string;
  title: string;
  /** Shopify's product type, when set. */
  subtitle?: string | null;
  vendor?: string | null;
  tags?: string[];
  /** Plain text. */
  description?: string;
  /** HTML, as written in the Shopify admin — strip before rendering. */
  body?: string;
  /** Lowest variant price; `price_max` is the highest. Whole currency units. */
  price: number | null;
  price_max?: number | null;
  compare_at_price?: number | null;
  currency?: string;
  inStock: boolean;
  options?: { name: string; values: string[] }[];
  /** Empty for a product with no options — then `checkout_url` is set. */
  variants?: ShopVariant[];
  checkout_url?: string | null;
  gallery?: ShopImage[];
  /** The product page on the Shopify store. */
  url: string;
  status?: 'published';
  created_at?: string;
  updated_at?: string;
}

/**
 * One row of the concierge page — a service the society offers, as the
 * admin wrote it up: what it is, the kinds of work it covers, the platform
 * it's for (an auction house, the marketplace), a link, and photos.
 */
export type ConciergeService = 'detailing' | 'mechanical' | 'photography' | 'auction';
export type ConciergePlatform = 'bat' | 'marketplace' | 'cab';
export interface ConciergeRow {
  internal_id: string;
  title: string;
  description?: string;
  services: ConciergeService[];
  platform?: ConciergePlatform | null;
  url?: string | null;
  gallery?: GalleryItem[];
  sort_order?: number;
  created_at?: string;
}

/**
 * One of the society's own sponsored auctions — a car ORS is running on
 * Bring a Trailer (or elsewhere), as the admin entered it on the web
 * dashboard. Live while `ends_at` is ahead; after that it's a past result.
 */
export type SponsoredAuctionSource = 'bat' | 'carsandbids' | 'other';
export interface SponsoredAuction {
  internal_id: string;
  /** The listing on the auction site. */
  url: string;
  source: SponsoredAuctionSource;
  title: string;
  subtitle?: string | null;
  /** S3 filenames, the cover first — resolve with imageUrl. */
  images: string[];
  /** ISO. */
  ends_at: string;
  current_bid?: number | null;
  /** The final price, once it's ended. */
  price?: number | null;
  /** Whether it sold at `price`, rather than being bid to it. */
  sold?: boolean | null;
  created_at?: string;
}

/** A Shopify collection — one of the shop's categories. */
export interface ShopCollection {
  handle: string;
  title: string;
}

export interface ShopProductList {
  entries: ShopProduct[];
  total: number;
  collection?: { handle: string; title: string } | null;
  page?: { hasNextPage: boolean; endCursor: string | null };
}

export interface PaginatedResponse<T> {
  entries: T[];
  total: number;
  index: number;
  limit: number;
  /**
   * Set when a listing was asked for "near me" and the viewer has no zip to
   * measure from — the list comes back unfiltered and the screen says so.
   */
  near_unavailable?: boolean;
}

// Like info
export interface LikeInfo {
  document_id: string;
  count?: number;
  total?: number;
  liked?: boolean;
  hasLiked?: boolean;
  users?: User[];
}

// Auth response
export interface LoginResponse extends User {
  userToken: string;
}

// Podcast show
export interface Podcast {
  _id?: string;
  internal_id: string;
  title: string;
  short_description?: string;
  description?: string;
  author?: string;
  artwork_filename?: string;
  language?: string;
  categories?: string[];
  explicit?: boolean;
  website?: string;
  status?: string;
  user?: User;
  created_at?: string;
}

// Podcast episode
export interface PodcastEpisode {
  _id?: string;
  internal_id: string;
  podcast_id: string;
  title: string;
  description?: string;
  audio_url: string;
  audio_filename?: string;
  audio_size?: number;
  audio_duration?: number;
  episode_number?: number;
  season_number?: number;
  episode_type?: 'full' | 'trailer' | 'bonus';
  explicit?: boolean;
  published_at?: string;
  status?: string;
  created_at?: string;
}

/**
 * A group you were invited to and turned down.
 *
 * The membership row survives the decline so nobody can invite you again — see
 * horacio's GroupMember.status. This is that row, with its group attached, so
 * the only person allowed to lift it can see it.
 */
export interface DeclinedInvite {
  group_id: string;
  declined_at?: string;
  group: Group;
}

/**
 * What can be reported.
 *
 * Mirrors the keys in horacio's `reportController.MODEL_MAP` — anything not on
 * that map comes back a 400 from a button that looked like it worked.
 */
export type ReportableType =
  | 'post' | 'car' | 'garagecar' | 'comment' | 'user'
  | 'mod' | 'cargallery' | 'event' | 'project'
  | 'groupdiscussion' | 'groupresource';

/**
 * One row of the notification settings table.
 *
 * Served by horacio (helpers/notificationPrefs) rather than duplicated here,
 * so a new notification type appears in both apps without a release. `push`
 * and `email` are the *defaults* — what a member gets before they've saved
 * anything.
 */
export interface NotificationType {
  key: string;
  label: string;
  /** Section heading the row sits under. Absent on an older server. */
  group?: string;
  push: boolean;
  email: boolean;
  /** Account and safety notices, which can't be switched off. */
  locked?: boolean;
}

/** What a member saved: `{ comment: { push: true, email: false }, … }`. */
export type NotificationSettings = Record<string, { push: boolean; email: boolean }>;

/**
 * What a vote call answers with.
 *
 * The counters come back from the server rather than being guessed at by the
 * client, and `user_vote` says which way you now stand so the thumbs can
 * colour themselves without re-deriving it from the votes array.
 */
export interface GroupVoteResult {
  success: boolean;
  action: string;
  upvotes: number;
  downvotes: number;
  user_vote: 'up' | 'down' | null;
}

// ── Marketplace conversations ────────────────────────────────────────────────
// Listings themselves are the browse screen's business; everything below is the
// messaging side of the marketplace, which is a separate collection on the
// server (models/MarketplaceThread) and a separate inbox here. Nothing in this
// block touches `Message`, and nothing in it counts towards the main inbox
// badge — that separation is the whole reason the server keeps them apart.

/** Which side of a conversation the viewer is on. */
export type MarketplaceRole = 'seller' | 'buyer';

/** The query's `role` param, which names the same two sides from outside. */
export type MarketplaceRoleFilter = 'as_seller' | 'as_buyer';

/**
 * The listing as a conversation remembers it.
 *
 * Snapshotted on the thread rather than joined from the listing, so a
 * conversation row draws without an extra fetch and still draws after the
 * listing is deleted. `available` is the server's own answer to "can this still
 * be bought" — not `sold` inverted, since a deleted listing is neither.
 */
export interface MarketplaceThreadListing {
  listing_id: string;
  title: string;
  photo?: GalleryItem | null;
  price?: number | null;
  price_mode: ListingPriceMode;
  currency: string;
  /** Empty on a thread whose snapshot predates the field. */
  kind: ListingKind | '';
  category: string;
  sold: boolean;
  deleted: boolean;
  available: boolean;
}

/**
 * One marketplace conversation, as the viewer sees it.
 *
 * `role`, `unread_count` and `archived` are all the *viewer's* — the server
 * never sends the other participant's counters, so a seller can't tell that a
 * buyer archived them.
 */
export interface MarketplaceThread {
  internal_id: string;
  entry_type?: 'marketplace_thread';
  listing_id: string;
  role: MarketplaceRole;
  seller_id: string;
  buyer_id: string;
  listing: MarketplaceThreadListing;
  other_user_id: string;
  other_user?: User | null;
  last_message_at?: string;
  last_message_preview: string;
  last_message_sender_id?: string | null;
  message_count: number;
  unread_count: number;
  archived: boolean;
  created_at?: string;
  updated_at?: string;
}

/** One message inside a conversation. At most one photo, in the usual shape. */
export interface MarketplaceMessage {
  internal_id: string;
  entry_type?: 'marketplace_message';
  thread_id: string;
  listing_id?: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  gallery: GalleryItem[];
  read: boolean;
  read_at?: string | null;
  created_at?: string;
}

/** `GET /threads/:id` — a page of messages, oldest→newest, plus the thread. */
export interface MarketplaceThreadPage {
  total: number;
  page: number;
  limit: number;
  has_more: boolean;
  thread: MarketplaceThread;
  entries: MarketplaceMessage[];
}

/**
 * The marketplace badge.
 *
 * `by_listing` is what lets a seller's own listing say "3 people are asking
 * about this one" without a request per row.
 */
/**
 * Every unread count the app's chrome shows, from one poll:
 * `GET /api/notifications/badges`. Replaces three polls that each asked the
 * server the same kind of question every thirty seconds.
 */
export interface Badges {
  notifications: number;
  messages: number;
  marketplace: MarketplaceUnreadCount;
}

export interface MarketplaceUnreadCount {
  count: number;
  threads: number;
  by_listing: {
    listing_id: string;
    listing_title: string;
    count: number;
    threads: number;
  }[];
}


// ── Custom alerts ────────────────────────────────────────────────────────────

/**
 * The thing that happened. One key per kind of record the server can watch
 * being created, and the vocabulary the rule builder groups into Marketplace /
 * Garage & cars / Groups / Events & routes.
 *
 * Kept as a closed union rather than `string` because every screen that draws
 * an alert has to say it in English, and a key with no sentence for it is a
 * blank row. `/api/alerts/meta` is still what decides which of these the
 * server actually offers and which filters each one takes — this list is the
 * app's side of the contract, not a second copy of it.
 */
export type AlertEvent =
  | 'listing_created'
  | 'want_created'
  | 'garagecar_added'
  | 'car_mod_added'
  | 'car_photos_added'
  | 'post_created'
  | 'group_discussion_created'
  | 'group_news_created'
  | 'group_resource_created'
  | 'event_created'
  | 'rally_created'
  | 'route_created';

/**
 * Every filter key an event can declare, in the app's spelling.
 *
 * The server names the two car filters after what it *stores* —
 * `make_handle` / `model_handle` — while the form, the sentence and
 * `AlertFilters` all key on the display spelling. `normalizeAlertMeta` maps
 * one to the other in a single place, so nothing else has to know.
 */
export type AlertFilterKey =
  | 'make' | 'model' | 'category' | 'kind' | 'condition_min'
  | 'price_max' | 'region' | 'near' | 'group_id' | 'keyword';

/** "Within N miles of here." `zip` is what the form collects; the rest is geocode. */
export interface AlertNear {
  zip?: string | null;
  lat?: number | null;
  lng?: number | null;
  radius_miles?: number | null;
}

/**
 * What narrows the event down to the thing you actually care about.
 *
 * Every key is optional and an absent one means "don't care" — an alert with
 * an empty filter set is "tell me about everything of this kind", which is
 * legal and occasionally what someone wants.
 *
 * Make and model are sent as the *display* spelling; the server handleizes
 * them and stores both (models/Alert), returning the pair. A client-sent
 * handle is accepted only as a fallback and never trusted over the name, so
 * the app sends the name and reads whichever comes back.
 */
export interface AlertFilters {
  make?: string | null;
  model?: string | null;
  make_handle?: string | null;
  model_handle?: string | null;
  /** Listing, post, event, group-discussion or group-resource category. */
  category?: string | null;
  /** Post `type` today — listings already split on kind via the event. */
  kind?: string | null;
  /** Index into the meta's `conditions`, worst to best. "At least this good." */
  condition_min?: number | null;
  price_max?: number | null;
  /** A key from the meta's `regions`. */
  region?: string | null;
  near?: AlertNear | null;
  group_id?: string | null;
  /** Stored lowercased by the server. */
  keyword?: string | null;
}

/** Where a match is delivered. In-app is not a channel — see the bell. */
export interface AlertChannels {
  push: boolean;
  email: boolean;
}

export interface Alert {
  internal_id: string;
  user_id?: string;
  enabled: boolean;
  /** The member's own name for it. Blank means "read the sentence instead". */
  label?: string | null;
  event: AlertEvent;
  filters: AlertFilters;
  channels: AlertChannels;
  last_matched_at?: string | null;
  match_count?: number;
  created_at?: string;
  updated_at?: string;
}

/**
 * Where a member stands against the alert cap.
 *
 * A standing count, not a monthly one — an alert isn't spent when it fires, so
 * there's no `resets_at`. And unlike every other allowance, **`limit` is never
 * null**: Pro has a ceiling here too (20), so this meter is drawn as a
 * fraction for everybody. `reached` is optional only to tolerate a server that
 * omits it — `/api/alerts` does, `/api/users/usage` sends it.
 */
export interface AlertCounts {
  used: number;
  limit: number | null;
  remaining: number | null;
  reached?: boolean;
  isPro?: boolean;
}

export interface AlertsResponse {
  entries: Alert[];
  counts: AlertCounts;
}

/**
 * One event the server offers, and what it can be narrowed by.
 *
 * `filters` arrives in the server's spelling (`make_handle`, `model_handle`);
 * `normalizeAlertMeta` translates it. `content_type` is the matched content's
 * own type, which is what lets utils/notificationTarget route a match with no
 * change at all.
 */
export interface AlertEventMeta {
  key: AlertEvent;
  label: string;
  noun?: string;
  content_type?: string;
  filters: string[];
  description?: string;
}

/** One group the picker may offer. A rule may only name one you're in. */
export interface AlertGroupOption {
  internal_id: string;
  title: string;
  type?: string | null;
  is_member: boolean;
}

/**
 * The whole rule-builder vocabulary in one payload.
 *
 * The server sends the vocabularies **both** flat (`listing_categories`,
 * `conditions`, `post_types`…) and nested (`listing.categories`,
 * `post.types`…) — the flat keys are the agreed contract and the nested
 * objects carry the same values plus the lists that only exist there
 * (`post.categories`, `group.entries`, the two group-section enums). Every
 * field is optional and read through `normalizeAlertMeta`, which prefers the
 * nested path, falls back to the flat one, then to what the app already knows.
 */
export interface AlertMeta {
  events: AlertEventMeta[];

  // Flat vocabularies.
  listing_categories?: string[];
  /** Index into this array is what `condition_min` stores. */
  conditions?: string[];
  post_types?: string[];
  event_categories?: string[];
  group_types?: string[];

  // The same values, grouped — plus the lists that exist only here.
  listing?: {
    kinds?: string[];
    categories?: string[];
    conditions?: string[];
    price_modes?: string[];
    shipping?: string[];
  };
  /**
   * `categories` is a map keyed by post *type*, not a flat list: a "record"
   * post and a "spot" post offer different categories, so the picker depends
   * on the `kind` chosen first.
   */
  post?: {
    types?: string[];
    categories?: Record<string, string[]>;
  };
  event?: { categories?: string[] };
  group?: {
    types?: string[];
    discussion_categories?: string[];
    resource_categories?: string[];
    /** Every group, flagged with whether this member belongs to it. */
    entries?: AlertGroupOption[];
  };

  regions?: { key: string; label: string; states?: string[] }[];
  default_radius_miles?: number;
  max_radius_miles?: number;
  limits?: { basic: number; pro: number };
}

/**
 * What create and update send.
 *
 * `filters` is replaced wholesale on update — the server removes a filter by
 * it being absent, so a merge would make removing one impossible.
 */
export interface AlertInput {
  event: AlertEvent;
  label?: string;
  enabled?: boolean;
  filters: AlertFilters;
  channels: AlertChannels;
}

/**
 * What create and update answer with.
 *
 * `warnings` is the one that matters: a zip the server couldn't geocode saves
 * the rule *without* the distance filter and says so here rather than failing,
 * because refusing would lose everything else the member set. Anything that
 * arrives here has to reach the member — a rule quietly narrower than the
 * sentence they just read is the exact failure this feature can't afford.
 */
export interface AlertWriteResponse {
  _id?: string;
  success?: string | boolean;
  entry: Alert;
  counts?: AlertCounts;
  warnings?: string[];
}

/** One generation of a car model — see horacio's Car.generations. */
export interface CarGeneration {
  name: string;
  code?: string | null;
  start?: number | null;
  end?: number | null;
  /** "<make> <name>" reads on its own — "Porsche 993", "BMW E30". */
  standalone?: boolean;
  /** The name without any year — what Guess the Car Hard's players pick ("1972 Vantage" → "Vantage (1)"). */
  label?: string;
}

/** A member's paid membership, as horacio's `publicSubscription` reports it. */
export interface MemberSubscription {
  isPro: boolean;
  status: 'none' | 'active' | 'trialing' | 'past_due' | 'canceled' | 'expired';
  /** Who takes the money: the web (stripe/patreon), a store (ios/android), or a hand grant. */
  provider: 'stripe' | 'patreon' | 'manual' | 'ios' | 'android' | null;
  plan: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  /** False for hand-granted Pro: there's nothing to manage. */
  managed: boolean;
}

/** What the app needs before it can sell Pro in-app — `GET api/billing/iap/config`. */
export interface IapConfig {
  /** The switch. Until it's on, the Pro sheet keeps offering "get notified". */
  enabled: boolean;
  productIds: { ios: string; android: string };
  /** Attached to an App Store purchase so it can be tied back to this member. */
  appAccountToken: string;
  /** The same, for Google Play. */
  obfuscatedAccountId: string;
  subscription: MemberSubscription;
}

/**
 * A member's own post types and categories (GET/PUT api/users/post-taxonomy).
 * `categories` is keyed by type: a built-in key ("record") or one of `types`.
 * A post stores the label itself as its type or category.
 */
export interface PostTaxonomy {
  types: string[];
  categories: Record<string, string[]>;
}

/**
 * A video message from ORS — "Message from Matt" — the banner over the home
 * tabs and the menu's Messages list. Liked and commented on as
 * `homemessage` (see horacio's controllers/homeMessageController).
 */
export interface HomeMessage {
  internal_id: string;
  title: string;
  description: string;
  /** The banner's background, an images-bucket filename. */
  image: string | null;
  /** Mux playback id. */
  playback_id: string | null;
  aspect_ratio: string | null;
  width: number | null;
  height: number | null;
  duration: number | null;
  author: Pick<User, 'user_id' | 'username' | 'firstName' | 'lastName'> | null;
  like_count: number;
  has_liked: boolean;
  comment_count: number;
  bookmark_count: number;
  bookmarked: boolean;
  created_at: string;
  ready_at: string | null;
}
