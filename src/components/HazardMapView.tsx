import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  CollisionBehavior,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import type { MapMouseEvent } from '@vis.gl/react-google-maps';
import {
  Crosshair,
  Database,
  Eye,
  EyeOff,
  Loader2,
  MapPin,
  Plus,
  Radar,
  Route as RouteIcon,
  Satellite,
  Save,
  ThumbsUp,
  Undo2,
  X,
} from 'lucide-react';
import {
  calculateDistanceDeg,
  extractLatLng,
  getMapsPolylineCtor,
  notifyIfQuotaExceeded,
  type LatLngLike,
  type PolylineInstanceLike,
  type ViewportBoundsLiteral,
} from '../lib/gmpHelpers';
import {
  type AutoScanAreaResponse,
  CATEGORY_LABELS,
  DAMAGE_LINE_COLORS,
  formatCoords,
  formatRelativeDate,
  getDamageLineLevel,
  HAZARD_CATEGORIES,
  HAZARD_SEVERITIES,
  type HazardCategory,
  type HazardDraft,
  type HazardReportRecord,
  type HazardSeverity,
  INDIA_BOUNDS,
  INDIA_DEFAULT_ZOOM,
  INDIA_OVERVIEW_CENTER,
  INDIA_OVERVIEW_ZOOM,
  isReportedToday,
  isWithinIndiaBounds,
  type ReportSource,
  type RoadPoint,
  SCHEMA_LIMITS,
  SEVERITY_COLORS,
  SEVERITY_LABELS,
  SOURCE_LABELS,
  STATUS_LABELS,
} from '../lib/schema';
import { HazardImage } from './HazardImage';
import { IndiaLocationPicker, type SelectedLocation } from './IndiaLocationPicker';
import { OnboardingTutorial } from './OnboardingTutorial';
import { SeverityLabel } from './SeverityLabel';

interface HazardMapViewProps {
  reports: HazardReportRecord[];
  loading: boolean;
  center: { lat: number; lng: number };
  onCenterChange: (next: { lat: number; lng: number }) => void;
  onSelectReport: (report: HazardReportRecord) => void;
  onRequestReportAt: (
    coords: { lat: number; lng: number },
    roadPath?: RoadPoint[],
    prefill?: Partial<HazardDraft>
  ) => void;
  onOpenScanner: (coords: { lat: number; lng: number }) => void;
  onOpenRoadView: (
    report: HazardReportRecord,
    coords: RoadPoint,
    isUnsavedAuto?: boolean
  ) => void;
  onSaveAutoDetections: (drafts: HazardDraft[]) => Promise<HazardReportRecord[]>;
  onSeedSamples: () => void;
  seeding: boolean;
  isSignedIn: boolean;
  userUid: string | null;
  authReady: boolean;
  onSignIn: () => void;
}

type MarkerInstance = NonNullable<ReturnType<typeof useAdvancedMarkerRef>[1]>;
type MapStyleMode = 'hybrid' | 'satellite' | 'roadmap';

interface CameraTarget {
  lat: number;
  lng: number;
  zoom?: number;
  bounds?: ViewportBoundsLiteral | null;
}

interface RoutesLibContract {
  Route: {
    computeRoutes: (request: Record<string, unknown>) => Promise<{
      routes?: Array<{
        path?: LatLngLike[];
        createPolylines?: () => Array<
          PolylineInstanceLike & {
            getPath?: () => { getArray?: () => LatLngLike[] };
          }
        >;
      }>;
    }>;
  };
}

const MAX_AUTO_SNAP_PER_AREA = 5;

function HazardMarker({
  report,
  zIndex,
  selected,
  onSelect,
  onHover,
}: {
  report: HazardReportRecord;
  zIndex: number;
  selected: boolean;
  onSelect: (report: HazardReportRecord, marker: MarkerInstance) => void;
  onHover: (id: string | null) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const lineLevel = getDamageLineLevel(report);
  const bgColor =
    lineLevel === 'normal'
      ? '#64748B'
      : lineLevel === 'heavy'
        ? DAMAGE_LINE_COLORS.heavy
        : '#CA8A04';

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{ lat: report.lat, lng: report.lng }}
      zIndex={zIndex}
      title={`${report.title} (${SEVERITY_LABELS[report.severity]})`}
      collisionBehavior={CollisionBehavior.OPTIONAL_AND_HIDES_LOWER_PRIORITY}
      onClick={() => {
        if (marker) {
          onSelect(report, marker);
        }
      }}
      onMouseEnter={() => onHover(report.id)}
      onMouseLeave={() => onHover(null)}
    >
      <Pin
        background={bgColor}
        borderColor={
          selected
            ? '#0F172A'
            : report.source === 'satellite_scan'
              ? '#312E81'
              : '#FFFFFF'
        }
        glyphColor="#FFFFFF"
        scale={selected ? 1.2 : 0.95}
      />
    </AdvancedMarker>
  );
}

function MapPanController({
  target,
  onDone,
}: {
  target: CameraTarget | null;
  onDone: () => void;
}) {
  const map = useMap();

  useEffect(() => {
    if (!map || !target) return;
    if (target.bounds) {
      map.fitBounds(target.bounds, 28);
    } else {
      map.panTo({ lat: target.lat, lng: target.lng });
      if (typeof target.zoom === 'number') {
        map.setZoom(target.zoom);
      }
    }
    onDone();
  }, [map, target, onDone]);

  return null;
}

function MapTypeController({ mapType }: { mapType: MapStyleMode }) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    map.setMapTypeId(mapType);
  }, [map, mapType]);

  return null;
}

