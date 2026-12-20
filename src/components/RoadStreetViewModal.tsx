import { useEffect, useMemo, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  ArrowDown,
  Compass,
  ExternalLink,
  FileText,
  Loader2,
  MapPin,
  RotateCw,
  Satellite,
  X,
} from 'lucide-react';
import {
  calculateDistanceDeg,
  notifyIfQuotaExceeded,
  type LatLngLike,
} from '../lib/gmpHelpers';
import {
  CATEGORY_LABELS,
  DAMAGE_LINE_COLORS,
  formatCoords,
  getDamageLineLevel,
  type HazardReportRecord,
  type RoadPoint,
  SOURCE_LABELS,
  STATUS_LABELS,
} from '../lib/schema';
import { SeverityLabel } from './SeverityLabel';

interface RoadStreetViewModalProps {
  report: HazardReportRecord;
  clickedCoords: RoadPoint;
  isUnsavedAuto?: boolean;
  onClose: () => void;
  onOpenReport: (report: HazardReportRecord) => void;
  onOpenSatellite: (coords: RoadPoint) => void;
}

interface StreetViewPanoramaLike {
  setPano: (pano: string) => void;
  setPov: (pov: { heading: number; pitch: number }) => void;
  setVisible: (visible: boolean) => void;
  getPov: () => { heading: number; pitch: number };
  getPosition?: () => LatLngLike | null;
  addListener?: (eventName: string, handler: () => void) => { remove: () => void };
}

interface StreetViewResponseLike {
  data?: {
    imageDate?: string;
    location?: {
      pano?: string;
      description?: string;
      shortDescription?: string;
      latLng?: LatLngLike | null;
    };
  };
}

interface StreetViewLibContract {
  StreetViewPanorama: new (
    container: HTMLElement,
    opts?: Record<string, unknown>
  ) => StreetViewPanoramaLike;
  StreetViewService: new () => {
    getPanorama: (request: Record<string, unknown>) => Promise<StreetViewResponseLike>;
  };
  StreetViewSource?: {
    OUTDOOR?: string;
    DEFAULT?: string;
  };
}

function computeBearingDeg(from: RoadPoint, to: RoadPoint): number {
  const lat1 = (from.lat * Math.PI) / 180;
  const lat2 = (to.lat * Math.PI) / 180;
  const dLng = ((to.lng - from.lng) * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  const bearing = (Math.atan2(y, x) * 180) / Math.PI;
  return (bearing + 360) % 360;
}

function getRoadHeading(report: HazardReportRecord, target: RoadPoint): number {
  const path = report.roadPath;
  if (!path || path.length < 2) return 0;

  let nearestIdx = 0;
  let nearestDist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < path.length; i += 1) {
    const d = calculateDistanceDeg(path[i], target);
    if (d < nearestDist) {
      nearestDist = d;
      nearestIdx = i;
    }
  }

  const from = path[Math.min(nearestIdx, path.length - 2)];
  const to = path[Math.min(nearestIdx + 1, path.length - 1)];
  if (from.lat === to.lat && from.lng === to.lng) return 0;
  return Math.round(computeBearingDeg(from, to));
}

