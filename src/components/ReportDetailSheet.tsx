import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  Loader2,
  MapPin,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import { hasUserConfirmed } from '../lib/reportsService';
import {
  CATEGORY_LABELS,
  formatCoords,
  formatRelativeDate,
  type HazardReportRecord,
  type HazardStatus,
  NEXT_ALLOWED_STATUSES,
  SOURCE_LABELS,
  STATUS_LABELS,
} from '../lib/schema';
import { HazardImage } from './HazardImage';
import { SeverityLabel } from './SeverityLabel';

interface ReportDetailSheetProps {
  report: HazardReportRecord;
  currentUid: string | null;
  onClose: () => void;
  onSignIn: () => void;
  onOpenRoadView?: (report: HazardReportRecord) => void;
  onToggleConfirm: (
    report: HazardReportRecord,
    currentlyConfirmed: boolean
  ) => Promise<{ confirmed: boolean; count: number }>;
  onUpdateStatus: (reportId: string, status: HazardStatus) => Promise<void>;
  onDelete: (reportId: string) => Promise<void>;
}

export function ReportDetailSheet({
  report,
  currentUid,
  onClose,
  onSignIn,
  onOpenRoadView,
  onToggleConfirm,
  onUpdateStatus,
  onDelete,
}: ReportDetailSheetProps) {
  const [confirmed, setConfirmed] = useState(false);
  const [loadingConf, setLoadingConf] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isOwner = Boolean(currentUid && report.reporterId === currentUid);
  const isResolved = report.status === 'resolved';
  const nextStatuses = NEXT_ALLOWED_STATUSES[report.status];

  useEffect(() => {
    let cancelled = false;
    if (!currentUid) {
      setConfirmed(false);
      return;
    }
    setLoadingConf(true);
    hasUserConfirmed(report.id, currentUid)
      .then((exists) => {
        if (!cancelled) setConfirmed(exists);
      })
      .catch(() => {
        if (!cancelled) setConfirmed(false);
      })
      .finally(() => {
        if (!cancelled) setLoadingConf(false);
      });
    return () => {
      cancelled = true;
    };
  }, [report.id, currentUid]);

  const handleCopyCoords = async () => {
    try {
      await navigator.clipboard.writeText(`${report.lat}, ${report.lng}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleConfirmClick = async () => {
    if (!currentUid) {
      onSignIn();
      return;
    }
    if (isResolved) return;
    setBusyAction(true);
    setError(null);
    try {
      const result = await onToggleConfirm(report, confirmed);
      setConfirmed(result.confirmed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update confirmation.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleStatusChange = async (next: HazardStatus) => {
    setBusyAction(true);
    setError(null);
    try {
      await onUpdateStatus(report.id, next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update status.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleDelete = async () => {
    setBusyAction(true);
    setError(null);
    try {
      await onDelete(report.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete report.');
      setBusyAction(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end sm:items-center justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-sheet-title"
      onClick={onClose}
    >
      <div
        className="bg-white w-full sm:max-w-md h-[88vh] sm:h-full rounded-t-3xl sm:rounded-none shadow-xl flex flex-col border-l border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mt-3 sm:hidden" />

        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-500">
            Hazard Report Detail
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close detail view"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto scroll-clean">
          <div className="aspect-[4/3] w-full bg-slate-100 border-b border-slate-200">
            <HazardImage
              photoKey={report.photoKey}
              category={report.category}
              alt={report.title}
            />
          </div>

          <div className="p-5 space-y-5">
            <div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1.5 flex-wrap">
                <SeverityLabel severity={report.severity} />
                <span aria-hidden="true">·</span>
                <span>{CATEGORY_LABELS[report.category]}</span>
                <span aria-hidden="true">·</span>
                <span>{SOURCE_LABELS[report.source]}</span>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-slate-700">
                  {STATUS_LABELS[report.status]}
                </span>
              </div>
              <h2
                id="detail-sheet-title"
                className="text-xl font-semibold text-slate-900 leading-snug"
              >
                {report.title}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Reported by {report.reporterName} · {formatRelativeDate(report.createdAtMs)}
              </p>
            </div>

            {error && (
              <div className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
                {error}
              </div>
            )}

            <div>
              <h3 className="text-xs font-medium text-slate-500 mb-1">
                Inspection Notes
              </h3>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                {report.description}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-900">
                    {report.locationNote}
                  </p>
                  <p className="font-mono text-xs text-slate-500 tabular-nums mt-0.5">
                    {formatCoords(report.lat, report.lng)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCoords}
                  aria-label="Copy GPS coordinates"
                  className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-white rounded-md border border-transparent hover:border-slate-200 cursor-pointer"
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                  ) : (
                    <Copy className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {onOpenRoadView && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenRoadView(report);
                  }}
                  className="w-full min-h-[38px] inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <Eye className="w-4 h-4 text-[#C2410C]" aria-hidden="true" />
                  Open Road View (Street View)
                </button>
              )}
            </div>

            {/* Community confirmation */}
            <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div>
                <p className="text-sm font-medium text-slate-900 tabular-nums">
                  {report.confirmationCount}{' '}
                  {report.confirmationCount === 1 ? 'confirmation' : 'confirmations'}
                </p>
                <p className="text-xs text-slate-500">
                  {isResolved
                    ? 'Closed report — confirmations locked'
                    : 'Verify if you observed this hazard'}
                </p>
              </div>
              <button
                type="button"
                disabled={busyAction || loadingConf || isResolved}
                onClick={handleConfirmClick}
                className={`min-h-[42px] inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0 ${
                  confirmed
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {busyAction ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ThumbsUp className="w-4 h-4" aria-hidden="true" />
                )}
                {confirmed ? 'Confirmed' : 'Confirm Hazard'}
              </button>
            </div>

            {/* Reporter Workflow Controls */}
            {isOwner && (
              <div className="pt-4 border-t border-slate-200 space-y-3">
                <h3 className="text-xs font-medium text-slate-500">
                  Reporter Controls
                </h3>

                {isResolved ? (
                  <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                    Marked as Resolved. Record is permanently locked from further edits.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {nextStatuses.map((next) => (
                      <button
                        key={next}
                        type="button"
                        disabled={busyAction}
                        onClick={() => handleStatusChange(next)}
                        className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200/70 transition-colors cursor-pointer disabled:opacity-60"
                      >
                        Mark {STATUS_LABELS[next]}
                      </button>
                    ))}
                  </div>
                )}

                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:text-red-800 cursor-pointer pt-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Delete Report
                  </button>
                ) : (
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200">
                    <span className="text-xs text-red-900 flex-1">
                      Remove this report permanently?
                    </span>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={handleDelete}
                      className="px-2.5 py-1 text-xs font-medium text-white bg-red-700 rounded hover:bg-red-800 cursor-pointer disabled:opacity-60"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
