import { useEffect, useRef, useState, type ReactNode } from "react";
import { Play, RotateCcw, Square, StepForward } from "@/components/icons";
import { Sub } from "@/components/MathText";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/format";
import {
  renderKiltzStage1Hyperplanes,
  renderKiltzStage4NestedSums,
  type KiltzStageRenderResult,
  type WalkthroughIteration,
} from "@/lib/kiltzStageRenderer";
import { getCanvasThemePalette, subscribeThemeChange } from "@/lib/solarTheme";
import {
  renderSubexpStage,
  stageArrowsFrequencyAt,
  type SubexpStageKind,
} from "@/lib/subexpStageRenderer";
import { TOY_N, TOY_SECRET_D } from "@/lib/subexpTrace";

export type SubexpPlateKind = SubexpStageKind;

interface SubexpStagePlateProps {
  kind: SubexpPlateKind;
  numeral: string;
  caption: ReactNode;
  ariaLabel: string;
  initialProgress?: number;
  resetNonce?: number;
  onProgressChange?: (p: number) => void;
  secretD?: number;
  onSecretDChange?: (d: number) => void;
  pinnedH?: number | null;
  onPinnedHChange?: (h: number | null) => void;
  iteration?: WalkthroughIteration;
  onIterationChange?: (iter: WalkthroughIteration) => void;
  focusRow?: number | null;
  onFocusRowChange?: (row: number | null) => void;
}

const DURATION_MS: Record<SubexpPlateKind, number> = {
  halve: 6400,
  pinch: 6200,
  arrows: 6600,
  collapse: 6400,
};

const STEP_STOPS: Record<SubexpPlateKind, readonly number[]> = {
  halve: [0.14, 0.27, 0.56, 0.96],
  pinch: [0.06, 0.5, 0.72, 0.98],
  arrows: [0.08, 0.34, 0.58, 0.9],
  collapse: [0.22, 0.42, 0.66, 0.96],
};

/**
 * Engraved open-paper interactive specimen plate matching EcdlpTutorial's exact
 * style-guide grammar: Play / Step / Reset buttons, border-y bg-paper-lift canvas,
 * direct 3D drag / pin click interaction, and a single .archival-range slider.
 */
