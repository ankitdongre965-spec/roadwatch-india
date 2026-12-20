import { useCallback, useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  List,
  LogOut,
  Map as MapIcon,
  Plus,
} from 'lucide-react';
import { HazardMapView } from './components/HazardMapView';
import { ReportDetailSheet } from './components/ReportDetailSheet';
import { ReportFormModal } from './components/ReportFormModal';
import { ReportsListView } from './components/ReportsListView';
import { RoadStreetViewModal } from './components/RoadStreetViewModal';
import { SatelliteScanDrawer } from './components/SatelliteScanDrawer';
import { auth, googleProvider } from './lib/firebase';
import {
  createHazardReport,
  deleteHazardReport,
  ensureUserProfile,
  exportReportsCsv,
  fetchPublicReports,
  saveAutoDetections,
  seedSampleReports,
  toggleReportConfirmation,
  updateReportStatus,
} from './lib/reportsService';
import {
  INDIA_DEFAULT_CENTER,
  type HazardDraft,
  type HazardReportRecord,
  type HazardStatus,
  type RoadPoint,
} from './lib/schema';

type AppTab = 'map' | 'reports';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? '';
const DEFAULT_CENTER = INDIA_DEFAULT_CENTER;

export default function App() {
  const [tab, setTab] = useState<AppTab>('map');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [reports, setReports] = useState<HazardReportRecord[]>([]);
  const [loadingReports, setLoadingReports] = useState(true);
  const [mapCenter, setMapCenter] = useState(DEFAULT_CENTER);
  const [selectedReport, setSelectedReport] = useState<HazardReportRecord | null>(null);
  const [reportModalCoords, setReportModalCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [reportPrefill, setReportPrefill] = useState<Partial<HazardDraft> | undefined>(
    undefined
  );
  const [scanDrawerCoords, setScanDrawerCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [roadViewTarget, setRoadViewTarget] = useState<{
    report: HazardReportRecord;
    coords: RoadPoint;
    isUnsavedAuto: boolean;
  } | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  // Listen for Demo / GHP Maps quota exhaustion events
  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Auth readiness gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void ensureUserProfile(nextUser).catch((err) => {
          console.error(err);
        });
      }
    });
    return unsubscribe;
  }, []);

  // Initial bounded load of public community reports
  const loadReports = useCallback(async () => {
    setLoadingReports(true);
    try {
      const items = await fetchPublicReports(50);
      setReports(items);
    } catch (err) {
      console.error(err);
      setNotice('Unable to load hazard reports right now.');
    } finally {
      setLoadingReports(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void loadReports();
  }, [authReady, loadReports]);

  const handleSignIn = useCallback(async () => {
    try {
      setNotice(null);
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error(err);
      setNotice('Google sign-in was canceled or blocked. Please try again.');
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
  }, []);

  const handleCreateReport = useCallback(
    async (draft: HazardDraft) => {
      if (!user) throw new Error('Please sign in first.');
      const created = await createHazardReport(user, draft);
      setReports((prev) => [created, ...prev]);
      setMapCenter({ lat: created.lat, lng: created.lng });
      setNotice('Hazard report saved to registry.');
    },
    [user]
  );

  const handleSaveAutoDetections = useCallback(
    async (drafts: HazardDraft[]) => {
      if (!user) throw new Error('Please sign in first to save auto-detected hazards.');
      const saved = await saveAutoDetections(user, drafts);
      setReports((prev) => [...saved, ...prev]);
      setNotice(
        `Saved ${saved.length} auto-detected ${
          saved.length === 1 ? 'hazard' : 'hazards'
        } to the registry.`
      );
      return saved;
    },
    [user]
  );

  const handleToggleConfirm = useCallback(
    async (report: HazardReportRecord, currentlyConfirmed: boolean) => {
      if (!user) throw new Error('Please sign in first.');
      const res = await toggleReportConfirmation(report, user.uid, currentlyConfirmed);
      setReports((prev) =>
        prev.map((r) => (r.id === report.id ? { ...r, confirmationCount: res.count } : r))
      );
      setSelectedReport((prev) =>
        prev && prev.id === report.id ? { ...prev, confirmationCount: res.count } : prev
      );
      return res;
    },
    [user]
  );

  const handleUpdateStatus = useCallback(async (reportId: string, status: HazardStatus) => {
    await updateReportStatus(reportId, status);
    setReports((prev) => prev.map((r) => (r.id === reportId ? { ...r, status } : r)));
    setSelectedReport((prev) =>
      prev && prev.id === reportId ? { ...prev, status } : prev
    );
  }, []);

  const handleDeleteReport = useCallback(async (reportId: string) => {
    await deleteHazardReport(reportId);
    setReports((prev) => prev.filter((r) => r.id !== reportId));
    setSelectedReport((prev) => (prev && prev.id === reportId ? null : prev));
    setNotice('Hazard report removed.');
  }, []);

  const handleSeedSamples = useCallback(async () => {
    if (!user) {
      await handleSignIn();
      return;
    }
    if (seeding || reports.length > 0) return;
    setSeeding(true);
    setNotice(null);
    try {
      const seeded = await seedSampleReports(user, mapCenter);
      setReports(seeded);
      setNotice('Added 5 sample road hazard reports.');
    } catch (err) {
      console.error(err);
      setNotice('Could not load sample reports.');
    } finally {
      setSeeding(false);
    }
  }, [user, seeding, reports.length, mapCenter, handleSignIn]);

  const shellContent = (
    <div className="min-h-screen bg-[#F6F7F8] text-slate-900 flex flex-col pb-16 md:pb-0">
      {/* Demo / GHP Key Quota Banner (shown only when triggered) */}
      {mapsQuotaExceeded && (
        <div className="no-print bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Three-Zone Top Bar Contract */}
      <header className="no-print sticky top-0 z-30 h-14 md:h-16 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setTab('map')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer font-display"
          >
            RoadWatch
          </button>

          {/* Zone 2: Clean Typography Nav Links (Desktop) */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => setTab('map')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'map'
                  ? 'border-[#C2410C] text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Map
            </button>
            <button
              type="button"
              onClick={() => setTab('reports')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'reports'
                  ? 'border-[#C2410C] text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Reports
            </button>
            <button
              type="button"
              onClick={() => setReportModalCoords(mapCenter)}
              className="py-1 border-b-2 border-transparent hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Report Hazard
            </button>
          </nav>

          {/* Zone 3: Single Primary Account Action */}
          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                title={`Signed in as ${user.displayName ?? user.email ?? 'User'}`}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200/70 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="min-h-[38px] inline-flex items-center px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Optional inline feedback notice */}
      {notice && (
        <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-3">
          <div className="flex items-center justify-between gap-3 px-4 py-2 text-xs sm:text-sm text-slate-800 bg-white border border-slate-200 rounded-lg">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">
        {tab === 'map' && (
          <HazardMapView
            reports={reports}
            loading={loadingReports}
            center={mapCenter}
            onCenterChange={setMapCenter}
            onSelectReport={setSelectedReport}
            onRequestReportAt={(coords, roadPath, prefill) => {
              setReportPrefill({
                ...(prefill ?? {}),
                ...(roadPath && roadPath.length >= 2 ? { roadPath } : {}),
              });
              setReportModalCoords(coords);
            }}
            onOpenScanner={setScanDrawerCoords}
            onOpenRoadView={(report, coords, isUnsavedAuto = false) =>
              setRoadViewTarget({ report, coords, isUnsavedAuto })
            }
            onSaveAutoDetections={handleSaveAutoDetections}
            onSeedSamples={handleSeedSamples}
            seeding={seeding}
            isSignedIn={Boolean(user)}
            userUid={user?.uid ?? null}
            authReady={authReady}
            onSignIn={handleSignIn}
          />
        )}

        {tab === 'reports' && (
          <ReportsListView
            reports={reports}
            loading={loadingReports}
            onSelectReport={setSelectedReport}
            onOpenReportModal={() => {
              setReportPrefill(undefined);
              setReportModalCoords(mapCenter);
            }}
            onExportCsv={() => exportReportsCsv(reports)}
            onSeedSamples={handleSeedSamples}
            seeding={seeding}
            isSignedIn={Boolean(user)}
            onSignIn={handleSignIn}
          />
        )}

      </main>

      {/* Quiet Footer (Desktop) */}
      <footer className="no-print hidden md:block border-t border-slate-200 bg-white mt-8">
        <div className="max-w-[1440px] mx-auto px-8 py-4 flex items-center justify-between text-xs text-slate-500">
          <span>RoadWatch India — Satellite-assisted road surface hazard reporting</span>
          <span>Coverage limited to India · Google Maps satellite imagery</span>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Navigation Bar (combined sticky height <= 15% on mobile) */}
      <nav
        aria-label="Primary mobile navigation"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-3 items-center"
      >
        <button
          type="button"
          onClick={() => setTab('map')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            tab === 'map' ? 'text-[#C2410C]' : 'text-slate-500'
          }`}
        >
          <MapIcon className="w-5 h-5" aria-hidden="true" />
          <span className="text-[10px] font-medium">Map</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('reports')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            tab === 'reports' ? 'text-[#C2410C]' : 'text-slate-500'
          }`}
        >
          <List className="w-5 h-5" aria-hidden="true" />
          <span className="text-[10px] font-medium">Reports</span>
        </button>

        <button
          type="button"
          onClick={() => setReportModalCoords(mapCenter)}
          className="h-full flex flex-col items-center justify-center gap-0.5 text-slate-900 cursor-pointer"
        >
          <Plus className="w-5 h-5" aria-hidden="true" />
          <span className="text-[10px] font-medium">Report</span>
        </button>
      </nav>

      {/* Satellite Damage Scanner Drawer */}
      {scanDrawerCoords && (
        <SatelliteScanDrawer
          coords={scanDrawerCoords}
          onClose={() => setScanDrawerCoords(null)}
          onReportFinding={(prefill) => {
            setScanDrawerCoords(null);
            setReportPrefill(prefill);
            setReportModalCoords({ lat: prefill.lat, lng: prefill.lng });
          }}
        />
      )}

      {/* Report Creation Modal */}
      {reportModalCoords && (
        <ReportFormModal
          initialCoords={reportModalCoords}
          initialDraft={reportPrefill}
          isSignedIn={Boolean(user)}
          onSignIn={handleSignIn}
          onClose={() => {
            setReportModalCoords(null);
            setReportPrefill(undefined);
          }}
          onSubmit={handleCreateReport}
        />
      )}

      {/* Report Detail Sheet */}
      {selectedReport && (
        <ReportDetailSheet
          report={selectedReport}
          currentUid={user?.uid ?? null}
          onClose={() => setSelectedReport(null)}
          onSignIn={handleSignIn}
          onOpenRoadView={(report) =>
            setRoadViewTarget({
              report,
              coords: { lat: report.lat, lng: report.lng },
              isUnsavedAuto: false,
            })
          }
          onToggleConfirm={handleToggleConfirm}
          onUpdateStatus={handleUpdateStatus}
          onDelete={handleDeleteReport}
        />
      )}

      {/* Interactive Road Street View Modal (opened by clicking red/yellow road lines) */}
      {roadViewTarget && (
        <RoadStreetViewModal
          report={roadViewTarget.report}
          clickedCoords={roadViewTarget.coords}
          isUnsavedAuto={roadViewTarget.isUnsavedAuto}
          onClose={() => setRoadViewTarget(null)}
          onOpenSatellite={(coords) => setScanDrawerCoords(coords)}
          onOpenReport={(report) => {
            if (roadViewTarget.isUnsavedAuto) {
              setReportPrefill({
                title: report.title,
                description: report.description,
                category: report.category,
                severity: report.severity,
                locationNote: report.locationNote,
                photoKey: report.photoKey,
                source: 'satellite_scan',
                ...(report.roadPath && report.roadPath.length >= 2
                  ? { roadPath: report.roadPath }
                  : {}),
              });
              setReportModalCoords({ lat: report.lat, lng: report.lng });
            } else {
              setSelectedReport(report);
            }
          }}
        />
      )}
    </div>
  );

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      libraries={['marker', 'places', 'routes', 'streetView']}
      language="en"
      region="IN"
    >
      {shellContent}
    </APIProvider>
  );
}
