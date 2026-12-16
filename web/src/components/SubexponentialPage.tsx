import { useMemo, useState } from "react";
import { Link } from "react-router";
import { ArrowLeft, ChevronRight, ExternalLink } from "@/components/icons";
import { Pow2, Sub, Sup } from "@/components/MathText";
import { SubexponentialDemoStage } from "@/components/SubexponentialDemoStage";
import { SubexponentialSection } from "@/components/SubexponentialSection";
import { cn } from "@/lib/format";

type HorizonView = "far" | "deployed";

interface HorizonPreset {
  bits: number;
  label: string;
  tag?: string;
  plainNote: string;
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

const BARE_CROSSOVER_B = 417.94;
const TIGHT_CROSSOVER_B = 14448.9;
const STRICT_CROSSOVER_B = 647171.4;

const FAR_PRESETS: readonly HorizonPreset[] = [
  {
    bits: 256,
    label: "256b",
    tag: "secp256k1 / P-256",
    plainNote:
      "Real-world 256-bit keys (Bitcoin, TLS, SSH; Ed25519 uses ceiling b = 253 inside a 255-bit field) sit far left of every crossover. Pollard’s rho remains far cheaper.",
  },
  {
    bits: 418,
    label: "418b",
    tag: "bare lead",
    plainNote:
      "Even dropping all lower-order overhead, the bare leading term only crosses Pollard’s rho near 418 bits; concrete models still exceed log_2(ops) ≈ 1,190.",
  },
  {
    bits: 521,
    label: "521b",
    tag: "P-521",
    plainNote:
      "Largest standard NIST prime curve: the bare leading term dips 23 below rho, while concrete lower-order models remain over 1,070 higher in log_2(ops).",
  },
  {
    bits: 14449,
    label: "14.4k",
    tag: "tightened cross",
    plainNote:
      "Illustrative crossover for the tightened lower-order model (~7.2k log_2 ops matching Pollard’s rho); unoptimized preprint constants still sit near ~48k.",
  },
  {
    bits: 647171,
    label: "647k",
    tag: "preprint scale",
    plainNote:
      "Illustrative crossover for unoptimized preprint constants (~324k log_2 ops); tightened models are already ~6× smaller in exponent.",
  },
  {
    bits: 4194304,
    label: "4M",
    tag: "far horizon",
    plainNote:
      "Full asymptotic separation: Pollard’s rho climbs to log_2 ≈ 2.1M while all three L_q[1/2] models stay between 33k and 826k.",
  },
];

const DEPLOYED_PRESETS: readonly HorizonPreset[] = [
  { bits: 128, label: "128b", tag: "ECDLP-128", plainNote: "Pollard’s rho (64) sits ~598 below the tightened model (662)." },
  { bits: 192, label: "192b", tag: "P-192", plainNote: "Pollard’s rho (96) remains far below concrete overhead (~810)." },
  {
    bits: 256,
    label: "256b",
    tag: "secp256k1 / P-256",
    plainNote: "Production 256-bit curves: Pollard’s rho (128) sits 808 below the tightened model (936) in log_2(ops).",
  },
  { bits: 384, label: "384b", tag: "P-384", plainNote: "Bare leading term (199) nears rho (192); concrete models stay above 1,140." },
  { bits: 418, label: "418b", tag: "bare lead", plainNote: "Bare asymptotic leading term meets b/2 at 209; concrete models stay above 1,190." },
  { bits: 521, label: "521b", tag: "P-521", plainNote: "Largest standard prime curve: concrete overhead keeps rho faster by >1,070 in log_2(ops)." },
  { bits: 1024, label: "1,024b", plainNote: "Hypothetical 1024-bit curve: sublinear slope bends far below b/2 (512), though concrete overhead is ~1.9k." },
  { bits: 1536, label: "1,536b", plainNote: "Hypothetical 1536-bit curve: bare lead (442) sits 326 under rho (768); tightened model is ~2.3k." },
];

const VB_W = 860;
const VB_H = 368;
const PAD_L = 56;
const PAD_R = 176;
const PAD_T = 28;
const PAD_B = 44;
const PLOT_W = VB_W - PAD_L - PAD_R;
const PLOT_H = VB_H - PAD_T - PAD_B;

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
    const b = Math.pow(2, FAR_LOG_B_MIN + ((FAR_LOG_B_MAX - FAR_LOG_B_MIN) * i) / steps);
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

function formatExp(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 10_000) return `${(val / 1_000).toFixed(1)}k`;
  if (val >= 1_000) return Math.round(val).toLocaleString("en-US");
  return val.toFixed(1);
}