/** Draws red (heavy) and yellow (small) road-following lines on both Satellite+Roads and Road Map */
function RoadDamageLines({
  reports,
  visible,
  activeReportId,
  areaCenter,
  areaKey,
  manualSnapToken,
  onSelectLineReport,
  onSnapStatsChange,
}: {
  reports: HazardReportRecord[];
  visible: boolean;
  activeReportId: string | null;
  areaCenter: { lat: number; lng: number } | null;
  areaKey: string;
  manualSnapToken: number;
  onSelectLineReport: (report: HazardReportRecord, clickedCoords: RoadPoint) => void;
  onSnapStatsChange: (stats: { snapping: boolean; pendingCount: number; error: string | null }) => void;
}) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const routesLib = useMapsLibrary('routes') as unknown as RoutesLibContract | null;

  const polylinesRef = useRef<PolylineInstanceLike[]>([]);
  const listenersRef = useRef<Array<{ remove: () => void }>>([]);
  const snappedCacheRef = useRef<Record<string, RoadPoint[]>>({});
  const failedIdsRef = useRef<Record<string, true>>({});
  const inFlightAreaKeyRef = useRef<string | null>(null);
  const completedKeysRef = useRef<Record<string, true>>({});

  const onSelectRef = useRef(onSelectLineReport);
  const onStatsRef = useRef(onSnapStatsChange);
  useEffect(() => {
    onSelectRef.current = onSelectLineReport;
    onStatsRef.current = onSnapStatsChange;
  });

  const [snapVersion, setSnapVersion] = useState(0);

  // Render stored + cached snapped polylines imperatively in useRef
  useEffect(() => {
    listenersRef.current.forEach((l) => l.remove());
    listenersRef.current = [];
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    if (!map || !visible) return;
    const PolylineCtor = getMapsPolylineCtor();
    if (!PolylineCtor) return;

    const createdPolylines: PolylineInstanceLike[] = [];
    const createdListeners: Array<{ remove: () => void }> = [];

    for (const report of reports) {
      const level = getDamageLineLevel(report);
      // Normal / resolved roads show nothing special
      if (level === 'normal') continue;

      const resolvedPath =
        report.roadPath && report.roadPath.length >= 2
          ? report.roadPath
          : snappedCacheRef.current[report.id];

      if (!resolvedPath || resolvedPath.length < 2) continue;

      const isHeavy = level === 'heavy';
      const isSelected = activeReportId === report.id;
      const strokeColor = isHeavy ? DAMAGE_LINE_COLORS.heavy : DAMAGE_LINE_COLORS.small;
      const casingColor = isHeavy
        ? DAMAGE_LINE_COLORS.heavyCasing
        : DAMAGE_LINE_COLORS.smallCasing;
      const baseZ = isHeavy ? 200 : 120;

      // Outer dark casing keeps red & yellow vivid on both satellite imagery and light road maps
      const casing = new PolylineCtor({
        path: resolvedPath,
        map,
        strokeColor: casingColor,
        strokeOpacity: isSelected ? 0.96 : 0.84,
        strokeWeight: isHeavy ? (isSelected ? 13 : 11) : isSelected ? 11 : 9,
        zIndex: baseZ + (isSelected ? 50 : 0),
        clickable: true,
        geodesic: true,
      });

      const stroke = new PolylineCtor({
        path: resolvedPath,
        map,
        strokeColor,
        strokeOpacity: 0.98,
        strokeWeight: isHeavy ? (isSelected ? 8 : 6) : isSelected ? 6.5 : 5,
        zIndex: baseZ + (isSelected ? 51 : 1),
        clickable: true,
        geodesic: true,
      });

      const handlePolylineClick = (ev?: { latLng?: LatLngLike | null }) => {
        const clicked = ev?.latLng ? extractLatLng(ev.latLng) : null;
        onSelectRef.current(report, clicked ?? { lat: report.lat, lng: report.lng });
      };

      if (typeof casing.addListener === 'function') {
        const subCasing = casing.addListener('click', handlePolylineClick);
        if (subCasing) createdListeners.push(subCasing);
      }

      if (typeof stroke.addListener === 'function') {
        const sub = stroke.addListener('click', handlePolylineClick);
        if (sub) createdListeners.push(sub);
      }

      createdPolylines.push(casing, stroke);
    }

    polylinesRef.current = createdPolylines;
    listenersRef.current = createdListeners;

    return () => {
      createdListeners.forEach((l) => l.remove());
      createdPolylines.forEach((p) => p.setMap(null));
    };
  }, [map, mapsLib, visible, reports, activeReportId, snapVersion]);

  // Compute pending single-point damaged reports that don't yet have road geometry
  const pendingKey = useMemo(() => {
    const ids: string[] = [];
    for (const r of reports) {
      if (getDamageLineLevel(r) === 'normal') continue;
      if (r.roadPath && r.roadPath.length >= 2) continue;
      if (snappedCacheRef.current[r.id]) continue;
      if (failedIdsRef.current[r.id]) continue;
      ids.push(r.id);
    }
    return ids.join(',');
  }, [reports, snapVersion]);

  const pendingCount = pendingKey ? pendingKey.split(',').length : 0;

  useEffect(() => {
    onStatsRef.current({ snapping: false, pendingCount, error: null });
  }, [pendingCount]);

  // Quota-safe road snapping via Routes API when a City/Town is picked OR user clicks Highlight Roads
  const effectiveSnapTriggerKey =
    areaKey !== 'all' || manualSnapToken > 0
      ? `${areaKey}::${manualSnapToken}::${pendingKey}`
      : '';

  useEffect(() => {
    if (!visible || !routesLib || !effectiveSnapTriggerKey || !pendingKey) return;
    if (completedKeysRef.current[effectiveSnapTriggerKey]) return;
    if (inFlightAreaKeyRef.current === effectiveSnapTriggerKey) return;

    const candidates = reports.filter((r) => {
      if (getDamageLineLevel(r) === 'normal') return false;
      if (r.roadPath && r.roadPath.length >= 2) return false;
      if (snappedCacheRef.current[r.id]) return false;
      if (failedIdsRef.current[r.id]) return false;
      return true;
    });

    if (candidates.length === 0) return;

    // Sort nearest to active city/town (or map center) and cap batch to protect daily quota
    const sorted = areaCenter
      ? [...candidates].sort(
          (a, b) =>
            calculateDistanceDeg(areaCenter, { lat: a.lat, lng: a.lng }) -
            calculateDistanceDeg(areaCenter, { lat: b.lat, lng: b.lng })
        )
      : candidates;

    const batch = sorted.slice(0, MAX_AUTO_SNAP_PER_AREA);
    let cancelled = false;
    inFlightAreaKeyRef.current = effectiveSnapTriggerKey;
    completedKeysRef.current[effectiveSnapTriggerKey] = true;

    onStatsRef.current({ snapping: true, pendingCount: candidates.length, error: null });

    const runBatch = async () => {
      let hitError: string | null = null;
      let updatedAny = false;

      for (const report of batch) {
        if (cancelled) break;

        // Build a short ~280m diagonal segment passing directly through the hazard pin
        const origin = { lat: report.lat - 0.0008, lng: report.lng - 0.0014 };
        const destination = { lat: report.lat + 0.0008, lng: report.lng + 0.0014 };

        if (!isWithinIndiaBounds(origin.lat, origin.lng) || !isWithinIndiaBounds(destination.lat, destination.lng)) {
          failedIdsRef.current[report.id] = true;
          continue;
        }

        try {
          const res = await routesLib.Route.computeRoutes({
            origin,
            destination,
            intermediates: [{ location: { lat: report.lat, lng: report.lng } }],
            travelMode: 'DRIVING',
            fields: ['path'],
          });

          const primaryRoute = res.routes?.[0];
          let pts: RoadPoint[] = [];

          if (primaryRoute?.path && primaryRoute.path.length >= 2) {
            pts = primaryRoute.path
              .map((p) => extractLatLng(p))
              .filter((p): p is RoadPoint => p !== null);
          } else if (typeof primaryRoute?.createPolylines === 'function') {
            const tempLines = primaryRoute.createPolylines();
            for (const line of tempLines) {
              const arr = line.getPath?.()?.getArray?.() ?? [];
              pts.push(
                ...arr
                  .map((p) => extractLatLng(p))
                  .filter((p): p is RoadPoint => p !== null)
              );
              line.setMap(null);
            }
          }

          if (pts.length >= 2) {
            snappedCacheRef.current[report.id] = pts;
            updatedAny = true;
          } else {
            failedIdsRef.current[report.id] = true;
          }
        } catch (err) {
          failedIdsRef.current[report.id] = true;
          const isQuota = notifyIfQuotaExceeded(err);
          hitError = isQuota
            ? 'Road line snapping paused — Google Maps quota reached.'
            : 'Some single-pin roads could not be auto-snapped.';
          console.error('Route.computeRoutes snap failed:', err);
          if (isQuota) break;
        }
      }

      if (inFlightAreaKeyRef.current === effectiveSnapTriggerKey) {
        inFlightAreaKeyRef.current = null;
      }

      if (!cancelled) {
        if (updatedAny) {
          setSnapVersion((v) => v + 1);
        }
        const remaining = reports.filter((r) => {
          if (getDamageLineLevel(r) === 'normal') return false;
          if (r.roadPath && r.roadPath.length >= 2) return false;
          if (snappedCacheRef.current[r.id]) return false;
          if (failedIdsRef.current[r.id]) return false;
          return true;
        }).length;
        onStatsRef.current({ snapping: false, pendingCount: remaining, error: hitError });
      }
    };

    void runBatch();

    return () => {
      cancelled = true;
    };
  }, [visible, routesLib, effectiveSnapTriggerKey, pendingKey, reports, areaCenter]);

  return null;
}

