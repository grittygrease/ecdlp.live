import { useMemo, useState, type ReactNode } from "react";
import { ExternalLink } from "@/components/icons";
import { Pow2, Sub, Sup } from "@/components/MathText";
import { cn } from "@/lib/format";

type ViewMode = "far" | "deployed";

interface Milestone {
  bits: number;
  shortLabel: string;
  tabLabel?: string;
  curveLabel: string;
  isProduction?: boolean;
  concreteNote: ReactNode;
}

const FAR_MILESTONES: readonly Milestone[] = [
  {
    bits: 256,
    shortLabel: "256b",
    tabLabel: "256b (secp256k1 / P-256)",
    curveLabel: "secp256k1 / P-256 / Ed25519 (deployed)",
    concreteNote: (
      <>
        Deployed 256-bit curves sit on the far left of the horizon: Pollard’s ρ (<Pow2 exp={128} />)
        beats tightened models (<Pow2 exp={936} approx />) by ~800 bits and literal paper bounds (
        <Pow2 exp={6361} approx />) by &gt;6,200 bits.
      </>
    ),
  },
  {
    bits: 521,
    shortLabel: "521b",
    tabLabel: "521b (P-521)",
    curveLabel: "P-521 (top deployed curve)",
    concreteNote:
      "Bare leading term (238b) has just crossed Pollard’s ρ (261b), while tightened concrete (~1.3k bits) and strict paper (~9.1k bits) remain far above ρ.",
  },
  {
    bits: 4096,
    shortLabel: "4k",
    tabLabel: "4k",
    curveLabel: "4,096-bit curve",
    concreteNote:
      "Pollard’s ρ reaches 2,048 bits while tightened concrete ec-dlog (~3,803 bits) closes rapidly with half the log-log slope.",
  },
  {
    bits: 16384,
    shortLabel: "16k",
    tabLabel: "16k (tightened crossover)",
    curveLabel: "16,384-bit curve (past tightened crossover)",
    concreteNote:
      "Past the ~14.4k-bit tightened concrete crossover: tightened ec-dlog (~7.7k bits) now beats Pollard’s ρ (8.2k bits), while strict paper bounds (~51k bits) still trail.",
  },
  {
    bits: 65536,
    shortLabel: "64k",
    tabLabel: "64k",
    curveLabel: "65,536-bit curve",
    concreteNote:
      "Tightened ec-dlog (~15.6k bits) is less than half of Pollard’s ρ (32.8k bits); strict paper scale (~103k bits) is within a factor of ~3 of ρ.",
  },
  {
    bits: 262144,
    shortLabel: "256k",
    tabLabel: "256k",
    curveLabel: "262,144-bit curve",
    concreteNote:
      "Pollard’s ρ (131k bits) approaches the literal strict paper scale (~206k bits) before the full worst-case crossover near ~647k bits.",
  },
  {
    bits: 1048576,
    shortLabel: "1M",
    tabLabel: "1M (strict crossover)",
    curveLabel: "1,048,576-bit curve (past strict crossover)",
    concreteNote:
      "Past the ~647k-bit literal worst-case crossover: even unoptimized strict paper bounds (~412k bits) now beat Pollard’s ρ (524k bits).",
  },
  {
    bits: 4194304,
    shortLabel: "4M",
    tabLabel: "4M",
    curveLabel: "4,194,304-bit curve",
    concreteNote:
      "Full asymptotic separation: all three L[1/2] envelopes (33k bare, 130k tightened, 826k strict) sit far below Pollard’s ρ (2.1M bits).",
  },
];

const MILESTONES: readonly Milestone[] = [
  {
    bits: 128,
    shortLabel: "128b",
    curveLabel: "ECDLP-128 / SS-128",
    concreteNote: (
      <>
        Far above Pollard’s ρ; concrete overhead exceeds <Pow2 exp={500} suffix="bit-ops" />.
      </>
    ),
  },
  {
    bits: 192,
    shortLabel: "192b",
    curveLabel: "P-192 (Legacy)",
    concreteNote: (
      <>
        Still far above <Pow2 exp={96} /> Pollard’s ρ; lower-order terms dominate.
      </>
    ),
  },
  {
    bits: 256,
    shortLabel: "256b",
    curveLabel: "secp256k1 / P-256 / Ed25519",
    isProduction: true,
    concreteNote: (
      <>
        Tightened models sit near <Pow2 exp={900} /> to <Pow2 exp={1500} suffix="bit-ops" /> (over{" "}
        <Pow2 exp={6000} /> under literal paper bounds) vs. <Pow2 exp={127} approx /> Pollard’s ρ.
      </>
    ),
  },
  {
    bits: 384,
    shortLabel: "384b",
    curveLabel: "P-384 (Production)",
    isProduction: true,
    concreteNote: (
      <>
        Bare leading term (199b) nears Pollard’s ρ (192b), but full lower-order overhead remains
        well above <Pow2 exp={1000} suffix="bit-ops" />.
      </>
    ),
  },
  {
    bits: 521,
    shortLabel: "521b",
    curveLabel: "P-521 (Production)",
    isProduction: true,
    concreteNote:
      "Bare leading term (238b) dips below Pollard’s ρ (261b), yet concrete Tate clearing and lattice costs still favor ρ.",
  },
  {
    bits: 1024,
    shortLabel: "1024b",
    curveLabel: "Hypothetical 1024-bit curve",
    concreteNote: (
      <>
        Sublinear √(n log<Sub>2</Sub> n) slope pulls far below n/2; full crossover depends on
        tightening lower-order constants.
      </>
    ),
  },
  {
    bits: 1536,
    shortLabel: "1536b",
    curveLabel: "Hypothetical 1536-bit curve",
    concreteNote:
      "Leading term (442b) is well under Pollard’s ρ (768b), illustrating the asymptotic L[1/2] separation.",
  },
];

