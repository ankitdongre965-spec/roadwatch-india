import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  ExternalLink,
  FileDown,
  Loader2,
  Maximize2,
  Minimize2,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { exportVibeathonPdf } from '../lib/exportVibeathonPdf';
import { exportVibeathonPptx } from '../lib/exportVibeathonPptx';
import {
  DECK_ASSETS,
  DEFAULT_DECK_META,
  type DeckMeta,
  SLIDE2_COMPARISON,
  SLIDE2_HAZARDS,
  SLIDE3_FLOW_STEPS,
  SLIDE3_TECH_STACK,
  SLIDE4_FEASIBILITY_STATS,
  SLIDE4_RISKS,
  SLIDE5_AUDIENCES,
  SLIDE5_BENEFITS,
  SLIDE5_ROLLOUT,
  SLIDE6_PLATFORM_REFS,
  SLIDE6_RESEARCH_REFS,
} from '../lib/vibeathonData';

const STORAGE_KEY = 'roadwatch-vibeathon-meta-v3';
const BASE_W = 1280;
const BASE_H = 720;

const SLIDE_LABELS = [
  '1 · Title',
  '2 · Idea & Solution',
  '3 · Tech Approach',
  '4 · Feasibility',
  '5 · Impact',
  '6 · References',
] as const;