/** Renders the live preview polyline when tracing a damaged road stretch directly on the map */
function TracePreviewLine({ points }: { points: RoadPoint[] }) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const lineRef = useRef<PolylineInstanceLike | null>(null);

  useEffect(() => {
    if (lineRef.current) {
      lineRef.current.setMap(null);
      lineRef.current = null;
    }
    if (!map || points.length < 2) return;
    const PolylineCtor = getMapsPolylineCtor();
    if (!PolylineCtor) return;

    const line = new PolylineCtor({
      path: points,
      map,
      strokeColor: '#DC2626',
      strokeOpacity: 0.95,
      strokeWeight: 6,
      zIndex: 500,
      geodesic: true,
    });
    lineRef.current = line;

    return () => {
      line.setMap(null);
    };
  }, [map, mapsLib, points]);

  return (
    <>
      {points.map((pt, idx) => (
        <AdvancedMarker
          key={`${pt.lat}-${pt.lng}-${idx}`}
          position={pt}
          zIndex={600 + idx}
          title={`Point ${idx + 1}`}
        >
          <span className="flex items-center justify-center w-5 h-5 rounded-full bg-red-600 text-white text-[10px] font-bold border-2 border-white shadow">
            {idx + 1}
          </span>
        </AdvancedMarker>
      ))}
    </>
  );
}

const AUTO_DETECT_PREFIX = 'auto-session-';