const N_MIN = 64;
const N_MAX = 1536;
const Y_MIN = 0;
const Y_MAX = 1024;

// SVG coordinate frame (860 x 384 inside 920px architectural spine)
const VB_W = 860;
const VB_H = 384;
const PAD_L = 58;
const PAD_R = 174;
const PAD_T = 30;
const PAD_B = 46;
const PLOT_W = VB_W - PAD_L - PAD_R;
const PLOT_H = VB_H - PAD_T - PAD_B;

// Far horizon log2-log2 bounds: n in [2^6 = 64, 2^22 = 4,194,304], log2_work in [2^4 = 16, 2^21 = 2,097,152]
const FAR_LOG_N_MIN = 6;
const FAR_LOG_N_MAX = 22;
const FAR_LOG_Y_MIN = 4;
const FAR_LOG_Y_MAX = 21;
const FAR_X_TICKS: readonly { n: number; label: string }[] = [
  { n: 64, label: "64b" },
  { n: 256, label: "256b" },
  { n: 1024, label: "1k" },
  { n: 4096, label: "4k" },
  { n: 16384, label: "16k" },
  { n: 65536, label: "64k" },
  { n: 262144, label: "256k" },
  { n: 1048576, label: "1M" },
  { n: 4194304, label: "4M" },
];
const FAR_Y_TICKS: readonly { w: number; label: string }[] = [
  { w: 32, label: "32" },
  { w: 128, label: "128" },
  { w: 1024, label: "1k" },
  { w: 8192, label: "8k" },
  { w: 65536, label: "64k" },
  { w: 524288, label: "512k" },
  { w: 2097152, label: "2M" },
];

const TIGHTENED_CROSSOVER_N = 14448.9;
const STRICT_CROSSOVER_N = 647171.4;

const SQRT_12 = Math.sqrt(12);
const NFS_C = Math.cbrt(64 / 9);
const LN2 = Math.LN2;

function rhoLog2(n: number): number {
  return 0.5 * n;
}

function zhangLeadingLog2(n: number): number {
  return SQRT_12 * Math.sqrt(n * Math.log2(n));
}

/**
 * Illustrative concrete lower-order envelope showing the o(1) overhead gap
 * (Tate clearing height, auxiliary CRT primes, and 2^{O(s)} lattice prefactor).
 * Scaled smoothly so 256b sits near the ~940b tightened model region while still
 * growing sublinearly at larger n.
 */
function zhangOverheadEnvelopeLog2(n: number): number {
  const lead = zhangLeadingLog2(n);
  return lead + 47 * Math.sqrt(n) + 27;
}

/** Literal as-written strict paper scale calibrated to ~6,361b at n = 256. */
function zhangStrictLog2(n: number): number {
  return zhangLeadingLog2(n) + 387 * Math.sqrt(n) + 12;
}

/** Pairing target-field NFS L_{p^2}[1/3, (64/9)^(1/3)] for k = 2 supersingular curves. */
function pairingK2NfsLog2(n: number): number {
  const lnQ = 2 * n * LN2;
  return (NFS_C / LN2) * Math.cbrt(lnQ) * Math.pow(Math.log(lnQ), 2 / 3);
}

/** Rough logical-gate count O((log n)^3) for fault-tolerant Shor circuits (log2 scale). */
function shorLogicalLog2(n: number): number {
  return 3 * Math.log2(n) + 8;
}

function xOf(n: number): number {
  return PAD_L + ((n - N_MIN) / (N_MAX - N_MIN)) * PLOT_W;
}

function yOf(log2Ops: number): number {
  const clamped = Math.max(Y_MIN, Math.min(Y_MAX, log2Ops));
  return PAD_T + PLOT_H - ((clamped - Y_MIN) / (Y_MAX - Y_MIN)) * PLOT_H;
}

function buildPolyline(fn: (n: number) => number, nStart = N_MIN, nEnd = N_MAX, steps = 96): string {
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const n = nStart + ((nEnd - nStart) * i) / steps;
    const val = fn(n);
    if (val > Y_MAX + 12) continue;
    pts.push(`${xOf(n).toFixed(1)},${yOf(val).toFixed(1)}`);
  }
  return pts.join(" ");
}

function buildOverheadBandPath(): string {
  const steps = 84;
  const upper: string[] = [];
  const lower: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const n = N_MIN + ((N_MAX - N_MIN) * i) / steps;
    const x = xOf(n).toFixed(1);
    const yTop = yOf(Math.min(Y_MAX, zhangOverheadEnvelopeLog2(n))).toFixed(1);
    const yBot = yOf(Math.min(Y_MAX, zhangLeadingLog2(n))).toFixed(1);
    upper.push(`${x},${yTop}`);
    lower.unshift(`${x},${yBot}`);
  }
  return `M ${upper.join(" L ")} L ${lower.join(" L ")} Z`;
}

function xFar(n: number): number {
  const ln = Math.max(FAR_LOG_N_MIN, Math.min(FAR_LOG_N_MAX, Math.log2(n)));
  return PAD_L + ((ln - FAR_LOG_N_MIN) / (FAR_LOG_N_MAX - FAR_LOG_N_MIN)) * PLOT_W;
}

