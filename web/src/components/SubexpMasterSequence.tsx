import { useEffect, useRef, useState, type ReactNode } from "react";
import { Play, RotateCcw, Square, StepForward } from "@/components/icons";
import { Sub, Sup } from "@/components/MathText";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/format";
import {
  renderKiltzStage1Hyperplanes,
  renderKiltzStage4NestedSums,
  type KiltzStageRenderResult,
  type WalkthroughIteration,
} from "@/lib/kiltzStageRenderer";
import { buildKiltzTraceForSecret, formatVec4 } from "@/lib/kiltzTrace";
import { getCanvasThemePalette, subscribeThemeChange } from "@/lib/solarTheme";
import {
  renderSubexpStage,
  stageArrowsFrequencyAt,
  stagePinchStateAt,
  type SubexpStageKind,
} from "@/lib/subexpStageRenderer";
import {
  buildBinarySearchTraceForSecret,
  computeContinuousNodalPhasor,
  formatToyPoint,
  LIVE_8CHILD_GRAM,
  TOY_N,
  TOY_SECRET_D,
} from "@/lib/subexpTrace";

interface MasterSequenceProps {
  secretD?: number;
  onSecretDChange?: (d: number) => void;
  pinnedH?: number | null;
  onPinnedHChange?: (h: number | null) => void;
  onMasterRunOrReset?: () => void;
  iteration?: WalkthroughIteration;
  onIterationChange?: (next: WalkthroughIteration) => void;
  stageJumpRequest?: { stageIdx: number; nonce: number } | null;
}

interface StageDescriptor {
  kind: SubexpStageKind;
  numeral: string;
  label: string;
  stopLabel: string;
  differs: boolean;
  summary: ReactNode;
}

const ZHANG_STAGES: readonly StageDescriptor[] = [
  {
    kind: "halve",
    numeral: "I",
    label: "I. Halve",
    stopLabel: "Weigh each half",
    differs: true,
    summary:
      "Play 20 Questions over the 19 possible keys (0 to 18) using precomputed interval answers; Parts II to IV show how to sum a whole half without testing keys one by one.",
  },
  {
    kind: "pinch",
    numeral: "II",
    label: "II. Pinch",
    stopLabel: "Pinch curve to loop",
    differs: false,
    summary: (
      <>
        Pinch the smooth elliptic curve until point addition turns into simple modular
        multiplication, compute there, then lift the result back via f(S) = 2 + 3S + S<Sup>2</Sup>
        .
      </>
    ),
  },
  {
    kind: "arrows",
    numeral: "III",
    label: "III. Arrows",
    stopLabel: "Line up arrows",
    differs: false,
    summary:
      "Turn each candidate point into a spinning arrow weighted by a bell curve (mod 29): wrong frequencies tangle up, while special harmonics like h = 7 pull into one straight beam.",
  },
  {
    kind: "collapse",
    numeral: "IV",
    label: "IV. Collapse",
    stopLabel: "Recover from 1 pivot",
    differs: true,
    summary:
      "Instead of expanding an 8-way tree, measure just one strong branch (011) and use a pairwise correlation table (Gram matrix) to scale and rotate all 7 siblings at once.",
  },
];