export function RoadStreetViewModal({
  report,
  clickedCoords,
  isUnsavedAuto = false,
  onClose,
  onOpenReport,
  onOpenSatellite,
}: RoadStreetViewModalProps) {
  const streetViewLib = useMapsLibrary('streetView') as unknown as StreetViewLibContract | null;
  const panoHostRef = useRef<HTMLDivElement>(null);
  const panoInstanceRef = useRef<StreetViewPanoramaLike | null>(null);

  const initialHeading = useMemo(
    () => getRoadHeading(report, clickedCoords),
    [report, clickedCoords]
  );

  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [roadLabel, setRoadLabel] = useState<string | null>(null);
  const [captureDate, setCaptureDate] = useState<string | null>(null);
  const [activePitch, setActivePitch] = useState<number>(-10);

  const lineLevel = getDamageLineLevel(report);
  const externalStreetViewUrl = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${clickedCoords.lat.toFixed(
    6
  )},${clickedCoords.lng.toFixed(6)}`;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!streetViewLib || !panoHostRef.current) return;

    let cancelled = false;
    setLoading(true);
    setStatus('loading');
    setErrorMessage(null);
    setRoadLabel(null);
    setCaptureDate(null);

    const svService = new streetViewLib.StreetViewService();
    const request: Record<string, unknown> = {
      location: { lat: clickedCoords.lat, lng: clickedCoords.lng },
      radius: 150,
    };
    if (streetViewLib.StreetViewSource?.OUTDOOR) {
      request.source = streetViewLib.StreetViewSource.OUTDOOR;
    }

    svService
      .getPanorama(request)
      .then((res) => {
        if (cancelled || !panoHostRef.current) return;
        const panoId = res.data?.location?.pano;
        if (!panoId) {
          setStatus('unavailable');
          setLoading(false);
          return;
        }

        const desc =
          res.data?.location?.description ||
          res.data?.location?.shortDescription ||
          null;
        setRoadLabel(desc);
        setCaptureDate(res.data?.imageDate ?? null);

        if (!panoInstanceRef.current) {
          panoInstanceRef.current = new streetViewLib.StreetViewPanorama(panoHostRef.current, {
            pano: panoId,
            pov: { heading: initialHeading, pitch: -10 },
            zoom: 1,
            addressControl: true,
            linksControl: true,
            panControl: true,
            enableCloseButton: false,
            fullscreenControl: true,
            motionTracking: false,
            motionTrackingControl: false,
          });
        } else {
          panoInstanceRef.current.setPano(panoId);
          panoInstanceRef.current.setPov({ heading: initialHeading, pitch: -10 });
          panoInstanceRef.current.setVisible(true);
        }

        setActivePitch(-10);
        setStatus('ready');
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err ?? '');
        const hitQuota = notifyIfQuotaExceeded(err);
        if (hitQuota) {
          setStatus('error');
          setErrorMessage(
            'Google Maps quota reached while loading Street View imagery.'
          );
        } else if (/ZERO_RESULTS|not found|No panorama/i.test(msg)) {
          setStatus('unavailable');
        } else {
          // StreetViewService rejects with ZERO_RESULTS-style errors on roads without imagery
          setStatus('unavailable');
          setErrorMessage(
            'Street-level imagery is not available for this exact road segment yet.'
          );
        }
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [streetViewLib, clickedCoords.lat, clickedCoords.lng, initialHeading]);

  useEffect(() => {
    return () => {
      panoInstanceRef.current = null;
    };
  }, []);

  const handleSetPitch = (pitch: number) => {
    const pano = panoInstanceRef.current;
    if (!pano) return;
    const current = pano.getPov();
    pano.setPov({ heading: current.heading, pitch });
    setActivePitch(pitch);
  };

  const handleTurnAround = () => {
    const pano = panoInstanceRef.current;
    if (!pano) return;
    const current = pano.getPov();
    pano.setPov({ heading: (current.heading + 180) % 360, pitch: current.pitch });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="street-view-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap text-xs text-slate-600 mb-1">
              {lineLevel !== 'normal' && (
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                  <span
                    className="inline-block w-3.5 h-1.5 rounded-full"
                    style={{
                      backgroundColor:
                        lineLevel === 'heavy'
                          ? DAMAGE_LINE_COLORS.heavy
                          : DAMAGE_LINE_COLORS.small,
                    }}
                    aria-hidden="true"
                  />
                  {lineLevel === 'heavy' ? 'Red Line · Heavy Damage' : 'Yellow Line · Small Damage'}
                </span>
              )}
              <span aria-hidden="true">·</span>
              <SeverityLabel severity={report.severity} />
              <span aria-hidden="true">·</span>
              <span>{CATEGORY_LABELS[report.category]}</span>
              <span aria-hidden="true">·</span>
              <span>{SOURCE_LABELS[report.source]}</span>
              {captureDate && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">Imagery {captureDate}</span>
                </>
              )}
            </div>
            <h2
              id="street-view-modal-title"
              className="text-base sm:text-lg font-semibold text-slate-900 truncate"
            >
              Road View — {report.title}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
              <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{roadLabel || report.locationNote}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[11px] tabular-nums">
                {formatCoords(clickedCoords.lat, clickedCoords.lng)}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close road view"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Street View Viewport */}
        <div className="relative w-full h-[380px] sm:h-[460px] lg:h-[500px] bg-slate-900">
          <div
            ref={panoHostRef}
            className={`w-full h-full ${status === 'ready' ? 'block' : 'invisible'}`}
          />

          {loading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 text-slate-100 bg-slate-900/90">
              <Loader2 className="w-6 h-6 animate-spin text-orange-400" aria-hidden="true" />
              <p className="text-sm font-medium">Loading street-level road view...</p>
            </div>
          )}

          {(status === 'unavailable' || status === 'error') && !loading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 bg-slate-50 text-slate-900">
              <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center mb-3">
                <AlertTriangle className="w-6 h-6" aria-hidden="true" />
              </div>
              <h3 className="text-base font-semibold text-slate-900">
                {status === 'error'
                  ? 'Road View Temporarily Unavailable'
                  : 'No Street View Coverage at This Spot'}
              </h3>
              <p className="text-sm text-slate-600 max-w-md mt-1.5">
                {errorMessage ||
                  'Google Street View imagery is not available for this exact road segment yet. You can inspect the high-zoom overhead satellite frame instead or open full hazard details.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 mt-5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSatellite(clickedCoords);
                  }}
                  className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Satellite className="w-4 h-4" aria-hidden="true" />
                  Inspect Satellite Frame
                </button>
                <a
                  href={externalStreetViewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors"
                >
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                  Open in Google Maps
                </a>
              </div>
            </div>
          )}

          {/* Camera controls overlay when Street View is live */}
          {status === 'ready' && !loading && (
            <div className="absolute bottom-4 left-3 flex flex-wrap items-center gap-1.5 z-10">
              <button
                type="button"
                onClick={() => handleSetPitch(0)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg shadow-sm border backdrop-blur-sm transition-colors cursor-pointer ${
                  activePitch === 0
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white/95 text-slate-800 border-slate-200 hover:bg-white'
                }`}
              >
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                Look Ahead
              </button>
              <button
                type="button"
                onClick={() => handleSetPitch(-28)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg shadow-sm border backdrop-blur-sm transition-colors cursor-pointer ${
                  activePitch <= -20
                    ? 'bg-[#C2410C] text-white border-[#C2410C]'
                    : 'bg-white/95 text-slate-800 border-slate-200 hover:bg-white'
                }`}
              >
                <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                Road Surface
              </button>
              <button
                type="button"
                onClick={handleTurnAround}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg shadow-sm border border-slate-200 bg-white/95 text-slate-800 hover:bg-white backdrop-blur-sm transition-colors cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                Turn 180°
              </button>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-5 py-3 border-t border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 text-xs text-slate-600">
            <span className="font-medium text-slate-900">{STATUS_LABELS[report.status]}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>Drag to rotate 360° or tap arrows to move along the road</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSatellite(clickedCoords);
              }}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <Satellite className="w-3.5 h-3.5" aria-hidden="true" />
              Satellite Frame
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenReport(report);
              }}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              {isUnsavedAuto ? 'Verify / Save Report' : 'Full Report Details'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
