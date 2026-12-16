import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ExternalLink, RotateCcw } from "@/components/icons";
import { Pow2, Sub, Sup } from "@/components/MathText";
import { cn } from "@/lib/format";
import { getCanvasThemePalette, subscribeThemeChange } from "@/lib/solarTheme";
import {
  AUX_ELL,
  AUX_GEN,
  AUX_L,
  EXACT_NODAL_PHASE,
  INTERP_TEACHING,
  LIVE_8CHILD_GRAM,
  NODAL_TEACHING_EXAMPLES,
  NODAL_U,
  TOY_BINARY_SEARCH_TRACE,
  TOY_DIGIT_CUBE,
  TOY_G,
  TOY_G16,
  TOY_G4,
  TOY_N,
  TOY_Q,
  TOY_Q_PT,
  TOY_SECRET_D,
  computeNodalPhasorSlice,
  formatToyPoint,
} from "@/lib/subexpTrace";

type HorizonView = "far" | "deployed";

interface HorizonPreset {
  bits: number;
  label: string;
  tag?: string;
  curveNote: string;
}

const SQRT_12 = Math.sqrt(12);
const NFS_C = Math.cbrt(64 / 9);
const LN2 = Math.LN2;

function rhoLog2(b: number): number {
  return 0.5 * b;
}

function zhangBareLeadLog2(b: number): number {
  return SQRT_12 * Math.sqrt(b * Math.log2(b));
}

function zhangTightenedLog2(b: number): number {
  return zhangBareLeadLog2(b) + 47 * Math.sqrt(b) + 27;
}

function zhangStrictLog2(b: number): number {
  return zhangBareLeadLog2(b) + 387 * Math.sqrt(b) + 12;
}

function pairingK2NfsLog2(b: number): number {
  const lnQ = 2 * b * LN2;
  return (NFS_C / LN2) * Math.cbrt(lnQ) * Math.pow(Math.log(lnQ), 2 / 3);
}

function shorLogicalLog2(b: number): number {
  return 3 * Math.log2(b) + 8;
}

// Verified crossovers vs. Pollard's rho (b / 2):
// bare lead: 417.94b, tightened concrete: 14,448.9b, strict paper: 647,171.4b
const BARE_CROSSOVER_B = 417.94;
const TIGHT_CROSSOVER_B = 14448.9;
const STRICT_CROSSOVER_B = 647171.4;

const FAR_PRESETS: readonly HorizonPreset[] = [
  {
    bits: 256,
    label: "256b",
    tag: "secp256k1 / P-256",
    curveNote:
      "secp256k1 and P-256 have b = 256 (Ed25519 has ceiling bit length b = 253, conventionally described as a 252-bit subgroup inside a 255-bit field). All three L_q[1/2] models sit above Pollard's rho.",
  },
  {
    bits: 418,
    label: "418b",
    tag: "bare-lead proxy",
    curveNote:
      "Bare leading term √12·√(b log_2 b) crosses b/2 near 418 bits (log_2 ops ≈ 209), while both illustrative concrete envelopes exceed log_2(bit-ops) ≈ 1,190.",
  },
  {
    bits: 521,
    label: "521b",
    tag: "P-521",
    curveNote:
      "Top deployed NIST curve: bare leading term (log_2 ≈ 238) sits 23 below Pollard's rho (260.5), while tightened (~1,337) and unoptimized preprint scale (~9,083) stay far higher.",
  },
  {
    bits: 14449,
    label: "14.4k",
    tag: "tightened cross",
    curveNote:
      "Illustrative model crossing for the tightened envelope (log_2 ≈ 7.2k matching Pollard's rho); unoptimized preprint scale (~48k) still trails.",
  },
  {
    bits: 647171,
    label: "647k",
    tag: "preprint-scale cross",
    curveNote:
      "Illustrative model crossing for the unoptimized preprint scale (log_2 ≈ 324k matching Pollard's rho); tightened envelope (~50k) is far below.",
  },
  {
    bits: 4194304,
    label: "4M",
    tag: "far horizon",
    curveNote:
      "Full asymptotic separation: Pollard's rho reaches log_2 ≈ 2.1M while all three L_q[1/2] models sit between 33k and 826k.",
  },
];

const DEPLOYED_PRESETS: readonly HorizonPreset[] = [
  {
    bits: 128,
    label: "128b",
    tag: "ECDLP-128",
    curveNote:
      "Stepping-stone range: Pollard's rho (log_2 = 64) sits ~598 below the tightened illustrative envelope (log_2 ≈ 662).",
  },
  {
    bits: 192,
    label: "192b",
    tag: "P-192",
    curveNote:
      "Retired NIST P-192: Pollard's rho (log_2 = 96) stays far below the tightened envelope (~810) and unoptimized preprint scale (~5.5k).",
  },
  {
    bits: 256,
    label: "256b",
    tag: "secp256k1 / P-256",
    curveNote:
      "Production 256-bit curves (Ed25519 has ceiling b = 253, ~252-bit subgroup inside a 255-bit field): tightened envelope sits +808 in log_2(ops) above Pollard's rho.",
  },
  {
    bits: 384,
    label: "384b",
    tag: "P-384",
    curveNote:
      "Bare leading term (log_2 ≈ 199) nears Pollard's rho (192), while illustrative concrete envelopes exceed log_2(bit-ops) ≈ 1,140.",
  },
  {
    bits: 418,
    label: "418b",
    tag: "bare-lead proxy",
    curveNote:
      "Asymptotic proxy crossing where √12·√(b log_2 b) equals b/2 at log_2 = 209; concrete envelopes still exceed log_2(bit-ops) ≈ 1,190.",
  },
  {
    bits: 521,
    label: "521b",
    tag: "P-521",
    curveNote:
      "Largest standard prime curve: bare leading term dips 23 below rho in log_2(ops), while concrete envelopes stay >1,070 above rho.",
  },
  {
    bits: 1024,
    label: "1,024b",
    curveNote:
      "Hypothetical 1024-bit prime curve: sublinear √(b log_2 b) pulls far beneath b/2 (512), yet concrete envelopes remain above log_2 ≈ 1.8k.",
  },
  {
    bits: 1536,
    label: "1,536b",
    curveNote:
      "Hypothetical 1536-bit prime curve: bare leading term (442) sits 326 under Pollard's rho (768); tightened envelope is ~2.3k.",
  },
];

// Classical comparison SVG geometry (860 x 376 inside 920px rail)
const VB_W = 860;
const VB_H = 376;
const PAD_L = 58;
const PAD_R = 176;
const PAD_T = 30;
const PAD_B = 46;
const PLOT_W = VB_W - PAD_L - PAD_R;
const PLOT_H = VB_H - PAD_T - PAD_B;

// Far horizon log2-log2 frame: b in [64, 4,194,304], log2_work in [16, 2,097,152]
const FAR_LOG_B_MIN = 6;
const FAR_LOG_B_MAX = 22;
const FAR_LOG_Y_MIN = 4;
const FAR_LOG_Y_MAX = 21;

const FAR_X_TICKS = [
  { b: 64, label: "64b" },
  { b: 256, label: "256b" },
  { b: 1024, label: "1k" },
  { b: 4096, label: "4k" },
  { b: 16384, label: "16k" },
  { b: 65536, label: "64k" },
  { b: 262144, label: "256k" },
  { b: 1048576, label: "1M" },
  { b: 4194304, label: "4M" },
] as const;

const FAR_Y_TICKS = [
  { w: 32, label: "32" },
  { w: 128, label: "128" },
  { w: 1024, label: "1k" },
  { w: 8192, label: "8k" },
  { w: 65536, label: "64k" },
  { w: 524288, label: "512k" },
  { w: 2097152, label: "2M" },
] as const;

// Deployed linear frame: b in [64, 1536], log2_work in [0, 2600] so tightened model stays visible through 1536b
const DEP_B_MIN = 64;
const DEP_B_MAX = 1536;
const DEP_Y_MIN = 0;
const DEP_Y_MAX = 2600;
const DEP_X_TICKS = [128, 256, 384, 521, 768, 1024, 1536] as const;
const DEP_Y_TICKS = [0, 500, 1000, 1500, 2000, 2500] as const;

function xFar(b: number): number {
  const lb = Math.max(FAR_LOG_B_MIN, Math.min(FAR_LOG_B_MAX, Math.log2(b)));
  return PAD_L + ((lb - FAR_LOG_B_MIN) / (FAR_LOG_B_MAX - FAR_LOG_B_MIN)) * PLOT_W;
}

function yFar(expVal: number): number {
  const ly = Math.max(FAR_LOG_Y_MIN, Math.min(FAR_LOG_Y_MAX, Math.log2(Math.max(16, expVal))));
  return PAD_T + PLOT_H - ((ly - FAR_LOG_Y_MIN) / (FAR_LOG_Y_MAX - FAR_LOG_Y_MIN)) * PLOT_H;
}

function buildFarPolyline(fn: (b: number) => number, steps = 112): string {
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const lb = FAR_LOG_B_MIN + ((FAR_LOG_B_MAX - FAR_LOG_B_MIN) * i) / steps;
    const b = Math.pow(2, lb);
    pts.push(`${xFar(b).toFixed(1)},${yFar(fn(b)).toFixed(1)}`);
  }
  return pts.join(" ");
}

function xDep(b: number): number {
  return PAD_L + ((b - DEP_B_MIN) / (DEP_B_MAX - DEP_B_MIN)) * PLOT_W;
}

function yDep(expVal: number): number {
  const c = Math.max(DEP_Y_MIN, Math.min(DEP_Y_MAX, expVal));
  return PAD_T + PLOT_H - ((c - DEP_Y_MIN) / (DEP_Y_MAX - DEP_Y_MIN)) * PLOT_H;
}

function buildDepPolyline(fn: (b: number) => number, steps = 96): string {
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const b = DEP_B_MIN + ((DEP_B_MAX - DEP_B_MIN) * i) / steps;
    const v = fn(b);
    if (v > DEP_Y_MAX + 40) continue;
    pts.push(`${xDep(b).toFixed(1)},${yDep(v).toFixed(1)}`);
  }
  return pts.join(" ");
}

function formatExpNumber(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 10_000) return `${(val / 1_000).toFixed(1)}k`;
  if (val >= 1_000) return `${Math.round(val).toLocaleString("en-US")}`;
  return val >= 100 ? val.toFixed(1) : val.toFixed(1);
}

function formatSignedDelta(delta: number): string {
  const sign = delta >= 0 ? "+" : "−";
  const abs = Math.abs(delta);
  if (abs < 0.15) return "0.0 (crossing)";
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `${sign}${(abs / 1_000).toFixed(1)}k`;
  if (abs >= 1_000) return `${sign}${Math.round(abs).toLocaleString("en-US")}`;
  return `${sign}${abs.toFixed(1)}`;
}

function formatComplex(re: number, im: number, digits = 3): string {
  const r = Math.abs(re) < 5e-4 ? 0 : re;
  const i = Math.abs(im) < 5e-4 ? 0 : im;
  const sign = i >= 0 ? "+" : "−";
  return `${r.toFixed(digits)} ${sign} ${Math.abs(i).toFixed(digits)}i`;
}

function Conj({ children }: { children: ReactNode }) {
  return <span className="border-t border-current pt-[0.5px] inline-block leading-none">{children}</span>;
}

const SLICE_OPTIONS = [
  { id: "s30", label: "(x1 = 3, x2 = 0) · d = 12..15", x1: 3, x2: 0 },
  { id: "s00", label: "(x1 = 0, x2 = 0) · d = 0..3", x1: 0, x2: 0 },
  { id: "s01", label: "(x1 = 0, x2 = 1) · d = 16..18", x1: 0, x2: 1 },
] as const;