const KILTZ_STAGES: readonly StageDescriptor[] = [
  {
    kind: "halve",
    numeral: "I",
    label: "I. 4D Walls",
    stopLabel: "4D zero walls",
    differs: true,
    summary: (
      <>
        Skip 20 Questions: embed the key in 4D curve space (four copies of the curve) where the
        secret defines four perpendicular zero-walls. Fixing the fourth coordinate (z<Sub>4</Sub> =
        2) takes a 3D 7×7×7 slice where three walls intersect (343 → 49 → 7 → 1), proving the wall
        directions are independent so CRT across small primes reconstructs M and locks X = d in one
        shot.
      </>
    ),
  },
  {
    kind: "pinch",
    numeral: "II",
    label: "II. Pinch",
    stopLabel: "4D torus limit",
    differs: false,
    summary: (
      <>
        Instead of pinching a single Weierstrass curve over k[[S]], Kiltz degenerates the 4D period
        matrix of E<Sup>4</Sup> to a torus limit, precomputes digit weights [c]([B<Sup>j</Sup>]P),
        and reads a single level-4 trace, cutting curve interpolations from Y<Sup>2</Sup> down to 1.
      </>
    ),
  },
  {
    kind: "arrows",
    numeral: "III",
    label: "III. Arrows",
    stopLabel: "Shared phase engine",
    differs: false,
    summary: (
      <>
        Uses the same bell-weighted spinning arrows, but removes Zhang’s denominator expansion so
        digit levels drop by half (2g to g) and frequencies per point drop from Y<Sup>4</Sup> to Y
        <Sup>2</Sup>.
      </>
    ),
  },
  {
    kind: "collapse",
    numeral: "IV",
    label: "IV. Nest",
    stopLabel: "Sum inside a sum",
    differs: true,
    summary: (
      <>
        Nests an inner sum along u(x)P inside an outer sum along v(x)P with matching scale factors
        to keep phase structure coherent on the zero walls, dropping the Y exponent from 6 to 2 and
        the constant from √12 to 2 on every curve.
      </>
    ),
  },
];

// Calm walkthrough pacing (~30 seconds across all 4 conceptual parts: 7.5s per part)
const TOTAL_DURATION_MS = 30000;

// Semantic narrative beats across the 0..1 global timeline (4 beats per stage)
const MASTER_STEP_STOPS = [
  0.04, 0.08, 0.16, 0.24, // Stage I: scramble -> scan -> balance -> found
  0.29, 0.38, 0.43, 0.49, // Stage II: smooth -> pinch -> clock -> k[[S]] lift
  0.53, 0.59, 0.65, 0.72, // Stage III: h=1 -> h=2 -> h=5 -> h=7 flat beam
  0.8, 0.86, 0.92, 0.99, // Stage IV: root-choke -> rigid star -> plumb-line -> tip-to-tail close
] as const;

/**
 * Panoramic top-of-page theatre running all 4 stages of Zhang's Dec 2026 algorithm
 * continuously in sequence on E/F_17 (order N = 19), with 3D pointer orbit, clickable
 * secret key & spectrum pins, and direct act switching.
 */
