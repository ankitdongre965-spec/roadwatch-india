// Blueprint-synchronized schema constants and validators matching firebase-blueprint.json

export const SCHEMA_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  ID_MAX: 128,
  DISPLAY_NAME_MIN: 1,
  DISPLAY_NAME_MAX: 80,
  EMAIL_MAX: 160,
  TITLE_MIN: 3,
  TITLE_MAX: 100,
  DESCRIPTION_MIN: 5,
  DESCRIPTION_MAX: 800,
  LOCATION_NOTE_MIN: 2,
  LOCATION_NOTE_MAX: 140,
  ROAD_PATH_MIN: 2,
  ROAD_PATH_MAX: 20,
} as const;

export const INDIA_BOUNDS = {
  north: 37.5,
  south: 6.5,
  west: 68.0,
  east: 97.5,
} as const;

// Default opens directly onto an active, already-built Indian city road network (New Delhi - Connaught Place)
export const INDIA_DEFAULT_CENTER = { lat: 28.6315, lng: 77.2167 };
export const INDIA_DEFAULT_ZOOM = 14;

// Countrywide overview used only when the user explicitly clicks "All India"
export const INDIA_OVERVIEW_CENTER = { lat: 22.5937, lng: 78.9629 };
export const INDIA_OVERVIEW_ZOOM = 5;

export const INDIA_CITY_PRESETS: Array<{
  id: string;
  label: string;
  lat: number;
  lng: number;
  zoom: number;
}> = [
  { id: 'all', label: 'All India', lat: 22.5937, lng: 78.9629, zoom: 5 },
  { id: 'delhi', label: 'Delhi NCR', lat: 28.6315, lng: 77.2167, zoom: 14 },
  { id: 'mumbai', label: 'Mumbai', lat: 19.076, lng: 72.8777, zoom: 14 },
  { id: 'bengaluru', label: 'Bengaluru', lat: 12.9716, lng: 77.5946, zoom: 14 },
  { id: 'hyderabad', label: 'Hyderabad', lat: 17.385, lng: 78.4867, zoom: 14 },
  { id: 'chennai', label: 'Chennai', lat: 13.0827, lng: 80.2707, zoom: 14 },
  { id: 'kolkata', label: 'Kolkata', lat: 22.5726, lng: 88.3639, zoom: 14 },
  { id: 'pune', label: 'Pune', lat: 18.5204, lng: 73.8567, zoom: 14 },
];

export function isWithinIndiaBounds(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= INDIA_BOUNDS.south &&
    lat <= INDIA_BOUNDS.north &&
    lng >= INDIA_BOUNDS.west &&
    lng <= INDIA_BOUNDS.east
  );
}

export const HAZARD_CATEGORIES = [
  'pothole',
  'cracking',
  'flooding',
  'debris',
  'manhole',
  'other',
] as const;

export type HazardCategory = (typeof HAZARD_CATEGORIES)[number];

export const HAZARD_SEVERITIES = ['low', 'moderate', 'high', 'critical'] as const;
export type HazardSeverity = (typeof HAZARD_SEVERITIES)[number];

export const HAZARD_STATUSES = [
  'reported',
  'verified',
  'in_progress',
  'resolved',
] as const;
export type HazardStatus = (typeof HAZARD_STATUSES)[number];

export const PHOTO_KEYS = [
  'pothole',
  'cracking',
  'flooding',
  'debris',
  'manhole',
  'none',
] as const;
export type PhotoKey = (typeof PHOTO_KEYS)[number];

export const REPORT_SOURCES = ['user_report', 'satellite_scan'] as const;
export type ReportSource = (typeof REPORT_SOURCES)[number];

export const SOURCE_LABELS: Record<ReportSource, string> = {
  user_report: 'Human Report',
  satellite_scan: 'Auto Satellite',
};

