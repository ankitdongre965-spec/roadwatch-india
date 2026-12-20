// Lightweight structural types and helpers for Google Maps Platform JS SDK
// (avoids depending on ambient @types/google.maps namespace)

export interface LatLngLike {
  lat: number | (() => number);
  lng: number | (() => number);
}

export interface ViewportBoundsLike {
  getNorthEast: () => LatLngLike;
  getSouthWest: () => LatLngLike;
  toJSON?: () => { north: number; south: number; east: number; west: number };
}

export interface ViewportBoundsLiteral {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface PlaceInstanceLike {
  displayName?: string | null;
  formattedAddress?: string | null;
  location?: LatLngLike | null;
  viewport?: ViewportBoundsLike | null;
  fetchFields: (opts: { fields: string[] }) => Promise<{ place: PlaceInstanceLike }>;
}

export interface AutocompletePredictionLike {
  placeId?: string;
  text: { text: string };
  mainText?: { text: string };
  secondaryText?: { text: string };
  toPlace: () => PlaceInstanceLike;
}

export interface AutocompleteSuggestionLike {
  placePrediction?: AutocompletePredictionLike | null;
}

export interface PolylineClickEventLike {
  latLng?: LatLngLike | null;
}

export interface PolylineInstanceLike {
  setMap: (map: unknown | null) => void;
  getMap: () => unknown | null;
  setOptions: (options: Record<string, unknown>) => void;
  setPath: (path: Array<{ lat: number; lng: number }>) => void;
  addListener?: (
    eventName: string,
    handler: (ev?: PolylineClickEventLike) => void
  ) => { remove: () => void };
}

export function extractLatLng(val: LatLngLike | null | undefined): { lat: number; lng: number } | null {
  if (!val) return null;
  const lat = typeof val.lat === 'function' ? val.lat() : val.lat;
  const lng = typeof val.lng === 'function' ? val.lng() : val.lng;
  if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }
  return { lat, lng };
}

export function extractViewportLiteral(
  vp: ViewportBoundsLike | null | undefined
): ViewportBoundsLiteral | null {
  if (!vp) return null;
  if (typeof vp.toJSON === 'function') {
    const j = vp.toJSON();
    if (
      j &&
      Number.isFinite(j.north) &&
      Number.isFinite(j.south) &&
      Number.isFinite(j.east) &&
      Number.isFinite(j.west)
    ) {
      return j;
    }
  }
  const ne = extractLatLng(vp.getNorthEast());
  const sw = extractLatLng(vp.getSouthWest());
  if (!ne || !sw) return null;
  return { north: ne.lat, south: sw.lat, east: ne.lng, west: sw.lng };
}

export function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /429|RESOURCE_EXHAUSTED|OVER_QUERY_LIMIT|Quota|quota/i.test(msg);
}

export function notifyIfQuotaExceeded(err: unknown): boolean {
  if (isQuotaError(err)) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    return true;
  }
  return false;
}

export function getMapsPolylineCtor():
  | (new (opts: Record<string, unknown>) => PolylineInstanceLike)
  | null {
  const win = window as unknown as {
    google?: { maps?: { Polyline?: new (opts: Record<string, unknown>) => PolylineInstanceLike } };
  };
  return win.google?.maps?.Polyline ?? null;
}

export function calculateDistanceDeg(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const dLat = a.lat - b.lat;
  const dLng = a.lng - b.lng;
  return Math.sqrt(dLat * dLat + dLng * dLng);
}