export function SubexpMasterSequence({
  secretD = TOY_SECRET_D,
  onSecretDChange,
  pinnedH: controlledPinnedH,
  onPinnedHChange,
  onMasterRunOrReset,
  iteration: controlledIteration,
  onIterationChange,
  stageJumpRequest,
}: MasterSequenceProps) {
  const [localIteration, setLocalIteration] = useState<WalkthroughIteration>("zhang");
  const iteration = controlledIteration ?? localIteration;
  const setIteration = (next: WalkthroughIteration) => {
    setLocalIteration(next);
    onIterationChange?.(next);
  };
  const [kiltzFocusRow, setKiltzFocusRow] = useState<number | null>(null);
  const [globalProgress, setGlobalProgress] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(false);
  const [themeRev, setThemeRev] = useState<number>(0);
  const [canvasW, setCanvasW] = useState<number>(860);
  const [orbit, setOrbit] = useState<{ yaw: number; pitch: number }>({ yaw: 0, pitch: 0 });
  const [localPinnedH, setLocalPinnedH] = useState<number | null>(null);
  const [astrolabeOffset, setAstrolabeOffset] = useState<number>(0);
  const [unlockGramTest, setUnlockGramTest] = useState<boolean>(false);

  useEffect(() => {
    if (!stageJumpRequest) return;
    setPlaying(false);
    setPinnedH(null);
    const target = Math.max(0, Math.min(3, stageJumpRequest.stageIdx)) * 0.25;
    globalProgRef.current = target;
    setGlobalProgress(target);
  }, [stageJumpRequest]);

  const pinnedH = controlledPinnedH !== undefined ? controlledPinnedH : localPinnedH;
  const setPinnedH = (h: number | null) => {
    setLocalPinnedH(h);
    onPinnedHChange?.(h);
  };

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const hitRef = useRef<KiltzStageRenderResult>({});
  const dragRef = useRef<{
    active: boolean;
    mode: "orbit" | "astrolabe";
    lastX: number;
    lastY: number;
    moved: boolean;
  }>({ active: false, mode: "orbit", lastX: 0, lastY: 0, moved: false });
  const startTimeRef = useRef<number>(0);
  const startProgRef = useRef<number>(0);
  const globalProgRef = useRef<number>(0);

  useEffect(() => {
    globalProgRef.current = globalProgress;
  }, [globalProgress]);

  useEffect(() => subscribeThemeChange(() => setThemeRev((n) => n + 1)), []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w && w > 120) setCanvasW(Math.round(w));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Derive active stage (0..3) and local 0..1 progress cleanly
  const isKiltz = iteration === "kiltz";
  const stages = isKiltz ? KILTZ_STAGES : ZHANG_STAGES;
  const clampedGlobal = Math.max(0, Math.min(1, globalProgress));
  const stageIdx = Math.max(0, Math.min(3, Math.floor(clampedGlobal * 4)));
  const localProgress =
    clampedGlobal >= 0.999 ? 1 : Math.max(0, Math.min(1, clampedGlobal * 4 - stageIdx));
  const activeStage = stages[stageIdx];

  useEffect(() => {
    if (!playing) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      globalProgRef.current = 1;
      setGlobalProgress(1);
      setPlaying(false);
      onMasterRunOrReset?.();
      return;
    }

    startTimeRef.current = performance.now();
    const cur = globalProgRef.current;
    startProgRef.current = Math.max(0, cur >= 0.99 ? 0 : cur);
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = Math.max(0, now - startTimeRef.current);
      const p = Math.max(0, startProgRef.current + elapsed / TOTAL_DURATION_MS);
      if (p >= 1) {
        globalProgRef.current = 1;
        setGlobalProgress(1);
        setPlaying(false);
        onMasterRunOrReset?.();
        return;
      }
      globalProgRef.current = p;
      setGlobalProgress(p);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [playing, onMasterRunOrReset]);

  const compact = canvasW < 460;
  const cssH = compact ? 440 : 384;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const pal = getCanvasThemePalette();
    const cssW = Math.max(280, canvasW);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.fillStyle = pal.paperBg;
    ctx.fillRect(0, 0, cssW, cssH);

    if (isKiltz && activeStage.kind === "halve") {
      hitRef.current = renderKiltzStage1Hyperplanes(ctx, {
        progress: localProgress,
        cssW,
        cssH,
        pal,
        orbitYaw: orbit.yaw,
        orbitPitch: orbit.pitch,
        secretD,
        focusRow: kiltzFocusRow,
      });
    } else if (isKiltz && activeStage.kind === "collapse") {
      hitRef.current = renderKiltzStage4NestedSums(ctx, {
        progress: localProgress,
        cssW,
        cssH,
        pal,
        orbitYaw: orbit.yaw,
        orbitPitch: orbit.pitch,
        secretD,
      });
    } else {
      hitRef.current = renderSubexpStage(ctx, {
        kind: activeStage.kind,
        progress: localProgress,
        cssW,
        cssH,
        pal,
        orbitYaw: orbit.yaw,
        orbitPitch: orbit.pitch,
        secretD,
        pinnedH: activeStage.kind === "arrows" ? pinnedH : null,
        astrolabeOffset,
        unlockGramTest: activeStage.kind === "collapse" ? unlockGramTest : false,
        panoramic: true,
      });
    }
    ctx.restore();
  }, [
    isKiltz,
    kiltzFocusRow,
    activeStage.kind,
    localProgress,
    themeRev,
    canvasW,
    cssH,
    orbit.yaw,
    orbit.pitch,
    secretD,
    pinnedH,
    astrolabeOffset,
    unlockGramTest,
  ]);

  const handlePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    setPinnedH(null);
    setUnlockGramTest(false);
    if (globalProgRef.current >= 0.98) {
      globalProgRef.current = 0;
      startProgRef.current = 0;
      setGlobalProgress(0);
    } else {
      startProgRef.current = globalProgRef.current;
    }
    onMasterRunOrReset?.();
    setPlaying(true);
  };

  const handleStep = () => {
    setPlaying(false);
    setPinnedH(null);
    const next = MASTER_STEP_STOPS.find((s) => s > globalProgRef.current + 0.012);
    const target = next ?? MASTER_STEP_STOPS[0];
    globalProgRef.current = target;
    setGlobalProgress(target);
  };

  const handleReset = () => {
    setPlaying(false);
    setPinnedH(null);
    setUnlockGramTest(false);
    setKiltzFocusRow(null);
    setOrbit({ yaw: 0, pitch: 0 });
    setAstrolabeOffset(0);
    globalProgRef.current = 0;
    startProgRef.current = 0;
    setGlobalProgress(0);
    onMasterRunOrReset?.();
  };

  const jumpToStage = (idx: number) => {
    setPlaying(false);
    setPinnedH(null);
    const target = idx * 0.25;
    globalProgRef.current = target;
    setGlobalProgress(target);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Check direct Stage III spectrum pin click
    if (activeStage.kind === "arrows" && hitRef.current.spectrumPins) {
      for (const pin of hitRef.current.spectrumPins) {
        if (x >= pin.x && x <= pin.x + pin.w && y >= pin.y && y <= pin.y + pin.hPx) {
          setPlaying(false);
          setPinnedH(pin.h);
          dragRef.current = { active: true, mode: "orbit", lastX: e.clientX, lastY: e.clientY, moved: false };
          return;
        }
      }
    }

    // Check direct Stage I secret-key ruler click (shared across Zhang & Kiltz)
    if (activeStage.kind === "halve" && hitRef.current.secretSlots && onSecretDChange) {
      for (const slot of hitRef.current.secretSlots) {
        if (x >= slot.x && x <= slot.x + slot.w && y >= slot.y && y <= slot.y + slot.h) {
          onSecretDChange(slot.d);
          return;
        }
      }
    }

    // Check Kiltz Stage I hyperplane row click
    if (isKiltz && activeStage.kind === "halve" && hitRef.current.hyperplaneRows) {
      for (const rowBox of hitRef.current.hyperplaneRows) {
        if (x >= rowBox.x && x <= rowBox.x + rowBox.w && y >= rowBox.y && y <= rowBox.y + rowBox.h) {
          setKiltzFocusRow((prev) => (prev === rowBox.row ? null : rowBox.row));
          return;
        }
      }
    }

    // Check whether dragging Stage IV rigid astrolabe dial vs. 3D orbit (3D orbit works on all stages in both iterations)
    let mode: "orbit" | "astrolabe" = "orbit";
    if (!isKiltz && activeStage.kind === "collapse" && hitRef.current.astrolabeDial) {
      const d = hitRef.current.astrolabeDial;
      if (Math.hypot(x - d.cx, y - d.cy) <= d.r + 22) {
        mode = "astrolabe";
        setUnlockGramTest(true);
      }
    }

    dragRef.current = { active: true, mode, lastX: e.clientX, lastY: e.clientY, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    if (activeStage.kind === "arrows" && hitRef.current.spectrumPins?.length) {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const first = hitRef.current.spectrumPins[0];
      if (x >= first.x && x <= first.x + first.w) {
        for (const pin of hitRef.current.spectrumPins) {
          if (y >= pin.y && y <= pin.y + pin.hPx) {
            setPinnedH(pin.h);
            return;
          }
        }
      }
    }
    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) dragRef.current.moved = true;

    if (dragRef.current.mode === "astrolabe") {
      setAstrolabeOffset((a) => a + dx * 0.015);
    } else {
      setOrbit((o) => ({
        yaw: o.yaw + dx * 0.01,
        pitch: Math.max(-1.1, Math.min(1.1, o.pitch + dy * 0.008)),
      }));
    }
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  // Live synced ledger readout
  const trace = buildBinarySearchTraceForSecret(secretD);
  const kiltzTrace = buildKiltzTraceForSecret(secretD);
  const liveTelemetry = (() => {
    if (activeStage.kind === "halve") {
      if (isKiltz) {
        return `2nd · Part I/IV · d = ${secretD} · independent walls mod 7 (343 → 49 → 7 → 1) → CRT recovers M · lock at X = ${kiltzTrace.uniqueRoot}`;
      }
      return `1st · Part I/IV · secret d = ${secretD} · base-4 digits (${trace.digits.join(", ")}) · [${secretD}]G = ${formatToyPoint(trace.targetPoint)} (${trace.steps.length} rounds)`;
    }
    if (activeStage.kind === "pinch") {
      const st = stagePinchStateAt(localProgress);
      const prefix = isKiltz ? "2nd (shared) · Part II/IV" : "1st · Part II/IV";
      return st.returnT > 0.1
        ? `${prefix} · lift f(S) = 2 + 3S + S^2 → f(1) = 6 (mod 17)${isKiltz ? " · single E^4 trace (Y^2 → 1)" : ""}`
        : `${prefix} · pinch S = ${st.sCurve.toFixed(2)} · mod-17 turns: 8×8 ≡ 13, 8×13 ≡ 2${isKiltz ? " · Y^2 → 1" : ""}`;
    }
    if (activeStage.kind === "arrows") {
      const hNow = pinnedH ?? stageArrowsFrequencyAt(localProgress);
      const ph = computeContinuousNodalPhasor(3, 0, hNow, 2.4);
      const sign = ph.totalIm >= 0 ? "+" : "-";
      const prefix = isKiltz ? "2nd (shared) · Part III/IV" : "1st · Part III/IV";
      return `${prefix} · h = ${Math.abs(hNow - Math.round(hNow)) < 0.05 ? Math.round(hNow) : hNow.toFixed(2)} · arrow sum = ${ph.totalRe.toFixed(2)} ${sign} ${Math.abs(ph.totalIm).toFixed(2)}i (|S| = ${ph.totalMag.toFixed(2)})${isKiltz ? " · half levels (2g → g)" : ""}`;
    }
    if (isKiltz) {
      return `2nd · Part IV/IV · outer v(x)P wrapping inner u(x)P sums · 6 powers of Y drop to 2 · trade-off √12 ≈ 3.46 → 2.00 (${formatVec4(kiltzTrace.u)} mod 19)`;
    }
    const pSign = LIVE_8CHILD_GRAM.parentIm >= 0 ? "+" : "-";
    return `1st · Part IV/IV · pivot ${LIVE_8CHILD_GRAM.dominantBits} (1.096 ∠ +92.2°) · parent S = ${LIVE_8CHILD_GRAM.parentRe.toFixed(2)} ${pSign} ${Math.abs(LIVE_8CHILD_GRAM.parentIm).toFixed(2)}i · residual ${LIVE_8CHILD_GRAM.parentErr.toExponential(1)}`;
  })();

  return (
    <section id="sequence" className="space-y-2.5 pt-6 border-t border-t-ink/24 scroll-mt-20">
      {/* Row 1: Title + Inline Minimal Edition Switch + Compact Transport */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1.5">
          <h2 className="font-editorial italic text-base font-medium text-ink">
            Four-part conceptual walkthrough
          </h2>
          <div
            role="group"
            aria-label="Select attack iteration"
            className="inline-flex items-baseline gap-4 text-xs"
          >
            <button
              type="button"
              aria-pressed={!isKiltz}
              onClick={() => setIteration("zhang")}
              className={cn(
                "pb-0.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap",
                !isKiltz
                  ? "border-oxblood text-ink font-semibold"
                  : "border-transparent text-ink-secondary hover:text-ink"
              )}
            >
              1st · Zhang <span className="font-mono text-[11px] text-oxblood">(√12)</span>
            </button>
            <button
              type="button"
              aria-pressed={isKiltz}
              onClick={() => setIteration("kiltz")}
              className={cn(
                "pb-0.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap",
                isKiltz
                  ? "border-moss text-ink font-semibold"
                  : "border-transparent text-ink-secondary hover:text-ink"
              )}
            >
              2nd · Kiltz <span className="font-mono text-[11px] text-moss">(2)</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button variant={playing ? "danger" : "primary"} size="sm" onClick={handlePlay}>
            {playing ? (
              <>
                <Square className="h-3 w-3" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="h-3 w-3 fill-current" />
                <span>Play</span>
              </>
            )}
          </Button>
          <Button variant="outline" size="sm" onClick={handleStep}>
            <StepForward className="h-3.5 w-3.5" />
            <span>Step</span>
          </Button>
          <Button variant="outline" size="sm" onClick={handleReset} aria-label="Reset walkthrough">
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Row 2: Clean Single-Row 4-Part Track (I & IV accent-coded when Kiltz; II & III shared) */}
      <div
        role="tablist"
        aria-label="Walkthrough parts"
        className="flex flex-nowrap items-center gap-5 overflow-x-auto border-b border-ink/12 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {stages.map((st, idx) => {
          const active = idx === stageIdx;
          const isChangedOnKiltz = isKiltz && st.differs;
          const isSharedOnKiltz = isKiltz && !st.differs;
          return (
            <button
              key={st.kind}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => jumpToStage(idx)}
              className={cn(
                "relative inline-flex items-center gap-1.5 pb-2 text-xs font-sans whitespace-nowrap shrink-0 transition-colors cursor-pointer",
                active
                  ? cn(
                      "text-ink font-medium border-b-2 -mb-px",
                      isChangedOnKiltz
                        ? "border-moss"
                        : isSharedOnKiltz
                          ? "border-ink"
                          : "border-oxblood"
                    )
                  : "text-ink-secondary hover:text-ink"
              )}
            >
              {isChangedOnKiltz && (
                <span aria-hidden="true" className="h-1.5 w-1.5 bg-moss shrink-0" />
              )}
              <span>{st.label}</span>
              {isSharedOnKiltz && (
                <span className="hidden sm:inline text-[11px] font-normal text-ink-muted">
                  (shared)
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Panoramic 3D/2D engraved theatre canvas (draggable 3D orbit on all 4 parts in both iterations) */}
      <div ref={wrapRef} className="overflow-hidden border-y border-ink/18 bg-paper-lift">
        <canvas
          ref={canvasRef}
          style={{ height: `${cssH}px` }}
          className="block w-full cursor-grab active:cursor-grabbing touch-pan-y"
          aria-label="Interactive four-part conceptual walkthrough comparing the 1st (Zhang) and 2nd (Kiltz) Dec 2026 subexponential elliptic curve iterations on toy examples"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onDoubleClick={() => {
            setOrbit({ yaw: 0, pitch: 0 });
            setAstrolabeOffset(0);
          }}
        />
      </div>

      {/* Quiet below-canvas parameter & direct-manipulation control strip */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-xs text-ink-secondary">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {activeStage.kind === "halve" && isKiltz && (
            <div className="flex items-center gap-2 font-mono text-[11px] tabular">
              <span className="font-sans text-ink-muted">Wall:</span>
              <button
                type="button"
                onClick={() => setKiltzFocusRow(null)}
                aria-pressed={kiltzFocusRow === null}
                className={cn(
                  "border-b pb-0.5 cursor-pointer transition-colors",
                  kiltzFocusRow === null
                    ? "border-moss text-ink font-semibold"
                    : "border-transparent text-ink-muted hover:text-ink"
                )}
              >
                All 4
              </button>
              {[0, 1, 2, 3].map((rowIdx) => (
                <button
                  key={rowIdx}
                  type="button"
                  onClick={() => setKiltzFocusRow(kiltzFocusRow === rowIdx ? null : rowIdx)}
                  aria-pressed={kiltzFocusRow === rowIdx}
                  className={cn(
                    "border-b pb-0.5 cursor-pointer transition-colors",
                    kiltzFocusRow === rowIdx
                      ? "border-moss text-ink font-semibold"
                      : "border-transparent text-ink-muted hover:text-ink"
                  )}
                >
                  m<Sub>{rowIdx + 1}</Sub>
                </button>
              ))}
            </div>
          )}
          {activeStage.kind === "halve" && onSecretDChange && (
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-ink-muted">Secret d:</span>
              <button
                type="button"
                onClick={() => onSecretDChange((secretD + TOY_N - 1) % TOY_N)}
                aria-label="Decrease secret key d"
                className="min-w-[24px] min-h-[24px] inline-flex items-center justify-center font-mono text-xs text-ink-secondary hover:text-oxblood cursor-pointer"
              >
                −
              </button>
              <span className="font-mono text-xs text-ink font-semibold tabular w-5 text-center">
                {secretD}
              </span>
              <button
                type="button"
                onClick={() => onSecretDChange((secretD + 1) % TOY_N)}
                aria-label="Increase secret key d"
                className="min-w-[24px] min-h-[24px] inline-flex items-center justify-center font-mono text-xs text-ink-secondary hover:text-oxblood cursor-pointer"
              >
                +
              </button>
            </div>
          )}
          {activeStage.kind === "arrows" && (
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-ink-muted">Frequency h:</span>
              {[1, 2, 3, 4, 5, 6, 7].map((hv) => {
                const activeH = Math.round(pinnedH ?? stageArrowsFrequencyAt(localProgress)) === hv;
                return (
                  <button
                    key={hv}
                    type="button"
                    onClick={() => {
                      setPlaying(false);
                      setPinnedH(hv);
                    }}
                    aria-label={`Select harmonic h = ${hv}`}
                    className={cn(
                      "px-1 py-0.5 border-b font-mono text-[11px] cursor-pointer tabular transition-colors",
                      activeH
                        ? isKiltz
                          ? "border-moss text-moss font-semibold"
                          : "border-oxblood text-oxblood font-semibold"
                        : "border-transparent text-ink-secondary hover:text-ink"
                    )}
                  >
                    {hv}
                  </button>
                );
              })}
            </div>
          )}
          {activeStage.kind === "collapse" && !isKiltz && (
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setUnlockGramTest((u) => !u);
              }}
              className="text-oxblood hover:underline cursor-pointer"
            >
              {unlockGramTest ? "Lock with pivot 011 →" : "Unlock Gram ring to drag"}
            </button>
          )}
        </div>

        <span className="text-[11px] text-ink-muted">
          Toy curve E/𝔽<Sub>17</Sub> (order 19)
          {isKiltz && activeStage.kind === "collapse"
            ? " · matched vs. unmatched inner arrow sums"
            : " · drag 3D view to orbit"}
        </span>
      </div>

      {/* Unified timeline scrubber with named mathematical stop label */}
      <div className="flex items-center gap-3.5 pt-0.5">
        <label
          htmlFor="subexp-master-timeline"
          className="font-sans text-xs text-ink-subtle shrink-0"
        >
          <span className={cn("font-mono font-medium", isKiltz ? "text-moss" : "text-oxblood")}>
            {activeStage.numeral}/IV
          </span>{" "}
          <span className="hidden sm:inline">· {activeStage.stopLabel}</span>
        </label>
        <input
          id="subexp-master-timeline"
          type="range"
          min={0}
          max={100}
          value={Math.round(globalProgress * 100)}
          onChange={(e) => {
            setPlaying(false);
            setPinnedH(null);
            setUnlockGramTest(false);
            const next = Number(e.target.value) / 100;
            globalProgRef.current = next;
            setGlobalProgress(next);
          }}
          className="archival-range flex-1"
        />
        <span className="font-mono text-[11px] text-ink-subtle tabular shrink-0">
          {Math.round(globalProgress * 100)}%
        </span>
      </div>

      {/* Synced archival ledger caption */}
      <div
        className={cn(
          "border-l-2 pl-3.5 py-0.5 font-mono text-[11px] space-y-0.5 tabular",
          isKiltz ? "border-moss/55" : "border-oxblood/45"
        )}
      >
        <div className="text-ink">{liveTelemetry}</div>
        <div className="text-ink-subtle font-sans text-xs">{activeStage.summary}</div>
      </div>
    </section>
  );
}
