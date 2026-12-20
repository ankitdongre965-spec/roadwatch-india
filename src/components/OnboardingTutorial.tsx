import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Building2, Check, Radar, X } from 'lucide-react';

const SEEN_ACCOUNTS_KEY = 'roadwatch:tutorial:seen_accounts';
const GUEST_KEY = 'guest';

interface RectBox {
  top: number;
  left: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

interface OnboardingTutorialProps {
  authReady: boolean;
  userUid: string | null;
  hasSelectedArea: boolean;
  autoScanning: boolean;
}

function readSeenAccounts(): string[] {
  try {
    const raw = localStorage.getItem(SEEN_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

function writeSeenAccounts(next: string[]) {
  try {
    const unique = Array.from(new Set(next));
    localStorage.setItem(SEEN_ACCOUNTS_KEY, JSON.stringify(unique));
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

function hasAnySignedInAccount(seen: string[]): boolean {
  return seen.some((entry) => entry !== GUEST_KEY);
}

const STEPS = [
  {
    id: 'city',
    selector: '[data-tour="city-picker"]',
    title: 'First, select a city or town',
    body: 'Search any Indian city or pick a quick preset here so the map zooms into daily roads in that area.',
    hint: 'Tip: Pick a city to continue automatically.',
    badge: 'Step 1 of 2',
  },
  {
    id: 'scan',
    selector: '[data-tour="auto-scan-btn"]',
    title: 'Now click Auto-Scan Area',
    body: 'Scan zoom-19 satellite tiles for potholes, cracking, and flooding on already-built roads.',
    hint: 'Empty plots and unbuilt land are skipped automatically.',
    badge: 'Step 2 of 2',
  },
] as const;

export function OnboardingTutorial({
  authReady,
  userUid,
  hasSelectedArea,
  autoScanning,
}: OnboardingTutorialProps) {
  const [open, setOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState<0 | 1>(0);
  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [cityInputFocused, setCityInputFocused] = useState(false);
  const [viewport, setViewport] = useState<{ w: number; h: number }>({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  });

  const hasSelectedAreaRef = useRef(hasSelectedArea);
  useEffect(() => {
    hasSelectedAreaRef.current = hasSelectedArea;
  }, [hasSelectedArea]);

  // Decide whether to show tutorial on first open or when switching to a new account.
  useEffect(() => {
    if (!authReady) return;
    const seen = readSeenAccounts();

    if (!userUid) {
      if (!seen.includes(GUEST_KEY)) {
        setStepIndex(hasSelectedAreaRef.current ? 1 : 0);
        setOpen(true);
      } else {
        setOpen(false);
      }
      return;
    }

    if (seen.includes(userUid)) {
      setOpen(false);
      return;
    }

    // If the visitor already dismissed the guest tutorial and this is their very
    // first Google sign-in on this browser, adopt this account so it doesn't replay
    // right away. Switching to a DIFFERENT account later will show it again.
    if (seen.includes(GUEST_KEY) && !hasAnySignedInAccount(seen)) {
      writeSeenAccounts([...seen, userUid]);
      setOpen(false);
      return;
    }

    setStepIndex(hasSelectedAreaRef.current ? 1 : 0);
    setOpen(true);
  }, [authReady, userUid]);

  const markTutorialSeen = useCallback(() => {
    const seen = readSeenAccounts();
    const additions = userUid ? [GUEST_KEY, userUid] : [GUEST_KEY];
    writeSeenAccounts([...seen, ...additions]);
    setOpen(false);
    setCityInputFocused(false);
  }, [userUid]);

  const prevHasSelectedAreaRef = useRef(hasSelectedArea);
  // Auto-advance from Step 1 -> Step 2 only when the user newly picks a city or town.
  useEffect(() => {
    const wasSelected = prevHasSelectedAreaRef.current;
    prevHasSelectedAreaRef.current = hasSelectedArea;
    if (!open || stepIndex !== 0 || wasSelected || !hasSelectedArea) return;
    setStepIndex(1);
    setCityInputFocused(false);
  }, [open, stepIndex, hasSelectedArea]);

  // Auto-finish Step 2 once the user starts Auto-Scan Area.
  useEffect(() => {
    if (!open || stepIndex !== 1 || !autoScanning) return;
    markTutorialSeen();
  }, [open, stepIndex, autoScanning, markTutorialSeen]);

  // Track focus inside the city picker so its dropdown stays completely unobstructed.
  useEffect(() => {
    if (!open || stepIndex !== 0) {
      setCityInputFocused(false);
      return;
    }
    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-tour="city-picker"]')) {
        setCityInputFocused(true);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && !target.closest('[data-tour="city-picker"]') && !target.closest('[data-tour-card]')) {
        setCityInputFocused(false);
      }
    };
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open, stepIndex]);

  // Allow dismissing with Escape.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        markTutorialSeen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, markTutorialSeen]);

  // Measure the highlighted DOM element on step change, resize, and scroll.
  const activeStep = STEPS[stepIndex];

  const measureTarget = useCallback(() => {
    if (!open) return;
    setViewport({ w: window.innerWidth, h: window.innerHeight });
    const el = document.querySelector(activeStep.selector) as HTMLElement | null;
    if (!el) {
      setTargetRect(null);
      return;
    }
    const rect = el.getBoundingClientRect();
    setTargetRect({
      top: rect.top,
      left: rect.left,
      right: rect.right,
      bottom: rect.bottom,
      width: rect.width,
      height: rect.height,
    });
  }, [open, activeStep.selector]);

  useEffect(() => {
    if (!open) return;
    const el = document.querySelector(activeStep.selector) as HTMLElement | null;
    if (el) {
      el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
    }
    measureTarget();
    const raf = window.requestAnimationFrame(measureTarget);
    const t1 = window.setTimeout(measureTarget, 180);
    const t2 = window.setTimeout(measureTarget, 420);

    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [open, activeStep.selector, measureTarget]);

  if (!open) return null;

  const pad = 6;
  const cutTop = targetRect ? Math.max(0, targetRect.top - pad) : 0;
  const cutLeft = targetRect ? Math.max(0, targetRect.left - pad) : 0;
  const cutRight = targetRect ? Math.min(viewport.w, targetRect.right + pad) : viewport.w;
  const cutBottom = targetRect ? Math.min(viewport.h, targetRect.bottom + pad) : viewport.h;
  const cutWidth = Math.max(0, cutRight - cutLeft);
  const cutHeight = Math.max(0, cutBottom - cutTop);

  // Compute safe, non-overlapping tooltip card coordinates.
  const isDesktop = viewport.w >= 1024;
  const isTabletUp = viewport.w >= 640;
  const cardWidth = Math.min(340, viewport.w - 24);

  let cardStyle: CSSProperties;
  let arrowSide: 'top' | 'left' | 'none' = 'none';
  let arrowOffsetPx = 24;

  if (!targetRect) {
    cardStyle = {
      width: cardWidth,
      left: Math.max(12, (viewport.w - cardWidth) / 2),
      bottom: isTabletUp ? 24 : 80,
    };
  } else if (stepIndex === 0) {
    if (isDesktop && targetRect.right + 18 + cardWidth <= viewport.w - 12) {
      // Place beside the city picker on desktop so the dropdown below stays clear.
      cardStyle = {
        width: cardWidth,
        left: targetRect.right + 18,
        top: Math.max(72, Math.min(targetRect.top - 8, viewport.h - 230)),
      };
      arrowSide = 'left';
      arrowOffsetPx = 24;
    } else {
      // On narrow viewports, anchor near the bottom so the input + dropdown stay unobstructed.
      cardStyle = {
        width: cardWidth,
        left: Math.max(12, (viewport.w - cardWidth) / 2),
        bottom: isTabletUp ? 24 : 80,
      };
    }
  } else {
    // Step 2 (Auto-Scan Area button): place directly below the button.
    const desiredLeft = targetRect.left + targetRect.width / 2 - cardWidth / 2;
    const clampedLeft = Math.max(12, Math.min(desiredLeft, viewport.w - cardWidth - 12));
    const roomBelow = viewport.h - targetRect.bottom;
    if (roomBelow >= 210) {
      cardStyle = {
        width: cardWidth,
        left: clampedLeft,
        top: targetRect.bottom + 16,
      };
      arrowSide = 'top';
      arrowOffsetPx = Math.max(
        20,
        Math.min(cardWidth - 20, targetRect.left + targetRect.width / 2 - clampedLeft)
      );
    } else {
      cardStyle = {
        width: cardWidth,
        left: clampedLeft,
        bottom: isTabletUp ? 24 : 80,
      };
    }
  }

  const hideBottomDimmer = stepIndex === 0 && cityInputFocused;

  return (
    <div
      className="no-print fixed inset-0 z-[70] pointer-events-none"
      role="dialog"
      aria-modal="false"
      aria-label="RoadWatch quick tutorial"
    >
      {/* 4-slice spotlight backdrop keeps the highlighted control clickable */}
      {targetRect && !hideBottomDimmer && (
        <>
          <div
            className="fixed bg-slate-950/50 transition-all duration-200 pointer-events-auto"
            style={{ top: 0, left: 0, right: 0, height: cutTop }}
            onClick={markTutorialSeen}
          />
          <div
            className="fixed bg-slate-950/50 transition-all duration-200 pointer-events-auto"
            style={{ top: cutBottom, left: 0, right: 0, bottom: 0 }}
            onClick={markTutorialSeen}
          />
          <div
            className="fixed bg-slate-950/50 transition-all duration-200 pointer-events-auto"
            style={{ top: cutTop, left: 0, width: cutLeft, height: cutHeight }}
            onClick={markTutorialSeen}
          />
          <div
            className="fixed bg-slate-950/50 transition-all duration-200 pointer-events-auto"
            style={{ top: cutTop, left: cutRight, right: 0, height: cutHeight }}
            onClick={markTutorialSeen}
          />
        </>
      )}

      {/* Subtle highlight ring around the active control */}
      {targetRect && (
        <div
          className={`fixed rounded-xl pointer-events-none transition-all duration-200 ${
            stepIndex === 0
              ? 'ring-2 ring-white shadow-[0_0_0_4px_rgba(194,65,12,0.75)]'
              : 'ring-2 ring-white shadow-[0_0_0_4px_rgba(67,56,202,0.85)]'
          }`}
          style={{
            top: cutTop,
            left: cutLeft,
            width: cutWidth,
            height: cutHeight,
          }}
        />
      )}

      {/* Step guide card */}
      <div
        data-tour-card="true"
        className="fixed pointer-events-auto bg-white border border-slate-200 rounded-xl shadow-2xl p-4 text-slate-900 transition-all duration-200"
        style={cardStyle}
      >
        {arrowSide === 'top' && (
          <div
            aria-hidden="true"
            className="w-3 h-3 bg-white border-l border-t border-slate-200 rotate-45 absolute -top-1.5"
            style={{ left: arrowOffsetPx - 6 }}
          />
        )}
        {arrowSide === 'left' && (
          <div
            aria-hidden="true"
            className="w-3 h-3 bg-white border-l border-b border-slate-200 rotate-45 absolute -left-1.5"
            style={{ top: arrowOffsetPx }}
          />
        )}

        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <span
              className={`w-7 h-7 rounded-lg inline-flex items-center justify-center text-white shrink-0 ${
                stepIndex === 0 ? 'bg-[#C2410C]' : 'bg-indigo-700'
              }`}
            >
              {stepIndex === 0 ? (
                <Building2 className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Radar className="w-4 h-4" aria-hidden="true" />
              )}
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {activeStep.badge}
            </span>
          </div>

          <button
            type="button"
            onClick={markTutorialSeen}
            aria-label="Close tutorial"
            className="p-1 text-slate-400 hover:text-slate-700 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <h2 className="text-sm font-semibold text-slate-900 leading-snug">
          {activeStep.title}
        </h2>
        <p className="text-xs text-slate-600 leading-relaxed mt-1">
          {activeStep.body}
        </p>
        <p className="text-[11px] text-slate-500 mt-2">
          {stepIndex === 0 && cityInputFocused
            ? 'Click a city from the dropdown to move to Step 2.'
            : activeStep.hint}
        </p>

        {/* Progress dots + actions */}
        <div className="mt-3.5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {STEPS.map((s, idx) => (
              <span
                key={s.id}
                className={`h-1.5 rounded-full transition-all ${
                  idx === stepIndex
                    ? stepIndex === 0
                      ? 'w-5 bg-[#C2410C]'
                      : 'w-5 bg-indigo-700'
                    : 'w-1.5 bg-slate-200'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {stepIndex === 0 ? (
              <>
                <button
                  type="button"
                  onClick={markTutorialSeen}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Skip
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStepIndex(1);
                    setCityInputFocused(false);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                >
                  Next
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setStepIndex(0)}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={markTutorialSeen}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  Got it
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