export function HazardMapView({
  reports,
  loading,
  center,
  onCenterChange,
  onSelectReport,
  onRequestReportAt,
  onOpenScanner,
  onOpenRoadView,
  onSaveAutoDetections,
  onSeedSamples,
  seeding,
  isSignedIn,
  userUid,
  authReady,
  onSignIn,
}: HazardMapViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | HazardCategory>('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | HazardSeverity>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | ReportSource>('all');
  const [dailyFilter, setDailyFilter] = useState<'all' | 'today' | 'open'>('all');
  const [mapType, setMapType] = useState<MapStyleMode>('hybrid');
  const [showRoadLines, setShowRoadLines] = useState(true);
  const [selectedCity, setSelectedCity] = useState<SelectedLocation | null>(null);
  const [selectedTown, setSelectedTown] = useState<SelectedLocation | null>(null);
  const [dropPinMode, setDropPinMode] = useState(false);
  const [traceRoadMode, setTraceRoadMode] = useState(false);
  const [tracedPoints, setTracedPoints] = useState<RoadPoint[]>([]);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [activeReport, setActiveReport] = useState<HazardReportRecord | null>(null);
  const [activeMarker, setActiveMarker] = useState<MarkerInstance | null>(null);
  const [panTarget, setPanTarget] = useState<CameraTarget | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);
  const [manualSnapToken, setManualSnapToken] = useState(0);
  const [snapStats, setSnapStats] = useState<{
    snapping: boolean;
    pendingCount: number;
    error: string | null;
  }>({ snapping: false, pendingCount: 0, error: null });

  // Automated satellite detections (works without any human filling a report form)
  const [autoDetections, setAutoDetections] = useState<HazardReportRecord[]>([]);
  const [autoScanning, setAutoScanning] = useState(false);
  const [autoSaveOnScan, setAutoSaveOnScan] = useState(false);
  const [savingAuto, setSavingAuto] = useState(false);
  const [autoScanSummary, setAutoScanSummary] = useState<string | null>(null);
  const [currentZoom, setCurrentZoom] = useState<number>(INDIA_DEFAULT_ZOOM);
  const userDraggedAfterSelectionRef = useRef(false);

  const combinedReports = useMemo(() => {
    return [...autoDetections, ...reports];
  }, [autoDetections, reports]);

  const filteredReports = useMemo(() => {
    return combinedReports
      .filter((r) => categoryFilter === 'all' || r.category === categoryFilter)
      .filter((r) => severityFilter === 'all' || r.severity === severityFilter)
      .filter((r) => sourceFilter === 'all' || r.source === sourceFilter)
      .filter((r) => {
        if (dailyFilter === 'today') return isReportedToday(r.createdAtMs);
        if (dailyFilter === 'open') return r.status !== 'resolved';
        return true;
      })
      .sort((a, b) => a.lat - b.lat);
  }, [combinedReports, categoryFilter, severityFilter, sourceFilter, dailyFilter]);

  const activeLineCounts = useMemo(() => {
    let heavy = 0;
    let small = 0;
    for (const r of filteredReports) {
      const level = getDamageLineLevel(r);
      if (level === 'heavy') heavy += 1;
      else if (level === 'small') small += 1;
    }
    return { heavy, small };
  }, [filteredReports]);

  const sourceCounts = useMemo(() => {
    let autoCount = 0;
    let humanCount = 0;
    for (const r of combinedReports) {
      if (r.source === 'satellite_scan') autoCount += 1;
      else humanCount += 1;
    }
    return { autoCount, humanCount };
  }, [combinedReports]);

  const activeAreaLabel = selectedTown?.label ?? selectedCity?.label ?? 'All India';
  const activeAreaKey = selectedTown
    ? `town:${selectedTown.label}`
    : selectedCity
      ? `city:${selectedCity.label}`
      : 'all';
  const activeAreaCenter = selectedTown
    ? { lat: selectedTown.lat, lng: selectedTown.lng }
    : selectedCity
      ? { lat: selectedCity.lat, lng: selectedCity.lng }
      : center;

  const handleMarkerSelect = useCallback(
    (report: HazardReportRecord, marker: MarkerInstance) => {
      setActiveReport(report);
      setActiveMarker(marker);
    },
    []
  );

  const handleLineSelect = useCallback(
    (report: HazardReportRecord, clickedCoords: RoadPoint) => {
      setActiveReport(report);
      setActiveMarker(null);
      onOpenRoadView(report, clickedCoords, report.id.startsWith(AUTO_DETECT_PREFIX));
    },
    [onOpenRoadView]
  );

  const handleAutoScanArea = useCallback(async () => {
    const selectedArea = selectedTown ?? selectedCity;

    // Require zooming in only when browsing the whole country with no city/town selected
    if (!selectedArea && currentZoom < 12) {
      setGeoNotice(
        'Zoom into a city or town road (or search one above) before running Auto-Scan.'
      );
      return;
    }

    let target = center;
    if (selectedArea) {
      const bounds = selectedArea.bounds;
      const isInsideSelectedArea = bounds
        ? center.lat >= bounds.south - 0.03 &&
          center.lat <= bounds.north + 0.03 &&
          center.lng >= bounds.west - 0.03 &&
          center.lng <= bounds.east + 0.03
        : calculateDistanceDeg(center, {
            lat: selectedArea.lat,
            lng: selectedArea.lng,
          }) <= (selectedTown ? 0.15 : 0.25);

      // Always scan the selected city/town unless the user dragged to a street inside it
      target =
        userDraggedAfterSelectionRef.current && isInsideSelectedArea
          ? center
          : { lat: selectedArea.lat, lng: selectedArea.lng };
    }

    if (!isWithinIndiaBounds(target.lat, target.lng)) {
      setGeoNotice('Select an Indian city, town, or road location inside India first.');
      return;
    }

    const scanAreaLabel = selectedArea?.label ?? 'Selected Road Area';

    setAutoScanning(true);
    setAutoScanSummary(null);
    setGeoNotice(null);
    setActiveReport(null);
    setActiveMarker(null);
    onCenterChange(target);
    setPanTarget({ lat: target.lat, lng: target.lng, zoom: 16, bounds: null });

    try {
      const res = await fetch('/api/auto-scan-area', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lat: target.lat,
          lng: target.lng,
          zoom: 19,
          radiusMeters: selectedTown ? 220 : 320,
          maxSpots: 3,
        }),
      });
      const data = (await res.json()) as AutoScanAreaResponse & {
        error?: string;
        errorSource?: 'maps' | 'gemini' | 'validation' | 'server';
      };
      if (!res.ok) {
        if (res.status === 429 && data?.errorSource === 'maps') {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        throw new Error(data?.error || 'Automated area scan failed.');
      }

      const now = Date.now();
      const draftsToSave: HazardDraft[] = [];
      const detectedItems: HazardReportRecord[] = [];

      for (const spot of data.results ?? []) {
        const findings = spot.analysis?.findings ?? [];
        const placeSpotLabel = selectedArea
          ? `${selectedArea.label} (${spot.label})`
          : spot.label;
        findings.forEach((finding, idx) => {
          const title = finding.title.trim().slice(0, SCHEMA_LIMITS.TITLE_MAX);
          const description = `${finding.description} (Auto-detected from satellite imagery at ${placeSpotLabel}, confidence: ${finding.confidence}).`.slice(
            0,
            SCHEMA_LIMITS.DESCRIPTION_MAX
          );
          const locationNote = `${placeSpotLabel} — ${finding.locationHint}`.slice(
            0,
            SCHEMA_LIMITS.LOCATION_NOTE_MAX
          );
          const photoKey = finding.category === 'other' ? 'none' : finding.category;

          draftsToSave.push({
            title,
            description,
            category: finding.category,
            severity: finding.severity,
            lat: spot.lat,
            lng: spot.lng,
            locationNote,
            photoKey,
            source: 'satellite_scan',
          });

          detectedItems.push({
            id: `${AUTO_DETECT_PREFIX}${now}-${spot.lat.toFixed(4)}-${idx}`,
            reporterId: 'auto-satellite',
            reporterName: 'Automated Satellite Scan',
            title,
            description,
            category: finding.category,
            severity: finding.severity,
            status: 'reported',
            lat: spot.lat,
            lng: spot.lng,
            locationNote,
            photoKey,
            source: 'satellite_scan',
            isPublic: true,
            confirmationCount: 0,
            createdAtMs: now,
            updatedAtMs: now,
          });
        });
      }

      const skippedNote =
        data.skippedNonRoadCount && data.skippedNonRoadCount > 0
          ? ` (${data.skippedNonRoadCount} non-road / unbuilt spot${
              data.skippedNonRoadCount === 1 ? '' : 's'
            } skipped)`
          : '';

      const warningNote = data.warning ? ` (${data.warning})` : '';

      if (detectedItems.length === 0) {
        setAutoScanSummary(
          `Daily scan of ${scanAreaLabel} checked ${data.scannedCount} spot${
            data.scannedCount === 1 ? '' : 's'
          } — no damage found on existing built roads${skippedNote}.${warningNote}`
        );
      } else if (autoSaveOnScan && isSignedIn) {
        if (sourceFilter === 'user_report') setSourceFilter('all');
        try {
          await onSaveAutoDetections(draftsToSave);
          setAutoScanSummary(
            `Daily scan of ${scanAreaLabel} checked ${data.scannedCount} spots and saved ${detectedItems.length} hazard${
              detectedItems.length === 1 ? '' : 's'
            } on existing daily roads${skippedNote}.${warningNote}`
          );
        } catch (saveErr) {
          setAutoDetections((prev) => [...detectedItems, ...prev]);
          setAutoScanSummary(
            `Daily scan of ${scanAreaLabel} found ${detectedItems.length} hazard${
              detectedItems.length === 1 ? '' : 's'
            } on existing roads${skippedNote}. Could not auto-save: ${
              saveErr instanceof Error ? saveErr.message : 'try Save All.'
            }${warningNote}`
          );
        }
      } else {
        if (sourceFilter === 'user_report') setSourceFilter('all');
        setAutoDetections((prev) => [...detectedItems, ...prev]);
        setAutoScanSummary(
          `Daily scan of ${scanAreaLabel} checked ${data.scannedCount} spot${
            data.scannedCount === 1 ? '' : 's'
          } · ${detectedItems.length} hazard${
            detectedItems.length === 1 ? '' : 's'
          } on existing built roads${skippedNote}.${warningNote}`
        );
      }
    } catch (err) {
      setGeoNotice(
        err instanceof Error
          ? err.message
          : 'Automated satellite scan could not complete for this area.'
      );
    } finally {
      setAutoScanning(false);
    }
  }, [
    currentZoom,
    selectedTown,
    selectedCity,
    center,
    autoSaveOnScan,
    isSignedIn,
    sourceFilter,
    onCenterChange,
    onSaveAutoDetections,
  ]);

  const handleSaveAllAutoDetections = useCallback(async () => {
    if (autoDetections.length === 0) return;
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    setSavingAuto(true);
    setGeoNotice(null);
    try {
      const drafts: HazardDraft[] = autoDetections.map((item) => ({
        title: item.title,
        description: item.description,
        category: item.category,
        severity: item.severity,
        lat: item.lat,
        lng: item.lng,
        locationNote: item.locationNote,
        photoKey: item.photoKey,
        source: 'satellite_scan',
        ...(item.roadPath ? { roadPath: item.roadPath } : {}),
      }));
      await onSaveAutoDetections(drafts);
      const savedCount = Math.min(autoDetections.length, 5);
      setAutoDetections((prev) => prev.slice(savedCount));
      setAutoScanSummary(null);
    } catch (err) {
      setGeoNotice(
        err instanceof Error ? err.message : 'Unable to save auto-detected hazards.'
      );
    } finally {
      setSavingAuto(false);
    }
  }, [autoDetections, isSignedIn, onSignIn, onSaveAutoDetections]);

  const handleMapClick = useCallback(
    (ev: MapMouseEvent) => {
      const latLng = ev.detail.latLng;

      if (traceRoadMode) {
        if (!latLng) return;
        if (!isWithinIndiaBounds(latLng.lat, latLng.lng)) {
          setGeoNotice('Road tracing is currently restricted to locations inside India.');
          return;
        }
        setGeoNotice(null);
        setTracedPoints((prev) => {
          if (prev.length >= SCHEMA_LIMITS.ROAD_PATH_MAX) {
            setGeoNotice(`Maximum ${SCHEMA_LIMITS.ROAD_PATH_MAX} points reached per stretch.`);
            return prev;
          }
          return [...prev, { lat: latLng.lat, lng: latLng.lng }];
        });
        return;
      }

      if (!dropPinMode) {
        setActiveReport(null);
        setActiveMarker(null);
        return;
      }
      if (!latLng) return;
      if (!isWithinIndiaBounds(latLng.lat, latLng.lng)) {
        setGeoNotice('Reporting is currently restricted to locations inside India.');
        return;
      }
      setGeoNotice(null);
      setDropPinMode(false);
      onRequestReportAt({ lat: latLng.lat, lng: latLng.lng });
    },
    [traceRoadMode, dropPinMode, onRequestReportAt]
  );

  const handleSaveTracedStretch = useCallback(() => {
    if (tracedPoints.length < SCHEMA_LIMITS.ROAD_PATH_MIN) return;
    const mid = tracedPoints[Math.floor(tracedPoints.length / 2)];
    const savedPath = [...tracedPoints];
    setTraceRoadMode(false);
    setTracedPoints([]);
    setGeoNotice(null);
    onRequestReportAt(mid, savedPath);
  }, [tracedPoints, onRequestReportAt]);

  const handleSelectCity = useCallback(
    (loc: SelectedLocation | null) => {
      userDraggedAfterSelectionRef.current = false;
      setSelectedCity(loc);
      setSelectedTown(null);
      setActiveReport(null);
      setActiveMarker(null);
      setAutoScanSummary(null);
      if (!loc) return;
      const next = { lat: loc.lat, lng: loc.lng };
      onCenterChange(next);
      setPanTarget({
        lat: loc.lat,
        lng: loc.lng,
        zoom: loc.zoom,
        bounds: loc.bounds,
      });
      setGeoNotice(null);
    },
    [onCenterChange]
  );

  const handleSelectTown = useCallback(
    (loc: SelectedLocation | null) => {
      userDraggedAfterSelectionRef.current = false;
      setSelectedTown(loc);
      setActiveReport(null);
      setActiveMarker(null);
      setAutoScanSummary(null);
      if (loc) {
        const next = { lat: loc.lat, lng: loc.lng };
        onCenterChange(next);
        setPanTarget({
          lat: loc.lat,
          lng: loc.lng,
          zoom: loc.zoom,
          bounds: loc.bounds,
        });
        setGeoNotice(null);
      } else if (selectedCity) {
        const next = { lat: selectedCity.lat, lng: selectedCity.lng };
        onCenterChange(next);
        setPanTarget({
          lat: selectedCity.lat,
          lng: selectedCity.lng,
          zoom: selectedCity.zoom,
          bounds: selectedCity.bounds,
        });
      }
    },
    [onCenterChange, selectedCity]
  );

  const handleResetAllIndia = useCallback(() => {
    userDraggedAfterSelectionRef.current = false;
    setSelectedCity(null);
    setSelectedTown(null);
    setActiveReport(null);
    setActiveMarker(null);
    setAutoScanSummary(null);
    onCenterChange(INDIA_OVERVIEW_CENTER);
    setPanTarget({
      lat: INDIA_OVERVIEW_CENTER.lat,
      lng: INDIA_OVERVIEW_CENTER.lng,
      zoom: INDIA_OVERVIEW_ZOOM,
      bounds: null,
    });
    setGeoNotice(null);
  }, [onCenterChange]);

  const handleUseMyLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoNotice('Geolocation is not supported in this browser.');
      return;
    }
    setLocating(true);
    setGeoNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        if (!isWithinIndiaBounds(next.lat, next.lng)) {
          setGeoNotice(
            'Your GPS location is outside India. Choose an Indian city or town above.'
          );
          setLocating(false);
          return;
        }
        onCenterChange(next);
        setPanTarget({ ...next, zoom: 16 });
        setLocating(false);
      },
      () => {
        setGeoNotice('Location access denied. Select a city or town above to navigate.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, [onCenterChange]);

  const clearPan = useCallback(() => setPanTarget(null), []);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4 lg:py-6">
      <OnboardingTutorial
        authReady={authReady}
        userUid={userUid}
        hasSelectedArea={Boolean(selectedCity || selectedTown)}
        autoScanning={autoScanning}
      />
      {/* Compact toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
            India Road Damage Map
          </h1>
          <p className="text-sm text-slate-600 mt-0.5 tabular-nums">
            {activeAreaLabel} · {activeLineCounts.heavy} heavy (red) ·{' '}
            {activeLineCounts.small} small (yellow) · {sourceCounts.autoCount} auto ·{' '}
            {sourceCounts.humanCount} human
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={locating}
            className="min-h-[40px] inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {locating ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Crosshair className="w-4 h-4" aria-hidden="true" />
            )}
            My Location
          </button>

          <button
            type="button"
            data-tour="auto-scan-btn"
            disabled={autoScanning}
            onClick={() => void handleAutoScanArea()}
            title={
              selectedTown || selectedCity
                ? `Run satellite road scan in ${activeAreaLabel}`
                : 'Run satellite road scan on the visible road area'
            }
            className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-white bg-indigo-700 rounded-lg hover:bg-indigo-800 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {autoScanning ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Radar className="w-4 h-4" aria-hidden="true" />
            )}
            {autoScanning ? 'Auto-Scanning...' : 'Auto-Scan Area'}
          </button>

          <button
            type="button"
            onClick={() => onOpenScanner(center)}
            className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Satellite className="w-4 h-4" aria-hidden="true" />
            Inspect Frame
          </button>

          <button
            type="button"
            onClick={() => {
              setDropPinMode(false);
              setTraceRoadMode((v) => {
                if (v) setTracedPoints([]);
                return !v;
              });
            }}
            className={`min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              traceRoadMode
                ? 'bg-red-600 text-white border-red-600 hover:bg-red-700'
                : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <RouteIcon className="w-4 h-4" aria-hidden="true" />
            {traceRoadMode ? 'Cancel Trace' : 'Trace Road'}
          </button>

          <button
            type="button"
            onClick={() => {
              setTraceRoadMode(false);
              setTracedPoints([]);
              setDropPinMode((v) => !v);
            }}
            className={`min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              dropPinMode
                ? 'bg-slate-900 text-white hover:bg-slate-800'
                : 'bg-[#C2410C] text-white hover:bg-[#9A3412]'
            }`}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            {dropPinMode ? 'Cancel Pin' : 'Report Pin'}
          </button>
        </div>
      </div>

      {/* City & Town selector row */}
      <div className="mb-4 flex flex-col lg:flex-row lg:items-center gap-2.5">
        <div className="flex-1">
          <IndiaLocationPicker
            selectedCity={selectedCity}
            selectedTown={selectedTown}
            onSelectCity={handleSelectCity}
            onSelectTown={handleSelectTown}
            onResetAllIndia={handleResetAllIndia}
            onNotice={setGeoNotice}
          />
        </div>

        {showRoadLines && snapStats.pendingCount > 0 && (
          <button
            type="button"
            disabled={snapStats.snapping}
            onClick={() => setManualSnapToken((t) => t + 1)}
            className="min-h-[40px] inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {snapStats.snapping ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <RouteIcon className="w-3.5 h-3.5 text-red-600" aria-hidden="true" />
            )}
            {snapStats.snapping
              ? 'Snapping road lines...'
              : `Highlight Damaged Roads (${snapStats.pendingCount})`}
          </button>
        )}
      </div>

      {(autoScanSummary || autoDetections.length > 0 || isSignedIn || selectedCity || selectedTown) && (
        <div className="mb-4 px-4 py-2.5 text-xs sm:text-sm text-indigo-950 bg-indigo-50/80 border border-indigo-200 rounded-lg flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-medium">
              {autoScanSummary ??
                (selectedTown || selectedCity
                  ? `Auto-Scan ready for ${activeAreaLabel} — checks already-built roads used daily.`
                  : 'Daily checks apply only to already-built roads used daily — empty land and unbuilt plots are skipped.')}
            </span>
            {isSignedIn && (
              <label className="inline-flex items-center gap-1.5 text-xs text-indigo-900 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoSaveOnScan}
                  onChange={(e) => setAutoSaveOnScan(e.target.checked)}
                  className="rounded border-indigo-300"
                />
                Auto-save findings to registry
              </label>
            )}
          </div>

          {autoDetections.length > 0 && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={savingAuto}
                onClick={() => void handleSaveAllAutoDetections()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-indigo-700 hover:bg-indigo-800 rounded-md cursor-pointer disabled:opacity-60"
              >
                {savingAuto ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                {isSignedIn
                  ? `Save All (${autoDetections.length})`
                  : 'Sign In to Save'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAutoDetections([]);
                  setAutoScanSummary(null);
                }}
                className="px-2.5 py-1.5 text-xs font-medium text-indigo-900 hover:bg-indigo-100 rounded-md cursor-pointer"
              >
                Clear
              </button>
            </div>
          )}
        </div>
      )}

      {(geoNotice || snapStats.error) && (
        <div className="mb-4 px-4 py-2.5 text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-lg flex items-center justify-between gap-2">
          <span>{geoNotice || snapStats.error}</span>
          {geoNotice && (
            <button
              type="button"
              onClick={() => setGeoNotice(null)}
              className="text-xs font-medium text-amber-900 hover:underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* Split 12-column Map + Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Map Column */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="relative h-[440px] sm:h-[520px] lg:h-[calc(100vh-255px)] min-h-[440px] w-full">
            <GoogleMap
              defaultCenter={center}
              defaultZoom={INDIA_DEFAULT_ZOOM}
              minZoom={4}
              maxZoom={21}
              restriction={{ latLngBounds: INDIA_BOUNDS, strictBounds: false }}
              mapTypeId={mapType}
              mapId="DEMO_MAP_ID"
              gestureHandling="greedy"
              streetViewControl={false}
              mapTypeControl={false}
              fullscreenControl={true}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              onClick={handleMapClick}
              onDragend={() => {
                userDraggedAfterSelectionRef.current = true;
              }}
              onIdle={(ev) => {
                const c = ev.map.getCenter();
                if (c) {
                  onCenterChange({ lat: c.lat(), lng: c.lng() });
                }
                const z = ev.map.getZoom();
                if (typeof z === 'number') {
                  setCurrentZoom(z);
                }
              }}
              className="w-full h-full"
            >
              <MapPanController target={panTarget} onDone={clearPan} />
              <MapTypeController mapType={mapType} />

              {/* Color-coded road-following damage polylines (visible on both Satellite+Roads & Road Map) */}
              <RoadDamageLines
                reports={filteredReports}
                visible={showRoadLines}
                activeReportId={activeReport?.id ?? null}
                areaCenter={activeAreaCenter}
                areaKey={activeAreaKey}
                manualSnapToken={manualSnapToken}
                onSelectLineReport={handleLineSelect}
                onSnapStatsChange={setSnapStats}
              />

              {/* Live preview line while user traces a damaged road stretch */}
              {traceRoadMode && <TracePreviewLine points={tracedPoints} />}

              {filteredReports.map((report, idx) => {
                const isSelected = activeReport?.id === report.id;
                const isHovered = hoveredId === report.id;
                const zIndex = isSelected ? 1000 : isHovered ? 999 : idx;

                return (
                  <HazardMarker
                    key={report.id}
                    report={report}
                    zIndex={zIndex}
                    selected={isSelected}
                    onSelect={handleMarkerSelect}
                    onHover={setHoveredId}
                  />
                );
              })}

              {activeReport && activeMarker && (
                <InfoWindow
                  anchor={activeMarker}
                  pixelOffset={[0, -4]}
                  onCloseClick={() => {
                    setActiveReport(null);
                    setActiveMarker(null);
                  }}
                >
                  <div className="w-60 text-slate-900 font-sans">
                    <div className="aspect-[4/3] w-full rounded-md overflow-hidden mb-2 bg-slate-100">
                      <HazardImage
                        photoKey={activeReport.photoKey}
                        category={activeReport.category}
                        alt={activeReport.title}
                      />
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 leading-snug mb-1">
                      {activeReport.title}
                    </h3>
                    <div className="flex items-center gap-1.5 text-xs text-slate-600 mb-2 flex-wrap">
                      <SeverityLabel severity={activeReport.severity} />
                      <span aria-hidden="true">·</span>
                      <span>{SOURCE_LABELS[activeReport.source]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{CATEGORY_LABELS[activeReport.category]}</span>
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-2 mb-3">
                      {activeReport.locationNote}
                    </p>
                    {activeReport.id.startsWith(AUTO_DETECT_PREFIX) ? (
                      <div className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenRoadView(
                              activeReport,
                              { lat: activeReport.lat, lng: activeReport.lng },
                              true
                            )
                          }
                          className="w-full py-1.5 px-2.5 text-xs font-medium text-white bg-indigo-700 rounded-md hover:bg-indigo-800 transition-colors cursor-pointer"
                        >
                          Open Road View (Street View)
                        </button>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onRequestReportAt(
                                {
                                  lat: activeReport.lat,
                                  lng: activeReport.lng,
                                },
                                activeReport.roadPath,
                                {
                                  title: activeReport.title,
                                  description: activeReport.description,
                                  category: activeReport.category,
                                  severity: activeReport.severity,
                                  locationNote: activeReport.locationNote,
                                  photoKey: activeReport.photoKey,
                                  source: 'satellite_scan',
                                }
                              );
                            }}
                            className="flex-1 py-1.5 px-2.5 text-xs font-medium text-slate-800 bg-slate-100 border border-slate-200 rounded-md hover:bg-slate-200 transition-colors cursor-pointer"
                          >
                            Verify / Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleSaveAllAutoDetections()}
                            className="flex-1 py-1.5 px-2.5 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
                          >
                            {isSignedIn ? 'Save to Map' : 'Sign In'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenRoadView(
                              activeReport,
                              { lat: activeReport.lat, lng: activeReport.lng },
                              false
                            )
                          }
                          className="flex-1 py-1.5 px-2.5 text-xs font-medium text-slate-900 bg-slate-100 border border-slate-200 rounded-md hover:bg-slate-200 transition-colors cursor-pointer"
                        >
                          Road View
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectReport(activeReport)}
                          className="flex-1 py-1.5 px-2.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          Inspect
                        </button>
                      </div>
                    )}
                  </div>
                </InfoWindow>
              )}
            </GoogleMap>

            {/* Satellite / Road Map Switcher + Road Lines Visibility Toggle */}
            <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
              <div
                className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-lg p-1 shadow-sm flex items-center gap-0.5"
                role="group"
                aria-label="Map layer"
              >
                {(
                  [
                    { id: 'hybrid', label: 'Satellite + Roads' },
                    { id: 'satellite', label: 'Satellite' },
                    { id: 'roadmap', label: 'Road Map' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setMapType(mode.id)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      mapType === mode.id
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowRoadLines((v) => !v)}
                className={`min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border shadow-sm backdrop-blur-sm transition-colors cursor-pointer whitespace-nowrap ${
                  showRoadLines
                    ? 'bg-white/95 text-slate-900 border-slate-200 hover:bg-slate-50'
                    : 'bg-slate-900/90 text-white border-slate-900'
                }`}
              >
                {showRoadLines ? (
                  <Eye className="w-3.5 h-3.5 text-red-600" aria-hidden="true" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                {showRoadLines ? 'Lines: On' : 'Lines: Off'}
              </button>
            </div>

            {dropPinMode && (
              <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 bg-slate-900/90 text-white text-xs font-medium px-4 py-2 rounded-lg shadow-md whitespace-nowrap">
                Click the exact damaged road spot in India
              </div>
            )}

            {traceRoadMode && (
              <div className="absolute bottom-3 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 bg-slate-900/95 text-white px-3.5 py-2.5 rounded-xl shadow-lg flex flex-wrap items-center justify-between gap-2.5">
                <span className="text-xs font-medium tabular-nums">
                  {tracedPoints.length === 0
                    ? 'Click along the damaged road to draw a line'
                    : `${tracedPoints.length} point${tracedPoints.length === 1 ? '' : 's'} placed`}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={tracedPoints.length === 0}
                    onClick={() => setTracedPoints((prev) => prev.slice(0, -1))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white/10 hover:bg-white/20 rounded-md cursor-pointer disabled:opacity-40"
                  >
                    <Undo2 className="w-3 h-3" aria-hidden="true" />
                    Undo
                  </button>
                  <button
                    type="button"
                    disabled={tracedPoints.length === 0}
                    onClick={() => setTracedPoints([])}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white/10 hover:bg-white/20 rounded-md cursor-pointer disabled:opacity-40"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                    Clear
                  </button>
                  <button
                    type="button"
                    disabled={tracedPoints.length < 2}
                    onClick={handleSaveTracedStretch}
                    className="px-3 py-1 text-xs font-semibold bg-red-600 hover:bg-red-700 rounded-md cursor-pointer disabled:opacity-40 whitespace-nowrap"
                  >
                    Save Stretch
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Road Line Damage Legend Footer */}
          <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-slate-700">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <span className="inline-flex items-center gap-2 font-medium">
                <span
                  className="inline-block w-5 h-1.5 rounded-full bg-red-600 ring-1 ring-red-900/50"
                  aria-hidden="true"
                />
                Heavy damage (Red)
              </span>
              <span className="inline-flex items-center gap-2 font-medium">
                <span
                  className="inline-block w-5 h-1.5 rounded-full bg-yellow-400 ring-1 ring-amber-800/60"
                  aria-hidden="true"
                />
                Small damage (Yellow)
              </span>
              <span className="inline-flex items-center gap-2 text-slate-500">
                <span
                  className="inline-block w-5 h-0.5 rounded-full border-t border-dashed border-slate-400"
                  aria-hidden="true"
                />
                Normal / Resolved (No line)
              </span>
              <span className="text-slate-600 font-medium">
                · Click any red or yellow line for Road View
              </span>
            </div>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
              {formatCoords(center.lat, center.lng)}
            </span>
          </div>
        </div>

        {/* Right Queue Column */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl flex flex-col max-h-[calc(100vh-205px)] min-h-[440px]">
          <div className="p-4 border-b border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Daily Repair Queue
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {filteredReports.length} items
              </span>
            </div>

            <div className="flex items-center gap-1.5" role="group" aria-label="Daily schedule filter">
              {(
                [
                  { id: 'all', label: 'All Days' },
                  { id: 'today', label: 'Today' },
                  { id: 'open', label: 'Open Repairs' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDailyFilter(opt.id)}
                  className={`flex-1 py-1 px-2 text-[11px] font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                    dailyFilter === opt.id
                      ? 'bg-[#C2410C] text-white border-[#C2410C]'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5" role="group" aria-label="Detection source filter">
              {(
                [
                  { id: 'all', label: `All (${combinedReports.length})` },
                  { id: 'satellite_scan', label: `Auto (${sourceCounts.autoCount})` },
                  { id: 'user_report', label: `Human (${sourceCounts.humanCount})` },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSourceFilter(opt.id as 'all' | ReportSource)}
                  className={`flex-1 py-1.5 px-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    sourceFilter === opt.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="sr-only" htmlFor="map-category-filter">
                Filter by category
              </label>
              <select
                id="map-category-filter"
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(e.target.value as 'all' | HazardCategory)
                }
                className="w-full min-h-[40px] px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg focus:border-slate-400"
              >
                <option value="all">All Categories</option>
                {HAZARD_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>

              <label className="sr-only" htmlFor="map-severity-filter">
                Filter by severity
              </label>
              <select
                id="map-severity-filter"
                value={severityFilter}
                onChange={(e) =>
                  setSeverityFilter(e.target.value as 'all' | HazardSeverity)
                }
                className="w-full min-h-[40px] px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg focus:border-slate-400"
              >
                <option value="all">All Severities</option>
                {HAZARD_SEVERITIES.map((sev) => (
                  <option key={sev} value={sev}>
                    {SEVERITY_LABELS[sev]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto scroll-clean divide-y divide-slate-100">
            {loading ? (
              <div className="p-8 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-slate-400" aria-hidden="true" />
                <span>Loading hazard reports...</span>
              </div>
            ) : filteredReports.length === 0 ? (
              <div className="p-6 text-center space-y-3">
                <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
                  <MapPin className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {reports.length === 0
                      ? 'No road hazards reported yet'
                      : 'No hazards match these filters'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {reports.length === 0
                      ? 'Select a city or town, trace a damaged road, or add 5 sample records with red and yellow road lines.'
                      : 'Try switching back to All Categories or All Severities.'}
                  </p>
                </div>

                {reports.length === 0 && (
                  <div className="pt-1 flex flex-col gap-2">
                    {isSignedIn ? (
                      <button
                        type="button"
                        onClick={onSeedSamples}
                        disabled={seeding}
                        className="min-h-[40px] w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {seeding ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Database className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        Load 5 Sample Reports
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onSignIn}
                        className="min-h-[40px] w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-900 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200/70 transition-colors cursor-pointer"
                      >
                        Sign in to submit or seed reports
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              filteredReports.map((report) => {
                const isSelected = activeReport?.id === report.id;
                const lineLevel = getDamageLineLevel(report);
                return (
                  <button
                    key={report.id}
                    type="button"
                    onMouseEnter={() => setHoveredId(report.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={() => {
                      setPanTarget({ lat: report.lat, lng: report.lng, zoom: 16 });
                      setActiveReport(report);
                      if (!report.id.startsWith(AUTO_DETECT_PREFIX)) {
                        onSelectReport(report);
                      }
                    }}
                    className={`w-full text-left p-3.5 transition-colors flex gap-3 cursor-pointer ${
                      isSelected ? 'bg-orange-50/60' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="w-16 h-16 rounded-lg overflow-hidden shrink-0 bg-slate-100 border border-slate-200/70">
                      <HazardImage
                        photoKey={report.photoKey}
                        category={report.category}
                        alt={report.title}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {report.title}
                      </p>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5 flex-wrap">
                        <SeverityLabel severity={report.severity} />
                        <span aria-hidden="true">·</span>
                        <span>{STATUS_LABELS[report.status]}</span>
                        {lineLevel !== 'normal' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-600">
                              <span
                                className="inline-block w-2.5 h-1 rounded-full"
                                style={{
                                  backgroundColor:
                                    lineLevel === 'heavy'
                                      ? DAMAGE_LINE_COLORS.heavy
                                      : DAMAGE_LINE_COLORS.small,
                                }}
                                aria-hidden="true"
                              />
                              {lineLevel === 'heavy' ? 'Red' : 'Yellow'}
                            </span>
                          </>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 truncate mt-1">
                        {report.locationNote}
                      </p>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-1 tabular-nums">
                        <span>{CATEGORY_LABELS[report.category]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{SOURCE_LABELS[report.source]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatRelativeDate(report.createdAtMs)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-0.5">
                          <ThumbsUp className="w-3 h-3" aria-hidden="true" />
                          {report.confirmationCount}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