export interface ScanFinding {
  title: string;
  category: HazardCategory;
  severity: HazardSeverity;
  confidence: 'low' | 'medium' | 'high';
  description: string;
  locationHint: string;
}

export interface ScanAnalysisResult {
  roadVisible: boolean;
  roadStatus?: 'existing_daily_road' | 'unbuilt_or_construction' | 'no_road';
  dailyUsePriority?: 'high' | 'medium' | 'low';
  surfaceQuality: 'good' | 'fair' | 'damaged' | 'unclear';
  imageSummary: string;
  resolutionNote: string;
  findings: ScanFinding[];
}

export interface AutoScanSpotResult {
  lat: number;
  lng: number;
  label: string;
  zoom: number;
  analysis: ScanAnalysisResult;
}

export interface AutoScanAreaResponse {
  scannedCount: number;
  skippedNonRoadCount?: number;
  quotaHit?: boolean;
  quotaSource?: 'maps' | 'gemini' | null;
  warning?: string | null;
  results: AutoScanSpotResult[];
}

export function isReportedToday(timestampMs: number): boolean {
  if (!timestampMs) return false;
  const now = new Date();
  const d = new Date(timestampMs);
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

export interface RoadPoint {
  lat: number;
  lng: number;
}

export type DamageLineLevel = 'heavy' | 'small' | 'normal';

export const DAMAGE_LINE_COLORS = {
  heavy: '#DC2626',
  heavyCasing: '#7F1D1D',
  small: '#FACC15',
  smallCasing: '#713F12',
} as const;

export const DAMAGE_LINE_LABELS: Record<DamageLineLevel, string> = {
  heavy: 'Heavy Damage (Red line)',
  small: 'Small Damage (Yellow line)',
  normal: 'Normal / Resolved (No line)',
};

export function getDamageLineLevel(
  report: Pick<HazardReportRecord, 'severity' | 'status'>
): DamageLineLevel {
  if (report.status === 'resolved') return 'normal';
  if (report.severity === 'critical' || report.severity === 'high') return 'heavy';
  return 'small';
}

export interface HazardReportRecord {
  id: string;
  reporterId: string;
  reporterName: string;
  title: string;
  description: string;
  category: HazardCategory;
  severity: HazardSeverity;
  status: HazardStatus;
  lat: number;
  lng: number;
  locationNote: string;
  photoKey: PhotoKey;
  source: ReportSource;
  roadPath?: RoadPoint[];
  isPublic: boolean;
  confirmationCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface HazardDraft {
  title: string;
  description: string;
  category: HazardCategory;
  severity: HazardSeverity;
  lat: number;
  lng: number;
  locationNote: string;
  photoKey: PhotoKey;
  source?: ReportSource;
  roadPath?: RoadPoint[];
}

export const CATEGORY_LABELS: Record<HazardCategory, string> = {
  pothole: 'Pothole',
  cracking: 'Surface Cracking',
  flooding: 'Standing Water',
  debris: 'Road Debris',
  manhole: 'Sunken Manhole',
  other: 'Other Hazard',
};

export const SEVERITY_LABELS: Record<HazardSeverity, string> = {
  low: 'Low',
  moderate: 'Moderate',
  high: 'High',
  critical: 'Critical',
};

export const SEVERITY_COLORS: Record<HazardSeverity, string> = {
  low: '#047857',
  moderate: '#A16207',
  high: '#C2410C',
  critical: '#B91C1C',
};

export const STATUS_LABELS: Record<HazardStatus, string> = {
  reported: 'Reported',
  verified: 'Verified',
  in_progress: 'In Progress',
  resolved: 'Resolved',
};

export const NEXT_ALLOWED_STATUSES: Record<HazardStatus, HazardStatus[]> = {
  reported: ['verified', 'in_progress', 'resolved'],
  verified: ['in_progress', 'resolved'],
  in_progress: ['resolved'],
  resolved: [],
};

// Generated local image assets for documentary road hazard previews
export const HAZARD_PHOTOS: Record<Exclude<PhotoKey, 'none'>, string> = {
  pothole: '/src/assets/images/hazard_pothole_1797751125947.jpg',
  cracking: '/src/assets/images/hazard_cracking_1797751122464.jpg',
  flooding: '/src/assets/images/hazard_flooding_1797751125763.jpg',
  debris: '/src/assets/images/hazard_debris_1797751124662.jpg',
  manhole: '/src/assets/images/hazard_manhole_1797751126114.jpg',
};

export const HERO_ROAD_IMAGE = '/src/assets/images/hero_road_surface_1797751127582.jpg';

export function validateHazardDraft(draft: HazardDraft): string | null {
  const title = draft.title.trim();
  const description = draft.description.trim();
  const locationNote = draft.locationNote.trim();

  if (title.length < SCHEMA_LIMITS.TITLE_MIN || title.length > SCHEMA_LIMITS.TITLE_MAX) {
    return `Title must be between ${SCHEMA_LIMITS.TITLE_MIN} and ${SCHEMA_LIMITS.TITLE_MAX} characters.`;
  }
  if (
    description.length < SCHEMA_LIMITS.DESCRIPTION_MIN ||
    description.length > SCHEMA_LIMITS.DESCRIPTION_MAX
  ) {
    return `Description must be between ${SCHEMA_LIMITS.DESCRIPTION_MIN} and ${SCHEMA_LIMITS.DESCRIPTION_MAX} characters.`;
  }
  if (
    locationNote.length < SCHEMA_LIMITS.LOCATION_NOTE_MIN ||
    locationNote.length > SCHEMA_LIMITS.LOCATION_NOTE_MAX
  ) {
    return `Location description must be between ${SCHEMA_LIMITS.LOCATION_NOTE_MIN} and ${SCHEMA_LIMITS.LOCATION_NOTE_MAX} characters.`;
  }
  if (!Number.isFinite(draft.lat) || draft.lat < -90 || draft.lat > 90) {
    return 'Latitude must be between -90 and 90.';
  }
  if (!Number.isFinite(draft.lng) || draft.lng < -180 || draft.lng > 180) {
    return 'Longitude must be between -180 and 180.';
  }
  if (!isWithinIndiaBounds(draft.lat, draft.lng)) {
    return 'Reports are currently restricted to locations within India.';
  }
  if (!HAZARD_CATEGORIES.includes(draft.category)) {
    return 'Please select a valid hazard category.';
  }
  if (!HAZARD_SEVERITIES.includes(draft.severity)) {
    return 'Please select a valid severity level.';
  }
  if (!PHOTO_KEYS.includes(draft.photoKey)) {
    return 'Please select a valid photo reference.';
  }
  if (draft.roadPath && draft.roadPath.length > 0) {
    if (
      draft.roadPath.length < SCHEMA_LIMITS.ROAD_PATH_MIN ||
      draft.roadPath.length > SCHEMA_LIMITS.ROAD_PATH_MAX
    ) {
      return `Damaged road stretch must contain between ${SCHEMA_LIMITS.ROAD_PATH_MIN} and ${SCHEMA_LIMITS.ROAD_PATH_MAX} points.`;
    }
    const invalidPt = draft.roadPath.find((pt) => !isWithinIndiaBounds(pt.lat, pt.lng));
    if (invalidPt) {
      return 'Every point along the damaged road stretch must lie within India.';
    }
  }
  return null;
}

export function sanitizeDisplayName(raw: string | null | undefined): string {
  const cleaned = (raw ?? 'Road Reporter').trim();
  if (!cleaned) return 'Road Reporter';
  return cleaned.slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX);
}

export function formatRelativeDate(timestampMs: number): string {
  if (!timestampMs) return 'Just now';
  const diffSec = Math.floor((Date.now() - timestampMs) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(timestampMs).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatCoords(lat: number, lng: number): string {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}
