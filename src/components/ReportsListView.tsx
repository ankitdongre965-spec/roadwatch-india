import { useMemo, useState } from 'react';
import {
  Database,
  Download,
  Loader2,
  Plus,
  Search,
  ThumbsUp,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  formatCoords,
  formatRelativeDate,
  HAZARD_CATEGORIES,
  HAZARD_SEVERITIES,
  HAZARD_STATUSES,
  type HazardCategory,
  type HazardReportRecord,
  type HazardSeverity,
  type HazardStatus,
  HERO_ROAD_IMAGE,
  isReportedToday,
  REPORT_SOURCES,
  type ReportSource,
  SEVERITY_LABELS,
  SOURCE_LABELS,
  STATUS_LABELS,
} from '../lib/schema';
import { HazardImage } from './HazardImage';
import { SeverityLabel } from './SeverityLabel';

interface ReportsListViewProps {
  reports: HazardReportRecord[];
  loading: boolean;
  onSelectReport: (report: HazardReportRecord) => void;
  onOpenReportModal: () => void;
  onExportCsv: () => void;
  onSeedSamples: () => void;
  seeding: boolean;
  isSignedIn: boolean;
  onSignIn: () => void;
}

export function ReportsListView({
  reports,
  loading,
  onSelectReport,
  onOpenReportModal,
  onExportCsv,
  onSeedSamples,
  seeding,
  isSignedIn,
  onSignIn,
}: ReportsListViewProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | HazardCategory>('all');
  const [severity, setSeverity] = useState<'all' | HazardSeverity>('all');
  const [status, setStatus] = useState<'all' | HazardStatus>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | ReportSource>('all');
  const [todayOnly, setTodayOnly] = useState(false);
  const [heroFailed, setHeroFailed] = useState(false);

  const stats = useMemo(() => {
    const open = reports.filter((r) => r.status !== 'resolved').length;
    const critical = reports.filter(
      (r) => r.severity === 'critical' && r.status !== 'resolved'
    ).length;
    const autoCount = reports.filter((r) => r.source === 'satellite_scan').length;
    const humanCount = reports.filter((r) => r.source === 'user_report').length;
    const resolved = reports.filter((r) => r.status === 'resolved').length;
    return { open, critical, autoCount, humanCount, resolved };
  }, [reports]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return reports.filter((r) => {
      if (category !== 'all' && r.category !== category) return false;
      if (severity !== 'all' && r.severity !== severity) return false;
      if (status !== 'all' && r.status !== status) return false;
      if (sourceFilter !== 'all' && r.source !== sourceFilter) return false;
      if (todayOnly && !isReportedToday(r.createdAtMs)) return false;
      if (!term) return true;
      return (
        r.title.toLowerCase().includes(term) ||
        r.description.toLowerCase().includes(term) ||
        r.locationNote.toLowerCase().includes(term) ||
        CATEGORY_LABELS[r.category].toLowerCase().includes(term)
      );
    });
  }, [reports, search, category, severity, status, sourceFilter, todayOnly]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Editorial Civic Banner */}
      <section className="relative rounded-2xl overflow-hidden bg-slate-900 min-h-[200px] sm:min-h-[220px] flex items-end">
        {!heroFailed && (
          <img
            src={HERO_ROAD_IMAGE}
            alt="Clear modern urban asphalt arterial road"
            referrerPolicy="no-referrer"
            onError={() => setHeroFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-slate-950/20"
          aria-hidden="true"
        />
        <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              Surface Damage &amp; Hazard Registry
            </h1>
            <p className="text-sm sm:text-base text-slate-200 mt-1.5 leading-relaxed">
              Track daily maintenance and repairs on already-built Indian roads —
              combining automated satellite checks with human reports.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {reports.length > 0 && (
              <button
                type="button"
                onClick={onExportCsv}
                className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-white/15 backdrop-blur-sm border border-white/25 rounded-lg hover:bg-white/25 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                Export CSV
              </button>
            )}
            <button
              type="button"
              onClick={onOpenReportModal}
              className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#C2410C] rounded-lg hover:bg-[#9A3412] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Report Hazard
            </button>
          </div>
        </div>
      </section>

      {/* 4-column summary strip (full width below banner, real computed counts) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Open Hazards</p>
          <p className="text-2xl sm:text-3xl font-semibold text-slate-900 mt-1 tabular-nums">
            {stats.open}
          </p>
          <p className="text-xs text-slate-500 mt-1">Active across registry</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Critical Priority</p>
          <p className="text-2xl sm:text-3xl font-semibold text-red-700 mt-1 tabular-nums">
            {stats.critical}
          </p>
          <p className="text-xs text-slate-500 mt-1">Immediate crew attention</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Auto Satellite</p>
          <p className="text-2xl sm:text-3xl font-semibold text-indigo-700 mt-1 tabular-nums">
            {stats.autoCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">Detected without human report</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Human Reports</p>
          <p className="text-2xl sm:text-3xl font-semibold text-slate-900 mt-1 tabular-nums">
            {stats.humanCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">Submitted by citizens &amp; crews</p>
        </div>
      </section>

      {/* Filter Toolbar */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search hazard title, notes, or lane..."
            className="w-full min-h-[40px] pl-9 pr-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg placeholder:text-slate-400 focus:bg-white focus:border-slate-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Category filter"
            value={category}
            onChange={(e) => setCategory(e.target.value as 'all' | HazardCategory)}
            className="min-h-[40px] px-3 py-2 text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg"
          >
            <option value="all">All Categories</option>
            {HAZARD_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>

          <select
            aria-label="Severity filter"
            value={severity}
            onChange={(e) => setSeverity(e.target.value as 'all' | HazardSeverity)}
            className="min-h-[40px] px-3 py-2 text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg"
          >
            <option value="all">All Severities</option>
            {HAZARD_SEVERITIES.map((s) => (
              <option key={s} value={s}>
                {SEVERITY_LABELS[s]}
              </option>
            ))}
          </select>

          <select
            aria-label="Status filter"
            value={status}
            onChange={(e) => setStatus(e.target.value as 'all' | HazardStatus)}
            className="min-h-[40px] px-3 py-2 text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg"
          >
            <option value="all">All Statuses</option>
            {HAZARD_STATUSES.map((st) => (
              <option key={st} value={st}>
                {STATUS_LABELS[st]}
              </option>
            ))}
          </select>

          <select
            aria-label="Source filter"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as 'all' | ReportSource)}
            className="min-h-[40px] px-3 py-2 text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg"
          >
            <option value="all">All Sources</option>
            {REPORT_SOURCES.map((src) => (
              <option key={src} value={src}>
                {SOURCE_LABELS[src]}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setTodayOnly((v) => !v)}
            className={`min-h-[40px] px-3 py-2 text-sm font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              todayOnly
                ? 'bg-[#C2410C] text-white border-[#C2410C]'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            {todayOnly ? 'Today Only ✓' : 'Today Only'}
          </button>
        </div>
      </section>

      {/* Cards Grid */}
      {loading ? (
        <div className="py-16 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-slate-400" aria-hidden="true" />
          <span>Loading road reports...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-lg mx-auto space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">
            {reports.length === 0
              ? 'Your hazard registry is empty'
              : 'No reports match your current filters'}
          </h2>
          <p className="text-sm text-slate-600">
            {reports.length === 0
              ? 'Create a real road hazard report or load five sample records to explore map pins, status transitions, and CSV exports.'
              : 'Clear one or more filters to view all logged road surface reports.'}
          </p>
          {reports.length === 0 && (
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={onOpenReportModal}
                className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#C2410C] rounded-lg hover:bg-[#9A3412] transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Report Hazard
              </button>
              {isSignedIn ? (
                <button
                  type="button"
                  onClick={onSeedSamples}
                  disabled={seeding}
                  className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200/70 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {seeding ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Database className="w-4 h-4" aria-hidden="true" />
                  )}
                  Load 5 Sample Reports
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200/70 transition-colors cursor-pointer"
                >
                  Sign In with Google
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((report) => (
            <article
              key={report.id}
              onClick={() => onSelectReport(report)}
              className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col cursor-pointer hover:border-slate-300 transition-colors"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                <HazardImage
                  photoKey={report.photoKey}
                  category={report.category}
                  alt={report.title}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                />
              </div>

              <div className="p-4 flex flex-col flex-1">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1.5 flex-wrap">
                  <SeverityLabel severity={report.severity} />
                  <span aria-hidden="true">·</span>
                  <span>{CATEGORY_LABELS[report.category]}</span>
                  <span aria-hidden="true">·</span>
                  <span>{SOURCE_LABELS[report.source]}</span>
                  <span aria-hidden="true">·</span>
                  <span>{STATUS_LABELS[report.status]}</span>
                </div>

                <h3 className="text-base font-semibold text-slate-900 leading-snug line-clamp-1">
                  {report.title}
                </h3>
                <p className="text-sm text-slate-600 mt-1 line-clamp-2 flex-1">
                  {report.description}
                </p>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="truncate font-mono text-[11px] tabular-nums">
                    {formatCoords(report.lat, report.lng)}
                  </span>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <span>{formatRelativeDate(report.createdAtMs)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                      <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                      {report.confirmationCount}
                    </span>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
