import { type ChangeEvent, useRef, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Plus,
  Satellite,
  Upload,
  X,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  formatCoords,
  type HazardDraft,
  isWithinIndiaBounds,
  type ScanAnalysisResult,
  type ScanFinding,
} from '../lib/schema';
import { SeverityLabel } from './SeverityLabel';

interface SatelliteScanDrawerProps {
  coords: { lat: number; lng: number };
  onClose: () => void;
  onReportFinding: (prefill: Partial<HazardDraft> & { lat: number; lng: number }) => void;
}

const SURFACE_QUALITY_LABELS: Record<ScanAnalysisResult['surfaceQuality'], string> = {
  good: 'Good Surface',
  fair: 'Fair Wear',
  damaged: 'Damage Detected',
  unclear: 'Unclear / Obstructed',
};

const CONFIDENCE_LABELS: Record<ScanFinding['confidence'], string> = {
  low: 'Low confidence',
  medium: 'Medium confidence',
  high: 'High confidence',
};

export function SatelliteScanDrawer({
  coords,
  onClose,
  onReportFinding,
}: SatelliteScanDrawerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [scanZoom, setScanZoom] = useState(19);
  const [scanning, setScanning] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanSource, setScanSource] = useState<'satellite' | 'upload' | null>(null);
  const [result, setResult] = useState<ScanAnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const inIndia = isWithinIndiaBounds(coords.lat, coords.lng);

  const handleScanSatellite = async () => {
    if (!inIndia) {
      setError('Move the map center inside India to run a satellite scan.');
      return;
    }
    setScanning(true);
    setError(null);
    setResult(null);
    setPreviewUrl(null);
    setScanSource(null);

    try {
      const res = await fetch('/api/scan-satellite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lat: coords.lat,
          lng: coords.lng,
          zoom: scanZoom,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 429 && data?.errorSource === 'maps') {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        throw new Error(data?.error || 'Satellite scan failed.');
      }
      setPreviewUrl(data.previewDataUrl ?? null);
      setScanSource('satellite');
      setResult(data.analysis as ScanAnalysisResult);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not scan satellite view. Try uploading a screenshot or road photo.'
      );
    } finally {
      setScanning(false);
    }
  };

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please select a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setError('Please choose an image smaller than 6 MB.');
      return;
    }

    setScanning(true);
    setError(null);
    setResult(null);
    setScanSource(null);

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read selected image.'));
        reader.readAsDataURL(file);
      });

      setPreviewUrl(dataUrl);

      const res = await fetch('/api/analyze-road', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType: file.type,
          lat: inIndia ? coords.lat : undefined,
          lng: inIndia ? coords.lng : undefined,
          sourceLabel: 'user uploaded satellite/road image',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Image inspection failed.');
      }
      setScanSource('upload');
      setResult(data.analysis as ScanAnalysisResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze uploaded image.');
    } finally {
      setScanning(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleQueueFinding = (finding: ScanFinding) => {
    onReportFinding({
      title: finding.title.slice(0, 100),
      category: finding.category,
      severity: finding.severity,
      description: `${finding.description} (${CONFIDENCE_LABELS[finding.confidence]} from ${
        scanSource === 'satellite' ? 'live satellite scan' : 'uploaded image scan'
      }).`.slice(0, 800),
      locationNote: finding.locationHint.slice(0, 140),
      photoKey: finding.category === 'other' ? 'none' : finding.category,
      lat: coords.lat,
      lng: coords.lng,
      source: 'satellite_scan',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end sm:items-center justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scan-drawer-title"
      onClick={onClose}
    >
      <div
        className="bg-white w-full sm:max-w-lg h-[90vh] sm:h-full rounded-t-3xl sm:rounded-none shadow-xl border-l border-slate-200 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mt-3 sm:hidden" />

        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2
              id="scan-drawer-title"
              className="text-lg font-semibold text-slate-900"
            >
              Satellite Damage Detection
            </h2>
            <p className="font-mono text-xs text-slate-500 mt-0.5 tabular-nums">
              Target: {formatCoords(coords.lat, coords.lng)} · India
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scanner"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto scroll-clean p-5 space-y-5">
          {/* Action controls */}
          <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
            <p className="text-sm text-slate-700 leading-relaxed">
              Inspects <span className="font-medium text-slate-900">already-built roads used daily</span>{' '}
              (empty land and unbuilt plots are skipped). Capture a high-zoom satellite
              frame or upload a street photo, or run{' '}
              <span className="font-medium text-slate-900">Auto-Scan Area</span> on the
              map for daily checks across multiple road spots.
            </p>

            <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
              <label htmlFor="scan-zoom-select" className="font-medium">
                Satellite Snapshot Zoom
              </label>
              <select
                id="scan-zoom-select"
                value={scanZoom}
                onChange={(e) => setScanZoom(Number(e.target.value))}
                className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-xs font-medium text-slate-800"
              >
                <option value={18}>Zoom 18 (Corridor)</option>
                <option value={19}>Zoom 19 (Road Lane)</option>
                <option value={20}>Zoom 20 (Close-up)</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={scanning || !inIndia}
                onClick={handleScanSatellite}
                className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#C2410C] rounded-lg hover:bg-[#9A3412] transition-colors cursor-pointer disabled:opacity-60"
              >
                {scanning ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Satellite className="w-4 h-4" aria-hidden="true" />
                )}
                Scan Map View
              </button>

              <button
                type="button"
                disabled={scanning}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-60"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                Upload Image
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileSelected}
                className="hidden"
              />
            </div>

            <p className="text-[11px] text-slate-500">
              Live satellite frames are inspected transiently in memory and are not
              stored or used to train models.
            </p>
          </div>

          {error && (
            <div className="p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl">
              {error}
            </div>
          )}

          {scanning && (
            <div className="py-8 text-center text-sm text-slate-600 flex flex-col items-center gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-[#C2410C]" aria-hidden="true" />
              <span>Analyzing road surface imagery...</span>
            </div>
          )}

          {previewUrl && (
            <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
              <img
                src={previewUrl}
                alt="Road surface frame analyzed for damage"
                className="w-full max-h-64 object-cover"
              />
              <div className="px-3 py-2 text-[11px] text-slate-500 bg-white border-t border-slate-200 flex items-center justify-between">
                <span>
                  {scanSource === 'satellite'
                    ? `Transient satellite snapshot (zoom ${scanZoom})`
                    : 'Uploaded image preview'}
                </span>
                <span className="font-mono tabular-nums">
                  {formatCoords(coords.lat, coords.lng)}
                </span>
              </div>
            </div>
          )}

          {result && (
            <div className="space-y-4">
              <div className="border-b border-slate-200 pb-4">
                <div className="flex items-center gap-2 text-xs text-slate-500 mb-1 flex-wrap">
                  <span className="font-semibold text-slate-900">
                    {SURFACE_QUALITY_LABELS[result.surfaceQuality]}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {result.roadStatus === 'unbuilt_or_construction'
                      ? 'Unbuilt / construction (skipped)'
                      : result.roadVisible
                        ? 'Existing daily road'
                        : 'No built road visible'}
                  </span>
                  {result.dailyUsePriority && result.roadVisible && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">
                        {result.dailyUsePriority} daily use
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {result.findings.length}{' '}
                    {result.findings.length === 1 ? 'finding' : 'findings'}
                  </span>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {result.imageSummary}
                </p>
                {result.resolutionNote && (
                  <p className="text-xs text-slate-500 mt-1.5">
                    {result.resolutionNote}
                  </p>
                )}
              </div>

              {result.findings.length === 0 ? (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-sm text-emerald-900">
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-700" aria-hidden="true" />
                  <div>
                    <p className="font-medium">No clear surface damage spotted</p>
                    <p className="text-xs text-emerald-800 mt-0.5">
                      You can still zoom closer, upload a street-level photo, or submit a
                      manual report if damage is visible on the ground.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Detected Road Hazards
                  </h3>
                  {result.findings.map((finding, idx) => (
                    <div
                      key={`${finding.title}-${idx}`}
                      className="p-4 rounded-xl bg-white border border-slate-200 space-y-2"
                    >
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 flex-wrap">
                        <SeverityLabel severity={finding.severity} />
                        <span aria-hidden="true">·</span>
                        <span>{CATEGORY_LABELS[finding.category]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{CONFIDENCE_LABELS[finding.confidence]}</span>
                      </div>
                      <h4 className="text-sm font-semibold text-slate-900">
                        {finding.title}
                      </h4>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {finding.description}
                      </p>
                      <p className="text-xs text-slate-500">
                        Frame hint: {finding.locationHint}
                      </p>
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => handleQueueFinding(finding)}
                          className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          Review &amp; Report
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