function yFar(log2Ops: number): number {
  const ly = Math.max(FAR_LOG_Y_MIN, Math.min(FAR_LOG_Y_MAX, Math.log2(Math.max(16, log2Ops))));
  return PAD_T + PLOT_H - ((ly - FAR_LOG_Y_MIN) / (FAR_LOG_Y_MAX - FAR_LOG_Y_MIN)) * PLOT_H;
}

function buildFarPolyline(fn: (n: number) => number, steps = 112): string {
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const logN = FAR_LOG_N_MIN + ((FAR_LOG_N_MAX - FAR_LOG_N_MIN) * i) / steps;
    const n = Math.pow(2, logN);
    pts.push(`${xFar(n).toFixed(1)},${yFar(fn(n)).toFixed(1)}`);
  }
  return pts.join(" ");
}

function buildFarBandPath(): string {
  const steps = 96;
  const upper: string[] = [];
  const lower: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const n = Math.pow(2, FAR_LOG_N_MIN + ((FAR_LOG_N_MAX - FAR_LOG_N_MIN) * i) / steps);
    const x = xFar(n).toFixed(1);
    upper.push(`${x},${yFar(zhangStrictLog2(n)).toFixed(1)}`);
    lower.unshift(`${x},${yFar(zhangLeadingLog2(n)).toFixed(1)}`);
  }
  return `M ${upper.join(" L ")} L ${lower.join(" L ")} Z`;
}

function formatCompactExponent(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 10_000) return `${Math.round(val / 1000)}k`;
  if (val >= 1_000) return `${(val / 1000).toFixed(1)}k`;
  return val >= 100 ? `${Math.round(val)}` : val.toFixed(1);
}

function CompactPow2({ val, approx, suffix }: { val: number; approx?: boolean; suffix?: string }) {
  if (val < 1000) {
    return (
      <Pow2
        exp={val >= 100 ? Math.round(val) : Number(val.toFixed(1))}
        approx={approx}
        suffix={suffix}
      />
    );
  }
  return (
    <span>
      {approx ? "~" : ""}2<Sup>{formatCompactExponent(val)}</Sup>
      {suffix ? ` ${suffix}` : ""}
    </span>
  );
}

// Bare leading-term crossover: sqrt(12) * sqrt(n * log2(n)) = n / 2 at n ≈ 417.9 bits
const LEADING_CROSSOVER_N = 417.9;
const LEADING_CROSSOVER_Y = rhoLog2(LEADING_CROSSOVER_N);

const X_TICKS = [128, 256, 384, 521, 768, 1024, 1536] as const;
const Y_TICKS = [0, 128, 256, 512, 768, 1024] as const;