export function SubexpStagePlate({
  kind,
  numeral,
  caption,
  ariaLabel,
  initialProgress = 0,
  resetNonce = 0,
  onProgressChange,
  secretD = TOY_SECRET_D,
  onSecretDChange,
  pinnedH: controlledPinnedH,
  onPinnedHChange,
  iteration = "zhang",
  onIterationChange,
  focusRow: controlledFocusRow,
  onFocusRowChange,
}: SubexpStagePlateProps) {
  const [progress, setProgress] = useState<number>(initialProgress);
  const [playing, setPlaying] = useState<boolean>(false);
  const [themeRev, setThemeRev] = useState<number>(0);
  const [canvasW, setCanvasW] = useState<number>(520);
  const [orbit, setOrbit] = useState<{ yaw: number; pitch: number }>({ yaw: 0, pitch: 0 });
  const [localPinnedH, setLocalPinnedH] = useState<number | null>(null);
  const [localFocusRow, setLocalFocusRow] = useState<number | null>(null);
  const [astrolabeOffset, setAstrolabeOffset] = useState<number>(0);
  const [unlockGramTest, setUnlockGramTest] = useState<boolean>(false);

  const supportsKiltz = kind === "halve" || kind === "collapse";
  const isKiltz = supportsKiltz && iteration === "kiltz";

  const pinnedH = controlledPinnedH !== undefined ? controlledPinnedH : localPinnedH;
  const setPinnedH = (h: number | null) => {
    setLocalPinnedH(h);
    onPinnedHChange?.(h);
  };

  const focusRow = controlledFocusRow !== undefined ? controlledFocusRow : localFocusRow;
  const setFocusRow = (row: number | null) => {
    setLocalFocusRow(row);
    onFocusRowChange?.(row);
  };

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const hitRef = useRef<KiltzStageRenderResult>({});
  const dragRef = useRef<{
    active: boolean;
    mode: "orbit" | "astrolabe";
    lastX: number;
    lastY: number;
  }>({ active: false, mode: "orbit", lastX: 0, lastY: 0 });
  const startTimeRef = useRef<number>(0);
  const startProgRef = useRef<number>(initialProgress);
  const progressRef = useRef<number>(initialProgress);
  const prevResetNonceRef = useRef<number>(resetNonce);

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  useEffect(() => {
    if (resetNonce === prevResetNonceRef.current) return;
    prevResetNonceRef.current = resetNonce;
    setPlaying(false);
    setUnlockGramTest(false);
    setOrbit({ yaw: 0, pitch: 0 });
    setAstrolabeOffset(0);
    startProgRef.current = 0;
    progressRef.current = 0;
    setProgress(0);
  }, [resetNonce]);

  useEffect(() => subscribeThemeChange(() => setThemeRev((n) => n + 1)), []);

  useEffect(() => {
    onProgressChange?.(progress);
  }, [progress, onProgressChange]);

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

  useEffect(() => {
    if (!playing) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setProgress(1);
      setPlaying(false);
      return;
    }

    startTimeRef.current = performance.now();
    const cur = progressRef.current;
    startProgRef.current = Math.max(0, cur >= 0.95 ? 0 : cur);
    const dur = DURATION_MS[kind];
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = Math.max(0, now - startTimeRef.current);
      const p = Math.max(0, startProgRef.current + elapsed / dur);
      if (p >= 1) {
        progressRef.current = 1;
        setProgress(1);
        setPlaying(false);
        return;
      }
      progressRef.current = p;
      setProgress(p);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [playing, kind]);

  const compact = canvasW < 460;
  const cssH = isKiltz ? (canvasW < 540 ? 440 : 384) : compact ? 430 : 336;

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

    if (isKiltz && kind === "halve") {
      hitRef.current = renderKiltzStage1Hyperplanes(ctx, {
        progress,
        cssW,
        cssH,
        pal,
        orbitYaw: orbit.yaw,
        orbitPitch: orbit.pitch,
        secretD,
        focusRow,
      });
    } else if (isKiltz && kind === "collapse") {
      hitRef.current = renderKiltzStage4NestedSums(ctx, {
        progress,
        cssW,
        cssH,
        pal,
        orbitYaw: orbit.yaw,
        orbitPitch: orbit.pitch,
        secretD,
      });
    } else {
      hitRef.current = renderSubexpStage(ctx, {
        kind,
        progress,
        cssW,
        cssH,
        pal,
        orbitYaw: orbit.yaw,
        orbitPitch: orbit.pitch,
        secretD,
        pinnedH: kind === "arrows" ? pinnedH : null,
        astrolabeOffset,
        unlockGramTest: kind === "collapse" ? unlockGramTest : false,
        panoramic: false,
      });
    }
    ctx.restore();
  }, [
    isKiltz,
    focusRow,
    kind,
    progress,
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
    // Rewind cleanly to 0 if at or near completion so Play always runs the full stage
    if (progressRef.current >= 0.95) {
      progressRef.current = 0;
      startProgRef.current = 0;
      setProgress(0);
    } else {
      startProgRef.current = progressRef.current;
    }
    setPlaying(true);
  };

  const handleStep = () => {
    setPlaying(false);
    setPinnedH(null);
    setUnlockGramTest(false);
    const stops = STEP_STOPS[kind];
    const next = stops.find((s) => s > progressRef.current + 0.03);
    const target = next ?? stops[0];
    progressRef.current = target;
    setProgress(target);
  };

  const handleReset = () => {
    setPlaying(false);
    setPinnedH(null);
    setFocusRow(null);
    setUnlockGramTest(false);
    setOrbit({ yaw: 0, pitch: 0 });
    setAstrolabeOffset(0);
    progressRef.current = 0;
    startProgRef.current = 0;
    setProgress(0);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (kind === "arrows" && hitRef.current.spectrumPins) {
      for (const pin of hitRef.current.spectrumPins) {
        if (x >= pin.x && x <= pin.x + pin.w && y >= pin.y && y <= pin.y + pin.hPx) {
          setPlaying(false);
          setPinnedH(pin.h);
          dragRef.current = { active: true, mode: "orbit", lastX: e.clientX, lastY: e.clientY };
          return;
        }
      }
    }

    if (kind === "halve" && hitRef.current.secretSlots && onSecretDChange) {
      for (const slot of hitRef.current.secretSlots) {
        if (x >= slot.x && x <= slot.x + slot.w && y >= slot.y && y <= slot.y + slot.h) {
          onSecretDChange(slot.d);
          return;
        }
      }
    }

    if (isKiltz && kind === "halve" && hitRef.current.hyperplaneRows) {
      for (const row of hitRef.current.hyperplaneRows) {
        if (x >= row.x && x <= row.x + row.w && y >= row.y && y <= row.y + row.h) {
          setPlaying(false);
          setFocusRow(focusRow === row.row ? null : row.row);
          return;
        }
      }
    }

    let mode: "orbit" | "astrolabe" = "orbit";
    if (!isKiltz && kind === "collapse" && hitRef.current.astrolabeDial) {
      const d = hitRef.current.astrolabeDial;
      if (Math.hypot(x - d.cx, y - d.cy) <= d.r + 22) {
        mode = "astrolabe";
        setUnlockGramTest(true);
      }
    }

    dragRef.current = { active: true, mode, lastX: e.clientX, lastY: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    // Allow smooth vertical drag along the Stage III spectrum rail
    if (kind === "arrows" && hitRef.current.spectrumPins?.length) {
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

  return (
    <div className="space-y-3">
      {/* Top plate header & Play/Step/Reset controls (exact EcdlpTutorial grammar) */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs">
            <span className="font-editorial italic text-ink-muted">Plate {numeral}</span>
            {supportsKiltz && onIterationChange ? (
              <div
                role="group"
                aria-label={`Select attack iteration for Plate ${numeral}`}
                className="inline-flex items-baseline gap-3 text-xs"
              >
                <button
                  type="button"
                  aria-pressed={!isKiltz}
                  onClick={() => onIterationChange("zhang")}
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
                  onClick={() => onIterationChange("kiltz")}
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
            ) : (
              <span className="font-sans text-xs text-ink-secondary">{caption}</span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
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
            <Button variant="outline" size="sm" onClick={handleReset} aria-label={`Reset Plate ${numeral}`}>
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
        {supportsKiltz && onIterationChange && (
          <p className="font-sans text-xs text-ink-secondary">{caption}</p>
        )}
      </div>

      {/* Engraved open-paper canvas frame (identical to EcdlpTutorial Plates I-IV) */}
      <div ref={wrapRef} className="overflow-hidden border-y border-ink/18 bg-paper-lift">
        <canvas
          ref={canvasRef}
          style={{ height: `${cssH}px` }}
          className="block w-full cursor-grab active:cursor-grabbing touch-pan-y"
          aria-label={ariaLabel}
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

      {/* Archival scrub slider + keyboard-operable stage parameter control */}
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2 pt-0.5">
        <label
          htmlFor={`subexp-plate-${kind}`}
          className="font-sans text-xs text-ink-subtle shrink-0"
        >
          Frame{" "}
          <span className={cn("font-mono font-medium tabular", isKiltz ? "text-moss" : "text-oxblood")}>
            {Math.round(progress * 100)}%
          </span>
        </label>
        <input
          id={`subexp-plate-${kind}`}
          type="range"
          min={0}
          max={100}
          value={Math.round(progress * 100)}
          onChange={(e) => {
            setPlaying(false);
            setPinnedH(null);
            setUnlockGramTest(false);
            const next = Number(e.target.value) / 100;
            progressRef.current = next;
            setProgress(next);
          }}
          className="archival-range flex-1 min-w-[140px]"
        />
        {isKiltz && kind === "halve" && (
          <div className="flex items-center gap-1.5 font-mono text-[11px] tabular shrink-0">
            <span className="font-sans text-ink-muted">Wall:</span>
            <button
              type="button"
              onClick={() => setFocusRow(null)}
              aria-pressed={focusRow === null}
              className={cn(
                "border-b pb-0.5 cursor-pointer transition-colors",
                focusRow === null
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
                onClick={() => setFocusRow(focusRow === rowIdx ? null : rowIdx)}
                aria-pressed={focusRow === rowIdx}
                className={cn(
                  "border-b pb-0.5 cursor-pointer transition-colors",
                  focusRow === rowIdx
                    ? "border-moss text-ink font-semibold"
                    : "border-transparent text-ink-muted hover:text-ink"
                )}
              >
                m<Sub>{rowIdx + 1}</Sub>
              </button>
            ))}
          </div>
        )}
        {kind === "halve" && onSecretDChange && (
          <div className="flex items-center gap-1.5 font-sans text-xs text-ink-secondary shrink-0">
            <span>d:</span>
            <button
              type="button"
              onClick={() => onSecretDChange((secretD + TOY_N - 1) % TOY_N)}
              aria-label="Decrease secret d"
              className="px-1.5 py-0.5 border border-ink/18 hover:border-ink/35 font-mono text-[11px] text-ink cursor-pointer"
            >
              −
            </button>
            <span className="font-mono text-xs text-ink font-semibold tabular w-4 text-center">
              {secretD}
            </span>
            <button
              type="button"
              onClick={() => onSecretDChange((secretD + 1) % TOY_N)}
              aria-label="Increase secret d"
              className="px-1.5 py-0.5 border border-ink/18 hover:border-ink/35 font-mono text-[11px] text-ink cursor-pointer"
            >
              +
            </button>
          </div>
        )}
        {kind === "arrows" && (
          <div className="flex items-center gap-1 font-sans text-xs shrink-0">
            <span className="text-ink-secondary mr-0.5">h:</span>
            {[1, 2, 3, 4, 5, 6, 7].map((hv) => {
              const activeH = Math.round(pinnedH ?? stageArrowsFrequencyAt(progress)) === hv;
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
                    "px-1.5 py-0.5 border font-mono text-[11px] cursor-pointer tabular",
                    activeH
                      ? "border-oxblood text-oxblood font-semibold"
                      : "border-ink/12 text-ink-secondary hover:text-ink"
                  )}
                >
                  {hv}
                </button>
              );
            })}
          </div>
        )}
        {kind === "collapse" && !isKiltz && (
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setUnlockGramTest((u) => !u);
            }}
            className="font-sans text-xs text-oxblood hover:underline cursor-pointer shrink-0"
          >
            {unlockGramTest ? "Lock with 011 →" : "Unlock ring"}
          </button>
        )}
      </div>
    </div>
  );
}
