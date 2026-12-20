import { type FormEvent, useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import type { MapMouseEvent } from '@vis.gl/react-google-maps';
import {
  Camera,
  Crosshair,
  Loader2,
  Route as RouteIcon,
  Undo2,
  X,
} from 'lucide-react';
import { getMapsPolylineCtor, type PolylineInstanceLike } from '../lib/gmpHelpers';
import {
  CATEGORY_LABELS,
  DAMAGE_LINE_COLORS,
  formatCoords,
  getDamageLineLevel,
  HAZARD_CATEGORIES,
  HAZARD_SEVERITIES,
  INDIA_BOUNDS,
  isWithinIndiaBounds,
  type HazardCategory,
  type HazardDraft,
  type HazardSeverity,
  PHOTO_KEYS,
  type PhotoKey,
  type RoadPoint,
  SCHEMA_LIMITS,
  SEVERITY_COLORS,
  SEVERITY_LABELS,
  validateHazardDraft,
} from '../lib/schema';
import { HazardImage } from './HazardImage';

interface ReportFormModalProps {
  initialCoords: { lat: number; lng: number };
  initialDraft?: Partial<HazardDraft>;
  isSignedIn: boolean;
  onSignIn: () => void;
  onClose: () => void;
  onSubmit: (draft: HazardDraft) => Promise<void>;
}

const PHOTO_LABELS: Record<PhotoKey, string> = {
  pothole: 'Pothole',
  cracking: 'Cracking',
  flooding: 'Flooding',
  debris: 'Debris',
  manhole: 'Manhole',
  none: 'No Photo',
};

function MiniMapTypeController({
  mapType,
  panTarget,
  onPanDone,
}: {
  mapType: 'hybrid' | 'roadmap';
  panTarget: { lat: number; lng: number } | null;
  onPanDone: () => void;
}) {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    map.setMapTypeId(mapType);
  }, [map, mapType]);

  useEffect(() => {
    if (!map || !panTarget) return;
    map.panTo(panTarget);
    map.setZoom(16);
    onPanDone();
  }, [map, panTarget, onPanDone]);
  return null;
}

function StretchPreviewOverlay({
  points,
  severity,
}: {
  points: RoadPoint[];
  severity: HazardSeverity;
}) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const linesRef = useRef<PolylineInstanceLike[]>([]);

  useEffect(() => {
    linesRef.current.forEach((l) => l.setMap(null));
    linesRef.current = [];
    if (!map || points.length < 2) return;
    const PolylineCtor = getMapsPolylineCtor();
    if (!PolylineCtor) return;

    const isHeavy = getDamageLineLevel({ severity, status: 'reported' }) === 'heavy';
    const casing = new PolylineCtor({
      path: points,
      map,
      strokeColor: isHeavy ? DAMAGE_LINE_COLORS.heavyCasing : DAMAGE_LINE_COLORS.smallCasing,
      strokeOpacity: 0.88,
      strokeWeight: isHeavy ? 10 : 9,
      zIndex: 40,
      geodesic: true,
    });
    const stroke = new PolylineCtor({
      path: points,
      map,
      strokeColor: isHeavy ? DAMAGE_LINE_COLORS.heavy : DAMAGE_LINE_COLORS.small,
      strokeOpacity: 0.98,
      strokeWeight: isHeavy ? 6 : 5,
      zIndex: 41,
      geodesic: true,
    });
    linesRef.current = [casing, stroke];

    return () => {
      casing.setMap(null);
      stroke.setMap(null);
    };
  }, [map, mapsLib, points, severity]);

  const isHeavy = getDamageLineLevel({ severity, status: 'reported' }) === 'heavy';

  return (
    <>
      {points.map((pt, idx) => (
        <AdvancedMarker
          key={`${pt.lat}-${pt.lng}-${idx}`}
          position={pt}
          zIndex={100 + idx}
        >
          <span
            className="flex items-center justify-center w-4 h-4 rounded-full text-[9px] font-bold border border-white shadow"
            style={{
              backgroundColor: isHeavy ? DAMAGE_LINE_COLORS.heavy : DAMAGE_LINE_COLORS.small,
              color: isHeavy ? '#FFFFFF' : '#1E293B',
            }}
          >
            {idx + 1}
          </span>
        </AdvancedMarker>
      ))}
    </>
  );
}

