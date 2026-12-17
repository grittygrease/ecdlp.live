import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Play, RotateCcw, Square, StepForward } from "@/components/icons";
import { Sub, Sup } from "@/components/MathText";
import { Act1FoldPlate } from "@/components/cuberoot/Act1FoldPlate";
import { Act2AreaPerimeterPlate } from "@/components/cuberoot/Act2AreaPerimeterPlate";
import { Act3CubeRootCollisionPlate } from "@/components/cuberoot/Act3CubeRootCollisionPlate";
import { Act4BinaryHalvingPlate } from "@/components/cuberoot/Act4BinaryHalvingPlate";
import { computeCubeRootTrace } from "@/lib/cubeRootTrace";
import { cn } from "@/lib/format";

export type CubeRootAct = 0 | 1 | 2 | 3;

interface BeatSpec {
  readonly label: string;
  readonly progress: number;
}

interface ActMeta {
  readonly id: CubeRootAct;
  readonly shortTab: string;
  readonly title: ReactNode;
  readonly goal: ReactNode;
  readonly beats: readonly BeatSpec[];
}

const ACTS: readonly ActMeta[] = [
  {
    id: 0,
    shortTab: "1. Fold",
    title: "Field addition folds 96 secrets into 12 shared buckets",
    goal: (
      <>
        Every key in a bucket visits the exact same 8 points in{" "}
        <span className="font-mono text-xs text-ink">
          𝔽<Sub>1163<Sup>2</Sup></Sub>
        </span>
        , and vertical mirror pairs cancel to <span className="font-mono text-xs text-ink">0i</span>.
      </>
    ),
    beats: [
      { label: "1. 96 isolated", progress: 0 },
      { label: "2. 12 buckets", progress: 0.38 },
      { label: "3. Same 8 pts", progress: 0.64 },
      { label: "4. Im → 0i", progress: 1 },
    ],
  },
  {
    id: 1,
    shortTab: "2. Tree",
    title: (
      <>
        Walk geometrically to turn a <span className="font-mono">d × M</span> grid into{" "}
        <span className="font-mono">d + M</span> work
      </>
    ),
    goal: (
      <>
        Each column is a geometric series{" "}
        <span className="font-mono text-xs text-ink">
          u<Sup>h</Sup>/(1-v<Sup>h</Sup>X)
        </span>
        . Sum <span className="font-mono text-xs text-ink">d</span> columns once into{" "}
        <span className="font-mono text-xs text-ink">N(X)/D(X)</span>, then unroll all{" "}
        <span className="font-mono text-xs text-ink">M</span> outputs at once.
      </>
    ),
    beats: [
      { label: "1. Naive 6×8", progress: 0.2 },
      { label: "2. Col series", progress: 0.44 },
      { label: "3. Build N/D", progress: 0.68 },
      { label: "4. Unroll M", progress: 1 },
    ],
  },
  {
    id: 2,
    shortTab: "3. Collide",
    title: (
      <>
        Two <span className="font-mono">r<Sup>1/3</Sup></span> streams collide inside{" "}
        <span className="font-mono">r<Sup>2/3</Sup></span> coset buckets
      </>
    ),
    goal: (
      <>
        Folding by <span className="font-mono text-xs text-ink">d = r<Sup>1/3</Sup></span> leaves{" "}
        <span className="font-mono text-xs text-ink">r<Sup>2/3</Sup></span> buckets, so two{" "}
        <span className="font-mono text-xs text-ink">r<Sup>1/3</Sup></span> lists collide and narrow{" "}
        <span className="font-mono text-xs text-ink">a</span> to 8 suspects.
      </>
    ),
    beats: [
      { label: "1. Start", progress: 0.14 },
      { label: "2. Stream", progress: 0.56 },
      { label: "3. Collide", progress: 0.78 },
      { label: "4. 8 suspects", progress: 1 },
    ],
  },
  {
    id: 3,
    shortTab: "4. Recover",
    title: "Halve the 8 surviving candidates to isolate secret a",
    goal: (
      <>
        Sorting{" "}
        <span className="font-mono text-xs text-ink">
          {"{"}g<Sup>h</Sup>{"}"}
        </span>{" "}
        turns checking{" "}
        <span className="font-mono text-xs text-ink">
          w = z<Sup>eB/eA</Sup>
        </span>{" "}
        into binary search: ≤ 3 cuts here, and just 85 on BLS12-381.
      </>
    ),
    beats: [
      { label: "1. 8 alive", progress: 0 },
      { label: "2. Cut 1", progress: 0.32 },
      { label: "3. Cut 2", progress: 0.62 },
      { label: "4. Secret a", progress: 1 },
    ],
  },
];

const ACT_DURATION_MS = 4600;
const PRESET_SECRETS = [36, 55, 41] as const;