export function SubexponentialContextPlate() {
  const [viewMode, setViewMode] = useState<ViewMode>("far");
  const [selectedBits, setSelectedBits] = useState<number>(256);

  const farPaths = useMemo(
    () => ({
      rho: buildFarPolyline(rhoLog2),
      lead: buildFarPolyline(zhangLeadingLog2),
      tightened: buildFarPolyline(zhangOverheadEnvelopeLog2),
      strict: buildFarPolyline(zhangStrictLog2),
      band: buildFarBandPath(),
      nfsK2: buildFarPolyline(pairingK2NfsLog2),
      shor: buildFarPolyline(shorLogicalLog2),
    }),
    []
  );

  const paths = useMemo(
    () => ({
      rho: buildPolyline(rhoLog2),
      zhangLead: buildPolyline(zhangLeadingLog2),
      zhangOverhead: buildPolyline(zhangOverheadEnvelopeLog2, 64, 620, 64),
      overheadBand: buildOverheadBandPath(),
      nfsK2: buildPolyline(pairingK2NfsLog2),
      shor: buildPolyline(shorLogicalLog2),
    }),
    []
  );

  const activeMilestones = viewMode === "far" ? FAR_MILESTONES : MILESTONES;
  const active =
    activeMilestones.find((m) => m.bits === selectedBits) ??
    activeMilestones.find((m) => m.bits === 256) ??
    activeMilestones[0];
  const selX = xOf(active.bits);
  const selRho = rhoLog2(active.bits);
  const selLead = zhangLeadingLog2(active.bits);
  const selTight = zhangOverheadEnvelopeLog2(active.bits);
  const selStrict = zhangStrictLog2(active.bits);
  const selNfs = pairingK2NfsLog2(active.bits);
  const selShor = shorLogicalLog2(active.bits);

  const handleModeSwitch = (nextMode: ViewMode) => {
    setViewMode(nextMode);
    const nextList = nextMode === "far" ? FAR_MILESTONES : MILESTONES;
    if (!nextList.some((m) => m.bits === selectedBits)) {
      setSelectedBits(256);
    }
  };

  const crossX = xOf(LEADING_CROSSOVER_N);
  const crossY = yOf(LEADING_CROSSOVER_Y);
  const prodX = xOf(256);
  const concreteDotY = yOf(936);

  return (
    <section
      id="subexponential"
      className="mx-auto w-full max-w-[920px] px-5 sm:px-8 space-y-6 scroll-mt-20"
    >
      <div className="max-w-[66ch] space-y-2.5">
        <h2 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink leading-tight">
          The Dec 2026 subexponential algorithm in context
        </h2>
        <p className="text-sm leading-relaxed text-ink-body">
          In December 2026, Kaiyi Zhang published a preprint (
          <a
            href="https://github.com/kzoacn/math"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-0.5 text-oxblood hover:underline"
          >
            <code className="font-mono text-xs">ec-dlog</code>
            <ExternalLink className="h-2.5 w-2.5 shrink-0" />
          </a>
          , under independent mathematical review) proposing the first deterministic classical
          subexponential algorithm for arbitrary elliptic curves, with leading exponent{" "}
          <code className="font-mono text-xs text-oxblood">
            L<Sub>q</Sub>[1/2, √12]
          </code>
          . Extending the axis far beyond deployed sizes shows all three{" "}
          <code className="font-mono text-xs text-ink">L[1/2]</code> envelopes crossing beneath
          Pollard’s <code className="font-mono text-xs text-ink">ρ</code>: near{" "}
          <code className="font-mono text-xs text-ink">~418b</code> for the bare leading term,{" "}
          <code className="font-mono text-xs text-ink">~14.4k</code> bits for tightened concrete
          models, and <code className="font-mono text-xs text-ink">~647k</code> bits under literal
          worst-case paper constants.
        </p>
      </div>

      {/* Engraved Complexity Context Plate */}
      <div className="space-y-3">
        {/* Scale switcher + compact archival legend */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div
            role="tablist"
            aria-label="Complexity horizon scale"
            className="flex flex-nowrap items-center gap-x-4 overflow-x-auto max-w-full border-b border-ink/12 text-xs [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <button
              role="tab"
              type="button"
              aria-selected={viewMode === "far"}
              onClick={() => handleModeSwitch("far")}
              className={cn(
                "pb-1.5 -mb-px border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0",
                viewMode === "far"
                  ? "border-oxblood text-ink font-medium"
                  : "border-transparent text-ink-secondary hover:text-ink"
              )}
            >
              Far horizon · 64b–4M bits (log-log)
            </button>
            <button
              role="tab"
              type="button"
              aria-selected={viewMode === "deployed"}
              onClick={() => handleModeSwitch("deployed")}
              className={cn(
                "pb-1.5 -mb-px border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0",
                viewMode === "deployed"
                  ? "border-oxblood text-ink font-medium"
                  : "border-transparent text-ink-secondary hover:text-ink"
              )}
            >
              Deployed zoom · 64b–1,536b (linear)
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-ink-secondary">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-[2px] w-4 bg-ink" aria-hidden="true" />
              <span>Pollard’s ρ</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-oxblood">
              <span className="inline-block h-[2px] w-4 bg-oxblood" aria-hidden="true" />
              <span>
                Zhang L<Sub>q</Sub>[1/2]
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-ochre">
              <span className="inline-block h-[2px] w-4 bg-ochre" aria-hidden="true" />
              <span>k = 2 NFS L[1/3]</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-moss">
              <span className="inline-block h-[2px] w-4 bg-moss" aria-hidden="true" />
              <span>Shor</span>
            </span>
          </div>
        </div>

        {/* Open-paper top/bottom hairline SVG engraving */}
        <div className="border-y border-ink/18 bg-paper-lift overflow-hidden">
          {viewMode === "far" ? (
            <svg
              viewBox={`0 0 ${VB_W} ${VB_H}`}
              className="block w-full h-auto"
              role="img"
              aria-label="Far-horizon log-log complexity comparison from 64 bits to 4 million bits showing Pollard's rho, Zhang's December 2026 L[1/2] bare leading term crossing at ~418b, tightened concrete model crossing at ~14.4k bits, literal strict paper scale crossing at ~647k bits, k=2 pairing NFS L[1/3], and Shor's algorithm"
            >
              <defs>
                <pattern
                  id="ecdlp-far-hatch"
                  width="8"
                  height="8"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(35)"
                >
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="8"
                    stroke="var(--accent-oxblood)"
                    strokeOpacity="0.14"
                    strokeWidth="1"
                  />
                </pattern>
              </defs>

              {/* Deployed ecdlp.live zone (64b..521b) subtle archival wash */}
              <rect
                x={xFar(64)}
                y={PAD_T}
                width={xFar(521) - xFar(64)}
                height={PLOT_H}
                fill="var(--ink-primary)"
                fillOpacity="0.035"
              />
              <line
                x1={xFar(521)}
                x2={xFar(521)}
                y1={PAD_T}
                y2={PAD_T + PLOT_H}
                stroke="var(--ink-primary)"
                strokeOpacity="0.18"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <text
                x={(xFar(64) + xFar(521)) / 2}
                y={PAD_T - 9}
                textAnchor="middle"
                fontFamily='"Newsreader", Georgia, serif'
                fontStyle="italic"
                fontSize="12"
                fill="var(--ink-secondary)"
              >
                ecdlp.live (64–521b)
              </text>

              {/* Horizontal log2 grid */}
              {FAR_Y_TICKS.map((yt) => {
                const y = yFar(yt.w);
                return (
                  <g key={yt.w}>
                    <line
                      x1={PAD_L}
                      x2={VB_W - PAD_R}
                      y1={y}
                      y2={y}
                      stroke="var(--ink-primary)"
                      strokeOpacity="0.08"
                      strokeWidth="1"
                    />
                    <text
                      x={PAD_L - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      fontFamily='"IBM Plex Mono", ui-monospace, monospace'
                      fontSize="11"
                      fill="var(--ink-muted)"
                    >
                      {yt.label}
                    </text>
                  </g>
                );
              })}

              {/* Bottom baseline rule */}
              <line
                x1={PAD_L}
                x2={VB_W - PAD_R}
                y1={PAD_T + PLOT_H}
                y2={PAD_T + PLOT_H}
                stroke="var(--ink-primary)"
                strokeOpacity="0.24"
                strokeWidth="1"
              />

              {/* Vertical log2 grid ticks */}
              {FAR_X_TICKS.map((xt) => {
                const x = xFar(xt.n);
                return (
                  <g key={xt.n}>
                    <line
                      x1={x}
                      x2={x}
                      y1={PAD_T}
                      y2={PAD_T + PLOT_H}
                      stroke="var(--ink-primary)"
                      strokeOpacity="0.06"
                      strokeWidth="1"
                    />
                    <text
                      x={x}
                      y={PAD_T + PLOT_H + 17}
                      textAnchor="middle"
                      fontFamily='"IBM Plex Mono", ui-monospace, monospace'
                      fontSize="11"
                      fill={xt.n === active.bits ? "var(--accent-oxblood)" : "var(--ink-muted)"}
                      fontWeight={xt.n === active.bits ? 600 : 400}
                    >
                      {xt.label}
                    </text>
                  </g>
                );
              })}

              {/* Axis captions */}
              <text
                x={PAD_L - 42}
                y={PAD_T + PLOT_H / 2}
                textAnchor="middle"
                transform={`rotate(-90 ${PAD_L - 42} ${PAD_T + PLOT_H / 2})`}
                fontFamily='"Archivo", ui-sans-serif, sans-serif'
                fontSize="11"
                fill="var(--ink-muted)"
              >
                log<tspan baselineShift="sub" fontSize="8">2</tspan> work (log scale)
              </text>
              <text
                x={PAD_L + PLOT_W / 2}
                y={VB_H - 8}
                textAnchor="middle"
                fontFamily='"Archivo", ui-sans-serif, sans-serif'
                fontSize="11"
                fill="var(--ink-muted)"
              >
                Elliptic curve prime-order bit size n (log scale · 64 bits to 4 million bits)
              </text>

              {/* Shaded lower-order o(1) envelope between strict paper scale and bare leading term */}
              <path d={farPaths.band} fill="url(#ecdlp-far-hatch)" />
              <path d={farPaths.band} fill="var(--accent-oxblood)" fillOpacity="0.045" />

              {/* Selected-n vertical crosshair */}
              <line
                x1={xFar(active.bits)}
                x2={xFar(active.bits)}
                y1={PAD_T}
                y2={PAD_T + PLOT_H}
                stroke="var(--accent-oxblood)"
                strokeOpacity="0.34"
                strokeWidth="1.2"
              />

              {/* Curves */}
              <polyline
                points={farPaths.strict}
                fill="none"
                stroke="var(--accent-oxblood)"
                strokeOpacity="0.52"
                strokeDasharray="2 3"
                strokeWidth="1.35"
              />
              <polyline
                points={farPaths.tightened}
                fill="none"
                stroke="var(--accent-oxblood)"
                strokeOpacity="0.78"
                strokeDasharray="6 3"
                strokeWidth="1.6"
              />
              <polyline
                points={farPaths.rho}
                fill="none"
                stroke="var(--ink-primary)"
                strokeWidth="2.1"
              />
              <polyline
                points={farPaths.lead}
                fill="none"
                stroke="var(--accent-oxblood)"
                strokeWidth="2.1"
              />
              <polyline
                points={farPaths.nfsK2}
                fill="none"
                stroke="var(--accent-ochre)"
                strokeDasharray="6 3"
                strokeWidth="1.8"
              />
              <polyline
                points={farPaths.shor}
                fill="none"
                stroke="var(--accent-moss)"
                strokeWidth="1.6"
              />

              {/* Three exact crossover markers along Pollard's rho line */}
              <circle
                cx={xFar(LEADING_CROSSOVER_N)}
                cy={yFar(rhoLog2(LEADING_CROSSOVER_N))}
                r="3.8"
                fill="var(--accent-oxblood)"
              />
              <text
                x={xFar(LEADING_CROSSOVER_N) + 8}
                y={yFar(rhoLog2(LEADING_CROSSOVER_N)) + 14}
                fontFamily='"IBM Plex Mono", ui-monospace, monospace'
                fontSize="11"
                fill="var(--ink-secondary)"
                stroke="var(--bg-paper-lift)"
                strokeWidth="3.5"
                strokeLinejoin="round"
                paintOrder="stroke"
              >
                bare leading crossover (~418b)
              </text>

              <circle
                cx={xFar(TIGHTENED_CROSSOVER_N)}
                cy={yFar(rhoLog2(TIGHTENED_CROSSOVER_N))}
                r="4"
                fill="var(--bg-paper-lift)"
                stroke="var(--accent-oxblood)"
                strokeWidth="1.9"
              />
              <text
                x={xFar(TIGHTENED_CROSSOVER_N) + 9}
                y={yFar(rhoLog2(TIGHTENED_CROSSOVER_N)) + 15}
                fontFamily='"IBM Plex Mono", ui-monospace, monospace'
                fontSize="11"
                fill="var(--accent-oxblood)"
                stroke="var(--bg-paper-lift)"
                strokeWidth="3.5"
                strokeLinejoin="round"
                paintOrder="stroke"
              >
                tightened crossover (~14.4k)
              </text>

              <circle
                cx={xFar(STRICT_CROSSOVER_N)}
                cy={yFar(rhoLog2(STRICT_CROSSOVER_N))}
                r="3.8"
                fill="var(--bg-paper-lift)"
                stroke="var(--accent-oxblood)"
                strokeOpacity="0.8"
                strokeWidth="1.6"
              />
              <text
                x={xFar(STRICT_CROSSOVER_N) - 8}
                y={yFar(rhoLog2(STRICT_CROSSOVER_N)) - 11}
                textAnchor="end"
                fontFamily='"IBM Plex Mono", ui-monospace, monospace'
                fontSize="11"
                fill="var(--ink-secondary)"
                stroke="var(--bg-paper-lift)"
                strokeWidth="3.5"
                strokeLinejoin="round"
                paintOrder="stroke"
              >
                strict paper (~647k)
              </text>

              {/* Selected-n intercept dots */}
              <circle cx={xFar(active.bits)} cy={yFar(selRho)} r="3.5" fill="var(--ink-primary)" />
              <circle cx={xFar(active.bits)} cy={yFar(selLead)} r="3.5" fill="var(--accent-oxblood)" />
              <circle
                cx={xFar(active.bits)}
                cy={yFar(selTight)}
                r="3.2"
                fill="var(--bg-paper-lift)"
                stroke="var(--accent-oxblood)"
                strokeWidth="1.6"
              />
              <circle cx={xFar(active.bits)} cy={yFar(selNfs)} r="3" fill="var(--accent-ochre)" />
              <circle cx={xFar(active.bits)} cy={yFar(selShor)} r="2.8" fill="var(--accent-moss)" />

              {/* Right-margin direct curve labels (y = 30, 54, 103, 138, 200, 298) */}
              <g fontFamily='"Archivo", ui-sans-serif, sans-serif' fontSize="11">
                <text
                  x={VB_W - PAD_R + 10}
                  y={yFar(rhoLog2(4194304)) + 4}
                  fill="var(--ink-primary)"
                  fontWeight="600"
                >
                  Pollard’s ρ · n/2
                </text>
                <text
                  x={VB_W - PAD_R + 10}
                  y={yFar(zhangStrictLog2(4194304)) + 4}
                  fill="var(--accent-oxblood)"
                  fillOpacity="0.82"
                >
                  ec-dlog · strict paper
                </text>
                <text
                  x={VB_W - PAD_R + 10}
                  y={yFar(zhangOverheadEnvelopeLog2(4194304)) + 4}
                  fill="var(--accent-oxblood)"
                  fontWeight="600"
                >
                  ec-dlog · tightened
                </text>
                <text
                  x={VB_W - PAD_R + 10}
                  y={yFar(zhangLeadingLog2(4194304)) + 4}
                  fill="var(--accent-oxblood)"
                  fontWeight="600"
                >
                  L[1/2, √12] · bare lead
                </text>
                <text
                  x={VB_W - PAD_R + 10}
                  y={yFar(pairingK2NfsLog2(4194304)) + 4}
                  fill="var(--accent-ochre)"
                  fontWeight="600"
                >
                  k = 2 NFS · L[1/3]
                </text>
                <text
                  x={VB_W - PAD_R + 10}
                  y={yFar(shorLogicalLog2(4194304)) + 4}
                  fill="var(--accent-moss)"
                  fontWeight="600"
                >
                  Shor · O(log<tspan baselineShift="super" fontSize="8">3</tspan> n)
                </text>
              </g>
            </svg>
          ) : (
            <svg
              viewBox={`0 0 ${VB_W} ${VB_H}`}
              className="block w-full h-auto"
              role="img"
              aria-label="Asymptotic and concrete complexity comparison of Pollard's rho, Zhang's December 2026 L[1/2] Tate-degeneration algorithm, k=2 pairing NFS L[1/3], and Shor's algorithm across 64 to 1536 bits"
            >
            <defs>
              <pattern
                id="ecdlp-overhead-hatch"
                width="8"
                height="8"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(35)"
              >
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="8"
                  stroke="var(--accent-oxblood)"
                  strokeOpacity="0.16"
                  strokeWidth="1"
                />
              </pattern>
            </defs>

            {/* Horizontal hairline grid */}
            {Y_TICKS.map((yt) => {
              const y = yOf(yt);
              return (
                <g key={yt}>
                  <line
                    x1={PAD_L}
                    x2={VB_W - PAD_R}
                    y1={y}
                    y2={y}
                    stroke="var(--ink-primary)"
                    strokeOpacity={yt === 0 ? 0.24 : 0.08}
                    strokeWidth="1"
                  />
                  <text
                    x={PAD_L - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    fontFamily='"IBM Plex Mono", ui-monospace, monospace'
                    fontSize="11"
                    fill="var(--ink-muted)"
                  >
                    {yt}
                  </text>
                </g>
              );
            })}

            {/* Vertical grid ticks */}
            {X_TICKS.map((xt) => {
              const x = xOf(xt);
              return (
                <g key={xt}>
                  <line
                    x1={x}
                    x2={x}
                    y1={PAD_T}
                    y2={PAD_T + PLOT_H}
                    stroke="var(--ink-primary)"
                    strokeOpacity={xt === 256 ? 0.16 : 0.06}
                    strokeDasharray={xt === 256 ? "3 3" : undefined}
                    strokeWidth="1"
                  />
                  <text
                    x={x}
                    y={PAD_T + PLOT_H + 17}
                    textAnchor="middle"
                    fontFamily='"IBM Plex Mono", ui-monospace, monospace'
                    fontSize="11"
                    fill={xt === selectedBits ? "var(--accent-oxblood)" : "var(--ink-muted)"}
                    fontWeight={xt === selectedBits ? 600 : 400}
                  >
                    {xt}b
                  </text>
                </g>
              );
            })}

            {/* Axis captions */}
            <text
              x={PAD_L - 40}
              y={PAD_T + PLOT_H / 2}
              textAnchor="middle"
              transform={`rotate(-90 ${PAD_L - 40} ${PAD_T + PLOT_H / 2})`}
              fontFamily='"Archivo", ui-sans-serif, sans-serif'
              fontSize="11"
              fill="var(--ink-muted)"
            >
              log<tspan baselineShift="sub" fontSize="8">2</tspan> work (bit-ops / gates)
            </text>
            <text
              x={PAD_L + PLOT_W / 2}
              y={VB_H - 8}
              textAnchor="middle"
              fontFamily='"Archivo", ui-sans-serif, sans-serif'
              fontSize="11"
              fill="var(--ink-muted)"
            >
              Elliptic curve prime-order bit size n
            </text>

            {/* Shaded concrete o(1) lower-order overhead band above bare leading term */}
            <path d={paths.overheadBand} fill="url(#ecdlp-overhead-hatch)" />
            <path d={paths.overheadBand} fill="var(--accent-oxblood)" fillOpacity="0.045" />

            {/* Subtle 256-bit deployed zone callout positioned cleanly above top rule */}
            <text
              x={prodX}
              y={PAD_T - 9}
              textAnchor="middle"
              fontFamily='"Newsreader", Georgia, serif'
              fontStyle="italic"
              fontSize="12"
              fill="var(--ink-secondary)"
            >
              256b deployed curves
            </text>

            {/* Concrete 256b tightened model marker + arrow showing o(1) gap above leading term */}
            <line
              x1={prodX}
              x2={prodX}
              y1={yOf(zhangLeadingLog2(256)) - 4}
              y2={concreteDotY + 5}
              stroke="var(--accent-oxblood)"
              strokeOpacity="0.45"
              strokeDasharray="2 3"
              strokeWidth="1.2"
            />
            <circle
              cx={prodX}
              cy={concreteDotY}
              r="3.8"
              fill="var(--bg-paper-lift)"
              stroke="var(--accent-oxblood)"
              strokeWidth="1.8"
            />
            <text
              x={prodX + 8}
              y={concreteDotY + 3.5}
              fontFamily='"IBM Plex Mono", ui-monospace, monospace'
              fontSize="11"
              fill="var(--accent-oxblood)"
            >
              256b concrete o(1) gap (~900b+, &gt;6000b strict)
            </text>

            {/* Interactive selected-n crosshair */}
            <line
              x1={selX}
              x2={selX}
              y1={PAD_T}
              y2={PAD_T + PLOT_H}
              stroke="var(--accent-oxblood)"
              strokeOpacity="0.34"
              strokeWidth="1.2"
            />

            {/* Curves */}
            <polyline
              points={paths.zhangOverhead}
              fill="none"
              stroke="var(--accent-oxblood)"
              strokeOpacity="0.52"
              strokeDasharray="4 4"
              strokeWidth="1.3"
            />
            <polyline
              points={paths.rho}
              fill="none"
              stroke="var(--ink-primary)"
              strokeWidth="2"
            />
            <polyline
              points={paths.zhangLead}
              fill="none"
              stroke="var(--accent-oxblood)"
              strokeWidth="2.1"
            />
            <polyline
              points={paths.nfsK2}
              fill="none"
              stroke="var(--accent-ochre)"
              strokeDasharray="6 3"
              strokeWidth="1.8"
            />
            <polyline
              points={paths.shor}
              fill="none"
              stroke="var(--accent-moss)"
              strokeWidth="1.6"
            />

            {/* Bare leading-term crossover marker (~418b) */}
            <circle
              cx={crossX}
              cy={crossY}
              r="3.6"
              fill="var(--accent-oxblood)"
            />
            <text
              x={crossX + 8}
              y={crossY + 14}
              fontFamily='"IBM Plex Mono", ui-monospace, monospace'
              fontSize="11"
              fill="var(--ink-secondary)"
            >
              bare leading crossover (~418b)
            </text>

            {/* Selected-n intercept dots */}
            <circle cx={selX} cy={yOf(selRho)} r="3.6" fill="var(--ink-primary)" />
            <circle cx={selX} cy={yOf(selLead)} r="3.6" fill="var(--accent-oxblood)" />
            <circle cx={selX} cy={yOf(selNfs)} r="3.2" fill="var(--accent-ochre)" />
            <circle cx={selX} cy={yOf(selShor)} r="3" fill="var(--accent-moss)" />

            {/* Right-margin direct curve labels (strictly outside plot area, zero overlap) */}
            <g fontFamily='"Archivo", ui-sans-serif, sans-serif' fontSize="11">
              <text
                x={VB_W - PAD_R + 10}
                y={yOf(rhoLog2(N_MAX)) + 4}
                fill="var(--ink-primary)"
                fontWeight="600"
              >
                Pollard’s ρ · n/2
              </text>
              <text
                x={VB_W - PAD_R + 10}
                y={yOf(zhangLeadingLog2(N_MAX)) + 1}
                fill="var(--accent-oxblood)"
                fontWeight="600"
              >
                Zhang L[1/2, √12]
              </text>
              <text
                x={VB_W - PAD_R + 10}
                y={yOf(zhangLeadingLog2(N_MAX)) + 14}
                fontFamily='"IBM Plex Mono", ui-monospace, monospace'
                fontSize="11"
                fill="var(--ink-muted)"
              >
                bare leading term
              </text>
              <text
                x={VB_W - PAD_R + 10}
                y={yOf(pairingK2NfsLog2(N_MAX)) + 4}
                fill="var(--accent-ochre)"
                fontWeight="600"
              >
                k = 2 NFS · L[1/3]
              </text>
              <text
                x={VB_W - PAD_R + 10}
                y={yOf(shorLogicalLog2(N_MAX)) + 3}
                fill="var(--accent-moss)"
                fontWeight="600"
              >
                Shor · O(log<tspan baselineShift="super" fontSize="8">3</tspan> n)
              </text>
            </g>
          </svg>
          )}
        </div>

        {/* Interactive bit-size specimen selector (single-row scrollable on 390px mobile) */}
        <div
          role="tablist"
          aria-label="Inspect curve bit sizes"
          className="flex flex-nowrap items-center gap-x-4 sm:gap-x-5 overflow-x-auto max-w-full border-b border-ink/12 text-xs [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {activeMilestones.map((m) => (
            <button
              key={m.bits}
              role="tab"
              type="button"
              aria-selected={active.bits === m.bits}
              onClick={() => setSelectedBits(m.bits)}
              className={cn(
                "pb-2 -mb-px border-b-2 font-mono transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular",
                active.bits === m.bits
                  ? "border-oxblood text-ink font-medium"
                  : "border-transparent text-ink-secondary hover:text-ink"
              )}
            >
              {m.tabLabel ??
                `${m.shortLabel}${m.bits === 256 ? " (P-256 / secp256k1)" : m.bits === 521 ? " (P-521)" : ""}`}
            </button>
          ))}
        </div>

        {/* Selected-n live comparison readout */}
        <div className="border-l-2 border-oxblood/45 pl-3.5 py-1 space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
            <span className="font-semibold text-ink">{active.curveLabel}</span>
            <span className="font-mono text-[11px] text-ink-muted tabular">
              n = {active.bits.toLocaleString("en-US")} bits
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-x-4 gap-y-2 font-mono text-xs tabular">
            <div>
              <div className="font-sans text-[11px] text-ink-muted">Pollard’s ρ</div>
              <div className="text-ink font-medium">
                <CompactPow2 val={selRho} suffix="ops" />
              </div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-ink-muted">
                Zhang bare L<Sub>q</Sub>[1/2]
              </div>
              <div className="text-oxblood font-medium">
                <CompactPow2 val={selLead} suffix="lead" />
              </div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-ink-muted">Tightened model</div>
              <div className="text-oxblood font-medium">
                <CompactPow2 val={selTight} approx />
              </div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-ink-muted">Strict paper scale</div>
              <div className="text-ink-secondary font-medium">
                <CompactPow2 val={selStrict} approx />
              </div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-ink-muted">k = 2 NFS / Shor</div>
              <div className="text-ochre font-medium">
                <CompactPow2 val={selNfs} approx />{" "}
                <span className="text-ink-muted">/</span>{" "}
                <span className="text-moss">
                  <CompactPow2 val={selShor} approx />
                </span>
              </div>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">{active.concreteNote}</p>
        </div>
      </div>

      {/* Three concise contextual notes, open-paper columns */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8 border-t border-ink/12 pt-5 text-xs">
        <div className="space-y-1.5">
          <h3 className="font-semibold text-ink">Why generic bounds did not stop it</h3>
          <p className="text-ink-body leading-[1.6]">
            Shoup’s <code className="font-mono text-[11px] text-ink">Ω(√n)</code> lower bound
            applies only to black-box algorithms that add and compare opaque group handles.{" "}
            <code className="font-mono text-[11px] text-ink">ec-dlog</code> uses the curve equation
            directly, deforming it over{" "}
            <code className="font-mono text-[11px] text-ink">k[[S]]</code> to a nodal cubic where
            the group law becomes multiplicative.
          </p>
        </div>
        <div className="space-y-1.5">
          <h3 className="font-semibold text-ink">Why L[1/2] differs from pairing L[1/3]</h3>
          <p className="text-ink-body leading-[1.6]">
            Pairing transfers map a 256-bit supersingular curve into a 512-bit finite field where
            cubic-root <code className="font-mono text-[11px] text-ink">L[1/3]</code> sieving breaks{" "}
            <code className="font-mono text-[11px] text-ink">SS-256</code> today. A square-root{" "}
            <code className="font-mono text-[11px] text-ink">L[1/2]</code> exponent bends much more
            slowly and carries heavy lattice and interpolation factors.
          </p>
        </div>
        <div className="space-y-1.5">
          <h3 className="font-semibold text-ink">Status on deployed curves</h3>
          <p className="text-ink-body leading-[1.6]">
            Every 64–521-bit curve on ecdlp.live remains far below concrete crossover. Even with
            short-endomorphism (<code className="font-mono text-[11px] text-ink">√6</code>)
            refinements on <code className="font-mono text-[11px] text-ink">secp256k1</code>,
            Pollard’s <code className="font-mono text-[11px] text-ink">ρ</code> (
            <Pow2 exp={127} />) remains the practical classical record.
          </p>
        </div>
      </div>
    </section>
  );
}