function formatDelta(d: number): string {
  const sign = d >= 0 ? "+" : "−";
  const a = Math.abs(d);
  if (a < 0.15) return "crossing";
  if (a >= 1_000_000) return `${sign}${(a / 1_000_000).toFixed(2)}M`;
  if (a >= 10_000) return `${sign}${(a / 1_000).toFixed(1)}k`;
  if (a >= 1_000) return `${sign}${Math.round(a).toLocaleString("en-US")}`;
  return `${sign}${a.toFixed(1)}`;
}

export function SubexponentialPage() {
  const [horizonView, setHorizonView] = useState<HorizonView>("far");
  const [selectedBits, setSelectedBits] = useState<number>(256);
  const [showMathDrawer, setShowMathDrawer] = useState<boolean>(false);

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

  const presets = horizonView === "far" ? FAR_PRESETS : DEPLOYED_PRESETS;
  const activePreset =
    presets.find((p) => p.bits === selectedBits) ??
    presets.reduce((best, p) =>
      Math.abs(p.bits - selectedBits) < Math.abs(best.bits - selectedBits) ? p : best
    );

  const selRho = rhoLog2(selectedBits);
  const selBare = zhangBareLeadLog2(selectedBits);
  const selTight = zhangTightenedLog2(selectedBits);
  const selStrict = zhangStrictLog2(selectedBits);
  const selNfs2 = pairingK2NfsLog2(selectedBits);
  const selShor = shorLogicalLog2(selectedBits);

  return (
    <main className="mx-auto w-full max-w-[920px] flex-1 px-5 sm:px-8 pt-7 pb-14 space-y-12">
      {/* 1. Calm Header & Gentle Plain-English Lead-In */}
      <header className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <Link
            to="/algorithms"
            className="inline-flex items-center gap-1.5 py-1 text-ink-secondary hover:text-oxblood transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to algorithms</span>
          </Link>
          <a
            href="https://github.com/kzoacn/math"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-oxblood hover:underline"
          >
            <span>Zhang, ec-dlog preprint (Dec 2026)</span>
            <ExternalLink className="h-3 w-3 shrink-0" />
          </a>
        </div>

        <div className="max-w-[66ch] space-y-2.5">
          <h1 className="font-editorial text-[28px] sm:text-[34px] font-medium tracking-[-0.02em] text-ink leading-[1.08]">
            How the Dec 2026 subexponential attack works
          </h1>
          <p className="text-sm leading-relaxed text-ink-body">
            For forty years, every general attack on elliptic curve keys worked like wandering
            through a maze hoping two random walks collide (Pollard’s{" "}
            <code className="font-mono text-xs text-ink">ρ</code>). In December 2026, Kaiyi Zhang
            posted a preprint (currently under independent mathematical review) proposing a
            different route: play 20 Questions over the key range by asking whether the secret key
            sits in the left half or the right half.
          </p>
          <p className="text-sm leading-relaxed text-ink-body">
            Press <span className="font-medium text-ink">Play demo</span> below to watch all four
            visual moves on a small 19-point curve, then see where the claimed{" "}
            <code className="font-mono text-xs text-oxblood">
              L<Sub>q</Sub>[1/2, √12]
            </code>{" "}
            scaling sits against real 256-bit keys.
          </p>
        </div>

        {/* 3-beat plain-English orientation strip (zero jargon wall, zero SaaS cards) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 border-t border-t-ink/24 border-b border-b-ink/12 py-3.5 text-xs">
          <div className="space-y-1">
            <div className="font-editorial italic text-sm text-ink">Old way: random walk</div>
            <p className="leading-relaxed text-ink-body">
              Pollard’s ρ treats curve points as opaque dots and waits for a birthday collision (~
              <Pow2 exp={128} /> ops at 256 bits).
            </p>
          </div>
          <div className="space-y-1">
            <div className="font-editorial italic text-sm text-oxblood">New idea: exact halving</div>
            <p className="leading-relaxed text-ink-body">
              Pinch the curve into a loop so an entire interval can be tested at once via spinning
              phase sums, cutting the range in half each round.
            </p>
          </div>
          <div className="space-y-1">
            <div className="font-editorial italic text-sm text-moss">Practical bottom line</div>
            <p className="leading-relaxed text-ink-body">
              Faster asymptotically on giant curves, but concrete overhead keeps 64–521-bit
              production curves far below crossover.
            </p>
          </div>
        </div>
      </header>

      {/* 2. HERO PRESS-PLAY 4-ACT VISUAL DEMO */}
      <SubexponentialDemoStage />

      {/* 3. VISUAL CONTEXT: DOES THIS THREATEN 256-BIT CURVES? */}
      <section id="context" className="space-y-5 pt-4 border-t border-ink/18 scroll-mt-28 sm:scroll-mt-20">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
          <div className="max-w-[64ch] space-y-1.5">
            <h2 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink leading-tight">
              Does this threaten 256-bit curves?
            </h2>
            <p className="text-sm leading-relaxed text-ink-body">
              Not at deployed sizes. Asymptotically,{" "}
              <code className="font-mono text-xs text-oxblood">
                L<Sub>q</Sub>[1/2, √12]
              </code>{" "}
              bends below Pollard’s <code className="font-mono text-xs text-ink">b/2</code> line,
              yet clearing denominators and lattice prefactors push modeled crossovers out to
              thousands of bits.
            </p>
          </div>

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

        {/* Bit-size selector strip */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs">
          <span className="font-editorial italic text-ink mr-1">Inspect key size:</span>
          {presets.map((p) => (
            <button
              key={p.bits}
              type="button"
              onClick={() => setSelectedBits(p.bits)}
              className={cn(
                "px-2 py-0.5 font-mono text-[11px] border transition-colors cursor-pointer tabular",
                p.bits === activePreset.bits
                  ? "border-oxblood bg-oxblood/10 text-oxblood font-medium"
                  : "border-ink/18 text-ink-secondary hover:border-ink/35 hover:text-ink"
              )}
            >
              {p.label}
              {p.tag ? ` (${p.tag})` : ""}
            </button>
          ))}
        </div>

        {/* Visual Classical-Only Complexity Plot FIRST */}
        <div className="border-t border-t-ink/24 border-b border-b-ink/12 bg-paper-lift/65 py-2">
          <svg
            viewBox={`0 0 ${VB_W} ${VB_H}`}
            role="img"
            aria-label={
              horizonView === "far"
                ? "Far-horizon log-log comparison of classical Pollard's rho against three Zhang L_q[1/2] models from 64 bits to 4 million bits"
                : "Deployed-range linear comparison of classical Pollard's rho against Zhang's bare leading term and tightened model from 64 to 1,536 bits"
            }
            className="w-full h-auto block"
          >
            {horizonView === "far" ? (
              <>
                <rect
                  x={xFar(64)}
                  y={PAD_T}
                  width={xFar(521) - xFar(64)}
                  height={PLOT_H}
                  fill="var(--accent-oxblood)"
                  opacity="0.045"
                />
                {FAR_Y_TICKS.map((tk) => (
                  <g key={tk.w}>
                    <line
                      x1={PAD_L}
                      y1={yFar(tk.w)}
                      x2={PAD_L + PLOT_W}
                      y2={yFar(tk.w)}
                      stroke="var(--rule-hairline)"
                      strokeWidth="1"
                    />
                    <text
                      x={PAD_L - 8}
                      y={yFar(tk.w) + 4}
                      textAnchor="end"
                      fontSize="11"
                      fontFamily="IBM Plex Mono, monospace"
                      fill="var(--ink-muted)"
                    >
                      {tk.label}
                    </text>
                  </g>
                ))}
                {FAR_X_TICKS.map((tk) => (
                  <g key={tk.b}>
                    <line
                      x1={xFar(tk.b)}
                      y1={PAD_T}
                      x2={xFar(tk.b)}
                      y2={PAD_T + PLOT_H}
                      stroke="var(--rule-hairline)"
                      strokeWidth="1"
                    />
                    <text
                      x={xFar(tk.b)}
                      y={PAD_T + PLOT_H + 17}
                      textAnchor="middle"
                      fontSize="11"
                      fontFamily="IBM Plex Mono, monospace"
                      fill="var(--ink-muted)"
                    >
                      {tk.label}
                    </text>
                  </g>
                ))}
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
                <polyline points={farPaths.strict} fill="none" stroke="var(--ink-muted)" strokeWidth="1.6" strokeDasharray="2 3" />
                <polyline points={farPaths.tight} fill="none" stroke="var(--accent-ochre)" strokeWidth="2.1" />
                <polyline points={farPaths.bare} fill="none" stroke="var(--accent-oxblood)" strokeWidth="1.8" strokeDasharray="6 4" />
                <polyline points={farPaths.rho} fill="none" stroke="var(--ink-primary)" strokeWidth="2.3" />
                {[
                  { b: BARE_CROSSOVER_B, y: rhoLog2(BARE_CROSSOVER_B), col: "var(--accent-oxblood)", lbl: "~418b" },
                  { b: TIGHT_CROSSOVER_B, y: rhoLog2(TIGHT_CROSSOVER_B), col: "var(--accent-ochre)", lbl: "~14.4k" },
                  { b: STRICT_CROSSOVER_B, y: rhoLog2(STRICT_CROSSOVER_B), col: "var(--ink-secondary)", lbl: "~647k" },
                ].map((m) => (
                  <g key={m.lbl}>
                    <circle cx={xFar(m.b)} cy={yFar(m.y)} r="4" fill="var(--bg-paper-lift)" stroke={m.col} strokeWidth="2" />
                    <text
                      x={xFar(m.b) + 8}
                      y={yFar(m.y) + 16}
                      fontSize="11"
                      fontFamily="IBM Plex Mono, monospace"
                      fontWeight="600"
                      fill={m.col}
                      paintOrder="stroke"
                      stroke="var(--bg-paper-lift)"
                      strokeWidth="4"
                    >
                      {m.lbl}
                    </text>
                  </g>
                ))}
                {[
                  { y: yFar(rhoLog2(4194304)), col: "var(--ink-primary)", txt: "Pollard's ρ (b/2)" },
                  { y: yFar(zhangStrictLog2(4194304)), col: "var(--ink-secondary)", txt: "Preprint scale (dotted)" },
                  { y: yFar(zhangTightenedLog2(4194304)), col: "var(--accent-ochre)", txt: "Tightened model" },
                  { y: yFar(zhangBareLeadLog2(4194304)), col: "var(--accent-oxblood)", txt: "Bare lead √12 (dashed)" },
                ].map((l) => (
                  <text key={l.txt} x={PAD_L + PLOT_W + 10} y={l.y + 4} fontSize="11" fontFamily="IBM Plex Mono, monospace" fill={l.col}>
                    {l.txt}
                  </text>
                ))}
              </>
            ) : (
              <>
                <rect
                  x={xDep(64)}
                  y={PAD_T}
                  width={xDep(521) - xDep(64)}
                  height={PLOT_H}
                  fill="var(--accent-oxblood)"
                  opacity="0.045"
                />
                {DEP_Y_TICKS.map((w) => (
                  <g key={w}>
                    <line x1={PAD_L} y1={yDep(w)} x2={PAD_L + PLOT_W} y2={yDep(w)} stroke="var(--rule-hairline)" strokeWidth="1" />
                    <text x={PAD_L - 8} y={yDep(w) + 4} textAnchor="end" fontSize="11" fontFamily="IBM Plex Mono, monospace" fill="var(--ink-muted)">
                      {w}
                    </text>
                  </g>
                ))}
                {DEP_X_TICKS.map((b) => (
                  <g key={b}>
                    <line x1={xDep(b)} y1={PAD_T} x2={xDep(b)} y2={PAD_T + PLOT_H} stroke="var(--rule-hairline)" strokeWidth="1" />
                    <text x={xDep(b)} y={PAD_T + PLOT_H + 17} textAnchor="middle" fontSize="11" fontFamily="IBM Plex Mono, monospace" fill="var(--ink-muted)">
                      {b}b
                    </text>
                  </g>
                ))}
                {selectedBits <= DEP_B_MAX && (
                  <line x1={xDep(selectedBits)} y1={PAD_T} x2={xDep(selectedBits)} y2={PAD_T + PLOT_H} stroke="var(--accent-oxblood)" strokeWidth="1" strokeDasharray="3 3" opacity="0.55" />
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
                <polyline points={depPaths.tight} fill="none" stroke="var(--accent-ochre)" strokeWidth="2.1" />
                <polyline points={depPaths.bare} fill="none" stroke="var(--accent-oxblood)" strokeWidth="1.8" strokeDasharray="6 4" />
                <polyline points={depPaths.rho} fill="none" stroke="var(--ink-primary)" strokeWidth="2.3" />
                <circle cx={xDep(BARE_CROSSOVER_B)} cy={yDep(rhoLog2(BARE_CROSSOVER_B))} r="4" fill="var(--bg-paper-lift)" stroke="var(--accent-oxblood)" strokeWidth="2" />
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
                <text x={PAD_L + PLOT_W + 10} y={yDep(zhangTightenedLog2(1536)) + 4} fontSize="11" fontFamily="IBM Plex Mono, monospace" fill="var(--accent-ochre)">
                  Tightened model
                </text>
                <text x={PAD_L + PLOT_W + 10} y={yDep(rhoLog2(1536)) + 4} fontSize="11" fontFamily="IBM Plex Mono, monospace" fill="var(--ink-primary)">
                  Pollard's ρ (b/2)
                </text>
                <text x={PAD_L + PLOT_W + 10} y={yDep(zhangBareLeadLog2(1536)) + 4} fontSize="11" fontFamily="IBM Plex Mono, monospace" fill="var(--accent-oxblood)">
                  Bare lead √12 (dashed)
                </text>
                <text x={PAD_L + PLOT_W + 10} y={PAD_T + 14} fontSize="11" fontFamily="IBM Plex Mono, monospace" fill="var(--ink-muted)">
                  Preprint scale &gt; 4.5k ↑
                </text>
              </>
            )}
            <text x={PAD_L + PLOT_W / 2} y={VB_H - 8} textAnchor="middle" fontSize="11" fontFamily="Archivo, sans-serif" fill="var(--ink-secondary)">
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

        {/* Crisp 4-number readout strip for the selected bit size */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-b border-ink/12 pb-3 font-mono text-xs tabular">
          <div>
            <div className="font-sans text-[11px] text-ink-muted">Pollard’s ρ (baseline)</div>
            <div className="text-ink font-semibold">log<Sub>2</Sub> ≈ {formatExp(selRho)}</div>
          </div>
          <div>
            <div className="font-sans text-[11px] text-ink-muted">Bare leading √12</div>
            <div className="text-oxblood font-semibold">
              {formatExp(selBare)}{" "}
              <span className="text-[11px] font-normal text-ink-muted">({formatDelta(selBare - selRho)})</span>
            </div>
          </div>
          <div>
            <div className="font-sans text-[11px] text-ink-muted">Tightened model</div>
            <div className="text-ochre font-semibold">
              {formatExp(selTight)}{" "}
              <span className="text-[11px] font-normal text-ink-muted">({formatDelta(selTight - selRho)})</span>
            </div>
          </div>
          <div>
            <div className="font-sans text-[11px] text-ink-muted">Preprint scale</div>
            <div className="text-ink-secondary font-semibold">
              {formatExp(selStrict)}{" "}
              <span className="text-[11px] font-normal text-ink-muted">({formatDelta(selStrict - selRho)})</span>
            </div>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-ink-body">{activePreset.plainNote}</p>

        {/* Compact separated strip for Pairing NFS & Shor */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 text-xs">
          <div className="border-l-2 border-ochre pl-3 space-y-0.5">
            <div className="font-medium text-ink">
              Different assumption: small-k pairing NFS (log<Sub>2</Sub> ≈ {formatExp(selNfs2)} at k = 2)
            </div>
            <p className="text-ink-body leading-relaxed">
              Applies only to pairing-friendly curves with small embedding degree{" "}
              <code className="font-mono text-[11px] text-ink">k</code> (such as supersingular{" "}
              <code className="font-mono text-[11px] text-ink">SS-256</code>), not ordinary prime
              curves like secp256k1 or P-256.
            </p>
          </div>
          <div className="border-l-2 border-moss pl-3 space-y-0.5">
            <div className="font-medium text-ink">
              Different hardware: Shor’s algorithm (<Pow2 exp={Math.round(selShor)} approx suffix="logical gates" />)
            </div>
            <p className="text-ink-body leading-relaxed">
              Fault-tolerant quantum model scaling as{" "}
              <code className="font-mono text-[11px] text-ink">O(b<Sup>3</Sup>)</code> logical gates
              and ~{(selectedBits * 9).toLocaleString("en-US")} logical qubits before error
              correction overhead.
            </p>
          </div>
        </div>

        {/* Quiet disclosure for exact plotted formulas & caveats */}
        <details className="border-t border-ink/12 pt-3 text-xs text-ink-body">
          <summary className="cursor-pointer select-none font-mono text-[11px] text-ink-secondary hover:text-oxblood">
            Model formulas, units &amp; caveats (illustrative bit-op envelopes vs. group-op baseline)
          </summary>
          <div className="mt-2.5 space-y-1.5 font-mono text-[11px] text-ink-body leading-relaxed">
            <div>• Pollard’s ρ: b/2 generic curve group ops (O(√N)).</div>
            <div>• Bare leading term: √12·√(b log<Sub>2</Sub> b) claimed leading proxy (crosses b/2 near 418b).</div>
            <div>• Tightened model: √12·√(b log<Sub>2</Sub> b) + 47√b + 27 heuristic lower-order fit anchored near log<Sub>2</Sub> ≈ 936 at b = 256 (crosses near 14.4k).</div>
            <div>• Preprint scale: √12·√(b log<Sub>2</Sub> b) + 387√b + 12 heuristic fit anchored near literal preprint constants log<Sub>2</Sub> ≈ 6,361 at b = 256 (crosses near 647k).</div>
            <div className="text-ink-muted pt-1">
              Crossings compare bit-operation upper bounds with group-operation counts; they are
              illustrative scale landmarks rather than measured runtime break-even points.
            </div>
          </div>
        </details>
      </section>

      {/* 4. PROGRESSIVE DISCLOSURE: FULL EXACT EQUATIONS & WORKED E/F_17 VERIFICATION */}
      <section id="under-the-hood" className="border-t border-t-ink/24 pt-5 space-y-4">
        <button
          type="button"
          aria-expanded={showMathDrawer}
          onClick={() => setShowMathDrawer((v) => !v)}
          className="w-full flex items-center justify-between gap-3 text-left group cursor-pointer"
        >
          <div className="space-y-0.5">
            <div className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink group-hover:text-oxblood transition-colors leading-tight">
              Under the hood: exact equations &amp; worked 𝔽<Sub>17</Sub> verification
            </div>
            <p className="text-xs text-ink-muted">
              Optional technical deep dive: full 4×4 radix cube, Ω(v) zero-inverter formula, Tate
              deformation in k[[S]], 3×3 nodal phase matrix, 8-child Gram recovery check, and √12
              derivation.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 font-mono text-xs text-oxblood shrink-0">
            <span>{showMathDrawer ? "Hide math" : "Expand math"}</span>
            <ChevronRight
              className={cn("h-4 w-4 transition-transform", showMathDrawer && "rotate-90")}
            />
          </span>
        </button>

        {showMathDrawer && (
          <div className="pt-4">
            <SubexponentialSection embedded />
          </div>
        )}
      </section>
    </main>
  );
}