interface CubeRootTheatreProps {
  activeAct: CubeRootAct;
  onChangeAct: (act: CubeRootAct) => void;
  playTrigger: number;
  ogMode?: boolean;
}

export function CubeRootTheatre({
  activeAct,
  onChangeAct,
  playTrigger,
  ogMode = false,
}: CubeRootTheatreProps) {
  const [secret, setSecret] = useState<number>(36);
  // Default resting state is complete (progress = 1) so first-paint & static readers see the full proof immediately
  const [progress, setProgress] = useState<number>(1);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playAll, setPlayAll] = useState<boolean>(false);
  const [inspectedCoset, setInspectedCoset] = useState<number | null>(null);

  const trace = useMemo(() => computeCubeRootTrace(secret), [secret]);
  const effectiveCoset = inspectedCoset ?? trace.secretCosetId;

  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);
  const activeActRef = useRef<CubeRootAct>(activeAct);
  activeActRef.current = activeAct;
  const playAllRef = useRef<boolean>(playAll);
  playAllRef.current = playAll;

  useEffect(() => {
    setInspectedCoset(null);
  }, [secret]);

  useEffect(() => {
    if (ogMode) setProgress(1);
  }, [ogMode]);

  const lastTriggerRef = useRef<number>(playTrigger);
  useEffect(() => {
    if (playTrigger === lastTriggerRef.current) return;
    lastTriggerRef.current = playTrigger;
    setPlayAll(false);
    setProgress(0);
    setIsPlaying(true);
  }, [playTrigger]);

  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      lastTimeRef.current = null;
      return;
    }

    const tick = (now: number) => {
      if (lastTimeRef.current === null) lastTimeRef.current = now;
      const dt = now - lastTimeRef.current;
      lastTimeRef.current = now;

      setProgress((prev) => {
        const next = prev + dt / ACT_DURATION_MS;
        if (next >= 1) {
          if (playAllRef.current && activeActRef.current < 3) {
            const nextAct = (activeActRef.current + 1) as CubeRootAct;
            onChangeAct(nextAct);
            return 0;
          }
          setIsPlaying(false);
          setPlayAll(false);
          return 1;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      lastTimeRef.current = null;
    };
  }, [isPlaying, onChangeAct]);

  // Tab switch plays the selected act smoothly from 0% unless reduced motion or OG capture is active
  const handleSelectTab = useCallback(
    (act: CubeRootAct) => {
      setPlayAll(false);
      onChangeAct(act);
      const reducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (ogMode || reducedMotion) {
        setIsPlaying(false);
        setProgress(1);
        return;
      }
      setProgress(0);
      setIsPlaying(true);
    },
    [onChangeAct, ogMode]
  );

  // Play all always starts cleanly from 0%
  const handlePlayAll = useCallback(() => {
    if (isPlaying) {
      setIsPlaying(false);
      setPlayAll(false);
      return;
    }
    if (activeAct === 3 && progress >= 0.99) {
      onChangeAct(0);
    }
    if (progress >= 0.99) {
      setProgress(0);
    }
    setPlayAll(true);
    setIsPlaying(true);
  }, [isPlaying, activeAct, progress, onChangeAct]);

  const handleStep = useCallback(() => {
    setIsPlaying(false);
    setPlayAll(false);
    const beats = ACTS[activeAct].beats;
    setProgress((prev) => {
      const nextBeat = beats.find((b) => b.progress > prev + 0.04);
      if (nextBeat) return nextBeat.progress;
      return beats[0].progress;
    });
  }, [activeAct]);

  const handleReset = useCallback(() => {
    setIsPlaying(false);
    setPlayAll(false);
    setProgress(0);
  }, []);

  const handleSelectBeat = useCallback((pVal: number) => {
    setIsPlaying(false);
    setPlayAll(false);
    setProgress(pVal);
  }, []);

  const handleCycleSecret = useCallback(() => {
    setSecret((prev) => {
      const idx = PRESET_SECRETS.indexOf(prev as (typeof PRESET_SECRETS)[number]);
      return PRESET_SECRETS[(idx + 1) % PRESET_SECRETS.length];
    });
  }, []);

  const actMeta = ACTS[activeAct];

  return (
    <section
      id="theatre"
      aria-label="Interactive 4-act walkthrough of the cube-root pairing attack"
      data-progress={Math.round(progress * 100)}
      className="space-y-4 scroll-mt-16"
    >
      {/* Calm single-row control bar */}
      <div
        data-og-hide="1"
        className="flex flex-wrap items-center justify-between gap-2 border-t border-t-ink/24 pt-3.5"
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePlayAll}
            data-testid="cuberoot-play-btn"
            className="inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-0 bg-oxblood-btn hover:bg-oxblood-btn-hover text-oxblood-btn-text px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer touch-manipulation"
          >
            {isPlaying ? (
              <>
                <Square className="h-3 w-3 fill-current" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="h-3 w-3 fill-current" />
                <span>Play all</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleStep}
            data-testid="cuberoot-step-btn"
            className="inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-0 border border-ink/24 hover:border-ink/35 px-2.5 py-1.5 text-xs text-ink transition-colors cursor-pointer touch-manipulation"
          >
            <StepForward className="h-3.5 w-3.5" />
            <span>Step</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            data-testid="cuberoot-reset-btn"
            className="inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-0 border border-ink/18 hover:border-ink/35 px-2.5 py-1.5 text-xs text-ink-secondary hover:text-ink transition-colors cursor-pointer touch-manipulation"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleCycleSecret}
          className="min-h-[38px] sm:min-h-0 inline-flex items-center gap-1 text-xs text-ink-secondary hover:text-oxblood transition-colors cursor-pointer whitespace-nowrap touch-manipulation"
        >
          <span className="font-mono font-medium text-ink tabular">a = {secret}</span>{" "}
          <span className="underline underline-offset-2">change</span>
        </button>
      </div>

      {/* Compact 4-act hairline tablist: all 4 fit visibly on 390px with zero clipping */}
      <div
        role="tablist"
        aria-label="Algorithm stages"
        data-og-hide="1"
        className="flex flex-nowrap items-center justify-between md:justify-start md:gap-6 border-b border-ink/12"
      >
        {ACTS.map((act) => {
          const selected = act.id === activeAct;
          return (
            <button
              key={act.id}
              type="button"
              role="tab"
              aria-selected={selected}
              data-testid={`cuberoot-tab-${act.id}`}
              onClick={() => handleSelectTab(act.id)}
              className={cn(
                "min-h-[38px] sm:min-h-0 inline-flex items-center pb-2 -mb-px text-sm border-b-2 transition-colors cursor-pointer whitespace-nowrap touch-manipulation",
                selected
                  ? "border-oxblood text-ink font-semibold"
                  : "border-transparent text-ink-secondary hover:text-ink"
              )}
            >
              {act.shortTab}
            </button>
          );
        })}
      </div>

      {/* Concise stage headline */}
      <div data-og-heading="1" className="space-y-1">
        <h2 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink leading-snug text-balance">
          {actMeta.title}
        </h2>
        <p className="text-sm text-ink-secondary leading-relaxed max-w-[68ch]">{actMeta.goal}</p>
      </div>

      {/* Responsive full-spine stage + silent 2px oxblood progress hairline */}
      <div
        data-og-stage="1"
        className="relative border-y border-ink/18 bg-paper-lift/65 py-3.5 px-3 sm:px-4"
      >
        {activeAct === 0 && (
          <Act1FoldPlate
            trace={trace}
            progress={progress}
            inspectedCoset={effectiveCoset}
            onInspectCoset={setInspectedCoset}
          />
        )}
        {activeAct === 1 && <Act2AreaPerimeterPlate trace={trace} progress={progress} />}
        {activeAct === 2 && <Act3CubeRootCollisionPlate trace={trace} progress={progress} />}
        {activeAct === 3 && <Act4BinaryHalvingPlate trace={trace} progress={progress} />}

        <div
          aria-hidden="true"
          className="absolute bottom-0 left-0 h-[2px] bg-oxblood transition-[width] duration-75"
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      </div>

      {/* Smooth scrubbable hairline slider + 4 Interactive Narrative Beat Pills */}
      <div data-og-hide="1" className="space-y-2">
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(progress * 100)}
            onChange={(e) => {
              setIsPlaying(false);
              setPlayAll(false);
              setProgress(Number(e.target.value) / 100);
            }}
            aria-label={`Scrub timeline for ${actMeta.shortTab}`}
            className="w-full h-1.5 accent-[var(--accent-oxblood)] cursor-pointer"
          />
          <span className="font-mono text-[11px] text-ink-muted tabular w-9 text-right shrink-0">
            {Math.round(progress * 100)}%
          </span>
        </div>

        <div
          className="grid grid-cols-4 gap-1.5 text-[11px]"
          role="group"
          aria-label="Stage narrative beats"
        >
          {actMeta.beats.map((beat, idx) => {
            const nextBeat = actMeta.beats[idx + 1];
            const isCurrent =
              progress >= beat.progress - 0.02 && (!nextBeat || progress < nextBeat.progress - 0.02);
            return (
              <button
                key={beat.label}
                type="button"
                onClick={() => handleSelectBeat(beat.progress)}
                className={cn(
                  "min-h-[34px] sm:min-h-0 py-1.5 px-1.5 text-center border transition-colors cursor-pointer touch-manipulation truncate",
                  isCurrent
                    ? "border-oxblood bg-oxblood/[0.08] text-oxblood font-semibold"
                    : "border-ink/14 text-ink-secondary hover:border-ink/30 hover:text-ink"
                )}
              >
                {beat.label}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