export function ReportFormModal({
  initialCoords,
  initialDraft,
  isSignedIn,
  onSignIn,
  onClose,
  onSubmit,
}: ReportFormModalProps) {
  const [title, setTitle] = useState(initialDraft?.title ?? '');
  const [description, setDescription] = useState(initialDraft?.description ?? '');
  const [category, setCategory] = useState<HazardCategory>(
    initialDraft?.category ?? 'pothole'
  );
  const [severity, setSeverity] = useState<HazardSeverity>(
    initialDraft?.severity ?? 'high'
  );
  const [locationNote, setLocationNote] = useState(initialDraft?.locationNote ?? '');
  const [photoKey, setPhotoKey] = useState<PhotoKey>(initialDraft?.photoKey ?? 'pothole');
  const [coords, setCoords] = useState(initialCoords);
  const [roadPath, setRoadPath] = useState<RoadPoint[]>(initialDraft?.roadPath ?? []);
  const [drawStretchMode, setDrawStretchMode] = useState(
    Boolean(initialDraft?.roadPath && initialDraft.roadPath.length >= 2)
  );
  const source = initialDraft?.source ?? 'user_report';
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [mapType, setMapType] = useState<'hybrid' | 'roadmap'>('hybrid');
  const [gpsPanTarget, setGpsPanTarget] = useState<{ lat: number; lng: number } | null>(null);

  const handleCategoryChange = (next: HazardCategory) => {
    setCategory(next);
    if (next !== 'other') {
      setPhotoKey(next);
    }
  };

  const handleMapClick = (ev: MapMouseEvent) => {
    if (!ev.detail.latLng) return;
    const pt = { lat: ev.detail.latLng.lat, lng: ev.detail.latLng.lng };
    if (!isWithinIndiaBounds(pt.lat, pt.lng)) {
      setError('Reports are currently restricted to locations inside India.');
      return;
    }
    setError(null);

    if (drawStretchMode) {
      setRoadPath((prev) => {
        if (prev.length >= SCHEMA_LIMITS.ROAD_PATH_MAX) {
          setError(`Maximum ${SCHEMA_LIMITS.ROAD_PATH_MAX} road stretch points allowed.`);
          return prev;
        }
        const next = [...prev, pt];
        setCoords(next[Math.floor(next.length / 2)]);
        return next;
      });
      return;
    }

    setCoords(pt);
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is unavailable in this browser.');
      return;
    }
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!isWithinIndiaBounds(pos.coords.latitude, pos.coords.longitude)) {
          setError('Your GPS location is outside India. Tap inside India on the satellite map.');
          setLocating(false);
          return;
        }
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCoords(next);
        setGpsPanTarget(next);
        setLocating(false);
      },
      () => {
        setError('Unable to read GPS location. Tap the satellite map to position the pin.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onSignIn();
      return;
    }

    const draft: HazardDraft = {
      title,
      description,
      category,
      severity,
      lat: coords.lat,
      lng: coords.lng,
      locationNote,
      photoKey,
      source,
      ...(roadPath.length >= SCHEMA_LIMITS.ROAD_PATH_MIN ? { roadPath } : {}),
    };

    const validationError = validateHazardDraft(draft);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(draft);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save hazard report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <div className="bg-white w-full sm:max-w-2xl rounded-t-3xl sm:rounded-2xl shadow-xl border border-slate-200 flex flex-col max-h-[92vh]">
        {/* Mobile drag affordance */}
        <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mt-3 sm:hidden" />

        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 id="report-modal-title" className="text-lg font-semibold text-slate-900">
              {source === 'satellite_scan'
                ? 'Verify & Report Detected Hazard'
                : 'Report Road Hazard'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {source === 'satellite_scan'
                ? 'Pre-filled from satellite inspection — adjust any field before saving'
                : 'Pin exact damage coordinates and log surface inspection notes'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto scroll-clean flex-1">
          <div className="p-5 sm:p-6 space-y-5">
            {!isSignedIn && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-sm text-slate-700">
                  Sign in with Google to save this report to the shared registry.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="min-h-[40px] px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Sign In
                </button>
              </div>
            )}

            {error && (
              <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
                {error}
              </div>
            )}

            {/* Hazard Type */}
            <div>
              <label className="block text-sm font-medium text-slate-900 mb-2">
                Damage Type
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {HAZARD_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleCategoryChange(cat)}
                    className={`min-h-[42px] px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      category === cat
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {CATEGORY_LABELS[cat]}
                  </button>
                ))}
              </div>
            </div>

            {/* Severity */}
            <div>
              <label className="block text-sm font-medium text-slate-900 mb-2">
                Severity Level
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {HAZARD_SEVERITIES.map((sev) => (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => setSeverity(sev)}
                    className={`min-h-[42px] px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      severity === sev
                        ? 'text-white border-transparent'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                    style={
                      severity === sev
                        ? { backgroundColor: SEVERITY_COLORS[sev] }
                        : undefined
                    }
                  >
                    {SEVERITY_LABELS[sev]}
                  </button>
                ))}
              </div>
            </div>

            {/* Title */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="hazard-title" className="text-sm font-medium text-slate-900">
                  Short Title
                </label>
                <span className="text-xs text-slate-400 tabular-nums">
                  {title.length}/{SCHEMA_LIMITS.TITLE_MAX}
                </span>
              </div>
              <input
                id="hazard-title"
                type="text"
                required
                maxLength={SCHEMA_LIMITS.TITLE_MAX}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Deep pothole in eastbound right lane"
                className="w-full min-h-[44px] px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:border-slate-900"
              />
            </div>

            {/* Description */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="hazard-description"
                  className="text-sm font-medium text-slate-900"
                >
                  Inspection Notes
                </label>
                <span className="text-xs text-slate-400 tabular-nums">
                  {description.length}/{SCHEMA_LIMITS.DESCRIPTION_MAX}
                </span>
              </div>
              <textarea
                id="hazard-description"
                rows={3}
                required
                maxLength={SCHEMA_LIMITS.DESCRIPTION_MAX}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe approximate width, depth, standing water, or traffic lane obstruction..."
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:border-slate-900"
              />
            </div>

            {/* Location Picker */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="hazard-location"
                  className="text-sm font-medium text-slate-900"
                >
                  Hazard Location &amp; Road Line
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setDrawStretchMode((v) => !v)}
                    className={`inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer ${
                      drawStretchMode
                        ? 'text-red-700'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    <RouteIcon className="w-3.5 h-3.5" aria-hidden="true" />
                    {drawStretchMode ? 'Drawing Stretch' : 'Mark Road Stretch'}
                  </button>
                  <button
                    type="button"
                    onClick={handleUseGps}
                    disabled={locating}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C2410C] hover:text-[#9A3412] cursor-pointer disabled:opacity-60"
                  >
                    {locating ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    Use My GPS
                  </button>
                </div>
              </div>

              <div className="relative h-56 w-full rounded-xl overflow-hidden border border-slate-200">
                <GoogleMap
                  defaultCenter={coords}
                  defaultZoom={16}
                  minZoom={4}
                  maxZoom={21}
                  restriction={{ latLngBounds: INDIA_BOUNDS, strictBounds: false }}
                  mapTypeId={mapType}
                  mapId="DEMO_MAP_ID"
                  gestureHandling="greedy"
                  disableDefaultUI={true}
                  zoomControl={true}
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  onClick={handleMapClick}
                  className="w-full h-full"
                >
                  <MiniMapTypeController
                    mapType={mapType}
                    panTarget={gpsPanTarget}
                    onPanDone={() => setGpsPanTarget(null)}
                  />
                  {roadPath.length > 0 && (
                    <StretchPreviewOverlay points={roadPath} severity={severity} />
                  )}
                  {roadPath.length < 2 && (
                    <AdvancedMarker position={coords}>
                      <Pin
                        background={SEVERITY_COLORS[severity]}
                        borderColor="#FFFFFF"
                        glyphColor="#FFFFFF"
                      />
                    </AdvancedMarker>
                  )}
                </GoogleMap>
                <div className="absolute top-2 left-2 bg-white/95 border border-slate-200 rounded-md p-0.5 flex items-center gap-0.5 shadow-sm">
                  <button
                    type="button"
                    onClick={() => setMapType('hybrid')}
                    className={`px-2 py-1 text-[11px] font-medium rounded cursor-pointer ${
                      mapType === 'hybrid'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Satellite + Roads
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapType('roadmap')}
                    className={`px-2 py-1 text-[11px] font-medium rounded cursor-pointer ${
                      mapType === 'roadmap'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Road Map
                  </button>
                </div>

                {drawStretchMode && (
                  <div className="absolute bottom-2 left-2 right-2 bg-slate-900/90 text-white rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate">
                      {roadPath.length === 0
                        ? 'Tap points along damaged road'
                        : `${roadPath.length} pt${roadPath.length === 1 ? '' : 's'} · ${
                            getDamageLineLevel({ severity, status: 'reported' }) === 'heavy'
                              ? 'Red line'
                              : 'Yellow line'
                          }`}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={roadPath.length === 0}
                        onClick={() => setRoadPath((prev) => prev.slice(0, -1))}
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-white/15 hover:bg-white/25 rounded cursor-pointer disabled:opacity-40"
                      >
                        <Undo2 className="w-3 h-3" aria-hidden="true" />
                        Undo
                      </button>
                      <button
                        type="button"
                        disabled={roadPath.length === 0}
                        onClick={() => setRoadPath([])}
                        className="px-1.5 py-0.5 bg-white/15 hover:bg-white/25 rounded cursor-pointer disabled:opacity-40"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {roadPath.length >= 2 && (
                <p className="text-[11px] text-slate-600 tabular-nums">
                  {roadPath.length}-point road stretch saved as a{' '}
                  <span className="font-semibold">
                    {getDamageLineLevel({ severity, status: 'reported' }) === 'heavy'
                      ? 'red line (heavy damage)'
                      : 'yellow line (small damage)'}
                  </span>{' '}
                  on both Satellite + Roads and Road Map.
                </p>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <input
                  id="hazard-location"
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.LOCATION_NOTE_MAX}
                  value={locationNote}
                  onChange={(e) => setLocationNote(e.target.value)}
                  placeholder="Lane or landmark note (e.g., Bike lane near corner crosswalk)"
                  className="flex-1 min-h-[42px] px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:border-slate-900"
                />
                <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                  {formatCoords(coords.lat, coords.lng)}
                </span>
              </div>
            </div>

            {/* Inspection Photo Reference */}
            <div>
              <div className="flex items-center gap-1.5 text-sm font-medium text-slate-900 mb-2">
                <Camera className="w-4 h-4 text-slate-500" aria-hidden="true" />
                <span>Reference Surface Photo</span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {PHOTO_KEYS.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPhotoKey(key)}
                    className={`rounded-lg overflow-hidden border text-center transition-colors cursor-pointer ${
                      photoKey === key
                        ? 'border-slate-900 ring-2 ring-slate-900/15'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="aspect-[4/3] bg-slate-100">
                      <HazardImage
                        photoKey={key}
                        category={key === 'none' ? 'other' : key}
                        alt={PHOTO_LABELS[key]}
                      />
                    </div>
                    <span className="block py-1 text-[11px] font-medium text-slate-700 truncate px-1">
                      {PHOTO_LABELS[key]}
                    </span>
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">
                Firestore stores compact photo references only.
              </p>
            </div>
          </div>

          {/* Footer actions */}
          <div className="px-5 sm:px-6 py-4 border-t border-slate-200 bg-slate-50/70 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-[#C2410C] rounded-lg hover:bg-[#9A3412] transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              {isSignedIn ? 'Submit Report' : 'Sign In & Submit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