export function SubexponentialSection({ embedded = false }: { embedded?: boolean } = {}) {
  // Spread 1 interactive state (step 0 evaluated on load; future steps remain hidden until stepped)
  const [selectedD, setSelectedD] = useState<number>(12);
  const [bsStep, setBsStep] = useState<number>(0);
  const [evaluatedStep, setEvaluatedStep] = useState<boolean>(true);
  const [searchComplete, setSearchComplete] = useState<boolean>(false);

  // Spread 2 interactive state
  const [deformS, setDeformS] = useState<number>(0.35);
  const [interpStage, setInterpStage] = useState<0 | 1 | 2>(2);
  const [themeRev, setThemeRev] = useState<number>(0);
  const nodalCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Spread 3 interactive state
  const [phasorSliceIdx, setPhasorSliceIdx] = useState<number>(0);
  const [phasorFreqH, setPhasorFreqH] = useState<number>(1);
  const [selectedMatrixCell, setSelectedMatrixCell] = useState<[number, number]>([0, 1]);

  // Spread 4 interactive state
  const [selectedChildBits, setSelectedChildBits] = useState<string>("000");

  // Part B context chart state (Far Horizon default)
  const [horizonView, setHorizonView] = useState<HorizonView>("far");
  const [selectedBits, setSelectedBits] = useState<number>(256);

  useEffect(() => subscribeThemeChange(() => setThemeRev((n) => n + 1)), []);

  const selectedCell = TOY_DIGIT_CUBE[selectedD] ?? TOY_DIGIT_CUBE[12];
  const activeBs = TOY_BINARY_SEARCH_TRACE[Math.min(bsStep, TOY_BINARY_SEARCH_TRACE.length - 1)];
  const currentInterval: readonly [number, number] = searchComplete
    ? [TOY_SECRET_D, TOY_SECRET_D + 1]
    : activeBs.current;

  const activeSlice = SLICE_OPTIONS[phasorSliceIdx] ?? SLICE_OPTIONS[0];
  const phasorData = useMemo(
    () => computeNodalPhasorSlice(activeSlice.x1, activeSlice.x2, phasorFreqH, 2.4),
    [activeSlice.x1, activeSlice.x2, phasorFreqH]
  );

  const activeChild =
    LIVE_8CHILD_GRAM.children.find((c) => c.bits === selectedChildBits) ??
    LIVE_8CHILD_GRAM.children[0];
  const dominantChild =
    LIVE_8CHILD_GRAM.children.find((c) => c.isDominant) ?? LIVE_8CHILD_GRAM.children[3];

  // Spread 2 smooth-to-nodal deformation canvas (real-curve geometric intuition for E_S)
  useEffect(() => {
    const canvas = nodalCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const pal = getCanvasThemePalette();
    const dpr = window.devicePixelRatio || 1;
    const cssW = 420;
    const cssH = 220;
    if (canvas.width !== cssW * dpr || canvas.height !== cssH * dpr) {
      canvas.width = cssW * dpr;
      canvas.height = cssH * dpr;
    }
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.fillStyle = pal.paperBg;
    ctx.fillRect(0, 0, cssW, cssH);

    // Draw real family y^2 = (x - 0.15)^2 (x + 1.45) + 0.52 * S
    // At S = 0: nodal cubic with self-intersection at (0.15, 0)
    // At S = 1: smooth cubic with a single clean real component
    const xMin = -1.75;
    const xMax = 1.85;
    const yMin = -2.1;
    const yMax = 2.1;
    const padL = 18;
    const padR = 18;
    const padT = 26;
    const padB = 26;
    const plotW = cssW - padL - padR;
    const plotH = cssH - padT - padB;
    const mapX = (x: number) => padL + ((x - xMin) / (xMax - xMin)) * plotW;
    const mapY = (y: number) => padT + plotH - ((y - yMin) / (yMax - yMin)) * plotH;

    // Subtle axes
    ctx.strokeStyle = pal.axisHairline;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, mapY(0));
    ctx.lineTo(padL + plotW, mapY(0));
    ctx.moveTo(mapX(0), padT);
    ctx.lineTo(mapX(0), padT + plotH);
    ctx.stroke();

    const rhs = (x: number, sVal: number) => (x - 0.15) * (x - 0.15) * (x + 1.45) + 0.52 * sVal;

    // Ghost curve at S = 1 (original smooth) if S < 0.96
    const drawRealBranch = (sVal: number, stroke: string, lineWidth: number, dashed = false) => {
      const N = 420;
      const upper: Array<[number, number]> = [];
      const lower: Array<[number, number]> = [];
      let prevX = xMin;
      let prevV = rhs(prevX, sVal);

      for (let i = 0; i <= N; i++) {
        const x = xMin + ((xMax - xMin) * i) / N;
        const v = rhs(x, sVal);
        if (i > 0 && prevV < 0 && v >= 0) {
          // Refine left root so nose closes cleanly on y = 0
          let lo = prevX;
          let hi = x;
          for (let k = 0; k < 14; k++) {
            const mid = 0.5 * (lo + hi);
            if (rhs(mid, sVal) < 0) lo = mid;
            else hi = mid;
          }
          const rx = mapX(hi);
          const ry = mapY(0);
          upper.push([rx, ry]);
          lower.push([rx, ry]);
        }
        if (v >= 0) {
          const y = Math.sqrt(v);
          if (y <= yMax) {
            upper.push([mapX(x), mapY(y)]);
            lower.push([mapX(x), mapY(-y)]);
          }
        }
        prevX = x;
        prevV = v;
      }

      ctx.save();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      if (dashed) ctx.setLineDash([4, 3]);
      for (const pts of [upper, lower]) {
        if (pts.length < 2) continue;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();
      }
      ctx.restore();
    };

    if (deformS < 0.92) {
      drawRealBranch(1, pal.subtlePoint, 1.15, true);
    }
    const isNodal = deformS <= 0.04;
    drawRealBranch(deformS, isNodal ? pal.oxblood : pal.inkPrimary, 2.0, false);

    // Highlight node pinch point at (0.15, 0)
    const nodeX = mapX(0.15);
    const nodeY = mapY(0);
    if (deformS < 0.45) {
      ctx.beginPath();
      ctx.arc(nodeX, nodeY, isNodal ? 4.5 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = isNodal ? pal.oxblood : pal.ochre;
      ctx.fill();
      ctx.strokeStyle = pal.paperBg;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.font = '11px "IBM Plex Mono", monospace';
      ctx.fillStyle = isNodal ? pal.oxblood : pal.ochre;
      ctx.textAlign = "left";
      ctx.fillText(isNodal ? "split node (S = 0)" : "pinch -> node", nodeX + 9, nodeY - 8);
    }

    // Top caption bar inside canvas
    ctx.font = '11px "IBM Plex Mono", monospace';
    ctx.fillStyle = pal.inkFaint;
    ctx.textAlign = "left";
    ctx.fillText(
      isNodal
        ? "S = 0.00 · nodal fiber E_0 (E_0^ns ≅ G_m)"
        : deformS >= 0.96
          ? "S = 1.00 · smooth input curve E_1"
          : `S = ${deformS.toFixed(2)} · deforming fiber E_S`,
      padL,
      16
    );
    ctx.textAlign = "right";
    ctx.fillStyle = pal.inkFaint;
    ctx.fillText("schematic over ℝ (not 𝔽_q interpolation)", cssW - padR, cssH - 8);

    ctx.restore();
  }, [deformS, themeRev]);

  const activePresets = horizonView === "far" ? FAR_PRESETS : DEPLOYED_PRESETS;
  const activePreset =
    activePresets.find((p) => p.bits === selectedBits) ??
    activePresets.reduce((best, p) =>
      Math.abs(p.bits - selectedBits) < Math.abs(best.bits - selectedBits) ? p : best
    );

  const farPaths = useMemo(
    () => ({
      rho: buildFarPolyline(rhoLog2),
      bare: buildFarPolyline(zhangBareLeadLog2),
      tight: buildFarPolyline(zhangTightenedLog2),
      strict: buildFarPolyline(zhangStrictLog2),
    }),
    []
  );

  const depPaths = useMemo(
    () => ({
      rho: buildDepPolyline(rhoLog2),
      bare: buildDepPolyline(zhangBareLeadLog2),
      tight: buildDepPolyline(zhangTightenedLog2),
    }),
    []
  );

  const selRho = rhoLog2(selectedBits);
  const selBare = zhangBareLeadLog2(selectedBits);
  const selTight = zhangTightenedLog2(selectedBits);
  const selStrict = zhangStrictLog2(selectedBits);
  const selNfs2 = pairingK2NfsLog2(selectedBits);
  const selShor = shorLogicalLog2(selectedBits);

  const handleEvaluateInterval = () => {
    if (searchComplete) return;
    setEvaluatedStep(true);
  };

  const handleKeepHalf = () => {
    if (searchComplete || !evaluatedStep) return;
    if (bsStep >= TOY_BINARY_SEARCH_TRACE.length - 1) {
      setSearchComplete(true);
      setSelectedD(TOY_SECRET_D);
      return;
    }
    setBsStep((s) => s + 1);
    setEvaluatedStep(false);
  };

  const handleResetSearch = () => {
    setBsStep(0);
    setEvaluatedStep(false);
    setSearchComplete(false);
    setSelectedD(12);
  };

  const handleSyncLoopClosure = () => {
    setBsStep(TOY_BINARY_SEARCH_TRACE.length - 1);
    setEvaluatedStep(true);
    setSearchComplete(true);
    setSelectedD(TOY_SECRET_D);
  };

  // Phasor SVG geometry (Spread 3)
  const unitR = 62;
  const unitCx = 94;
  const unitCy = 96;
  // Head-to-tail scaling
  const tailScale = 44;
  const tailOx = 110;
  const tailOy = 96;

  return (
    <section
      id={embedded ? "subexponential-math" : "subexponential"}
      className={cn(
        "space-y-10 scroll-mt-28 sm:scroll-mt-20",
        !embedded && "mx-auto w-full max-w-[920px] px-5 sm:px-8"
      )}
    >
      {/* Monograph Header: Claim + Review Status + Notation + Loop Architecture */}
      <header className="space-y-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink leading-tight">
              Inside the Dec 2026 subexponential algorithm
            </h2>
            <a
              href="https://github.com/kzoacn/math"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs text-oxblood hover:underline"
            >
              <span>Zhang, ec-dlog preprint</span>
              <ExternalLink className="h-3 w-3 shrink-0" />
            </a>
          </div>
          <p className="max-w-[70ch] text-sm leading-relaxed text-ink-body">
            In December 2026, Kaiyi Zhang posted a preprint (currently under independent
            mathematical review) proposing a deterministic subexponential algorithm for arbitrary
            elliptic curves with claimed leading time{" "}
            <code className="font-mono text-xs text-oxblood">
              L<Sub>q</Sub>[1/2, √12] = 2
              <Sup>
                (√12 + o(1))√(b log
                <sub className="text-[0.82em] leading-none relative top-[0.18em] align-baseline">
                  2
                </sub>{" "}
                b)
              </Sup>
            </code>{" "}
            bit operations (and constant <code className="font-mono text-xs text-ink">√6</code> on
            restricted families with short endomorphisms or subfields). Rather than searching for
            random walk collisions like Pollard’s{" "}
            <code className="font-mono text-xs text-ink">ρ</code>, it wraps an algebraic counting
            evaluator inside binary search to ask one exact question: does an interval contain the
            secret scalar?
          </p>
        </div>

        {/* Global Notation & Convention Bar (eliminating n/b, q/N, and W/sigma collisions) */}
        <div className="border-t border-t-ink/24 border-b border-b-ink/12 py-2.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-1.5 text-xs">
          <div className="font-mono text-[11px] text-ink-body">
            <span className="text-ink font-medium">q</span> = field size (prime{" "}
            <span className="text-ink">p</span> ≈ N on prime curves)
          </div>
          <div className="font-mono text-[11px] text-ink-body">
            <span className="text-ink font-medium">N</span> = ord(G) subgroup order
          </div>
          <div className="font-mono text-[11px] text-ink-body">
            <span className="text-ink font-medium">b</span> = ⌈log<Sub>2</Sub> N⌉ (≈ log
            <Sub>2</Sub> q by Hasse)
          </div>
          <div className="font-mono text-[11px] text-ink-body">
            <span className="text-ink font-medium">σ</span> = Gaussian width (distinct from net W
            <Sub>v</Sub>)
          </div>
        </div>

        {/* Visible Dependency Loop Schematic (answers how Spreads 1-4 connect) */}
        <div className="space-y-2">
          <svg
            viewBox="0 0 860 92"
            role="img"
            aria-label="Dependency loop: candidate interval enters the exact evaluator built in Spreads 2 through 4, returns count C(I), halves the interval, and loops back"
            className="w-full h-auto block"
          >
            <defs>
              <marker
                id="subexp-arrow"
                viewBox="0 0 8 8"
                refX="6.5"
                refY="4"
                markerWidth="6"
                markerHeight="6"
                orient="auto"
              >
                <path d="M 1 1 L 7 4 L 1 7 z" fill="var(--ink-muted)" />
              </marker>
              <marker
                id="subexp-arrow-ox"
                viewBox="0 0 8 8"
                refX="6.5"
                refY="4"
                markerWidth="6"
                markerHeight="6"
                orient="auto"
              >
                <path d="M 1 1 L 7 4 L 1 7 z" fill="var(--accent-oxblood)" />
              </marker>
            </defs>

            {/* Box 1: Candidate interval */}
            <rect
              x="4"
              y="10"
              width="166"
              height="44"
              fill="var(--bg-paper-lift)"
              stroke="var(--rule-strong)"
              strokeWidth="1"
            />
            <text
              x="87"
              y="28"
              textAnchor="middle"
              fontSize="12"
              fontFamily="Archivo, sans-serif"
              fontWeight="600"
              fill="var(--ink-primary)"
            >
              Candidate interval I
            </text>
            <text
              x="87"
              y="44"
              textAnchor="middle"
              fontSize="11"
              fontFamily="IBM Plex Mono, monospace"
              fill="var(--ink-muted)"
            >
              Spread 1 · radix B
            </text>

            <line
              x1="170"
              y1="32"
              x2="200"
              y2="32"
              stroke="var(--accent-oxblood)"
              strokeWidth="1.25"
              markerEnd="url(#subexp-arrow-ox)"
            />

            {/* Box 2: Exact interval evaluator (Spreads 2-4) */}
            <rect
              x="204"
              y="6"
              width="346"
              height="52"
              fill="var(--bg-paper-lift)"
              stroke="var(--accent-oxblood)"
              strokeWidth="1.25"
            />
            <text
              x="377"
              y="26"
              textAnchor="middle"
              fontSize="12"
              fontFamily="Archivo, sans-serif"
              fontWeight="600"
              fill="var(--accent-oxblood)"
            >
              Exact interval evaluator (Spreads 2–4)
            </text>
            <text
              x="377"
              y="44"
              textAnchor="middle"
              fontSize="11"
              fontFamily="IBM Plex Mono, monospace"
              fill="var(--ink-secondary)"
            >
              2. Net Ω &amp; E_S → 3. Tate sum → 4. Gram halve
            </text>

            <line
              x1="550"
              y1="32"
              x2="578"
              y2="32"
              stroke="var(--accent-oxblood)"
              strokeWidth="1.25"
              markerEnd="url(#subexp-arrow-ox)"
            />

            {/* Box 3: Exact count C(I) */}
            <rect
              x="582"
              y="10"
              width="112"
              height="44"
              fill="var(--bg-paper-lift)"
              stroke="var(--rule-strong)"
              strokeWidth="1"
            />
            <text
              x="638"
              y="28"
              textAnchor="middle"
              fontSize="12"
              fontFamily="Archivo, sans-serif"
              fontWeight="600"
              fill="var(--ink-primary)"
            >
              Count C(I)
            </text>
            <text
              x="638"
              y="44"
              textAnchor="middle"
              fontSize="11"
              fontFamily="IBM Plex Mono, monospace"
              fill="var(--ink-muted)"
            >
              0 or 1 hit
            </text>

            <line
              x1="694"
              y1="32"
              x2="720"
              y2="32"
              stroke="var(--ink-muted)"
              strokeWidth="1.25"
              markerEnd="url(#subexp-arrow)"
            />

            {/* Box 4: Halve I */}
            <rect
              x="724"
              y="10"
              width="132"
              height="44"
              fill="var(--bg-paper-lift)"
              stroke="var(--accent-moss)"
              strokeWidth="1.1"
            />
            <text
              x="790"
              y="28"
              textAnchor="middle"
              fontSize="12"
              fontFamily="Archivo, sans-serif"
              fontWeight="600"
              fill="var(--accent-moss)"
            >
              Retain half
            </text>
            <text
              x="790"
              y="44"
              textAnchor="middle"
              fontSize="11"
              fontFamily="IBM Plex Mono, monospace"
              fill="var(--ink-muted)"
            >
              ⌈log2 N⌉ rounds
            </text>

            {/* Return feedback arrow */}
            <path
              d="M 790 54 L 790 76 L 87 76 L 87 58"
              fill="none"
              stroke="var(--ink-muted)"
              strokeWidth="1"
              strokeDasharray="4 3"
              markerEnd="url(#subexp-arrow)"
            />
            <text
              x="436"
              y="88"
              textAnchor="middle"
              fontSize="11"
              fontFamily="IBM Plex Mono, monospace"
              fill="var(--ink-muted)"
            >
              repeat until |I| = 1 recovers exact scalar d
            </text>
          </svg>

          {/* Compact in-section stage jump bar */}
          <nav
            aria-label="Subexponential algorithm spreads"
            className="flex flex-nowrap items-center gap-x-4 overflow-x-auto max-w-full border-b border-ink/12 pb-2 text-xs text-ink-secondary [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <a href="#subexp-step-1" className="hover:text-oxblood whitespace-nowrap shrink-0">
              1. Counting loop
            </a>
            <a href="#subexp-step-2" className="hover:text-oxblood whitespace-nowrap shrink-0">
              2. Net &amp; nodal lift
            </a>
            <a href="#subexp-step-3" className="hover:text-oxblood whitespace-nowrap shrink-0">
              3. Tate phase sum
            </a>
            <a href="#subexp-step-4" className="hover:text-oxblood whitespace-nowrap shrink-0">
              4. Single-child halving
            </a>
            <a
              href="#subexp-context"
              className="text-oxblood hover:underline whitespace-nowrap shrink-0"
            >
              Context &amp; crossovers ↓
            </a>
          </nav>
        </div>

        {/* Slim Persistent Running Problem Bar (carries one concrete curve through all 4 spreads) */}
        <div className="border-l-2 border-ochre bg-paper-lift/65 px-3.5 py-2.5 flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1 text-xs">
          <div className="space-y-0.5">
            <span className="font-editorial italic text-xs text-ink mr-2">
              Running problem (small teaching parameters):
            </span>
            <span className="font-mono text-[11px] text-ink tabular">
              E/𝔽<Sub>17</Sub>: y<Sup>2</Sup> = x<Sup>3</Sup> + 2x + 2 · q = {TOY_Q}, N = {TOY_N},
              b = 5 · G = ({TOY_G[0]}, {TOY_G[1]}), Q = ({TOY_Q_PT[0]}, {TOY_Q_PT[1]})
            </span>
          </div>
          <div className="font-mono text-[11px] text-ink-muted tabular">
            Find d ∈ &#123;0, …, 18&#125; · radix B = 4, s = 3 · inspected candidate: d ={" "}
            {selectedD}
            {searchComplete ? " (solution: 13)" : ""}
          </div>
        </div>
      </header>

      {/* ========================================================================
          SPREAD 1: EXACT COUNTING LOOP & RADIX DIGIT CUBE
         ======================================================================== */}
      <article id="subexp-step-1" className="space-y-4 pt-2 border-t border-ink/18 scroll-mt-28 sm:scroll-mt-20">
        <div className="space-y-1.5">
          <h3 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink leading-tight">
            1. Turn discrete log into an exact interval count
          </h3>
          <p className="max-w-[70ch] text-sm leading-relaxed text-ink-body">
            Represent any candidate scalar{" "}
            <code className="font-mono text-xs text-ink">d ∈ [0, N)</code> uniquely in base{" "}
            <code className="font-mono text-xs text-ink">B</code> with{" "}
            <code className="font-mono text-xs text-ink">s</code> non-negative digits{" "}
            <code className="font-mono text-xs text-ink">
              0 ≤ x<Sub>j</Sub> &lt; B
            </code>{" "}
            (here teaching parameters{" "}
            <code className="font-mono text-xs text-ink">B = 4, s = 3</code> cover{" "}
            <code className="font-mono text-xs text-ink">
              d = x<Sub>0</Sub> + 4x<Sub>1</Sub> + 16x<Sub>2</Sub>
            </code>
            ; asymptotically{" "}
            <code className="font-mono text-xs text-ink">
              s ~ √(12 b / log<Sub>2</Sub> b)
            </code>{" "}
            minimizes total cost in Spread 4). Restricting the sum strictly to{" "}
            <code className="font-mono text-xs text-ink">d &lt; 19</code> excludes wraparound
            copies <code className="font-mono text-xs text-ink">d + 19</code> and{" "}
            <code className="font-mono text-xs text-ink">d + 38</code> that map to the same point{" "}
            <code className="font-mono text-xs text-ink">Q</code>.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: 4 slices (x_2 = 0..3) of 4x4 digit grids (64 cells total, 0..18 admissible) */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
              <span className="font-mono text-[11px] text-ink">
                d = x<Sub>0</Sub> + 4x<Sub>1</Sub> + 16x<Sub>2</Sub> (cols = x<Sub>0</Sub>, rows = x
                <Sub>1</Sub>)
              </span>
              <span className="font-mono text-[11px] text-ink-muted tabular">
                0..18 admissible · 19..63 excluded
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              {[0, 1, 2, 3].map((x2) => (
                <div key={x2} className="space-y-1">
                  <div className="flex items-baseline justify-between font-mono text-[11px] text-ink-muted">
                    <span>
                      x<Sub>2</Sub> = {x2}
                    </span>
                    <span className="tabular">
                      d ∈ [{x2 * 16}, {x2 * 16 + 15}]
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-[2px] border-t border-t-ink/24 border-b border-b-ink/12 py-1">
                    {[0, 1, 2, 3].map((x1) =>
                      [0, 1, 2, 3].map((x0) => {
                        const d = x0 + 4 * x1 + 16 * x2;
                        const cell = TOY_DIGIT_CUBE[d];
                        const inCurrent =
                          cell.admissible && d >= currentInterval[0] && d < currentInterval[1];
                        const inTested =
                          !searchComplete &&
                          cell.admissible &&
                          d >= activeBs.testedHalf[0] &&
                          d < activeBs.testedHalf[1];
                        const isFound = searchComplete && d === TOY_SECRET_D;
                        const isSelected = d === selectedD;
                        return (
                          <button
                            key={d}
                            type="button"
                            onClick={() => setSelectedD(d)}
                            aria-label={`Inspect scalar d = ${d}, digits (${x0}, ${x1}, ${x2})`}
                            className={cn(
                              "h-8 font-mono text-[11px] tabular transition-colors cursor-pointer flex items-center justify-center border",
                              !cell.admissible
                                ? "bg-linen/45 text-ink-muted/75 border-ink/18 line-through decoration-ink/35"
                                : isFound
                                  ? "bg-moss/20 text-moss border-moss font-semibold"
                                  : inTested && evaluatedStep
                                    ? "bg-oxblood/15 text-oxblood border-oxblood font-medium"
                                    : inTested
                                      ? "bg-paper-lift text-ink border-oxblood/50"
                                      : inCurrent
                                        ? "bg-paper-lift text-ink border-ink/18"
                                        : "bg-paper text-ink-muted border-ink/12",
                              isSelected && "ring-1 ring-ink ring-offset-1 ring-offset-paper"
                            )}
                          >
                            {d}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block w-2.5 h-2.5 border border-oxblood bg-oxblood/15" />
                tested interval
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block w-2.5 h-2.5 border border-ink/18 bg-paper-lift" />
                retained interval
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block w-2.5 h-2.5 border border-ink/18 bg-linen/45" />
                d ≥ 19 excluded (blocks wraparound copies)
              </span>
            </div>
          </div>

          {/* Right: Point Relation, Selected Candidate Inspector, and Interactive Binary Search */}
          <div className="lg:col-span-5 space-y-4">
            {/* Basis points & exact count vs. weighted Ω-indicator */}
            <div className="border-t border-t-ink/24 border-b border-b-ink/12 py-2.5 space-y-1.5 font-mono text-[11px] tabular">
              <div className="text-ink-muted">
                Basis: G=({TOY_G[0]},{TOY_G[1]}), [4]G=({TOY_G4[0]},{TOY_G4[1]}), [16]G=(
                {TOY_G16[0]},{TOY_G16[1]})
              </div>
              <div className="text-ink">
                R(x) = [x<Sub>0</Sub>]G + [x<Sub>1</Sub>]([4]G) + [x<Sub>2</Sub>]([16]G) − Q
              </div>
              <div className="text-oxblood">
                C(I) = ∑<Sub>d(x) ∈ I, d &lt; 19</Sub> 1<Sub>R(x) = 𝒪</Sub> ∈ &#123;0, 1&#125;
              </div>
              <div className="text-ink-body">
                Weighted test: Ω<Sub>I</Sub> = ∑<Sub>d(x) ∈ I, d &lt; 19</Sub> Ω(v(x)) mod 17 ⇒ Ω
                <Sub>I</Sub> ≠ 0 ⇔ C(I) = 1
              </div>
            </div>

            {/* Selected cell live evaluation */}
            <div className="border-l-2 border-ink/24 pl-3 space-y-1.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-editorial italic text-ink">
                  Inspected candidate: d = {selectedCell.d}
                </span>
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setSelectedD(12)}
                    className={cn(
                      "cursor-pointer hover:text-oxblood",
                      selectedD === 12 ? "text-oxblood underline font-medium" : "text-ink-muted"
                    )}
                  >
                    d = 12
                  </button>
                  <span className="text-ink-muted">·</span>
                  <button
                    type="button"
                    onClick={() => setSelectedD(32)}
                    className={cn(
                      "cursor-pointer hover:text-oxblood",
                      selectedD === 32 ? "text-oxblood underline font-medium" : "text-ink-muted"
                    )}
                  >
                    d = 32 (wrap)
                  </button>
                </div>
              </div>
              <div className="font-mono text-[11px] tabular space-y-0.5 text-ink-body">
                <div>
                  Digits (x<Sub>0</Sub>, x<Sub>1</Sub>, x<Sub>2</Sub>) = ({selectedCell.x0},{" "}
                  {selectedCell.x1}, {selectedCell.x2}) → d ={" "}
                  <span className="text-ink font-medium">{selectedCell.d}</span>{" "}
                  {!selectedCell.admissible && (
                    <span className="text-ochre">(excluded: d ≥ 19)</span>
                  )}
                </div>
                <div>
                  [{selectedCell.d}]G = {formatToyPoint(selectedCell.point)} · residual R(x) ={" "}
                  <span
                    className={cn(
                      "font-medium",
                      selectedCell.isHit && selectedCell.admissible
                        ? "text-moss"
                        : selectedCell.isHit
                          ? "text-ochre"
                          : "text-ink"
                    )}
                  >
                    {formatToyPoint(selectedCell.residual)}
                    {selectedCell.d === 12 ? " (= −G)" : ""}
                    {selectedCell.isHit && !selectedCell.admissible
                      ? " (wraparound hit, masked out)"
                      : selectedCell.isHit
                        ? " (exact hit)"
                        : ""}
                  </span>
                </div>
                <div>
                  Elliptic net W<Sub>v</Sub> ≡ {selectedCell.netW} (mod 17) · zero-inverter Ω(v) ≡{" "}
                  <span
                    className={cn(
                      "font-medium",
                      selectedCell.omegaVal !== 0 ? "text-moss" : "text-ink"
                    )}
                  >
                    {selectedCell.omegaVal}
                  </span>{" "}
                  (mod 17)
                </div>
              </div>
            </div>

            {/* Interactive binary search controller & trace table */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleEvaluateInterval}
                  disabled={searchComplete || evaluatedStep}
                  className={cn(
                    "px-2.5 py-1 text-xs border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-default",
                    !evaluatedStep && !searchComplete
                      ? "border-oxblood text-oxblood bg-oxblood/10 hover:bg-oxblood/15 font-medium"
                      : "border-ink/18 text-ink-muted"
                  )}
                >
                  Evaluate [{activeBs.testedHalf[0]}, {activeBs.testedHalf[1]})
                </button>
                <button
                  type="button"
                  onClick={handleKeepHalf}
                  disabled={searchComplete || !evaluatedStep}
                  className={cn(
                    "px-2.5 py-1 text-xs border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-default",
                    evaluatedStep && !searchComplete
                      ? "border-moss text-moss bg-moss/10 hover:bg-moss/15 font-medium"
                      : "border-ink/18 text-ink-muted"
                  )}
                >
                  Keep [{activeBs.retained[0]}, {activeBs.retained[1]})
                </button>
                <button
                  type="button"
                  onClick={handleSyncLoopClosure}
                  disabled={searchComplete}
                  className="px-2 py-1 text-xs border border-ink/18 text-ink-secondary hover:text-ink hover:border-ink/35 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-default"
                >
                  Run all 5
                </button>
                <button
                  type="button"
                  onClick={handleResetSearch}
                  aria-label="Reset binary search"
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs text-ink-muted hover:text-ink cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse font-mono text-[11px] tabular border-t border-t-ink/24 border-b border-b-ink/12">
                  <thead>
                    <tr className="border-b border-ink/12 text-ink-muted">
                      <th className="py-1.5 pr-2 font-medium">Current</th>
                      <th className="py-1.5 px-2 font-medium">Tested</th>
                      <th className="py-1.5 px-2 font-medium text-right">C(I)</th>
                      <th className="py-1.5 pl-2 font-medium">Retained</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink/12">
                    {TOY_BINARY_SEARCH_TRACE.map((row, idx) => {
                      const isDone = searchComplete || idx < bsStep;
                      const isActive = !searchComplete && idx === bsStep;
                      const isReached = isDone || isActive;
                      const showResult = isDone || (isActive && evaluatedStep);
                      return (
                        <tr
                          key={row.stepIndex}
                          className={cn(
                            isActive ? "bg-oxblood/5 text-ink" : isDone ? "text-ink-body" : "text-ink-muted"
                          )}
                        >
                          <td className="py-1 pr-2">
                            {isReached ? `[${row.current[0]}, ${row.current[1]})` : `round ${idx + 1}`}
                          </td>
                          <td className="py-1 px-2">
                            {isReached ? `[${row.testedHalf[0]}, ${row.testedHalf[1]})` : "next half"}
                          </td>
                          <td className="py-1 px-2 text-right font-medium">
                            {showResult ? (
                              <span className={row.count === 1 ? "text-moss" : "text-ink"}>
                                {row.count}
                              </span>
                            ) : (
                              "?"
                            )}
                          </td>
                          <td className="py-1 pl-2">
                            {showResult ? `[${row.retained[0]}, ${row.retained[1]})` : "pending"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <p className="text-[11px] leading-relaxed text-ink-muted">
                {searchComplete ? (
                  <span className="text-moss font-medium">
                    Binary search converged to [13, 14) ⇒ d = 13, verified [13](5, 1) = (16, 4) = Q.
                  </span>
                ) : (
                  <>
                    A reference enumerator supplies ground truth on this 19-point teaching curve;
                    Spreads 2–4 build the algebraic evaluator that computes{" "}
                    <code className="font-mono text-ink">C(I)</code> without inspecting candidates.
                  </>
                )}
              </p>
            </div>
          </div>
        </div>

        <p className="border-l-2 border-oxblood pl-3.5 text-sm text-ink">
          <span className="font-editorial italic">Bridge to Spread 2:</span> we need the exact sum{" "}
          <code className="font-mono text-xs">C(I)</code> over all{" "}
          <code className="font-mono text-xs">d(x) ∈ I</code> without checking candidates one by
          one.
        </p>
      </article>

      {/* ========================================================================
          SPREAD 2: ELLIPTIC-NET ZERO INVERTER & NODAL DEFORMATION OVER k[[S]]
         ======================================================================== */}
      <article id="subexp-step-2" className="space-y-5 pt-2 border-t border-ink/18 scroll-mt-28 sm:scroll-mt-20">
        <div className="space-y-1.5">
          <h3 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink leading-tight">
            2. Convert the zero test to an elliptic net and deform to a split node
          </h3>
          <p className="max-w-[70ch] text-sm leading-relaxed text-ink-body">
            Generic group walks treat points as black boxes. Zhang’s preprint leaves the generic
            model in two algebraic moves: first express{" "}
            <code className="font-mono text-xs text-ink">R(x) = 𝒪</code> as a polynomial spike{" "}
            <code className="font-mono text-xs text-ink">Ω(v(x))</code> built from Stange’s elliptic
            net, then deform the curve over formal power series{" "}
            <code className="font-mono text-xs text-ink">k[[S]]</code> to a split nodal cubic where
            the net factors into Tate theta exponentials.
          </p>
        </div>

        {/* Band 2A: Exact Zero-Inverter Omega(v) from nets.tex */}
        <div className="border-t border-t-ink/24 pt-3 space-y-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="font-editorial italic text-base text-ink">
              A. Original curve: turning W<Sub>v</Sub> = 0 into a nonzero hit indicator Ω(v)
            </h4>
            <span className="font-mono text-[11px] text-ink-muted">
              v(x) = (x<Sub>0</Sub>, x<Sub>1</Sub>, x<Sub>2</Sub>, −1) · P = (G, [4]G, [16]G, Q)
            </span>
          </div>

          <p className="text-sm leading-relaxed text-ink-body">
            Stange’s elliptic net{" "}
            <code className="font-mono text-xs text-ink">
              W<Sub>v</Sub>
            </code>{" "}
            (normalized by{" "}
            <code className="font-mono text-xs text-ink">
              W<Sub>0</Sub> = 0, W<Sub>e</Sub> = 1, W<Sub>2e</Sub> = 2y(G)
            </code>{" "}
            along unit vector{" "}
            <code className="font-mono text-xs text-ink">e = (1, 0, 0, 0)</code>) satisfies{" "}
            <code className="font-mono text-xs text-ink">
              W<Sub>v(x)</Sub> = 0 ⇔ R(x) = 𝒪
            </code>
            . To obtain a nonzero spike at hits without dividing by zero, Zhang forms the
            regularized quotient{" "}
            <code className="font-mono text-xs text-ink">
              C<Sub>m,v</Sub> = W<Sub>mv</Sub> / W<Sub>v</Sub>
            </code>{" "}
            for odd integers <code className="font-mono text-xs text-ink">m</code> with{" "}
            <code className="font-mono text-xs text-ink">gcd(m, p) = 1</code>, then telescopes along
            an odd-step chain{" "}
            <code className="font-mono text-xs text-ink">
              0 = c<Sub>0</Sub> &lt; c<Sub>1</Sub> &lt; … &lt; c<Sub>t</Sub> = N
            </code>{" "}
            (here <code className="font-mono text-xs text-ink">c = (0, 1, 4, 7, 12, 19)</code>,
            steps <code className="font-mono text-xs text-ink">m<Sub>j</Sub> ∈ &#123;1,3,3,5,7&#125;</code>
            ):
          </p>

          <div className="bg-paper-lift/65 border-l-2 border-oxblood pl-3 py-2 font-mono text-[11px] tabular space-y-1 overflow-x-auto">
            <div className="text-ink">
              X<Sub>v</Sub> = x(G)·W<Sub>v</Sub>
              <Sup>2</Sup> − W<Sub>v+e</Sub> W<Sub>v−e</Sub>{" "}
              <span className="text-ink-muted">
                ⇒ C<Sub>m,v</Sub> = m · X<Sub>v</Sub>
                <Sup>(m·m−1)/2</Sup> ≠ 0 when R(x) = 𝒪 (since gcd(m, p) = 1)
              </span>
            </div>
            <div className="text-oxblood">
              Ω(v) = ∑<Sub>j=0..t−1</Sub> C<Sub>m_j, v</Sub> · W<Sub>(c_{"{j+1}"}+c_j)v + 2e</Sub> · ∏
              <Sub>h ≠ j, j+1</Sub> W<Sub>c_h v + e</Sub>
              <Sup>2</Sup>{" "}
              <span className="text-ink-muted">(vanishes on all misses; = 4 mod 17 at hit)</span>
            </div>
          </div>

          {/* Exact live E/F_17 comparison table: miss vs hit (real computed values from subexpTrace.ts) */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse font-mono text-[11px] tabular border-t border-ink/12 border-b border-ink/12">
              <thead>
                <tr className="border-b border-ink/12 text-ink-muted">
                  <th className="py-1.5 pr-3 font-medium">Case on E/𝔽<Sub>17</Sub></th>
                  <th className="py-1.5 px-3 font-medium">Index v(x)</th>
                  <th className="py-1.5 px-3 font-medium">Residual R(x)</th>
                  <th className="py-1.5 px-3 font-medium text-right">Net W<Sub>v</Sub> mod 17</th>
                  <th className="py-1.5 pl-3 font-medium text-right">Zero-inverter Ω(v) mod 17</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/12">
                <tr>
                  <td className="py-1.5 pr-3 text-ink">
                    Selected d = {selectedCell.d}
                    {selectedCell.d === 12 ? " (miss)" : ""}
                  </td>
                  <td className="py-1.5 px-3 text-ink-body">
                    ({selectedCell.x0}, {selectedCell.x1}, {selectedCell.x2}, −1)
                  </td>
                  <td className="py-1.5 px-3 text-ink-body">{formatToyPoint(selectedCell.residual)}</td>
                  <td className="py-1.5 px-3 text-right text-ink">{selectedCell.netW}</td>
                  <td
                    className={cn(
                      "py-1.5 pl-3 text-right font-semibold",
                      selectedCell.omegaVal !== 0 ? "text-moss" : "text-ink"
                    )}
                  >
                    {selectedCell.omegaVal}
                  </td>
                </tr>
                <tr className="bg-paper-lift/60">
                  <td className="py-1.5 pr-3 text-ink-body">
                    Any miss (18 of 19 admissible cells)
                  </td>
                  <td className="py-1.5 px-3 text-ink-muted">R(x) ≠ 𝒪</td>
                  <td className="py-1.5 px-3 text-ink-muted">affine point</td>
                  <td className="py-1.5 px-3 text-right text-ink-muted">nonzero</td>
                  <td className="py-1.5 pl-3 text-right text-ink">0 (cancels exactly)</td>
                </tr>
                <tr className="bg-moss/5">
                  <td className="py-1.5 pr-3 text-moss font-medium">
                    Unique hit (where [d]G = Q)
                  </td>
                  <td className="py-1.5 px-3 text-moss">R(x) = 𝒪</td>
                  <td className="py-1.5 px-3 text-moss">𝒪</td>
                  <td className="py-1.5 px-3 text-right text-moss">0</td>
                  <td className="py-1.5 pl-3 text-right text-moss font-semibold">
                    4 ≠ 0 (survives sum)
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Band 2B: Smooth-to-Nodal Family E_S over k[[S]] + Illustrative F_17 Nodal Multiplication */}
        <div className="border-t border-ink/12 pt-4 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 space-y-2.5">
            <h4 className="font-editorial italic text-base text-ink">
              B. Formal deformation E<Sub>S</Sub> over k[[S]]
            </h4>
            <div className="border-t border-b border-ink/12 py-1.5 bg-paper-lift">
              <canvas
                ref={nodalCanvasRef}
                width={420}
                height={220}
                aria-label="Interactive real-plane illustration of a smooth cubic curve pinching into a nodal cubic as parameter S moves from 1 to 0"
                className="w-full h-auto block"
              />
            </div>
            <div className="flex items-center gap-3 text-xs">
              <label
                htmlFor="deform-s-slider"
                className="font-mono text-[11px] text-ink shrink-0 tabular"
              >
                S = {deformS.toFixed(2)}
              </label>
              <input
                id="deform-s-slider"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={deformS}
                onChange={(e) => setDeformS(Number(e.target.value))}
                className="flex-1 accent-oxblood cursor-pointer"
              />
              <button
                type="button"
                onClick={() => setDeformS(deformS <= 0.05 ? 1 : 0)}
                className="font-mono text-[11px] text-oxblood hover:underline cursor-pointer shrink-0"
              >
                {deformS <= 0.05 ? "Set S = 1" : "Snap S = 0"}
              </button>
            </div>
            <div className="font-mono text-[11px] leading-relaxed text-ink-body bg-paper-lift/60 border-l-2 border-ochre pl-3 py-1.5 space-y-1">
              <div className="text-ink font-medium">
                Algorithm family (tate.tex Eq. 14, unimodular Jacobian at S = 0):
              </div>
              <div>
                a<Sub>1</Sub>(S) = 1 + (a<Sub>1</Sub> − 1)S, a<Sub>i</Sub>(S) = a<Sub>i</Sub>S, a
                <Sub>6</Sub>(S) = S + (a<Sub>6</Sub> − 1)S<Sup>2</Sup>, x<Sub>j</Sub>(S) = ξ
                <Sub>j</Sub> + (x<Sub>j</Sub> − ξ<Sub>j</Sub>)S
              </div>
              <div className="text-ink-muted">
                Unimodular coordinate change gives unique Tate series t(S) = −S + O(S<Sup>2</Sup>)
                and branches Y<Sub>j</Sub>
                <Sup>±</Sup>(S) ∈ k[[S]] from nodal E<Sub>0</Sub>: y<Sup>2</Sup> + xy = x<Sup>3</Sup>{" "}
                (S = 0) to input E (S = 1).
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-3">
            <h4 className="font-editorial italic text-base text-ink">
              Illustration: F<Sub>17</Sub> nodal family &amp; boundary honesty
            </h4>
            <p className="text-xs leading-relaxed text-ink-body">
              To see “multiplicative smooth locus” concretely on our running curve (an illustrative
              family, distinct from Zhang’s general-characteristic family above), consider{" "}
              <code className="font-mono text-[11px] text-ink">
                E<Sub>S</Sub>: y<Sup>2</Sup> = x<Sup>3</Sup> + (7 − 5S)x + (3 − S)
              </code>{" "}
              over{" "}
              <code className="font-mono text-[11px] text-ink">
                𝔽<Sub>17</Sub>
              </code>
              . At <code className="font-mono text-[11px] text-ink">S = 1</code> it is our running
              curve; at <code className="font-mono text-[11px] text-oxblood">S = 0</code> it factors
              as{" "}
              <code className="font-mono text-[11px] text-ink">
                (x − 3)<Sup>2</Sup>(x + 6)
              </code>{" "}
              with a split node at <code className="font-mono text-[11px] text-ink">(3, 0)</code>{" "}
              and isomorphism{" "}
              <code className="font-mono text-[11px] text-ink">
                t = y/(x − 3), u = (t − 3)/(t + 3) ∈ 𝔽<Sub>17</Sub>
                <Sup>*</Sup>
              </code>
              :
            </p>

            <table className="w-full text-left border-collapse font-mono text-[11px] tabular border-t border-ink/12 border-b border-ink/12">
              <thead>
                <tr className="border-b border-ink/12 text-ink-muted">
                  <th className="py-1 pr-2 font-medium">Nodal point</th>
                  <th className="py-1 px-2 font-medium text-right">Slope t</th>
                  <th className="py-1 pl-2 font-medium text-right">Coord u mod 17</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/12">
                {NODAL_TEACHING_EXAMPLES.map((ex) => (
                  <tr key={ex.label}>
                    <td className="py-1 pr-2 text-ink">
                      {ex.label} = ({ex.pt[0]}, {ex.pt[1]})
                    </td>
                    <td className="py-1 px-2 text-right text-ink-body">{ex.t}</td>
                    <td className="py-1 pl-2 text-right text-oxblood font-medium">{ex.u}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="font-mono text-[11px] text-moss tabular">
              T + T = 2T ↔ 8 · 8 ≡ 13 (mod 17) · T + 2T = 3T ↔ 8 · 13 ≡ 2 (mod 17)
            </div>

            <div className="border-l-2 border-ink/24 pl-3 text-xs leading-relaxed text-ink-body">
              <span className="font-medium text-ink">Why this is not a group transfer:</span>{" "}
              <code className="font-mono text-[11px] text-ink">
                |E<Sub>1</Sub>(𝔽<Sub>17</Sub>)| = 19
              </code>{" "}
              while{" "}
              <code className="font-mono text-[11px] text-ink">
                |E<Sub>0</Sub>
                <Sup>ns</Sup>(𝔽<Sub>17</Sub>)| = 16
              </code>
              , so no injective homomorphism maps{" "}
              <code className="font-mono text-[11px] text-ink">ℤ/19ℤ</code> into{" "}
              <code className="font-mono text-[11px] text-ink">ℤ/16ℤ</code>. Instead, Zhang carries
              the <span className="italic">net polynomial</span>{" "}
              <code className="font-mono text-[11px] text-ink">Ω(v)</code> through{" "}
              <code className="font-mono text-[11px] text-ink">k[[S]]</code> and recovers its value
              at <code className="font-mono text-[11px] text-ink">S = 1</code> by degree-bounded
              polynomial reconstruction.
            </div>
          </div>
        </div>

        {/* Band 2C: Clearing Denominators & Recovering S = 1 Before Dividing */}
        <div className="border-t border-ink/12 pt-3.5 space-y-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="font-editorial italic text-base text-ink">
              C. Clearing denominators and evaluating at S = 1 before dividing
            </h4>
            <div className="flex items-center gap-2 text-[11px] font-mono">
              {(
                [
                  [0, "1. Samples"],
                  [1, "2. Coefficients"],
                  [2, "3. Eval S = 1"],
                ] as const
              ).map(([idx, lbl]) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setInterpStage(idx)}
                  className={cn(
                    "px-2 py-0.5 border cursor-pointer transition-colors",
                    interpStage === idx
                      ? "border-oxblood text-oxblood bg-oxblood/10 font-medium"
                      : "border-ink/18 text-ink-muted hover:text-ink"
                  )}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <p className="text-xs leading-relaxed text-ink-body">
            <span className="font-medium text-ink">Algorithm contract:</span> choosing nodal
            coordinates <code className="font-mono text-[11px] text-ink">u<Sub>j</Sub> ≠ ±1</code>{" "}
            ensures the base net denominator <code className="font-mono text-[11px] text-ink">D(S)</code>{" "}
            satisfies <code className="font-mono text-[11px] text-ink">D(0)D(1) ≠ 0</code>.
            Multiplying the interval sum by{" "}
            <code className="font-mono text-[11px] text-ink">
              D(S)<Sup>e0</Sup>
            </code>{" "}
            and reducing ordinate products in the free basis produces a polynomial{" "}
            <code className="font-mono text-[11px] text-ink">G(S) ∈ k[S]</code> of proved degree{" "}
            <code className="font-mono text-[11px] text-ink">
              deg G ≤ K = O(B<Sup>2</Sup> · poly(b))
            </code>
            . Computing{" "}
            <code className="font-mono text-[11px] text-ink">
              G(S) mod S<Sup>K+1</Sup>
            </code>{" "}
            from the <code className="font-mono text-[11px] text-ink">2<Sup>s</Sup></code> nodal
            branches recovers every coefficient of{" "}
            <code className="font-mono text-[11px] text-ink">G(S)</code>, so evaluating{" "}
            <code className="font-mono text-[11px] text-oxblood">
              G(1) / D(1)<Sup>e0</Sup>
            </code>{" "}
            at <code className="font-mono text-[11px] text-ink">S = 1</code> avoids dividing before
            specialization.
          </p>

          <div className="bg-paper-lift/65 border-t border-b border-ink/12 px-3 py-2 font-mono text-[11px] tabular flex flex-wrap items-center justify-between gap-2">
            <span className="text-ink-muted">
              Illustration (polynomial evaluation over 𝔽<Sub>17</Sub>, deg ≤ 2):
            </span>
            {interpStage === 0 ? (
              <span className="text-ink">
                Samples:{" "}
                {INTERP_TEACHING.samples.map((p, i) => (
                  <span key={p.s}>
                    {i > 0 ? ", " : ""}f({p.s}) = {p.val}
                  </span>
                ))}{" "}
                (mod 17)
              </span>
            ) : interpStage === 1 ? (
              <span className="text-ochre">
                Unique degree-2 recovery: f(S) = 2 + 3S + 1·S<Sup>2</Sup> (mod 17)
              </span>
            ) : (
              <span className="text-moss font-medium">
                Evaluate at S = 1 before dividing: f(1) = 2 + 3 + 1 ≡ {INTERP_TEACHING.targetVal}{" "}
                (mod 17)
              </span>
            )}
          </div>
        </div>

        <p className="border-l-2 border-oxblood pl-3.5 text-sm text-ink">
          <span className="font-editorial italic">Bridge to Spread 3:</span> at the nodal fiber{" "}
          <code className="font-mono text-xs">S = 0</code>, the elliptic net{" "}
          <code className="font-mono text-xs">
            W<Sub>v</Sub>
          </code>{" "}
          factors into a Tate theta product{" "}
          <code className="font-mono text-xs">
            G<Sub>v</Sub>
            <Sup>*</Sup>
          </code>{" "}
          whose exponents are purely quadratic in <code className="font-mono text-xs">v</code>.
          Next, we turn that product into a complex quadratic exponential sum.
        </p>
      </article>

      {/* ========================================================================
          SPREAD 3: TATE NET G*_v -> QUADRATIC EXPONENTIAL SUMS & CRT
         ======================================================================== */}
      <article id="subexp-step-3" className="space-y-5 pt-2 border-t border-ink/18 scroll-mt-28 sm:scroll-mt-20">
        <div className="space-y-2">
          <h3 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink leading-tight">
            3. Factor the nodal net into quadratic phase sums modulo auxiliary primes
          </h3>
          <p className="max-w-[70ch] text-sm leading-relaxed text-ink-body">
            At <code className="font-mono text-xs text-ink">S = 0</code> (with{" "}
            <code className="font-mono text-xs text-ink">
              t(S) = −S + O(S<Sup>2</Sup>)
            </code>
            ), the elliptic net factors into a unit Tate product{" "}
            <code className="font-mono text-xs text-oxblood">
              G<Sub>v</Sub>
              <Sup>*</Sup>
            </code>{" "}
            times a theta series whose truncation{" "}
            <code className="font-mono text-xs text-ink">
              mod S<Sup>K+1</Sup>
            </code>{" "}
            takes only{" "}
            <code className="font-mono text-xs text-ink">|l| = O(√K)</code> terms:
          </p>
          <div className="bg-paper-lift/65 border-l-2 border-oxblood pl-3 py-2 font-mono text-[11px] tabular space-y-1 overflow-x-auto">
            <div className="text-ink">
              W<Sub>v</Sub> = (γΛ)<Sup>Dv−1</Sup> (∏ U<Sub>j</Sub>
              <Sup>T(vj)</Sup>) (G<Sub>v</Sub>
              <Sup>*</Sup>)<Sup>−1</Sup> Θ(Z<Sub>v</Sub>
              <Sup>*</Sup>, t),{" "}
              <span className="text-ink-muted">
                where Θ(Z<Sub>v</Sub>
                <Sup>*</Sup>, t) = ∑<Sub>|l| ≤ O(√K)</Sub> (−1)<Sup>l</Sup> t<Sup>T(l)</Sup> (∏ U
                <Sub>j</Sub>
                <Sup>v_j</Sup>)<Sup>l</Sup>
              </span>
            </div>
            <div className="text-oxblood">
              G<Sub>v</Sub>
              <Sup>*</Sup> = ∏ Θ(U<Sub>j</Sub>, t)<Sup>Aj(v)</Sup> · ∏<Sub>i&lt;j</Sub> Θ(U
              <Sub>i</Sub>U<Sub>j</Sub>, t)<Sup>v_i v_j</Sup>,{" "}
              <span className="text-ink-muted">
                A<Sub>j</Sub>(v) = 2v<Sub>j</Sub>
                <Sup>2</Sup> − v<Sub>j</Sub> ∑ v<Sub>i</Sub> (all exponents quadratic in v; unit
                inverse mod S<Sup>K+1</Sup> stays multiplicative)
              </span>
            </div>
          </div>
        </div>

        {/* Explicit Arithmetic Domain Chain */}
        <div className="border-t border-t-ink/24 border-b border-b-ink/12 py-2.5 overflow-x-auto">
          <div className="flex items-center gap-2 font-mono text-[11px] whitespace-nowrap">
            <span className="px-2 py-0.5 bg-paper-lift border border-ink/18 text-ink">
              𝔽<Sub>17</Sub>: 1 − u<Sub>i</Sub>u<Sub>j</Sub>
            </span>
            <span className="text-ink-muted">→ lift →</span>
            <span className="px-2 py-0.5 bg-paper-lift border border-ink/18 text-ink">
              ℤ: α<Sub>ij</Sub>
            </span>
            <span className="text-ink-muted">→ mod ℓ={AUX_ELL} →</span>
            <span className="px-2 py-0.5 bg-paper-lift border border-ochre/60 text-ochre">
              𝔽<Sub>{AUX_ELL}</Sub>
              <Sup>*</Sup>
            </span>
            <span className="text-ink-muted">→ log<Sub>{AUX_GEN}</Sub> →</span>
            <span className="px-2 py-0.5 bg-paper-lift border border-oxblood/60 text-oxblood">
              ℤ/{AUX_L}ℤ: M<Sub>ij</Sub>
            </span>
            <span className="text-ink-muted">→ DFT e(h·Φ(z)) →</span>
            <span className="px-2 py-0.5 bg-paper-lift border border-moss/60 text-moss">
              ℂ: Gaussian phase sum
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Illustrative 3x3 Nodal Lift & Integer Log Matrix M_ij mod 28 */}
          <div className="lg:col-span-5 space-y-3">
            <div className="text-xs text-ink-body leading-relaxed">
              <span className="font-editorial italic text-ink">
                Illustration (teaching phase matrix, not the full S<Sup>K+1</Sup> expansion):
              </span>{" "}
              from our <code className="font-mono text-[11px] text-ink">𝔽<Sub>17</Sub></code> nodal
              coordinates{" "}
              <code className="font-mono text-[11px] text-ink">
                u = ({NODAL_U.join(", ")})
              </code>
              , reducing lifts{" "}
              <code className="font-mono text-[11px] text-ink">
                α<Sub>ij</Sub> = lift(1 − u<Sub>i</Sub>u<Sub>j</Sub> mod 17)
              </code>{" "}
              modulo <code className="font-mono text-[11px] text-ink">ℓ = {AUX_ELL}</code> (
              <code className="font-mono text-[11px] text-ink">g = {AUX_GEN}, L = {AUX_L}</code>)
              converts multiplicative powers into integer log matrix{" "}
              <code className="font-mono text-[11px] text-oxblood">
                M<Sub>ij</Sub> = log<Sub>2</Sub>(α<Sub>ij</Sub>) mod 28
              </code>{" "}
              (normalized phase{" "}
              <code className="font-mono text-[11px] text-ink">C = M / 28</code>):
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* Matrix 1: alpha_ij */}
              <div className="space-y-1">
                <div className="font-mono text-[11px] text-ink-muted">
                  Lifts α<Sub>ij</Sub> ∈ ℤ
                </div>
                <div className="grid grid-cols-3 gap-[2px] border-t border-b border-ink/18 py-1">
                  {EXACT_NODAL_PHASE.lifts.flatMap((row, i) =>
                    row.map((val, j) => {
                      const active = selectedMatrixCell[0] === i && selectedMatrixCell[1] === j;
                      return (
                        <button
                          key={`l-${i}-${j}`}
                          type="button"
                          onClick={() => setSelectedMatrixCell([i, j])}
                          className={cn(
                            "h-7 font-mono text-[11px] tabular border cursor-pointer",
                            active
                              ? "border-ochre bg-ochre/15 text-ink font-semibold"
                              : "border-ink/12 bg-paper-lift text-ink-body hover:border-ink/35"
                          )}
                        >
                          {val}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Matrix 2: M_ij mod 28 */}
              <div className="space-y-1">
                <div className="font-mono text-[11px] text-oxblood">
                  Log matrix M<Sub>ij</Sub> mod {AUX_L}
                </div>
                <div className="grid grid-cols-3 gap-[2px] border-t border-b border-oxblood/45 py-1">
                  {EXACT_NODAL_PHASE.CmodL.flatMap((row, i) =>
                    row.map((val, j) => {
                      const active = selectedMatrixCell[0] === i && selectedMatrixCell[1] === j;
                      return (
                        <button
                          key={`c-${i}-${j}`}
                          type="button"
                          onClick={() => setSelectedMatrixCell([i, j])}
                          className={cn(
                            "h-7 font-mono text-[11px] tabular border cursor-pointer",
                            active
                              ? "border-oxblood bg-oxblood/15 text-oxblood font-semibold"
                              : "border-ink/12 bg-paper-lift text-ink hover:border-ink/35"
                          )}
                        >
                          {val}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            <div className="border-l-2 border-ochre pl-3 font-mono text-[11px] tabular text-ink-body space-y-0.5">
              <div className="text-ink">
                Entry ({selectedMatrixCell[0]}, {selectedMatrixCell[1]}): 1 − {NODAL_U[selectedMatrixCell[0]]}·
                {NODAL_U[selectedMatrixCell[1]]} ≡{" "}
                {EXACT_NODAL_PHASE.lifts[selectedMatrixCell[0]][selectedMatrixCell[1]]} (mod 17)
              </div>
              <div className="text-oxblood">
                2<Sup>{EXACT_NODAL_PHASE.CmodL[selectedMatrixCell[0]][selectedMatrixCell[1]]}</Sup> ≡{" "}
                {EXACT_NODAL_PHASE.lifts[selectedMatrixCell[0]][selectedMatrixCell[1]]} (mod {AUX_ELL})
                ⇒ M<Sub>
                  {selectedMatrixCell[0]}
                  {selectedMatrixCell[1]}
                </Sub>{" "}
                = {EXACT_NODAL_PHASE.CmodL[selectedMatrixCell[0]][selectedMatrixCell[1]]}
              </div>
            </div>

            <p className="text-xs leading-relaxed text-ink-muted">
              <span className="font-medium text-ink">Lattice rank r = O(s):</span> enforcing the
              digit box <code className="font-mono text-[11px] text-ink">d(x) ∈ I</code> and
              modular constraints expands dimension from{" "}
              <code className="font-mono text-[11px] text-ink">s</code> digits to{" "}
              <code className="font-mono text-[11px] text-ink">r = O(s)</code> (with{" "}
              <code className="font-mono text-[11px] text-ink">r = s = 3</code> in our unconstrained
              teaching demo), weighting each frequency{" "}
              <code className="font-mono text-[11px] text-ink">h</code> by{" "}
              <code className="font-mono text-[11px] text-ink">
                exp(−π‖z‖<Sup>2</Sup> / σ<Sup>2</Sup>) e(h · z<Sup>⊤</Sup>Cz)
              </code>
              .
            </p>
          </div>

          {/* Right: Live Unit-Circle Phasors & Head-to-Tail Complex Partial Sum SVG */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[11px] text-ink-muted">Freq h:</span>
                {[1, 2, 5, 7].map((hVal) => (
                  <button
                    key={hVal}
                    type="button"
                    onClick={() => setPhasorFreqH(hVal)}
                    className={cn(
                      "px-2 py-0.5 font-mono text-[11px] border cursor-pointer",
                      phasorFreqH === hVal
                        ? "border-oxblood text-oxblood bg-oxblood/10 font-medium"
                        : "border-ink/18 text-ink-muted hover:text-ink"
                    )}
                  >
                    h = {hVal}
                  </button>
                ))}
              </div>
              <select
                aria-label="Choose digit slice"
                value={phasorSliceIdx}
                onChange={(e) => setPhasorSliceIdx(Number(e.target.value))}
                className="font-mono text-[11px] bg-paper-lift border border-ink/18 px-2 py-0.5 text-ink cursor-pointer"
              >
                {SLICE_OPTIONS.map((opt, idx) => (
                  <option key={opt.id} value={idx}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="border-t border-t-ink/24 border-b border-b-ink/12 bg-paper-lift/65 py-2.5 px-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                {/* Panel A: Unit-circle phasors */}
                <div>
                  <div className="font-mono text-[11px] text-ink-muted px-1 mb-1">
                    Gaussian-weighted phasors (z = −4..4, σ = {phasorData.sigma})
                  </div>
                  <svg
                    viewBox="0 0 216 196"
                    role="img"
                    aria-label="Unit circle displaying Gaussian-weighted complex phasor arrows for z from minus 4 to 4"
                    className="w-full max-w-[236px] mx-auto h-auto block"
                  >
                    <circle
                      cx={unitCx}
                      cy={unitCy}
                      r={unitR}
                      fill="none"
                      stroke="var(--rule-strong)"
                      strokeWidth="1"
                      strokeDasharray="3 3"
                    />
                    <line
                      x1={unitCx - unitR - 14}
                      y1={unitCy}
                      x2={unitCx + unitR + 24}
                      y2={unitCy}
                      stroke="var(--rule-hairline)"
                      strokeWidth="1"
                    />
                    <line
                      x1={unitCx}
                      y1={unitCy - unitR - 14}
                      x2={unitCx}
                      y2={unitCy + unitR + 14}
                      stroke="var(--rule-hairline)"
                      strokeWidth="1"
                    />
                    <text
                      x={unitCx + unitR + 26}
                      y={unitCy + 4}
                      fontSize="11"
                      fontFamily="IBM Plex Mono, monospace"
                      fill="var(--ink-muted)"
                    >
                      Re
                    </text>
                    <text
                      x={unitCx + 6}
                      y={unitCy - unitR - 6}
                      fontSize="11"
                      fontFamily="IBM Plex Mono, monospace"
                      fill="var(--ink-muted)"
                    >
                      Im
                    </text>

                    {phasorData.terms.map((t) => {
                      const x2 = unitCx + t.re * unitR;
                      const y2 = unitCy - t.im * unitR;
                      const isCenter = t.z === 0 || t.z === 1;
                      const stroke =
                        t.z === 0
                          ? "var(--accent-oxblood)"
                          : t.z === 1
                            ? "var(--accent-moss)"
                            : "var(--accent-ochre)";
                      // Place z=0 above axis, z=1 cleanly below when near +Re, z=-1 offset cleanly
                      const lx =
                        t.z === 0
                          ? x2 - 4
                          : t.z === 1 && Math.abs(t.im) < 0.25 && t.re > 0
                            ? x2 - 10
                            : x2 + (t.re >= 0 ? 6 : -26);
                      const ly =
                        t.z === 0
                          ? y2 - 8
                          : t.z === 1 && Math.abs(t.im) < 0.25 && t.re > 0
                            ? y2 + 15
                            : y2 + (t.im >= 0 ? -6 : 13);
                      return (
                        <g key={t.z}>
                          <line
                            x1={unitCx}
                            y1={unitCy}
                            x2={x2}
                            y2={y2}
                            stroke={stroke}
                            strokeWidth={isCenter ? "2" : "1.25"}
                            opacity={Math.max(0.35, t.weight)}
                          />
                          <circle
                            cx={x2}
                            cy={y2}
                            r={isCenter ? "3" : "2"}
                            fill={stroke}
                            opacity={Math.max(0.45, t.weight)}
                          />
                          {Math.abs(t.z) <= 1 && (
                            <text
                              x={lx}
                              y={ly}
                              fontSize="11"
                              fontFamily="IBM Plex Mono, monospace"
                              fill={stroke}
                              fontWeight="600"
                              paintOrder="stroke"
                              stroke="var(--bg-paper-lift)"
                              strokeWidth="3"
                            >
                              z={t.z}
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {/* Panel B: Head-to-tail complex partial sum */}
                <div>
                  <div className="font-mono text-[11px] text-ink-muted px-1 mb-1">
                    Head-to-tail sum S<Sub>h</Sub> (angle + cancellation)
                  </div>
                  <svg
                    viewBox="0 0 220 192"
                    role="img"
                    aria-label="Head-to-tail vector addition of the complex phasors showing exact cancellation and final sum"
                    className="w-full max-w-[240px] mx-auto h-auto block"
                  >
                    <line
                      x1="10"
                      y1={tailOy}
                      x2="210"
                      y2={tailOy}
                      stroke="var(--rule-hairline)"
                      strokeWidth="1"
                    />
                    <line
                      x1={tailOx}
                      y1="14"
                      x2={tailOx}
                      y2="178"
                      stroke="var(--rule-hairline)"
                      strokeWidth="1"
                    />
                    <circle cx={tailOx} cy={tailOy} r="2.5" fill="var(--ink-muted)" />

                    {(() => {
                      let prevRe = 0;
                      let prevIm = 0;
                      const maxExtent = Math.max(
                        1.4,
                        ...phasorData.terms.map((t) => Math.max(Math.abs(t.cumRe), Math.abs(t.cumIm)))
                      );
                      const sc = Math.min(tailScale, 74 / maxExtent);
                      return (
                        <>
                          {phasorData.terms.map((t) => {
                            const x1 = tailOx + prevRe * sc;
                            const y1 = tailOy - prevIm * sc;
                            const x2 = tailOx + t.cumRe * sc;
                            const y2 = tailOy - t.cumIm * sc;
                            prevRe = t.cumRe;
                            prevIm = t.cumIm;
                            return (
                              <line
                                key={t.z}
                                x1={x1}
                                y1={y1}
                                x2={x2}
                                y2={y2}
                                stroke="var(--accent-ochre)"
                                strokeWidth="1.6"
                              />
                            );
                          })}
                          {/* Resultant vector from origin to final sum */}
                          <line
                            x1={tailOx}
                            y1={tailOy}
                            x2={tailOx + phasorData.totalRe * sc}
                            y2={tailOy - phasorData.totalIm * sc}
                            stroke="var(--accent-oxblood)"
                            strokeWidth="2.2"
                          />
                          <circle
                            cx={tailOx + phasorData.totalRe * sc}
                            cy={tailOy - phasorData.totalIm * sc}
                            r="3.5"
                            fill="var(--accent-oxblood)"
                          />
                        </>
                      );
                    })()}
                    <text
                      x="12"
                      y="174"
                      fontSize="11"
                      fontFamily="IBM Plex Mono, monospace"
                      fill="var(--accent-oxblood)"
                    >
                      S = {formatComplex(phasorData.totalRe, phasorData.totalIm, 2)} (|S| ={" "}
                      {phasorData.totalMag.toFixed(2)})
                    </text>
                  </svg>
                </div>
              </div>

              <div className="mt-2 pt-2 border-t border-ink/12 font-mono text-[11px] tabular flex flex-wrap items-center justify-between gap-2 px-1 text-ink-body">
                <span>
                  Phase slice: h·({phasorData.cQuad}z<Sup>2</Sup> + {phasorData.cLin}z) mod{" "}
                  {phasorData.L}
                </span>
                <span className="text-ink-muted">
                  Truncated tail |z| &gt; 4 has Gaussian weight &lt; 10<Sup>−3.8</Sup>
                </span>
              </div>
            </div>

            {/* CRT exactness & reconstruction strip */}
            <div className="border-l-2 border-moss pl-3 text-xs leading-relaxed text-ink-body space-y-1">
              <div>
                <span className="font-medium text-ink">
                  Fourier recombination &amp; CRT exactness:
                </span>{" "}
                an individual complex sum{" "}
                <code className="font-mono text-[11px] text-ink">S<Sub>h</Sub></code> is not an
                integer; the finite inverse-DFT recombination over frequencies{" "}
                <code className="font-mono text-[11px] text-ink">h</code> reconstructs the exact
                integer residue{" "}
                <code className="font-mono text-[11px] text-ink">Z mod ℓ</code> of the lifted
                interval sum{" "}
                <code className="font-mono text-[11px] text-ink">
                  Z = ∑<Sub>d(x) ∈ I</Sub> Ω<Sub>lift</Sub>(v(x)) ∈ ℤ
                </code>{" "}
                (bounded by an explicit <code className="font-mono text-[11px] text-ink">M ≥ |Z|</code>).
                Controlling each sum so total recombined error stays{" "}
                <code className="font-mono text-[11px] text-moss">&lt; 1/2</code> rounds uniquely to{" "}
                <code className="font-mono text-[11px] text-ink">Z mod ℓ</code>; CRT over small
                primes with <code className="font-mono text-[11px] text-ink">∏ ℓ &gt; 2M</code>{" "}
                recovers <code className="font-mono text-[11px] text-ink">Z</code>, and reducing into{" "}
                <code className="font-mono text-[11px] text-ink">𝔽<Sub>q</Sub></code> (mod{" "}
                <code className="font-mono text-[11px] text-ink">p</code> on prime curves) certifies{" "}
                <code className="font-mono text-[11px] text-ink">Ω<Sub>I</Sub> ≠ 0 ⇔ C(I) = 1</code>.
              </div>
            </div>
          </div>
        </div>

        <p className="border-l-2 border-oxblood pl-3.5 text-sm text-ink">
          <span className="font-editorial italic">Frozen target for Spread 4:</span> evaluate the
          rank-<code className="font-mono text-xs">r</code> sum{" "}
          <code className="font-mono text-xs">
            S(σ, C, ξ) = ∑<Sub>z ∈ ℤ<sup className="text-[0.82em] leading-none relative -top-[0.32em] align-baseline ml-[0.5px]">r</sup></Sub> exp(−π‖z‖<Sup>2</Sup>/σ<Sup>2</Sup>) e(z<Sup>⊤</Sup>Cz +
            ξ<Sup>⊤</Sup>z)
          </code>{" "}
          (with <code className="font-mono text-xs">r = O(s)</code>;{" "}
          <code className="font-mono text-xs">r = 3</code> in our demo) to the target precision
          without brute-forcing <code className="font-mono text-xs">σ<Sup>r</Sup></code> lattice
          points.
        </p>
      </article>

      {/* ========================================================================
          SPREAD 4: SINGLE-CHILD GRAM HALVING, SQRT(12) DERIVATION & LOOP CLOSURE
         ======================================================================== */}
      <article id="subexp-step-4" className="space-y-5 pt-2 border-t border-ink/18 scroll-mt-28 sm:scroll-mt-20">
        <div className="space-y-1.5">
          <h3 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink leading-tight">
            4. Halve the Gaussian width with one recursive child, then close the loop
          </h3>
          <p className="max-w-[70ch] text-sm leading-relaxed text-ink-body">
            Splitting{" "}
            <code className="font-mono text-xs text-ink">z = 2y + ε</code> across all{" "}
            <code className="font-mono text-xs text-ink">
              2<Sup>r</Sup>
            </code>{" "}
            parity cosets{" "}
            <code className="font-mono text-xs text-ink">
              ε ∈ &#123;0, 1&#125;<Sup>r</Sup>
            </code>{" "}
            writes{" "}
            <code className="font-mono text-xs text-ink">
              S = ∑<Sub>ε</Sub> A<Sub>ε</Sub>
            </code>{" "}
            with half the Gaussian width{" "}
            <code className="font-mono text-xs text-ink">σ → σ/2</code>. Recursing on all{" "}
            <code className="font-mono text-xs text-ink">
              2<Sup>r</Sup>
            </code>{" "}
            children would branch back to{" "}
            <code className="font-mono text-xs text-ink">O(N)</code>. Zhang’s central move computes
            the <span className="font-medium text-ink">rank-1 complex Gram matrix</span>{" "}
            <code className="font-mono text-xs text-oxblood">
              G<Sub>ε,η</Sub> = A<Sub>ε</Sub> · <Conj>A</Conj>
              <Sub>η</Sub>
            </code>{" "}
            without recursion, then recurses on <span className="font-medium text-ink">one child</span>.
          </p>
        </div>

        {/* Exact bilinear collapse mechanism + single-child pivot recovery */}
        <div className="border-t border-t-ink/24 border-b border-b-ink/12 py-3 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="space-y-1.5">
            <div className="font-editorial italic text-ink">
              Why G<Sub>ε,η</Sub> needs zero recursion
            </div>
            <p className="leading-relaxed text-ink-body">
              In{" "}
              <code className="font-mono text-[11px] text-ink">
                A<Sub>ε</Sub> <Conj>A</Conj>
                <Sub>η</Sub>
              </code>
              , substituting{" "}
              <code className="font-mono text-[11px] text-ink">u = x + y, v = x − y</code> (over
              the index-2 sublattice{" "}
              <code className="font-mono text-[11px] text-ink">u ≡ v (mod 2)</code>) turns the
              quadratic phase difference into{" "}
              <code className="font-mono text-[11px] text-oxblood">
                (2v + ε − η)<Sup>⊤</Sup>C(2u + ε + η)
              </code>
              , strictly <span className="font-medium text-ink">linear in v</span>. Poisson
              summation in <code className="font-mono text-[11px] text-ink">v</code> over the
              rank-<code className="font-mono text-[11px] text-ink">2r</code> lattice converts it
              into a dual Gaussian sum evaluated via short-vector / Voronoi enumeration (no
              recursive call).
            </p>
          </div>

          <div className="space-y-1.5 border-t md:border-t-0 md:border-l border-ink/12 pt-3 md:pt-0 md:pl-4">
            <div className="font-editorial italic text-ink">
              Pivot selection, zero-pivot guard &amp; recovery
            </div>
            <p className="leading-relaxed text-ink-body">
              Pick the largest diagonal{" "}
              <code className="font-mono text-[11px] text-oxblood">
                ε* = argmax G<Sub>ε,ε</Sub>
              </code>{" "}
              (here <code className="font-mono text-[11px] text-oxblood">011</code>). If{" "}
              <code className="font-mono text-[11px] text-ink">
                max<Sub>ε</Sub> G<Sub>ε,ε</Sub>
              </code>{" "}
              is below the precision threshold, every child is tiny and{" "}
              <code className="font-mono text-[11px] text-ink">S ≈ 0</code> directly (no division).
              Otherwise recurse <span className="font-medium text-ink">once</span> for{" "}
              <code className="font-mono text-[11px] text-oxblood">A<Sub>ε*</Sub></code> and
              recover every other child via{" "}
              <code className="font-mono text-[11px] text-moss">
                A<Sub>ε</Sub> = G<Sub>ε,ε*</Sub> / <Conj>A</Conj>
                <Sub>ε*</Sub>
              </code>{" "}
              (with poly(b)-bit precision guarding pivot propagation; identity check:{" "}
              <code className="font-mono text-[11px] text-ink">A = (1, −1) ⇒ AA<Sup>*</Sup></code>{" "}
              sums to <code className="font-mono text-[11px] text-ink">2 − 2 = 0</code>).
            </p>
          </div>
        </div>

        {/* Live 8-Child (r = s = 3) Identity Verification Demo from Spread 3's C = M / 28 */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="font-editorial italic text-base text-ink">
              Identity check: account for all 8 children (r = s = 3, C = M / 28 from Spread 3)
            </h4>
            <span className="font-mono text-[11px] text-moss tabular">
              Algebraic identity residual: {LIVE_8CHILD_GRAM.parentErr.toExponential(2)}
            </span>
          </div>
          <p className="font-mono text-[11px] text-ink-muted">
            Reproducibility parameters: σ = 2.4, h = 1, ξ = (3, −5, 7)/28, center 0, reference box
            x<Sub>i</Sub> ∈ [−3, 3] (omitted tail &lt; 10<Sup>−13</Sup>). Computes reference A
            <Sub>ε</Sub> directly to verify the recovery identity A<Sub>ε</Sub> = G<Sub>ε,ε*</Sub>{" "}
            / <Conj>A</Conj>
            <Sub>ε*</Sub>; the full algorithm computes G<Sub>ε,ε*</Sub> independently via rank-2r
            dual sums.
          </p>

          {/* 8 interactive parity child selector buttons */}
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
            {LIVE_8CHILD_GRAM.children.map((ch) => {
              const isSel = ch.bits === activeChild.bits;
              const barPct = Math.round((ch.mag / dominantChild.mag) * 100);
              return (
                <button
                  key={ch.bits}
                  type="button"
                  onClick={() => setSelectedChildBits(ch.bits)}
                  className={cn(
                    "p-2 text-left border transition-colors cursor-pointer space-y-1",
                    ch.isDominant
                      ? "border-oxblood bg-oxblood/10"
                      : isSel
                        ? "border-ink bg-paper-lift"
                        : "border-ink/18 bg-paper-lift/55 hover:border-ink/35"
                  )}
                >
                  <div className="flex items-baseline justify-between font-mono text-[11px]">
                    <span className={ch.isDominant ? "text-oxblood font-semibold" : "text-ink"}>
                      {ch.bits}
                    </span>
                    {ch.isDominant && (
                      <span className="text-[11px] text-oxblood" title="Single recursive child">
                        ε*
                      </span>
                    )}
                  </div>
                  <div className="h-1.5 w-full bg-ink/12 overflow-hidden">
                    <div
                      className={ch.isDominant ? "h-full bg-oxblood" : "h-full bg-moss/75"}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                  <div className="font-mono text-[11px] text-ink-muted tabular">
                    |{ch.mag.toFixed(2)}|
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected child exact algebraic recovery readout */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-b border-ink/12 py-2.5 bg-paper-lift/60 px-3 font-mono text-[11px] tabular">
            <div className="space-y-1">
              <div className="text-ink font-medium">
                Child ε = {activeChild.bits}{" "}
                {activeChild.isDominant
                  ? "(single recursive call ε*)"
                  : `(recovered algebraically from ε* = ${LIVE_8CHILD_GRAM.dominantBits})`}
              </div>
              <div className="text-ink-body">
                Gram entry G<Sub>{activeChild.bits},{LIVE_8CHILD_GRAM.dominantBits}</Sub> ={" "}
                {formatComplex(activeChild.colGramRe, activeChild.colGramIm)}
              </div>
              <div className="text-ink-body">
                Divide by <Conj>A</Conj>
                <Sub>{LIVE_8CHILD_GRAM.dominantBits}</Sub> ={" "}
                {formatComplex(dominantChild.re, -dominantChild.im)}
              </div>
            </div>
            <div className="space-y-1 border-t md:border-t-0 md:border-l border-ink/12 pt-2 md:pt-0 md:pl-4">
              <div className="text-ink">
                Reference A<Sub>{activeChild.bits}</Sub> ={" "}
                {formatComplex(activeChild.re, activeChild.im)}
              </div>
              <div className="text-moss font-medium">
                Recovered G / <Conj>A</Conj>
                <Sub>{LIVE_8CHILD_GRAM.dominantBits}</Sub> ={" "}
                {formatComplex(activeChild.recoveredRe, activeChild.recoveredIm)} (err{" "}
                {activeChild.recoveryErr.toExponential(1)})
              </div>
              <div className="text-ink-muted">
                Full parent S = (∑<Sub>ε</Sub> G<Sub>ε,{LIVE_8CHILD_GRAM.dominantBits}</Sub>) /{" "}
                <Conj>A</Conj>
                <Sub>{LIVE_8CHILD_GRAM.dominantBits}</Sub> ={" "}
                {formatComplex(LIVE_8CHILD_GRAM.parentRe, LIVE_8CHILD_GRAM.parentIm)}
              </div>
            </div>
          </div>
        </div>

        {/* Paired Before / After Recursion State Table */}
        <div className="space-y-2">
          <h4 className="font-editorial italic text-base text-ink">
            What halves vs. what doubles in one recursion step
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs border-t border-t-ink/24 border-b border-b-ink/12">
              <thead>
                <tr className="border-b border-ink/12 text-[11px] text-ink-muted">
                  <th className="py-2 pr-3 font-medium w-[150px]">Quantity</th>
                  <th className="py-2 px-3 font-medium">Before halving step</th>
                  <th className="py-2 pl-3 font-medium">After halving step</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/12 font-mono text-[11px]">
                <tr>
                  <td className="py-2 pr-3 font-sans font-medium text-ink">Sum / domain</td>
                  <td className="py-2 px-3 text-ink-body">
                    S = ∑<Sub>z ∈ ℤ<sup className="text-[0.82em] leading-none relative -top-[0.32em] align-baseline ml-[0.5px]">r</sup></Sub> w<Sub>σ</Sub>(z) e(z<Sup>⊤</Sup>Cz + ξ<Sup>⊤</Sup>z)
                  </td>
                  <td className="py-2 pl-3 text-ink">
                    1 child A<Sub>ε*</Sub> = φ<Sub>ε*</Sub> · ∑<Sub>y ∈ ℤ<sup className="text-[0.82em] leading-none relative -top-[0.32em] align-baseline ml-[0.5px]">r</sup></Sub> w<Sub>σ/2</Sub>(y + ε*/2) e(y
                    <Sup>⊤</Sup>(4C)y + ξ’<Sup>⊤</Sup>y)
                  </td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-sans font-medium text-ink">Lattice rank &amp; spacing</td>
                  <td className="py-2 px-3 text-ink-body">Rank r = O(s), spacing 1</td>
                  <td className="py-2 pl-3 text-ochre">
                    Gram sum runs in rank 2r (u ≡ v mod 2); child stays rank r on 2ℤ<Sup>r</Sup> + ε*
                    (spacing doubles; constant phase φ<Sub>ε*</Sub> = e(ε*<Sup>⊤</Sup>Cε* + ξ<Sup>⊤</Sup>ε*) factored out)
                  </td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-sans font-medium text-ink">Gaussian width σ</td>
                  <td className="py-2 px-3 text-ink-body">σ (starts at ~B)</td>
                  <td className="py-2 pl-3 text-moss font-medium">
                    σ / 2 (halves each level; O(log<Sub>2</Sub> B) depth to σ = O(1))
                  </td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-sans font-medium text-ink">Quadratic phase</td>
                  <td className="py-2 px-3 text-ink-body">Matrix C</td>
                  <td className="py-2 pl-3 text-ink">
                    Matrix 4C (keeps σ<Sup>2</Sup>C scale invariant)
                  </td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-sans font-medium text-ink">Branch recovery</td>
                  <td className="py-2 px-3 text-ink-body">2<Sup>r</Sup> parity children</td>
                  <td className="py-2 pl-3 text-oxblood">
                    1 recursive child A<Sub>ε*</Sub> + column G<Sub>ε,ε*</Sub> ⇒ A<Sub>ε</Sub> = G
                    <Sub>ε,ε*</Sub> / <Conj>A</Conj>
                    <Sub>ε*</Sub>
                  </td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-sans font-medium text-ink">Work &amp; precision</td>
                  <td className="py-2 px-3 text-ink-body">
                    O(σ<Sup>r</Sup>) brute-force points
                  </td>
                  <td className="py-2 pl-3 text-ink-body">
                    2<Sup>O(r)</Sup> dual-sum work per level × O(log<Sub>2</Sub> B) levels, poly(b)-bit
                    precision
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Exact Derivation of L_q[1/2, sqrt(12)] (from results.md (A, v, R) = (6, 1/2, 12)) */}
        <div className="border-t border-ink/12 pt-3.5 space-y-2.5">
          <h4 className="font-editorial italic text-base text-ink">
            Where the exact constant √12 and L<Sub>q</Sub>[1/2] exponent come from
          </h4>
          <p className="text-xs leading-relaxed text-ink-body">
            Balancing only <code className="font-mono text-[11px] text-ink">poly(B)</code> against{" "}
            <code className="font-mono text-[11px] text-ink">
              2<Sup>O(s)</Sup>
            </code>{" "}
            would give{" "}
            <code className="font-mono text-[11px] text-ink">
              2<Sup>O(√b)</Sup>
            </code>
            , not{" "}
            <code className="font-mono text-[11px] text-ink">
              √(b log<Sub>2</Sub> b)
            </code>
            . The extra{" "}
            <code className="font-mono text-[11px] text-ink">
              log<Sub>2</Sub> b
            </code>{" "}
            factor enters because multi-scale box/shell windowing and Voronoi CVP precision scale as{" "}
            <code className="font-mono text-[11px] text-ink">
              b<Sup>(v + o(1))s</Sup>
            </code>{" "}
            in dimension <code className="font-mono text-[11px] text-ink">s</code>. Setting{" "}
            <code className="font-mono text-[11px] text-ink">
              X<Sub>b</Sub> = √(b log<Sub>2</Sub> b)
            </code>
            ,{" "}
            <code className="font-mono text-[11px] text-ink">
              s ~ t √(b / log<Sub>2</Sub> b)
            </code>
            , and{" "}
            <code className="font-mono text-[11px] text-ink">
              log<Sub>2</Sub> B ~ X<Sub>b</Sub> / t
            </code>{" "}
            (so <code className="font-mono text-[11px] text-ink">s log<Sub>2</Sub> B ≈ b</code>{" "}
            covers all <code className="font-mono text-[11px] text-ink">b</code>-bit scalars),
            Zhang’s upper-bound model balances constrained sums against preprocessing:
          </p>

          <div className="bg-paper-lift/65 border-t border-b border-ink/12 px-3.5 py-2.5 font-mono text-[11px] tabular space-y-1.5">
            <div className="text-ink">
              T ≤ 2<Sup>o(Xb)</Sup> · ( B<Sup>A</Sup> · b<Sup>v·s</Sup> + B<Sup>R</Sup> ){" "}
              <span className="text-ink-muted">
                ⇒ log<Sub>2</Sub> T ≤ ( max(A/t + v·t, R/t) + o(1) ) √(b log<Sub>2</Sub> b)
              </span>
            </div>
            <div className="text-oxblood">
              Preprint exponents (results.md): A = 6 (clearing + CRT), v = 1/2 (shell/CVP in rank
              s), R = 12 (preprocessing) ⇒ 6/t + t/2 = 12/t at t = √12 ⇒ c = √12 ≈ 3.464
            </div>
            <div className="text-ink-muted">
              Claimed working space: 2<Sup>O(√b)</Sup> bits (recursion stack, 2<Sup>r</Sup> Gram
              column, and CRT residues; no factor-base table).
            </div>
          </div>
        </div>

        {/* Moss Loop-Closure Strip (returns cleanly to Spread 1) */}
        <div className="border-l-2 border-moss bg-moss/5 px-3.5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="font-editorial italic text-sm text-moss">
              Closing the loop back to Spread 1
            </div>
            <div className="font-mono text-[11px] tabular text-ink">
              Evaluated sum S → CRT integer Z → Ω-sum ≡ 4 ≠ 0 (mod 17) on [13, 14) →{" "}
              <span className="text-moss font-semibold">d = 13</span> →{" "}
              <span className="text-moss font-semibold">[13](5, 1) = (16, 4) = Q ✓</span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSyncLoopClosure}
            className="px-2.5 py-1 text-xs font-mono border border-moss text-moss hover:bg-moss/10 transition-colors cursor-pointer shrink-0"
          >
            Highlight d = 13 in Spread 1
          </button>
        </div>
      </article>

      {/* ========================================================================
          PART B: REPRODUCIBLE CLASSICAL CONTEXT & SEPARATED OTHER ATTACK MODELS
         ======================================================================== */}
      {!embedded && (
      <div id="subexp-context" className="space-y-5 pt-4 border-t border-t-ink/24 scroll-mt-28 sm:scroll-mt-20">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
          <div className="space-y-1">
            <h3 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink leading-tight">
              Where L<Sub>q</Sub>[1/2] sits in context: deployed curves to the far horizon
            </h3>
            <p className="max-w-[68ch] text-sm leading-relaxed text-ink-body">
              Asymptotically,{" "}
              <code className="font-mono text-xs text-oxblood">
                L<Sub>q</Sub>[1/2, √12]
              </code>{" "}
              grows strictly slower than Pollard’s{" "}
              <code className="font-mono text-xs text-ink">
                O(√N) = 2<Sup>b/2</Sup>
              </code>
              . Concretely, lower-order Tate clearing, CRT, and lattice prefactors dominate on every
              deployed 64–521-bit prime curve. Below are the exact modeled formulas plotted on the
              classical-only chart.
            </p>
          </div>

          {/* Horizon view switcher */}
          <div
            role="tablist"
            aria-label="Complexity horizon view"
            className="flex flex-nowrap items-center gap-x-4 overflow-x-auto max-w-full border-b border-ink/12 text-xs shrink-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {(
              [
                ["far", "Far horizon (64b–4M, log-log)"],
                ["deployed", "Deployed zoom (64b–1,536b, linear)"],
              ] as const
            ).map(([mode, lbl]) => (
              <button
                key={mode}
                role="tab"
                type="button"
                aria-selected={horizonView === mode}
                onClick={() => {
                  setHorizonView(mode);
                  if (mode === "deployed" && selectedBits > 1536) setSelectedBits(256);
                }}
                className={cn(
                  "pb-1.5 -mb-px border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0",
                  horizonView === mode
                    ? "border-oxblood text-ink font-medium"
                    : "border-transparent text-ink-secondary hover:text-ink"
                )}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {/* Reproducible Model Formulas & Units Ledger (before chart) */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs border-t border-t-ink/24 border-b border-b-ink/12">
            <thead>
              <tr className="border-b border-ink/12 text-[11px] text-ink-muted">
                <th className="py-2 pr-3 font-medium">Classical curve</th>
                <th className="py-2 px-3 font-medium">Plotted log<Sub>2</Sub>(ops) formula</th>
                <th className="py-2 px-3 font-medium">Unit &amp; provenance</th>
                <th className="py-2 pl-3 font-medium text-right">Crossing vs. ρ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/12 text-[11px]">
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-ink">Pollard’s ρ (baseline)</td>
                <td className="py-1.5 px-3 font-mono text-ink">b / 2</td>
                <td className="py-1.5 px-3 text-ink-body">Generic curve group ops (O(√N))</td>
                <td className="py-1.5 pl-3 font-mono text-right text-ink-muted">baseline</td>
              </tr>
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-oxblood">
                  Zhang bare leading term
                </td>
                <td className="py-1.5 px-3 font-mono text-oxblood">
                  √12 · √(b log<Sub>2</Sub> b)
                </td>
                <td className="py-1.5 px-3 text-ink-body">
                  Claimed leading asymptotic proxy (drops all o(1) overhead)
                </td>
                <td className="py-1.5 pl-3 font-mono text-right text-oxblood tabular">~418b</td>
              </tr>
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-ochre">
                  Tightened envelope (illustrative)
                </td>
                <td className="py-1.5 px-3 font-mono text-ochre">
                  √12·√(b log<Sub>2</Sub> b) + 47√b + 27
                </td>
                <td className="py-1.5 px-3 text-ink-body">
                  Heuristic lower-order fit anchored near log<Sub>2</Sub>(bit-ops) ≈ 936 at b = 256
                </td>
                <td className="py-1.5 pl-3 font-mono text-right text-ochre tabular">~14.4k</td>
              </tr>
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-ink-secondary">
                  Unoptimized preprint scale (illustrative)
                </td>
                <td className="py-1.5 px-3 font-mono text-ink-secondary">
                  √12·√(b log<Sub>2</Sub> b) + 387√b + 12
                </td>
                <td className="py-1.5 px-3 text-ink-body">
                  Heuristic fit anchored near literal preprint upper bound log<Sub>2</Sub>(bit-ops) ≈
                  6,361 at b = 256
                </td>
                <td className="py-1.5 pl-3 font-mono text-right text-ink-secondary tabular">
                  ~647k
                </td>
              </tr>
            </tbody>
          </table>
          <p className="mt-1.5 text-[11px] leading-relaxed text-ink-muted">
            Note: crossings compare bit-operation upper bounds against Pollard’s b/2 group-operation
            count; they are illustrative model landmarks rather than measured runtime break-even
            points, and a large upper bound does not prove actual runtime is large.
          </p>
        </div>

        {/* Bit-size preset bar matching exact crossover landmarks */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs">
          <span className="font-editorial italic text-ink mr-1">Inspect bit length b:</span>
          {activePresets.map((p) => {
            const isActive = p.bits === activePreset.bits;
            return (
              <button
                key={p.bits}
                type="button"
                onClick={() => setSelectedBits(p.bits)}
                className={cn(
                  "px-2 py-0.5 font-mono text-[11px] border transition-colors cursor-pointer tabular",
                  isActive
                    ? "border-oxblood bg-oxblood/10 text-oxblood font-medium"
                    : "border-ink/18 text-ink-secondary hover:border-ink/35 hover:text-ink"
                )}
              >
                {p.label}
                {p.tag ? ` (${p.tag})` : ""}
              </button>
            );
          })}
        </div>

        {/* Axis guide (especially clear for log-log far horizon) */}
        <p className="font-mono text-[11px] text-ink-muted">
          {horizonView === "far"
            ? "Log-log scale: horizontal axis = subgroup bit length b (64b to 4M); vertical axis = modeled cost exponent log2(ops) (16 to 2M), so each horizontal grid step multiplies the exponent by 8× and slope 1/2 L_q[1/2] lines bend visibly below slope 1 Pollard's rho."
            : "Linear exponent scale: horizontal axis = subgroup bit length b (64b to 1,536b); vertical axis = modeled cost exponent log2(ops) (0 to 2,600). Strict paper bound (~6.4k at 256b) sits above the deployed ceiling."}
        </p>

        {/* Classical-Only Complexity SVG (NO hatching, NO mixing of Shor or k=2 NFS on the same axis) */}
        <div className="border-t border-t-ink/24 border-b border-b-ink/12 bg-paper-lift/60 py-2">
          <svg
            viewBox={`0 0 ${VB_W} ${VB_H}`}
            role="img"
            aria-label={
              horizonView === "far"
                ? "Far-horizon log-log comparison of classical Pollard's rho against three Zhang L_q[1/2] bit-operation models from 64 bits to 4 million bits"
                : "Deployed-range linear comparison of classical Pollard's rho against Zhang's bare leading term and tightened concrete model from 64 to 1,536 bits"
            }
            className="w-full h-auto block"
          >
            {horizonView === "far" ? (
              <>
                {/* Vertical deployed region shading (64b..521b) */}
                <rect
                  x={xFar(64)}
                  y={PAD_T}
                  width={xFar(521) - xFar(64)}
                  height={PLOT_H}
                  fill="var(--accent-oxblood)"
                  opacity="0.045"
                />

                {/* Horizontal gridlines */}
                {FAR_Y_TICKS.map((tk) => {
                  const y = yFar(tk.w);
                  return (
                    <g key={tk.w}>
                      <line
                        x1={PAD_L}
                        y1={y}
                        x2={PAD_L + PLOT_W}
                        y2={y}
                        stroke="var(--rule-hairline)"
                        strokeWidth="1"
                      />
                      <text
                        x={PAD_L - 8}
                        y={y + 4}
                        textAnchor="end"
                        fontSize="11"
                        fontFamily="IBM Plex Mono, monospace"
                        fill="var(--ink-muted)"
                      >
                        {tk.label}
                      </text>
                    </g>
                  );
                })}

                {/* Vertical gridlines */}
                {FAR_X_TICKS.map((tk) => {
                  const x = xFar(tk.b);
                  return (
                    <g key={tk.b}>
                      <line
                        x1={x}
                        y1={PAD_T}
                        x2={x}
                        y2={PAD_T + PLOT_H}
                        stroke="var(--rule-hairline)"
                        strokeWidth="1"
                      />
                      <text
                        x={x}
                        y={PAD_T + PLOT_H + 18}
                        textAnchor="middle"
                        fontSize="11"
                        fontFamily="IBM Plex Mono, monospace"
                        fill="var(--ink-muted)"
                      >
                        {tk.label}
                      </text>
                    </g>
                  );
                })}

                {/* Selected bit-length crosshair */}
                <line
                  x1={xFar(selectedBits)}
                  y1={PAD_T}
                  x2={xFar(selectedBits)}
                  y2={PAD_T + PLOT_H}
                  stroke="var(--accent-oxblood)"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                  opacity="0.55"
                />
                <text
                  x={(xFar(64) + xFar(521)) / 2}
                  y={PAD_T + 14}
                  textAnchor="middle"
                  fontSize="11"
                  fontFamily="IBM Plex Mono, monospace"
                  fill="var(--accent-oxblood)"
                  paintOrder="stroke"
                  stroke="var(--bg-paper-lift)"
                  strokeWidth="4"
                >
                  deployed (64–521b)
                </text>

                {/* Classical polylines (distinct stroke patterns, NO hatching) */}
                <polyline
                  points={farPaths.strict}
                  fill="none"
                  stroke="var(--ink-muted)"
                  strokeWidth="1.6"
                  strokeDasharray="2 3"
                />
                <polyline
                  points={farPaths.tight}
                  fill="none"
                  stroke="var(--accent-ochre)"
                  strokeWidth="2.1"
                />
                <polyline
                  points={farPaths.bare}
                  fill="none"
                  stroke="var(--accent-oxblood)"
                  strokeWidth="1.8"
                  strokeDasharray="6 4"
                />
                <polyline
                  points={farPaths.rho}
                  fill="none"
                  stroke="var(--ink-primary)"
                  strokeWidth="2.3"
                />

                {/* Crossover markers (exact verified intersections) */}
                {[
                  {
                    b: BARE_CROSSOVER_B,
                    y: rhoLog2(BARE_CROSSOVER_B),
                    color: "var(--accent-oxblood)",
                    lbl: "~418b",
                    dx: 8,
                    dy: 16,
                  },
                  {
                    b: TIGHT_CROSSOVER_B,
                    y: rhoLog2(TIGHT_CROSSOVER_B),
                    color: "var(--accent-ochre)",
                    lbl: "~14.4k",
                    dx: 8,
                    dy: 16,
                  },
                  {
                    b: STRICT_CROSSOVER_B,
                    y: rhoLog2(STRICT_CROSSOVER_B),
                    color: "var(--ink-secondary)",
                    lbl: "~647k",
                    dx: 8,
                    dy: 16,
                  },
                ].map((m) => {
                  const cx = xFar(m.b);
                  const cy = yFar(m.y);
                  return (
                    <g key={m.lbl}>
                      <circle
                        cx={cx}
                        cy={cy}
                        r="4"
                        fill="var(--bg-paper-lift)"
                        stroke={m.color}
                        strokeWidth="2"
                      />
                      <text
                        x={cx + m.dx}
                        y={cy + m.dy}
                        fontSize="11"
                        fontFamily="IBM Plex Mono, monospace"
                        fontWeight="600"
                        fill={m.color}
                        paintOrder="stroke"
                        stroke="var(--bg-paper-lift)"
                        strokeWidth="4"
                      >
                        {m.lbl}
                      </text>
                    </g>
                  );
                })}

                {/* Right-margin direct curve labels */}
                {[
                  { y: yFar(rhoLog2(4194304)), color: "var(--ink-primary)", text: "Pollard's ρ (b/2)" },
                  {
                    y: yFar(zhangStrictLog2(4194304)),
                    color: "var(--ink-secondary)",
                    text: "Strict paper (dotted)",
                  },
                  {
                    y: yFar(zhangTightenedLog2(4194304)),
                    color: "var(--accent-ochre)",
                    text: "Tightened model",
                  },
                  {
                    y: yFar(zhangBareLeadLog2(4194304)),
                    color: "var(--accent-oxblood)",
                    text: "Bare lead √12 (dashed)",
                  },
                ].map((lbl) => (
                  <text
                    key={lbl.text}
                    x={PAD_L + PLOT_W + 10}
                    y={lbl.y + 4}
                    fontSize="11"
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight="500"
                    fill={lbl.color}
                  >
                    {lbl.text}
                  </text>
                ))}
              </>
            ) : (
              <>
                {/* Deployed zoom (64b..1536b, linear Y 0..2600) */}
                <rect
                  x={xDep(64)}
                  y={PAD_T}
                  width={xDep(521) - xDep(64)}
                  height={PLOT_H}
                  fill="var(--accent-oxblood)"
                  opacity="0.045"
                />

                {DEP_Y_TICKS.map((w) => {
                  const y = yDep(w);
                  return (
                    <g key={w}>
                      <line
                        x1={PAD_L}
                        y1={y}
                        x2={PAD_L + PLOT_W}
                        y2={y}
                        stroke="var(--rule-hairline)"
                        strokeWidth="1"
                      />
                      <text
                        x={PAD_L - 8}
                        y={y + 4}
                        textAnchor="end"
                        fontSize="11"
                        fontFamily="IBM Plex Mono, monospace"
                        fill="var(--ink-muted)"
                      >
                        {w}
                      </text>
                    </g>
                  );
                })}

                {DEP_X_TICKS.map((b) => {
                  const x = xDep(b);
                  return (
                    <g key={b}>
                      <line
                        x1={x}
                        y1={PAD_T}
                        x2={x}
                        y2={PAD_T + PLOT_H}
                        stroke="var(--rule-hairline)"
                        strokeWidth="1"
                      />
                      <text
                        x={x}
                        y={PAD_T + PLOT_H + 18}
                        textAnchor="middle"
                        fontSize="11"
                        fontFamily="IBM Plex Mono, monospace"
                        fill="var(--ink-muted)"
                      >
                        {b}b
                      </text>
                    </g>
                  );
                })}

                {selectedBits <= DEP_B_MAX && (
                  <line
                    x1={xDep(selectedBits)}
                    y1={PAD_T}
                    x2={xDep(selectedBits)}
                    y2={PAD_T + PLOT_H}
                    stroke="var(--accent-oxblood)"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                    opacity="0.55"
                  />
                )}
                <text
                  x={(xDep(64) + xDep(521)) / 2}
                  y={PAD_T + 14}
                  textAnchor="middle"
                  fontSize="11"
                  fontFamily="IBM Plex Mono, monospace"
                  fill="var(--accent-oxblood)"
                  paintOrder="stroke"
                  stroke="var(--bg-paper-lift)"
                  strokeWidth="4"
                >
                  deployed curves (64–521b)
                </text>

                <polyline
                  points={depPaths.tight}
                  fill="none"
                  stroke="var(--accent-ochre)"
                  strokeWidth="2.1"
                />
                <polyline
                  points={depPaths.bare}
                  fill="none"
                  stroke="var(--accent-oxblood)"
                  strokeWidth="1.8"
                  strokeDasharray="6 4"
                />
                <polyline
                  points={depPaths.rho}
                  fill="none"
                  stroke="var(--ink-primary)"
                  strokeWidth="2.3"
                />

                {/* Bare leading crossover marker at 418b */}
                <circle
                  cx={xDep(BARE_CROSSOVER_B)}
                  cy={yDep(rhoLog2(BARE_CROSSOVER_B))}
                  r="4"
                  fill="var(--bg-paper-lift)"
                  stroke="var(--accent-oxblood)"
                  strokeWidth="2"
                />
                <text
                  x={xDep(BARE_CROSSOVER_B) + 8}
                  y={yDep(rhoLog2(BARE_CROSSOVER_B)) + 15}
                  fontSize="11"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="600"
                  fill="var(--accent-oxblood)"
                  paintOrder="stroke"
                  stroke="var(--bg-paper-lift)"
                  strokeWidth="4"
                >
                  bare proxy ~418b
                </text>

                {/* Right-margin labels */}
                <text
                  x={PAD_L + PLOT_W + 10}
                  y={yDep(zhangTightenedLog2(1536)) + 4}
                  fontSize="11"
                  fontFamily="IBM Plex Mono, monospace"
                  fill="var(--accent-ochre)"
                >
                  Tightened model
                </text>
                <text
                  x={PAD_L + PLOT_W + 10}
                  y={yDep(rhoLog2(1536)) + 4}
                  fontSize="11"
                  fontFamily="IBM Plex Mono, monospace"
                  fill="var(--ink-primary)"
                >
                  Pollard's ρ (b/2)
                </text>
                <text
                  x={PAD_L + PLOT_W + 10}
                  y={yDep(zhangBareLeadLog2(1536)) + 4}
                  fontSize="11"
                  fontFamily="IBM Plex Mono, monospace"
                  fill="var(--accent-oxblood)"
                >
                  Bare lead √12 (dashed)
                </text>
                <text
                  x={PAD_L + PLOT_W + 10}
                  y={PAD_T + 14}
                  fontSize="11"
                  fontFamily="IBM Plex Mono, monospace"
                  fill="var(--ink-muted)"
                >
                  Strict paper &gt; 4.5k ↑
                </text>
              </>
            )}

            {/* Shared axis titles */}
            <text
              x={PAD_L + PLOT_W / 2}
              y={VB_H - 8}
              textAnchor="middle"
              fontSize="11"
              fontFamily="Archivo, sans-serif"
              fill="var(--ink-secondary)"
            >
              Subgroup bit length b = ⌈log2 N⌉
            </text>
            <text
              x="16"
              y={PAD_T + PLOT_H / 2}
              textAnchor="middle"
              fontSize="11"
              fontFamily="Archivo, sans-serif"
              fill="var(--ink-secondary)"
              transform={`rotate(-90 16 ${PAD_T + PLOT_H / 2})`}
            >
              Cost exponent log2(ops)
            </text>
          </svg>
        </div>

        {/* Numerical Inspection Rail for selected bit length b */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
            <span className="font-editorial italic text-sm text-ink">
              Modeled classical comparison at b = {selectedBits.toLocaleString("en-US")} bits
            </span>
            <span className="text-[11px] text-ink-muted">
              Difference = difference in base-2 cost exponents (not elapsed runtime)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse font-mono text-[11px] tabular border-t border-t-ink/24 border-b border-b-ink/12">
              <thead>
                <tr className="border-b border-ink/12 text-ink-muted">
                  <th className="py-1.5 pr-3 font-medium">Classical model</th>
                  <th className="py-1.5 px-3 font-medium text-right">Modeled log<Sub>2</Sub>(ops)</th>
                  <th className="py-1.5 pl-3 font-medium text-right">Delta vs. Pollard’s ρ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/12">
                <tr>
                  <td className="py-1.5 pr-3 font-sans font-medium text-ink">Pollard’s ρ (b/2)</td>
                  <td className="py-1.5 px-3 text-right text-ink">{formatExpNumber(selRho)}</td>
                  <td className="py-1.5 pl-3 text-right text-ink-muted">baseline</td>
                </tr>
                <tr>
                  <td className="py-1.5 pr-3 font-sans font-medium text-oxblood">
                    Zhang bare leading term
                  </td>
                  <td className="py-1.5 px-3 text-right text-oxblood">{formatExpNumber(selBare)}</td>
                  <td
                    className={cn(
                      "py-1.5 pl-3 text-right",
                      selBare < selRho ? "text-moss font-medium" : "text-ink-body"
                    )}
                  >
                    {formatSignedDelta(selBare - selRho)}
                  </td>
                </tr>
                <tr>
                  <td className="py-1.5 pr-3 font-sans font-medium text-ochre">
                    Tightened envelope (illustrative)
                  </td>
                  <td className="py-1.5 px-3 text-right text-ochre">{formatExpNumber(selTight)}</td>
                  <td
                    className={cn(
                      "py-1.5 pl-3 text-right",
                      selTight < selRho ? "text-moss font-medium" : "text-ink-body"
                    )}
                  >
                    {formatSignedDelta(selTight - selRho)}
                  </td>
                </tr>
                <tr>
                  <td className="py-1.5 pr-3 font-sans font-medium text-ink-secondary">
                    Unoptimized preprint scale (illustrative)
                  </td>
                  <td className="py-1.5 px-3 text-right text-ink-secondary">
                    {formatExpNumber(selStrict)}
                  </td>
                  <td
                    className={cn(
                      "py-1.5 pl-3 text-right",
                      selStrict < selRho ? "text-moss font-medium" : "text-ink-body"
                    )}
                  >
                    {formatSignedDelta(selStrict - selRho)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-xs leading-relaxed text-ink-body">{activePreset.curveNote}</p>
        </div>

        {/* Clearly Separated Other Attack Models Strip (Pairing NFS conditional on k, Shor quantum gates) */}
        <div className="border-t border-ink/18 pt-4 space-y-2.5">
          <h4 className="font-editorial italic text-base text-ink">
            Other attack models (separate assumptions and units, excluded from the classical plot)
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="border-l-2 border-ochre pl-3 space-y-1">
              <div className="font-medium text-ink">
                Small-k pairing NFS:{" "}
                <code className="font-mono text-[11px] text-ochre">
                  L
                  <Sub>
                    q
                    <sup className="text-[0.82em] leading-none relative -top-[0.32em] align-baseline ml-[0.5px]">
                      k
                    </sup>
                  </Sub>
                  [1/3, (64/9)<Sup>1/3</Sup>]
                </code>
              </div>
              <p className="leading-relaxed text-ink-body">
                Applies <span className="font-medium text-ink">only</span> to curves with small
                embedding degree <code className="font-mono text-[11px] text-ink">k</code> (for
                instance <code className="font-mono text-[11px] text-ink">k = 2</code> supersingular{" "}
                <code className="font-mono text-[11px] text-ink">SS-256</code>, where{" "}
                <code className="font-mono text-[11px] text-ink">
                  log<Sub>2</Sub>(ops) ≈ {formatExpNumber(selNfs2)}
                </code>{" "}
                at <code className="font-mono text-[11px] text-ink">b = {selectedBits.toLocaleString("en-US")}</code>
                ). Does not apply to ordinary prime curves such as secp256k1 or P-256, where{" "}
                <code className="font-mono text-[11px] text-ink">k ≈ N</code>.
              </p>
            </div>

            <div className="border-l-2 border-moss pl-3 space-y-1">
              <div className="font-medium text-ink">
                Shor’s algorithm:{" "}
                <code className="font-mono text-[11px] text-moss">
                  O(b<Sup>3</Sup>) logical gates · O(b) logical qubits
                </code>
              </div>
              <p className="leading-relaxed text-ink-body">
                Requires a fault-tolerant quantum computer, not classical hardware. At{" "}
                <code className="font-mono text-[11px] text-ink">
                  b = {selectedBits.toLocaleString("en-US")}
                </code>
                , rough logical circuit scale is{" "}
                <Pow2 exp={Math.round(selShor)} approx suffix="logical gates" /> and{" "}
                <code className="font-mono text-[11px] text-ink">
                  ~{(selectedBits * 9).toLocaleString("en-US")}
                </code>{" "}
                logical qubits before quantum error correction overhead (incomparable with classical
                bit-ops).
              </p>
            </div>
          </div>
        </div>
      </div>
      )}
    </section>
  );
}
