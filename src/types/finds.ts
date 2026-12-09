import type { AvatarUser } from '../components/ui/Avatar';

/**
 * Marketplace finds — Facebook Marketplace listings shared into ORS from a
 * phone's share menu, shown under PRO › Marketplace › Finds. See horacio's
 * models/MarketplaceFind and controllers/marketplaceFindController.
 */
export interface MarketplaceFind {
  internal_id: string;
  title: string | null;
  description: string | null;
  /** Whole dollars; 0 for free. */
  price: number | null;
  /** As Facebook wrote it: "$3369", "Free". */
  price_text: string | null;
  condition: string | null;
  /** "Olalla, Washington" */
  location: string | null;
  /** An S3 filename, or (when the copy failed) Facebook's own photo link. */
  image: string | null;
  /** The listing on Facebook — opens in the Facebook app when it's installed. */
  url: string;
  shared_by: string | null;
  /** The member who found it — who submitted it in the app, or whose username the share key's name is. */
  found_by: AvatarUser | null;
  /** Miles away, on a Near me search. */
  distance_miles?: number | null;
  note: string | null;
  share_count: number;
  shared_at: string;
  /** 'failed' — we only have the link. */
  scrape_status: 'ok' | 'partial' | 'failed';
}

export interface MarketplaceFindPage {
  entries: MarketplaceFind[];
  has_more: boolean;
  /** Near me was asked and the server doesn't know where you are. */
  near_unavailable?: boolean;
}

/**
 * The daily digest's "New finds" modal (GET api/finds/digest?id=): the finds
 * one digest named, or the last day's in the member's area. `removed` counts
 * any taken down since.
 */
export interface MarketplaceFindDigest {
  entries: MarketplaceFind[];
  since: string | null;
  until: string | null;
  removed: number;
}

/** What the feed asks for: a search, and where to look (useLocationFilter's params). */
export interface MarketplaceFindParams {
  q?: string;
  near?: 'me';
  near_lat?: number;
  near_lng?: number;
  radius?: number;
  state?: string;
  region?: string;
}

/** "Submit your marketplace find" — what the server made of the link. */
export interface MarketplaceFindSubmitResult {
  /** It was already in Finds; nothing new was written. */
  duplicate: boolean;
  /** Already in, but taken down (sold, or no longer on Facebook). */
  removed: boolean;
  message: string;
  find: MarketplaceFind;
}

/**
 * "Be notified of new finds" (GET/PUT api/finds/alerts). `enabled` is the
 * `marketplace_finds` push row in notification settings; `area` is a
 * LocationChoice ('all', 'near:250', 'state:WA', a region key), measured
 * from the profile zip for near me — `has_location` says whether there is one.
 */
export interface FindAlerts {
  enabled: boolean;
  area: string;
  /** A push per find as it lands, or one a day at `digest_hour` (0-23) in `time_zone`. */
  delivery: 'instant' | 'digest';
  digest_hour: number;
  time_zone: string;
  has_location: boolean;
}