function SlideCanvas({ index, meta }: { index: number; meta: DeckMeta }) {
  const bg = DECK_ASSETS.backgrounds[index];

  const leaderDisplay = meta.contactNumber.trim()
    ? `${meta.leaderName.trim()} (${meta.contactNumber.trim()})`
    : meta.leaderName.trim();

  return (
    <div
      className="relative w-[1280px] h-[720px] overflow-hidden select-none bg-white text-slate-900"
      style={{ fontFamily: '"Plus Jakarta Sans", "DM Sans", system-ui, sans-serif' }}
    >
      {/* Official VIBE-A-THON 2026 Template Background */}
      <img
        src={bg}
        alt={`VIBE-A-THON Slide ${index + 1}`}
        className="absolute inset-0 w-full h-full object-fill pointer-events-none"
      />

      {/* ==================== SLIDE 1 ==================== */}
      {index === 0 && (
        <>
          <div className="absolute left-[636px] top-[356px] w-[404px] h-[42px] bg-white flex items-center pr-2">
            <span className="text-[13.5px] font-bold leading-tight text-slate-900">
              {meta.problemStatementTitle}
            </span>
          </div>
          <div className="absolute left-[636px] top-[418px] w-[404px] h-[42px] bg-white flex items-center pr-2">
            <span className="text-[14.5px] font-bold text-sky-700">
              {meta.psDomain}
            </span>
          </div>
          <div className="absolute left-[636px] top-[480px] w-[404px] h-[42px] bg-white flex items-center pr-2">
            <span className="text-[15px] font-bold text-slate-900">
              {meta.teamName}
            </span>
          </div>
          <div className="absolute left-[636px] top-[542px] w-[404px] h-[42px] bg-white flex items-center pr-2">
            <span className="text-[14px] font-bold text-slate-900">
              {leaderDisplay}
            </span>
          </div>
        </>
      )}

      {/* ==================== SLIDE 2 ==================== */}
      {index === 1 && (
        <>
          {/* Clean cover for template "IDEA TITLE" */}
          <div className="absolute left-[310px] top-[18px] w-[750px] h-[74px] bg-[#F8FAFC] flex flex-col items-center justify-center">
            <h2 className="text-[29px] font-extrabold tracking-tight text-slate-900 leading-none">
              ROADWATCH INDIA
            </h2>
            <p className="text-[12px] font-semibold tracking-wide text-orange-700 mt-1.5 uppercase">
              Satellite-First &ldquo;Zero-Report&rdquo; Road Hazard Radar
            </p>
          </div>

          {/* Crisp canvas replacing placeholder hints while keeping all 4 verbatim headings */}
          <div className="absolute left-[40px] top-[148px] right-[40px] bottom-[98px] bg-[#F4F7FB]/95 rounded-xl p-2 grid grid-cols-2 grid-rows-2 gap-3.5">
            {/* Pointer 1 */}
            <div className="bg-white/95 rounded-xl border border-slate-200/90 shadow-sm border-l-[5px] border-l-sky-600 p-4 flex flex-col justify-between">
              <div>
                <h3 className="text-[14px] font-bold text-slate-900 leading-snug">
                  • Proposed Solution (Describe your Idea / Solution / Prototype)
                </h3>
                <ul className="mt-1.5 space-y-1 text-[11px] text-slate-700 list-disc pl-5">
                  <li>
                    Most apps wait for someone to stop and take a photo. RoadWatch flips it:
                    scan any Indian road from satellite first, before a single report exists.
                  </li>
                  <li>
                    Pairs that scan with quick citizen GPS pins, Street View &amp; Kotlin files.
                  </li>
                </ul>
              </div>
              <div className="grid grid-cols-4 gap-2 mt-2">
                {SLIDE2_HAZARDS.map((h) => (
                  <div
                    key={h.label}
                    className="rounded-lg overflow-hidden border border-slate-200 bg-slate-900"
                  >
                    <img
                      src={h.image}
                      alt={h.label}
                      className="w-full h-[50px] object-cover"
                    />
                    <div
                      className="text-[9px] font-bold text-white text-center py-0.5 tracking-wide"
                      style={{ backgroundColor: h.color }}
                    >
                      {h.label} · {h.severity}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Pointer 2 */}
            <div className="bg-white/95 rounded-xl border border-slate-200/90 shadow-sm border-l-[5px] border-l-teal-700 p-4 flex flex-col justify-between">
              <div>
                <h3 className="text-[14px] font-bold text-slate-900 leading-snug">
                  • Detailed explanation of the proposed solution
                </h3>
                <ul className="mt-2 space-y-1.5 text-[11.5px] text-slate-700 list-disc pl-5 leading-snug">
                  <li>
                    Pick any town: Auto-Scan pulls 3 zoom-19 satellite frames along active
                    corridors.
                  </li>
                  <li>
                    Server checks each image and returns strict JSON (type, severity,
                    confidence, lane).
                  </li>
                  <li>
                    Built-road guardrail drops empty plots, farms &amp; under-construction
                    flyovers.
                  </li>
                  <li>
                    Google Routes snaps Heavy (red) &amp; Small (yellow) damage lines onto real
                    curves.
                  </li>
                </ul>
              </div>
            </div>

            {/* Pointer 3 */}
            <div className="bg-white/95 rounded-xl border border-slate-200/90 shadow-sm border-l-[5px] border-l-orange-700 p-4 flex flex-col">
              <h3 className="text-[14px] font-bold text-slate-900 leading-snug">
                • How it addresses the problem
              </h3>
              <ul className="mt-2 space-y-1.5 text-[11.5px] text-slate-700 list-disc pl-5 leading-snug">
                <li>
                  Catches dangerous stretches on low-reporting town roads &amp; night routes
                  early.
                </li>
                <li>
                  Stops cluttered pin spam by grouping severity into clean road-line bands.
                </li>
                <li>
                  Gives PWD crews Street View proof before dispatching trucks or cold-mix.
                </li>
                <li>
                  Tracks status start to finish:{' '}
                  <span className="font-semibold text-slate-900">
                    Reported → Verified → In Progress → Resolved
                  </span>
                  .
                </li>
              </ul>
            </div>

            {/* Pointer 4: Comparison Matrix */}
            <div className="bg-white/95 rounded-xl border border-slate-200/90 shadow-sm border-l-[5px] border-l-indigo-600 p-3.5 flex flex-col">
              <h3 className="text-[14px] font-bold text-slate-900 leading-snug mb-1.5">
                • Innovation and uniqueness of the solution
              </h3>
              <div className="rounded-lg overflow-hidden border border-slate-200 text-[10.5px]">
                <div className="grid grid-cols-12 bg-slate-900 text-white font-bold px-2.5 py-1">
                  <span className="col-span-3">Feature</span>
                  <span className="col-span-4">Typical PS 04 Apps</span>
                  <span className="col-span-5 text-cyan-300">RoadWatch (Unique)</span>
                </div>
                {SLIDE2_COMPARISON.map((row, idx) => (
                  <div
                    key={row.aspect}
                    className={`grid grid-cols-12 px-2.5 py-1 border-t border-slate-100 ${
                      idx % 2 === 0 ? 'bg-slate-50/70' : 'bg-white'
                    }`}
                  >
                    <span className="col-span-3 font-bold text-slate-900">{row.aspect}</span>
                    <span className="col-span-4 text-slate-500">{row.typical}</span>
                    <span className="col-span-5 font-semibold text-teal-700">
                      {row.roadwatch}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {/* ==================== SLIDE 3 ==================== */}
      {index === 2 && (
        <div className="absolute left-[40px] top-[148px] right-[40px] bottom-[98px] bg-[#F4F7FB]/95 rounded-xl px-4 py-3 flex flex-col justify-between">
          {/* Pointer 1 */}
          <div>
            <h3 className="text-[16px] font-bold text-slate-900 mb-2.5">
              • Technologies to be used (e.g. programming languages, frameworks, hardware)
            </h3>
            <div className="grid grid-cols-5 gap-3">
              {SLIDE3_TECH_STACK.map((stack) => (
                <div
                  key={stack.group}
                  className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col"
                >
                  <div
                    className="h-1.5 w-full"
                    style={{ backgroundColor: stack.accent }}
                  />
                  <div className="p-3">
                    <div
                      className="text-[12.5px] font-bold mb-1.5"
                      style={{ color: stack.accent }}
                    >
                      {stack.group}
                    </div>
                    <ul className="space-y-1 text-[10.8px] text-slate-700 list-disc pl-4 leading-tight">
                      {stack.items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Pointer 2 */}
          <div>
            <h3 className="text-[16px] font-bold text-slate-900 mb-2.5">
              • Methodology and process for implementation (Flow Charts / Images / working prototype)
            </h3>
            <div className="grid grid-cols-12 gap-2.5 items-stretch">
              <div className="col-span-9 grid grid-cols-5 gap-2 items-stretch">
                {SLIDE3_FLOW_STEPS.map((st, idx) => (
                  <div key={st.step} className="relative flex items-stretch">
                    <div
                      className="bg-white rounded-xl border border-slate-200 shadow-sm p-3 flex flex-col justify-between w-full border-t-[4px]"
                      style={{ borderTopColor: st.color }}
                    >
                      <div>
                        <span
                          className="inline-block px-2 py-0.5 rounded text-[10px] font-bold text-white mb-2"
                          style={{ backgroundColor: st.color }}
                        >
                          {st.step}
                        </span>
                        <div className="text-[13px] font-bold text-slate-900 leading-tight">
                          {st.title}
                        </div>
                        <p className="text-[10.8px] text-slate-600 mt-1.5 leading-snug">
                          {st.detail}
                        </p>
                      </div>
                    </div>
                    {idx < SLIDE3_FLOW_STEPS.length - 1 && (
                      <div className="absolute -right-[13px] top-1/2 -translate-y-1/2 z-10 w-5 h-5 rounded-full bg-sky-600 text-white flex items-center justify-center shadow-sm">
                        <ArrowRight className="w-3 h-3" />
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Prototype visual callout */}
              <div className="col-span-3 bg-white rounded-xl border border-slate-200 shadow-sm border-t-[4px] border-t-red-600 p-2.5 flex flex-col justify-between">
                <div className="relative rounded-lg overflow-hidden h-[112px]">
                  <img
                    src={DECK_ASSETS.photos.hero}
                    alt="Road surface inspection"
                    className="w-full h-full object-cover"
                  />
                  {/* Simulated road damage overlay ribbon */}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 to-transparent px-2 py-1.5 flex items-center justify-between text-[9px] font-bold text-white">
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-red-500" />
                      Heavy
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-yellow-400" />
                      Small
                    </span>
                    <span>Zoom 19</span>
                  </div>
                </div>
                <div className="mt-1.5">
                  <div className="text-[11px] font-bold text-slate-900">
                    Route-Snapped Output
                  </div>
                  <div className="text-[9.5px] text-slate-600 leading-tight">
                    Curved road lines + Street View 360°
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Signature Decision & Failover Strip */}
          <div className="grid grid-cols-2 gap-3 mt-1">
            <div className="rounded-lg bg-slate-900 text-white px-3.5 py-2 text-[10.5px] font-semibold flex items-center gap-2">
              <span className="text-yellow-300 font-bold">GUARDRAIL:</span>
              <span>Is frame existing_daily_road? NO → Drop · YES → Snap line</span>
            </div>
            <div className="rounded-lg bg-teal-700 text-white px-3.5 py-2 text-[10.5px] font-semibold flex items-center gap-2">
              <span className="text-emerald-200 font-bold">429 FAILOVER:</span>
              <span>gemini-helium → 3.5-flash-lite → 4-hydrogen (auto cooldown)</span>
            </div>
          </div>
        </div>
      )}

      {/* ==================== SLIDE 4 ==================== */}
      {index === 3 && (
        <div className="absolute left-[40px] top-[148px] right-[40px] bottom-[98px] bg-[#F4F7FB]/95 rounded-xl px-4 py-3 flex flex-col justify-between">
          <div>
            <h3 className="text-[16px] font-bold text-slate-900 mb-2.5">
              • Analysis of the feasibility of the idea
            </h3>
            <div className="grid grid-cols-3 gap-4">
              {SLIDE4_FEASIBILITY_STATS.map((stat) => (
                <div
                  key={stat.label}
                  className="bg-white rounded-xl border border-slate-200 shadow-sm border-l-[6px] p-4 flex items-center gap-4"
                  style={{ borderLeftColor: stat.color }}
                >
                  <div
                    className="text-[36px] font-extrabold tracking-tight leading-none shrink-0"
                    style={{ color: stat.color }}
                  >
                    {stat.metric}
                  </div>
                  <div>
                    <div className="text-[13.5px] font-bold text-slate-900 leading-tight">
                      {stat.label}
                    </div>
                    <div className="text-[11px] text-slate-600 mt-1 leading-snug">
                      {stat.sub}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-12 gap-4 items-start mt-1">
            <div className="col-span-5">
              <h3 className="text-[15.5px] font-bold text-slate-900 mb-2">
                • Potential challenges and risks
              </h3>
            </div>
            <div className="col-span-7">
              <h3 className="text-[15.5px] font-bold text-slate-900 mb-2">
                • Strategies for overcoming these challenges
              </h3>
            </div>

            <div className="col-span-12 space-y-2.5 -mt-1">
              {SLIDE4_RISKS.map((row) => (
                <div key={row.risk} className="grid grid-cols-12 gap-4 items-stretch">
                  <div
                    className="col-span-5 bg-white rounded-xl border border-slate-200 shadow-sm border-l-[5px] px-4 py-2.5 flex items-center justify-between gap-2"
                    style={{ borderLeftColor: row.levelColor }}
                  >
                    <span className="text-[12.5px] font-bold text-slate-900">{row.risk}</span>
                    <span
                      className="px-2.5 py-0.5 rounded-full text-[10px] font-bold text-white shrink-0"
                      style={{ backgroundColor: row.levelColor }}
                    >
                      {row.level}
                    </span>
                  </div>
                  <div className="col-span-7 bg-white rounded-xl border border-slate-200 shadow-sm border-l-[5px] border-l-teal-700 px-4 py-2.5 flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
                    <span className="text-[11.8px] text-slate-700 leading-snug">
                      {row.mitigation}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SLIDE 5 ==================== */}
      {index === 4 && (
        <div className="absolute left-[40px] top-[148px] right-[40px] bottom-[98px] bg-[#F4F7FB]/95 rounded-xl px-4 py-3 flex flex-col justify-between">
          <div>
            <h3 className="text-[16px] font-bold text-slate-900 mb-2.5">
              • Potential impact on the target audience
            </h3>
            <div className="grid grid-cols-3 gap-4">
              {SLIDE5_AUDIENCES.map((aud) => (
                <div
                  key={aud.title}
                  className="bg-white rounded-xl border border-slate-200 shadow-sm border-t-[5px] p-4"
                  style={{ borderTopColor: aud.accent }}
                >
                  <div
                    className="text-[14.5px] font-bold mb-2.5"
                    style={{ color: aud.accent }}
                  >
                    {aud.title}
                  </div>
                  <ul className="space-y-2 text-[12px] text-slate-700 list-disc pl-4 leading-snug">
                    {aud.points.map((pt) => (
                      <li key={pt}>{pt}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-[16px] font-bold text-slate-900 mb-2.5">
              • Benefits of the solution (social, economic, environmental, etc.)
            </h3>
            <div className="grid grid-cols-4 gap-3.5">
              {SLIDE5_BENEFITS.map((b) => (
                <div
                  key={b.pillar}
                  className="bg-white rounded-xl border border-slate-200 shadow-sm border-l-[5px] p-4"
                  style={{ borderLeftColor: b.accent }}
                >
                  <div
                    className="text-[14px] font-bold mb-2"
                    style={{ color: b.accent }}
                  >
                    {b.pillar}
                  </div>
                  <ul className="space-y-1.5 text-[11.5px] text-slate-700 list-disc pl-4 leading-snug">
                    {b.points.map((pt) => (
                      <li key={pt}>{pt}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
          {/* Amravati Pilot Rollout Strip */}
          <div className="rounded-xl bg-slate-900 text-white px-5 py-2.5 grid grid-cols-3 gap-4 divide-x divide-slate-700 mt-1">
            {SLIDE5_ROLLOUT.map((step, i) => (
              <div key={step.phase} className={i > 0 ? 'pl-4' : ''}>
                <div className="text-[9.5px] font-bold text-cyan-300 uppercase tracking-wide">
                  {step.phase}
                </div>
                <div className="text-[12.5px] font-bold leading-tight">{step.title}</div>
                <div className="text-[10px] text-slate-300">{step.note}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== SLIDE 6 ==================== */}
      {index === 5 && (
        <div className="absolute left-[40px] top-[148px] right-[40px] bottom-[98px] bg-[#F4F7FB]/95 rounded-xl px-4 py-3 flex flex-col justify-between">
          <div>
            <h3 className="text-[16px] font-bold text-slate-900 mb-2.5">
              • Details / Links of the reference and research work
            </h3>
            <div className="grid grid-cols-2 gap-4">
              {/* Left column */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm border-l-[5px] border-l-sky-600 p-4">
                <div className="text-[13.5px] font-bold text-sky-700 mb-3 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  Live Prototype &amp; Technical APIs
                </div>
                <div className="space-y-2.5">
                  {SLIDE6_PLATFORM_REFS.map((ref) => (
                    <div key={ref.title} className="border-b border-slate-100 pb-2 last:border-b-0 last:pb-0">
                      <div className="text-[11.8px] font-bold text-slate-900">{ref.title}</div>
                      <a
                        href={ref.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] font-medium text-sky-700 hover:underline break-all inline-flex items-center gap-1"
                      >
                        {ref.url}
                        <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                      </a>
                      <div className="text-[10px] text-slate-500">{ref.meta}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right column */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm border-l-[5px] border-l-teal-700 p-4">
                <div className="text-[13.5px] font-bold text-teal-700 mb-3 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  Research, Datasets &amp; Policy Standards
                </div>
                <div className="space-y-3.5">
                  {SLIDE6_RESEARCH_REFS.map((ref) => (
                    <div key={ref.title} className="border-b border-slate-100 pb-2.5 last:border-b-0 last:pb-0">
                      <div className="text-[12.2px] font-bold text-slate-900">{ref.title}</div>
                      <a
                        href={ref.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10.5px] font-medium text-teal-700 hover:underline break-all inline-flex items-center gap-1"
                      >
                        {ref.url}
                        <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                      </a>
                      <div className="text-[10.5px] text-slate-500">{ref.meta}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-slate-900 text-white px-6 py-3 flex items-center justify-between shadow-sm">
            <span className="text-[13px] font-bold tracking-wide">
              ROADWATCH INDIA · Zero-Report Discovery → Check → Fix Faster
            </span>
            <span className="text-[12px] font-semibold text-cyan-300">
              {meta.teamName} · {meta.leaderName}
              {meta.contactNumber.trim() ? ` · ${meta.contactNumber.trim()}` : ''}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export function VibeathonDeckView() {
  const [meta, setMeta] = useState<DeckMeta>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return { ...DEFAULT_DECK_META, ...(JSON.parse(saved) as Partial<DeckMeta>) };
      }
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_DECK_META;
  });

  const [activeSlide, setActiveSlide] = useState(0);
  const [showEditor, setShowEditor] = useState(true);
  const [exportingPptx, setExportingPptx] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [scale, setScale] = useState(0.75);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(meta));
    } catch {
      // Ignore storage errors
    }
  }, [meta]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setScale(Math.min(1.15, w / BASE_W));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isFullscreen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) return;
      if (e.key === 'ArrowRight') setActiveSlide((s) => Math.min(5, s + 1));
      if (e.key === 'ArrowLeft') setActiveSlide((s) => Math.max(0, s - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = async () => {
    if (!wrapperRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await wrapperRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be restricted inside some iframes
    }
  };

  const handleDownloadPptx = async () => {
    setExportingPptx(true);
    setExportError(null);
    try {
      await exportVibeathonPptx(meta);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Unable to generate PPTX file.'
      );
    } finally {
      setExportingPptx(false);
    }
  };

  const handleExportPdf = async () => {
    setExportingPdf(true);
    setExportError(null);
    try {
      await exportVibeathonPdf(meta);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Unable to generate PDF file.'
      );
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <>
      {/* Interactive Screen View (hidden during PDF printing) */}
      <div
        ref={wrapperRef}
        className={`no-print max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 ${
          isFullscreen ? 'bg-slate-950 max-w-none h-screen flex flex-col justify-center' : ''
        }`}
      >
        {/* Action Header */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 mb-4 ${
            isFullscreen ? 'hidden' : ''
          }`}
        >
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              VIBE-A-THON 2026 Pitch Deck
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Official 6-slide Round 1 template filled with RoadWatch India · Instructions slide omitted for submission.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowEditor((v) => !v)}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              {showEditor ? 'Hide Details' : 'Edit Team Details'}
            </button>
            <button
              type="button"
              onClick={() => void handleExportPdf()}
              disabled={exportingPdf}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#C2410C] rounded-lg hover:bg-[#9A3412] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {exportingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileDown className="w-3.5 h-3.5" />
              )}
              {exportingPdf ? 'Building PDF…' : 'Download .PDF'}
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadPptx()}
              disabled={exportingPptx}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {exportingPptx ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              {exportingPptx ? 'Building PPTX…' : 'Download .PPTX'}
            </button>
          </div>
        </div>

        {exportError && (
          <div className="mb-3 px-4 py-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
            {exportError}
          </div>
        )}

        {/* Quick Editable Team Details Bar (Slide 1 + Slide 6 footer) */}
        {showEditor && !isFullscreen && (
          <div className="mb-4 bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 shadow-xs">
            <label className="block lg:col-span-2">
              <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                Problem Statement Title
              </span>
              <input
                type="text"
                value={meta.problemStatementTitle}
                onChange={(e) =>
                  setMeta((m) => ({ ...m, problemStatementTitle: e.target.value }))
                }
                className="mt-1 w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:border-sky-600 outline-none"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                PS Domain
              </span>
              <input
                type="text"
                value={meta.psDomain}
                onChange={(e) => setMeta((m) => ({ ...m, psDomain: e.target.value }))}
                className="mt-1 w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:border-sky-600 outline-none"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                Team Name
              </span>
              <input
                type="text"
                value={meta.teamName}
                onChange={(e) => setMeta((m) => ({ ...m, teamName: e.target.value }))}
                className="mt-1 w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:border-sky-600 outline-none"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                  Leader Name
                </span>
                <input
                  type="text"
                  value={meta.leaderName}
                  onChange={(e) => setMeta((m) => ({ ...m, leaderName: e.target.value }))}
                  className="mt-1 w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:border-sky-600 outline-none"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                  Phone No.
                </span>
                <input
                  type="text"
                  value={meta.contactNumber}
                  onChange={(e) =>
                    setMeta((m) => ({ ...m, contactNumber: e.target.value }))
                  }
                  placeholder="+91-98..."
                  className="mt-1 w-full px-2.5 py-1.5 text-xs bg-amber-50 border border-amber-300 rounded-lg focus:bg-white focus:border-sky-600 outline-none"
                />
              </label>
            </div>
          </div>
        )}

        {/* Active 16:9 Slide Stage */}
        <div
          ref={stageRef}
          className="w-full flex justify-center items-center"
        >
          <div
            className="relative rounded-xl overflow-hidden shadow-xl border border-slate-200 bg-white"
            style={{ width: BASE_W * scale, height: BASE_H * scale }}
          >
            <div
              className="origin-top-left"
              style={{
                width: BASE_W,
                height: BASE_H,
                transform: `scale(${scale})`,
              }}
            >
              <SlideCanvas index={activeSlide} meta={meta} />
            </div>
          </div>
        </div>

        {/* Navigation Strip */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {SLIDE_LABELS.map((label, i) => (
              <button
                key={label}
                type="button"
                onClick={() => setActiveSlide(i)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  activeSlide === i
                    ? 'bg-slate-900 text-white'
                    : isFullscreen
                    ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveSlide((s) => Math.max(0, s - 1))}
              disabled={activeSlide === 0}
              aria-label="Previous slide"
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span
              className={`text-xs font-mono font-semibold px-2 ${
                isFullscreen ? 'text-white' : 'text-slate-700'
              }`}
            >
              {activeSlide + 1} / 6
            </span>
            <button
              type="button"
              onClick={() => setActiveSlide((s) => Math.min(5, s + 1))}
              disabled={activeSlide === 5}
              aria-label="Next slide"
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => void handleToggleFullscreen()}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Present fullscreen'}
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Print-Only Exact 6-Slide 16:9 PDF Container */}
      <div className="hidden print-only-deck">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="print-slide">
            <SlideCanvas index={i} meta={meta} />
          </div>
        ))}
      </div>
    </>
  );
}
