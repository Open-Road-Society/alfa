/**
 * Client-side route geometry.
 *
 * This exists purely so the record screen can show live numbers while you
 * drive. The server recomputes every stat from the submitted track when the
 * route is saved (horacio/helpers/routeGeometry.js), and *that* result is the
 * one stored and ranked on — nothing here is authoritative.
 *
 * The movement threshold below is deliberately kept in step with the server's
 * MOVING_SPEED_MS so the distance ticking up on screen matches the distance
 * that ends up on the saved route. If you change one, change the other.
 */

const EARTH_RADIUS_M = 6371008.8;

/** Matches MOVING_SPEED_MS on the server. Below this the vehicle is stopped
 *  and its fixes are GPS noise, not travel. */
export const MOVING_SPEED_MS = 1;

// Shapes, numbers and speed colours are gandini's, shared with murray.
export {
  decodePolyline, metersToMiles, msToMph, formatDistance, formatSpeed, formatElevation,
  formatDuration, curvinessLabel, speedColor, normalizeSpeeds,
} from 'gandini/tokens';

export interface RouteSample {
  lat: number;
  lng: number;
  /** Milliseconds since epoch. */
  t: number;
  /** Metres per second. -1 when the device has no speed fix. */
  speed: number;
  /** Altitude in metres. */
  alt: number;
  /** Degrees clockwise from north. */
  heading: number;
  /** Horizontal accuracy in metres. */
  accuracy: number;
}

const round = (n: number, places: number) => {
  if (!Number.isFinite(n)) return n;
  const f = 10 ** places;
  return Math.round(n * f) / f;
};

/**
 * Trims a track for transmission.
 *
 * A raw GPS fix arrives as full doubles, so one sample serialises to roughly
 * 200 bytes — almost all of it digits nobody uses. Six decimal places of
 * latitude is about 11cm, which is finer than any consumer GPS resolves, and
 * one decimal is more than enough for speed, altitude, heading and accuracy.
 * Rounding at the boundary rather than at capture keeps the live stats on the
 * record screen working from the untouched values, and roughly halves what goes
 * over the wire — which matters because the whole track posts as a single
 * multipart field with a size ceiling on it.
 */
export function compactSamples(samples: RouteSample[]): RouteSample[] {
  return samples.map((s) => ({
    lat: round(s.lat, 6),
    lng: round(s.lng, 6),
    t: s.t,
    speed: round(s.speed, 1),
    alt: round(s.alt, 1),
    heading: round(s.heading, 1),
    accuracy: round(s.accuracy, 1),
  }));
}

const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in metres. */
export function haversine(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

const toDeg = (rad: number) => (rad * 180) / Math.PI;

/** Initial bearing from a to b, in degrees clockwise from north (0-360). */
export function bearing(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const dLng = toRad(b.lng - a.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/** Smallest signed angle between two bearings, in -180..180. */
export function bearingDelta(from: number, to: number): number {
  return ((to - from + 540) % 360) - 180;
}

/** Whether a sample represents actual travel rather than a stationary wobble. */
export function isMoving(sample: RouteSample, prev?: RouteSample): boolean {
  if (sample.speed >= 0) return sample.speed > MOVING_SPEED_MS;
  if (!prev) return false;
  const dt = (sample.t - prev.t) / 1000;
  if (dt <= 0) return false;
  return haversine(prev, sample) / dt > MOVING_SPEED_MS;
}


// ── Fitting a route to the viewport ──────────────────────────────────────────

/** Web Mercator tile size, in pixels — the unit zoom levels are defined against. */
const TILE_PX = 256;
/** Google's own limits. Beyond 20 the camera clamps anyway. */
const MIN_ZOOM = 2;
const MAX_ZOOM = 19;

/**
 * A latitude's position on the Mercator projection, normalised to radians.
 *
 * Longitude is linear in Mercator so it needs no conversion, but latitude is
 * not — a degree near the pole covers far fewer pixels than one at the equator.
 * Fitting on raw degrees is what makes a north–south route sit half off-screen.
 */
function mercatorY(lat: number): number {
  // Clamped short of the poles: tan(π/2) is infinite, and the projection is
  // undefined past ~85° in any case.
  const safe = Math.max(-85.05, Math.min(85.05, lat));
  const rad = (safe * Math.PI) / 180;
  return Math.log(Math.tan(Math.PI / 4 + rad / 2));
}

export interface FittedCamera {
  lat: number;
  lng: number;
  zoom: number;
}

/**
 * The camera that shows a whole route at once.
 *
 * The map was pointed at `path[path.length - 1]` at a fixed zoom 15, which
 * framed the last few hundred metres of the drive and left the rest of it off
 * screen — on anything longer than a few blocks you were looking at the finish
 * line and nothing else.
 *
 * This centres on the middle of the route's bounding box and picks the zoom
 * that makes the box fit, taking whichever of the two axes is the tighter
 * constraint. `padding` is the share of the viewport left as margin, so the
 * trace doesn't run into the edges.
 *
 * Returns null when there's nothing to fit — the caller keeps whatever camera
 * it would otherwise have used.
 */
export function fitCamera(
  path: { lat: number; lng: number }[],
  widthPx: number,
  heightPx: number,
  padding = 0.15,
): FittedCamera | null {
  if (!path.length || widthPx <= 0 || heightPx <= 0) return null;

  let minLat = Infinity, maxLat = -Infinity;
  let minLng = Infinity, maxLng = -Infinity;
  for (const p of path) {
    if (!Number.isFinite(p.lat) || !Number.isFinite(p.lng)) continue;
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lng < minLng) minLng = p.lng;
    if (p.lng > maxLng) maxLng = p.lng;
  }
  if (!Number.isFinite(minLat) || !Number.isFinite(minLng)) return null;

  const lat = (minLat + maxLat) / 2;
  const lng = (minLng + maxLng) / 2;

  // Share of the whole world each axis of the route spans, widened by the
  // margin we want to keep around it.
  const grow = 1 + padding * 2;
  const latFraction = ((mercatorY(maxLat) - mercatorY(minLat)) / (2 * Math.PI)) * grow;
  const lngFraction = ((maxLng - minLng) / 360) * grow;

  // A route with no extent in one direction constrains nothing in it, so that
  // axis drops out rather than driving the zoom to infinity.
  const zoomFor = (px: number, fraction: number) =>
    fraction > 0 ? Math.log2(px / TILE_PX / fraction) : MAX_ZOOM;

  const zoom = Math.min(zoomFor(heightPx, latFraction), zoomFor(widthPx, lngFraction));

  return {
    lat,
    lng,
    // Floored: a fractional zoom that rounds up would crop the ends off.
    zoom: Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.floor(zoom * 100) / 100)),
  };
}
