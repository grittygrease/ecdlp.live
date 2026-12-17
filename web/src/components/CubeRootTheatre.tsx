import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Play, RotateCcw, Square, StepForward } from "@/components/icons";
import { Sub, Sup } from "@/components/MathText";
import {
  centeredCoord,
  computeCubeRootTrace,
  formatFp2,
  type CubeRootTrace,
  type SubproductTreeNode,
} from "@/lib/cubeRootTrace";
import { cn } from "@/lib/format";

export type CubeRootAct = 0 | 1 | 2 | 3;

interface ActMeta {
  readonly id: CubeRootAct;
  readonly shortTab: string;
  readonly title: ReactNode;
  readonly goal: ReactNode;
}

const ACTS: readonly ActMeta[] = [
  {
    id: 0,
    shortTab: "1. Fold",
    title: "Fold 8 conjugates into one real fingerprint",
    goal: (
      <>
        Because <span className="font-mono text-xs text-ink">k = 2</span> divides{" "}
        <span className="font-mono text-xs text-ink">d = 8</span>, mirror pairs in{" "}
        <span className="font-mono text-xs text-ink">
          𝔽<Sub>p<Sup>2</Sup></Sub>
        </span>{" "}
        cancel to <span className="font-mono text-xs text-ink">0i</span>.
      </>
    ),
  },
  {
    id: 1,
    shortTab: "2. Tree",
    title: (
      <>
        Pack the walk into one fraction{" "}
        <span className="font-mono">N(X)/D(X)</span>
      </>
    ),
    goal: (
      <>
        Pairing conjugates at the leaves drops the whole tree into{" "}
        <span className="font-mono text-xs text-ink">
          𝔽<Sub>p</Sub>[X]
        </span>
        .
      </>
    ),
  },
  {
    id: 2,
    shortTab: "3. Collide",
    title: "Stream two lists until fingerprints collide",
    goal: (
      <>
        Two lists of length{" "}
        <span className="font-mono text-xs text-ink">
          M ≈ r<Sup>1/3</Sup>
        </span>{" "}
        collide on a shared base-field fingerprint.
      </>
    ),
  },
  {
    id: 3,
    shortTab: "4. Recover",
    title: "Binary-search 8 entries for secret a",
    goal: (
      <>
        Computing{" "}
        <span className="font-mono text-xs text-ink">
          w = z<Sup>eB/eA</Sup>
        </span>{" "}
        isolates <span className="font-mono text-xs text-ink">g<Sup>h</Sup></span>; 3 lookups reveal{" "}
        <span className="font-mono text-xs text-ink">a</span>.
      </>
    ),
  },
];

const ACT_DURATION_MS = 3800;
const PRESET_SECRETS = [41, 7, 73] as const;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - (1 - x) * (1 - x) * (1 - x);
}

function formatPolyPreview(coeffs: readonly number[], maxTerms = 5): string {
  const parts: string[] = [];
  const limit = Math.min(coeffs.length, maxTerms);
  for (let i = 0; i < limit; i++) {
    const c = coeffs[i];
    if (i === 0) parts.push(`${c}`);
    else if (i === 1) parts.push(`${c}X`);
    else parts.push(`${c}X^${i}`);
  }
  if (coeffs.length > maxTerms) {
    const last = coeffs.length - 1;
    parts.push(`… + ${coeffs[last]}X^${last}`);
  }
  return parts.join(" + ");
}

/** Act 1 Mobile (390px, 1:1 CSS pixels): Full-width 350px complex plane + compact orbit context + tappable 12-coset chips. */
function ActFoldOrbitsMobile({
  trace,
  progress,
  inspectedCoset,
  onInspectCoset,
}: {
  trace: CubeRootTrace;
  progress: number;
  inspectedCoset: number;
  onInspectCoset: (cid: number) => void;
}) {
  const { p, r } = trace.params;
  const activeCoset = trace.cosets[inspectedCoset] ?? trace.cosets[trace.secretCosetId];
  const activeSet = new Set(activeCoset.exponents);
  const pairs = [0, 2, 4, 6].map((idx) => ({
    e1: activeCoset.exponents[idx],
    e2: activeCoset.exponents[idx + 1],
    p1: activeCoset.points[idx],
    p2: activeCoset.points[idx + 1],
  }));

  const collapse = easeOutCubic((progress - 0.1) / 0.7);
  const px0 = 20;
  const px1 = 330;
  const pyMid = 102;
  const pyHalf = 74;
  const mapRe = (re: number) => px0 + (re / (p - 1)) * (px1 - px0);
  const mapIm = (im: number) => pyMid - (centeredCoord(im) / ((p - 1) / 2)) * pyHalf;
  const fpX = mapRe(activeCoset.fingerprint);

  const mcx = 32;
  const mcy = 32;
  const mR = 25;
  const miniPos = (e: number) => {
    const theta = ((e - 1) / (r - 1)) * Math.PI * 2 - Math.PI / 2;
    return { x: mcx + mR * Math.cos(theta), y: mcy + mR * Math.sin(theta) };
  };

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-2 text-xs text-ink-secondary">
        <span>
          4 mirror pairs in 𝔽<Sub>1163<Sup>2</Sup></Sub>
        </span>
        <span className="font-mono text-oxblood font-semibold tabular">
          {collapse > 0.65 ? `T = ${activeCoset.fingerprint} + 0i` : "Im sums to 0"}
        </span>
      </div>

      <svg
        viewBox="0 0 350 204"
        role="img"
        aria-label="Act 1: Four conjugate pairs collapsing onto the real axis Im = 0 to form one base-field fingerprint"
        className="w-full h-auto block select-none"
      >
        <line
          x1={px0}
          y1={pyMid}
          x2={px1}
          y2={pyMid}
          stroke="var(--ink-primary)"
          strokeOpacity={0.28 + 0.25 * collapse}
          strokeWidth={1.2 + 0.5 * collapse}
        />
        <line x1={px0} y1={pyMid - pyHalf} x2={px0} y2={pyMid + pyHalf} stroke="var(--ink-primary)" strokeOpacity="0.16" strokeWidth="1" />
        <text x={px0 + 6} y={pyMid - pyHalf + 11} fill="var(--ink-muted)" fontSize="11" className="font-sans">
          +Im
        </text>
        <text x={px0 + 6} y={pyMid + pyHalf - 2} fill="var(--ink-muted)" fontSize="11" className="font-sans">
          -Im
        </text>
        <text x={px1} y={pyMid - pyHalf + 11} textAnchor="end" fill="var(--ink-muted)" fontSize="11" className="font-sans">
          Real axis: Im = 0 (𝔽<tspan dy="2.5" fontSize="8.5">1163</tspan><tspan dy="-2.5">)</tspan>
        </text>
        <text x={px0} y={pyMid + pyHalf + 18} fill="var(--ink-muted)" fontSize="11" className="font-mono">
          0
        </text>
        <text x={px1} y={pyMid + pyHalf + 18} textAnchor="end" fill="var(--ink-muted)" fontSize="11" className="font-mono">
          1162
        </text>

        {trace.cosets.map((c) => (
          <line
            key={c.id}
            x1={mapRe(c.fingerprint)}
            y1={pyMid - 3}
            x2={mapRe(c.fingerprint)}
            y2={pyMid + 3}
            stroke={c.id === activeCoset.id ? "var(--accent-oxblood)" : "var(--ink-muted)"}
            strokeOpacity={c.id === activeCoset.id ? 0.9 : 0.35}
            strokeWidth={c.id === activeCoset.id ? 2 : 1}
          />
        ))}

        {pairs.map((pair, idx) => {
          const x1 = mapRe(pair.p1.re);
          const y1Start = mapIm(pair.p1.im);
          const y2Start = mapIm(pair.p2.im);
          const y1Cur = y1Start + (pyMid - y1Start) * collapse;
          const y2Cur = y2Start + (pyMid - y2Start) * collapse;
          return (
            <g key={idx}>
              <line x1={x1} y1={y1Start} x2={x1} y2={y2Start} stroke="var(--accent-oxblood)" strokeOpacity="0.28" strokeWidth="1.2" strokeDasharray="3 2.5" />
              <circle cx={x1} cy={y1Start} r="2.5" fill="var(--ink-muted)" fillOpacity="0.25" />
              <circle cx={x1} cy={y2Start} r="2.5" fill="var(--ink-muted)" fillOpacity="0.25" />
              <circle cx={x1} cy={y1Cur} r="5.5" fill="var(--tone-teal-accent)" fillOpacity={0.92 - 0.35 * collapse} />
              <circle cx={x1} cy={y2Cur} r="5.5" fill="var(--tone-ochre-accent)" fillOpacity={0.92 - 0.35 * collapse} />
              {collapse > 0.35 && (
                <path
                  d={`M ${x1} ${pyMid} Q ${(x1 + fpX) / 2} ${pyMid - 28 - idx * 7} ${fpX} ${pyMid}`}
                  fill="none"
                  stroke="var(--accent-oxblood)"
                  strokeOpacity={0.28 * ((collapse - 0.35) / 0.65)}
                  strokeWidth="1.4"
                />
              )}
            </g>
          );
        })}

        <g opacity={0.25 + 0.75 * collapse}>
          <circle cx={fpX} cy={pyMid} r={6 + 1.5 * collapse} fill="var(--accent-oxblood)" />
          <circle cx={fpX} cy={pyMid} r={10.5 + 2 * collapse} fill="none" stroke="var(--accent-oxblood)" strokeWidth="1.4" strokeOpacity="0.48" />
          <text
            x={Math.max(px0 + 38, Math.min(px1 - 38, fpX))}
            y={pyMid + 28}
            textAnchor="middle"
            fill="var(--accent-oxblood)"
            fontSize="12"
            fontWeight="600"
            className="font-mono"
          >
            T = {activeCoset.fingerprint}
          </text>
        </g>
      </svg>

      <div className="flex items-center gap-3.5 border-t border-ink/12 pt-3">
        <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true" className="shrink-0">
          <circle cx={mcx} cy={mcy} r={mR} fill="none" stroke="var(--ink-primary)" strokeOpacity="0.16" strokeWidth="1" />
          {pairs.map((pair, idx) => {
            const a = miniPos(pair.e1);
            const b = miniPos(pair.e2);
            return (
              <line key={idx} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--accent-oxblood)" strokeOpacity="0.45" strokeWidth="1" strokeDasharray="2 2" />
            );
          })}
          {Array.from(activeSet).map((e) => {
            const pt = miniPos(e);
            const isSec = e === trace.secret;
            return (
              <circle key={e} cx={pt.x} cy={pt.y} r={isSec ? 3.5 : 2.5} fill={isSec ? "var(--accent-crimson)" : "var(--accent-oxblood)"} />
            );
          })}
        </svg>
        <div className="min-w-0 space-y-0.5">
          <div className="text-sm font-medium text-ink">
            8 exponents → <span className="font-mono text-oxblood">T = {activeCoset.fingerprint}</span>
          </div>
          <div className="text-xs text-ink-secondary">
            Coset {activeCoset.id + 1} of 12
            {activeCoset.id === trace.secretCosetId ? " · holds secret a" : " (96 / 8)"}
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="text-[11px] text-ink-muted">Tap any of the 12 coset fingerprints:</div>
        <div className="grid grid-cols-6 gap-1.5">
          {trace.cosets.map((c) => {
            const isSel = c.id === activeCoset.id;
            const isSec = c.id === trace.secretCosetId;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onInspectCoset(c.id)}
                className={cn(
                  "min-h-[38px] font-mono text-xs border transition-colors cursor-pointer tabular touch-manipulation",
                  isSel
                    ? "border-oxblood bg-oxblood/[0.09] text-oxblood font-semibold"
                    : isSec
                      ? "border-crimson/45 text-crimson hover:border-crimson"
                      : "border-ink/18 text-ink-secondary hover:border-ink/35 hover:text-ink"
                )}
              >
                {c.fingerprint}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** Act 1 Desktop (840px): Clean 96-exponent orbit ring + complex plane + integrated clickable 12-coset rail. */
function ActFoldOrbitsDesktopSvg({
  trace,
  progress,
  inspectedCoset,
  onInspectCoset,
}: {
  trace: CubeRootTrace;
  progress: number;
  inspectedCoset: number;
  onInspectCoset: (cid: number) => void;
}) {
  const { p, r } = trace.params;
  const activeCoset = trace.cosets[inspectedCoset] ?? trace.cosets[trace.secretCosetId];
  const activeSet = new Set(activeCoset.exponents);
  const collapse = easeOutCubic((progress - 0.12) / 0.68);

  const cx = 148;
  const cy = 140;
  const ringR = 96;
  const posForExp = (e: number) => {
    const theta = ((e - 1) / (r - 1)) * Math.PI * 2 - Math.PI / 2;
    return { x: cx + ringR * Math.cos(theta), y: cy + ringR * Math.sin(theta) };
  };

  const px0 = 336;
  const px1 = 816;
  const pyMid = 118;
  const pyHalf = 74;
  const mapRe = (re: number) => px0 + (re / (p - 1)) * (px1 - px0);
  const mapIm = (im: number) => pyMid - (centeredCoord(im) / ((p - 1) / 2)) * pyHalf;
  const pairs = [0, 2, 4, 6].map((idx) => ({
    e1: activeCoset.exponents[idx],
    e2: activeCoset.exponents[idx + 1],
    p1: activeCoset.points[idx],
    p2: activeCoset.points[idx + 1],
  }));
  const fpX = mapRe(activeCoset.fingerprint);

  return (
    <svg
      viewBox="0 0 840 278"
      role="img"
      aria-label="Act 1: Folding an 8-point orbit into a single base-field fingerprint T in F_1163"
      className="w-full h-auto block select-none"
    >
      <text x={cx} y="22" textAnchor="middle" fill="var(--ink-primary)" fontSize="12" fontWeight="600" className="font-sans">
        8-point orbit on 96 exponents
      </text>
      <circle cx={cx} cy={cy} r={ringR} fill="none" stroke="var(--ink-primary)" strokeOpacity="0.14" strokeWidth="1" />
      {pairs.map((pair, idx) => {
        const a = posForExp(pair.e1);
        const b = posForExp(pair.e2);
        return (
          <line key={idx} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--accent-oxblood)" strokeOpacity={0.28 + 0.35 * collapse} strokeWidth="1.2" strokeDasharray="3 2.5" />
        );
      })}
      {Array.from({ length: r - 1 }, (_, idx) => {
        const e = idx + 1;
        const pt = posForExp(e);
        const inActive = activeSet.has(e);
        const isSecret = e === trace.secret;
        return (
          <g key={e}>
            <circle
              cx={pt.x}
              cy={pt.y}
              r={isSecret ? 5.2 : inActive ? 4 : 1.6}
              fill={isSecret ? "var(--accent-crimson)" : inActive ? "var(--accent-oxblood)" : "var(--ink-muted)"}
              fillOpacity={inActive ? 0.95 : 0.28}
            />
            {isSecret && <circle cx={pt.x} cy={pt.y} r="8.5" fill="none" stroke="var(--accent-crimson)" strokeWidth="1.2" strokeOpacity="0.55" />}
          </g>
        );
      })}
      <text x={cx} y={cy - 4} textAnchor="middle" fill="var(--accent-oxblood)" fontSize="12" fontWeight="600" className="font-mono">
        d = 8
      </text>
      <text x={cx} y={cy + 14} textAnchor="middle" fill="var(--ink-secondary)" fontSize="11" className="font-sans">
        96 / 8 = 12 cosets
      </text>

      <line x1="266" y1="118" x2="314" y2="118" stroke="var(--ink-primary)" strokeOpacity="0.22" strokeWidth="1.2" />
      <polygon points="318,118 310,114 310,122" fill="var(--ink-primary)" fillOpacity="0.34" />

      <text x="576" y="22" textAnchor="middle" fill="var(--ink-primary)" fontSize="12" fontWeight="600" className="font-sans">
        Conjugate cancellation onto the real axis (Im = 0)
      </text>
      <line x1={px0} y1={pyMid} x2={px1} y2={pyMid} stroke="var(--ink-primary)" strokeOpacity={0.28 + 0.25 * collapse} strokeWidth={1 + 0.5 * collapse} />
      <line x1={px0} y1={pyMid - pyHalf} x2={px0} y2={pyMid + pyHalf} stroke="var(--ink-primary)" strokeOpacity="0.16" strokeWidth="1" />
      <text x={px0 + 6} y={pyMid - pyHalf + 11} fill="var(--ink-muted)" fontSize="11" className="font-sans">
        +Im
      </text>
      <text x={px0 + 6} y={pyMid + pyHalf - 4} fill="var(--ink-muted)" fontSize="11" className="font-sans">
        -Im
      </text>
      <text x={px1} y={pyMid - pyHalf + 11} textAnchor="end" fill="var(--ink-muted)" fontSize="11" className="font-sans">
        Real axis: Im = 0 (𝔽<tspan dy="2.5" fontSize="8.5">1163</tspan><tspan dy="-2.5">)</tspan>
      </text>

      {pairs.map((pair, idx) => {
        const x1 = mapRe(pair.p1.re);
        const y1Start = mapIm(pair.p1.im);
        const y2Start = mapIm(pair.p2.im);
        const y1Cur = y1Start + (pyMid - y1Start) * collapse;
        const y2Cur = y2Start + (pyMid - y2Start) * collapse;
        return (
          <g key={idx}>
            <line x1={x1} y1={y1Start} x2={x1} y2={y2Start} stroke="var(--accent-oxblood)" strokeOpacity="0.22" strokeWidth="1" strokeDasharray="2.5 2.5" />
            <circle cx={x1} cy={y1Start} r="2.2" fill="var(--ink-muted)" fillOpacity="0.22" />
            <circle cx={x1} cy={y2Start} r="2.2" fill="var(--ink-muted)" fillOpacity="0.22" />
            <circle cx={x1} cy={y1Cur} r="4.5" fill="var(--tone-teal-accent)" fillOpacity={0.9 - 0.35 * collapse} />
            <circle cx={x1} cy={y2Cur} r="4.5" fill="var(--tone-ochre-accent)" fillOpacity={0.9 - 0.35 * collapse} />
            {collapse > 0.35 && (
              <path
                d={`M ${x1} ${pyMid} Q ${(x1 + fpX) / 2} ${pyMid - 28 - idx * 8} ${fpX} ${pyMid}`}
                fill="none"
                stroke="var(--accent-oxblood)"
                strokeOpacity={0.24 * ((collapse - 0.35) / 0.65)}
                strokeWidth="1.2"
              />
            )}
          </g>
        );
      })}

      <g opacity={0.25 + 0.75 * collapse}>
        <circle cx={fpX} cy={pyMid} r={5.5 + 1.5 * collapse} fill="var(--accent-oxblood)" />
        <circle cx={fpX} cy={pyMid} r={9.5 + 2 * collapse} fill="none" stroke="var(--accent-oxblood)" strokeWidth="1.2" strokeOpacity="0.45" />
        <text
          x={Math.max(px0 + 44, Math.min(px1 - 44, fpX))}
          y={pyMid + 26}
          textAnchor="middle"
          fill="var(--accent-oxblood)"
          fontSize="12"
          fontWeight="600"
          className="font-mono"
        >
          T = {activeCoset.fingerprint} + 0i
        </text>
      </g>

      <g transform="translate(0, 224)">
        <text x={px0} y="0" fill="var(--ink-muted)" fontSize="11" className="font-sans">
          12 distinct fingerprints (click any tick)
        </text>
        <line x1={px0} y1="22" x2={px1} y2="22" stroke="var(--ink-primary)" strokeOpacity="0.2" strokeWidth="1" />
        <text x={px0} y="44" fill="var(--ink-muted)" fontSize="11" className="font-mono">
          0
        </text>
        <text x={px1} y="44" textAnchor="end" fill="var(--ink-muted)" fontSize="11" className="font-mono">
          1162
        </text>
        {trace.cosets.map((c) => {
          const tx = mapRe(c.fingerprint);
          const isSelected = c.id === activeCoset.id;
          const isSecretCoset = c.id === trace.secretCosetId;
          return (
            <g key={c.id} onClick={() => onInspectCoset(c.id)} className="cursor-pointer">
              <rect x={tx - 12} y="6" width="24" height="32" fill="transparent" />
              <line
                x1={tx}
                y1={isSelected ? 11 : 16}
                x2={tx}
                y2={isSelected ? 33 : 28}
                stroke={isSelected ? "var(--accent-oxblood)" : isSecretCoset ? "var(--accent-crimson)" : "var(--tone-teal-accent)"}
                strokeWidth={isSelected ? 2.6 : 1.6}
              />
              <circle
                cx={tx}
                cy="22"
                r={isSelected ? 4.2 : 2.8}
                fill={isSelected ? "var(--accent-oxblood)" : isSecretCoset ? "var(--accent-crimson)" : "var(--tone-teal-accent)"}
              />
              {isSelected && (
                <text
                  x={Math.max(px0 + 26, Math.min(px1 - 26, tx))}
                  y="44"
                  textAnchor="middle"
                  fill="var(--accent-oxblood)"
                  fontSize="11"
                  fontWeight="600"
                  className="font-mono"
                >
                  {c.fingerprint}
                </text>
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
}

/** Act 2 Mobile (390px): Left-to-right 4-column HTML bracket with clean SVG connector wires (all text native 11px-12px). */
function ActRationalTreeMobile({
  trace,
  progress,
  selectedNode,
  onSelectNode,
}: {
  trace: CubeRootTrace;
  progress: number;
  selectedNode: { level: number; index: number };
  onSelectNode: (node: { level: number; index: number }) => void;
}) {
  const levels = trace.treeA;
  const levelAlpha = (lvl: number) => (lvl === 0 ? 1 : clamp01((progress - ((lvl - 1) * 0.28 + 0.08)) / 0.26));

  const y0 = [20, 58, 104, 142, 188, 226, 272, 310];
  const y1 = [39, 123, 207, 291];
  const y2 = [81, 249];
  const y3 = [165];
  const ys = [y0, y1, y2, y3];

  const cols = [
    { x0: 0, x1: 88 },
    { x0: 108, x1: 184 },
    { x0: 204, x1: 262 },
    { x0: 280, x1: 350 },
  ];
  const inspected: SubproductTreeNode = levels[selectedNode.level]?.[selectedNode.index] ?? levels[3][0];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 bg-ochre/70" />
          <span>
            Leaves in 𝔽<Sub>1163<Sup>2</Sup></Sub>
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 bg-oxblood" />
          <span>
            Merged nodes in 𝔽<Sub>1163</Sub>[X]
          </span>
        </span>
      </div>

      <div className="relative h-[332px] w-full">
        <svg viewBox="0 0 350 332" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 h-full w-full pointer-events-none">
          {[0, 1, 2].map((lvl) => {
            const alpha = levelAlpha(lvl + 1);
            const sx = cols[lvl].x1;
            const ex = cols[lvl + 1].x0;
            const mx = (sx + ex) / 2;
            return ys[lvl + 1].map((py, pIdx) => {
              const cy1 = ys[lvl][pIdx * 2];
              const cy2 = ys[lvl][pIdx * 2 + 1];
              const color = lvl === 0 ? "var(--tone-ochre-accent)" : "var(--accent-oxblood)";
              return (
                <g key={`w-${lvl}-${pIdx}`} opacity={0.22 + 0.72 * alpha}>
                  <path d={`M ${sx} ${cy1} C ${mx} ${cy1}, ${mx} ${py}, ${ex} ${py}`} fill="none" stroke={color} strokeWidth="1.4" />
                  <path d={`M ${sx} ${cy2} C ${mx} ${cy2}, ${mx} ${py}, ${ex} ${py}`} fill="none" stroke={color} strokeWidth="1.4" />
                </g>
              );
            });
          })}
        </svg>

        {levels.map((row, lvl) => {
          const alpha = 0.32 + 0.68 * levelAlpha(lvl);
          const col = cols[lvl];
          const leftPct = (col.x0 / 350) * 100;
          const widthPct = ((col.x1 - col.x0) / 350) * 100;
          const hPx = lvl === 0 ? 34 : lvl === 3 ? 56 : 36;
          return row.map((node, idx) => {
            const cy = ys[lvl][idx];
            const isSel = selectedNode.level === lvl && selectedNode.index === idx;
            return (
              <button
                key={`n-${lvl}-${idx}`}
                type="button"
                onClick={() => onSelectNode({ level: lvl, index: idx })}
                style={{
                  left: `${leftPct}%`,
                  width: `${widthPct}%`,
                  top: `${cy - hPx / 2}px`,
                  height: `${hPx}px`,
                  opacity: alpha,
                }}
                className={cn(
                  "absolute flex flex-col items-center justify-center px-1 text-center font-mono text-[11px] leading-tight transition-colors cursor-pointer border touch-manipulation",
                  node.inBaseField
                    ? isSel
                      ? "bg-paper-lift border-oxblood text-oxblood font-semibold"
                      : "bg-paper-lift border-oxblood/45 text-ink hover:border-oxblood"
                    : isSel
                      ? "bg-ochre/[0.14] border-ochre text-ink font-semibold"
                      : "bg-ochre/[0.08] border-ochre/45 text-ink hover:border-ochre"
                )}
              >
                {lvl === 0 ? (
                  <>
                    <span>
                      u<Sup>{trace.params.H[idx]}</Sup>
                    </span>
                    <span className="w-10 border-t border-ink/30 my-px" />
                    <span className="text-ink-secondary">
                      1-v<Sup>{trace.params.H[idx]}</Sup>X
                    </span>
                  </>
                ) : lvl === 1 ? (
                  <span>{node.label.replace("pair ", "")}</span>
                ) : lvl === 2 ? (
                  <span>{node.label.replace("quad ", "")}</span>
                ) : (
                  <>
                    <span className="text-xs font-semibold">N(X)</span>
                    <span className="w-9 border-t border-oxblood/50 my-0.5" />
                    <span className="text-xs font-semibold">D(X)</span>
                  </>
                )}
              </button>
            );
          });
        })}
      </div>

      <div className="ledger-status border-oxblood/50 text-xs space-y-0.5">
        <div className="font-medium text-ink">{inspected.label}</div>
        <div className="font-mono text-[11px] text-ink-secondary break-words">
          {inspected.inBaseField
            ? `D(X) = ${formatPolyPreview(inspected.den.map((c) => c.re), 4)} (mod 1163)`
            : "1 - v^h X"}
        </div>
      </div>
    </div>
  );
}

/** Act 2 Desktop (840px): Clean top-to-bottom 8->4->2->1 subproduct tree without ASCII banners or side clutter. */
function ActRationalTreeDesktop({
  trace,
  progress,
  selectedNode,
  onSelectNode,
}: {
  trace: CubeRootTrace;
  progress: number;
  selectedNode: { level: number; index: number };
  onSelectNode: (node: { level: number; index: number }) => void;
}) {
  const levels = trace.treeA;
  const levelY = [34, 108, 174, 236];
  const xMin = 24;
  const xMax = 816;
  const nodeX = (lvl: number, idx: number) => {
    const count = levels[lvl].length;
    const step = (xMax - xMin) / count;
    return xMin + step * (idx + 0.5);
  };
  const levelAlpha = (lvl: number) => (lvl === 0 ? 1 : clamp01((progress - ((lvl - 1) * 0.28 + 0.08)) / 0.26));
  const inspected: SubproductTreeNode = levels[selectedNode.level]?.[selectedNode.index] ?? levels[3][0];

  return (
    <div className="space-y-2.5">
      <svg
        viewBox="0 0 840 264"
        role="img"
        aria-label="Act 2: Conjugate-paired binary subproduct tree merging 8 fractions into a single base-field rational function N(X)/D(X)"
        className="w-full h-auto block select-none"
      >
        {[0, 1, 2].map((lvl) => {
          const alpha = levelAlpha(lvl + 1);
          return levels[lvl + 1].map((_, parentIdx) => {
            const px = nodeX(lvl + 1, parentIdx);
            const py = levelY[lvl + 1];
            const lx = nodeX(lvl, parentIdx * 2);
            const rx = nodeX(lvl, parentIdx * 2 + 1);
            const cy = levelY[lvl];
            return (
              <g key={`${lvl}-${parentIdx}`} opacity={0.18 + 0.72 * alpha}>
                <path
                  d={`M ${lx} ${cy + 19} C ${lx} ${(cy + py) / 2}, ${px} ${(cy + py) / 2}, ${px} ${py - 16}`}
                  fill="none"
                  stroke={lvl === 0 ? "var(--tone-ochre-accent)" : "var(--accent-oxblood)"}
                  strokeWidth={1.3 + 0.5 * alpha}
                />
                <path
                  d={`M ${rx} ${cy + 19} C ${rx} ${(cy + py) / 2}, ${px} ${(cy + py) / 2}, ${px} ${py - 16}`}
                  fill="none"
                  stroke={lvl === 0 ? "var(--tone-ochre-accent)" : "var(--accent-oxblood)"}
                  strokeWidth={1.3 + 0.5 * alpha}
                />
              </g>
            );
          });
        })}

        {levels.map((row, lvl) => {
          const alpha = levelAlpha(lvl);
          return row.map((node, idx) => {
            const x = nodeX(lvl, idx);
            const y = levelY[lvl];
            const isSelected = selectedNode.level === lvl && selectedNode.index === idx;
            const isRoot = lvl === 3;
            const w = lvl === 0 ? 86 : lvl === 1 ? 156 : lvl === 2 ? 210 : 300;
            const h = lvl === 0 || isRoot ? 40 : 32;
            const strokeColor = node.inBaseField ? "var(--accent-oxblood)" : "var(--tone-ochre-accent)";
            const fillTint = node.inBaseField ? "var(--bg-paper-lift)" : "var(--tone-ochre-bg)";
            return (
              <g
                key={`${lvl}-${idx}`}
                transform={`translate(${x}, ${y})`}
                onClick={() => onSelectNode({ level: lvl, index: idx })}
                className="cursor-pointer"
                opacity={0.28 + 0.72 * alpha}
              >
                <rect
                  x={-w / 2}
                  y={-h / 2}
                  width={w}
                  height={h}
                  fill={fillTint}
                  stroke={strokeColor}
                  strokeOpacity={isSelected ? 0.95 : 0.45}
                  strokeWidth={isSelected ? 2 : 1.1}
                />
                {lvl === 0 ? (
                  <>
                    <text x="0" y="-4" textAnchor="middle" fill="var(--ink-primary)" fontSize="11" className="font-mono">
                      u^{trace.params.H[idx]}
                    </text>
                    <line x1="-28" y1="0" x2="28" y2="0" stroke="var(--ink-primary)" strokeOpacity="0.4" strokeWidth="0.9" />
                    <text x="0" y="13" textAnchor="middle" fill="var(--ink-secondary)" fontSize="11" className="font-mono">
                      1-v^{trace.params.H[idx]}X
                    </text>
                  </>
                ) : isRoot ? (
                  <text x="0" y="5" textAnchor="middle" fill="var(--accent-oxblood)" fontSize="12" fontWeight="600" className="font-mono">
                    N(X) / D(X) in 𝔽<tspan dy="2.5" fontSize="8.5">1163</tspan><tspan dy="-2.5">[X]</tspan>
                  </text>
                ) : (
                  <text x="0" y="4" textAnchor="middle" fill="var(--ink-primary)" fontSize="12" className="font-mono">
                    {node.label}
                  </text>
                )}
              </g>
            );
          });
        })}
      </svg>

      <div className="flex flex-wrap items-baseline justify-between gap-3 border-t border-ink/12 pt-2.5 text-xs">
        <div className="flex items-center gap-4 text-ink-secondary">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 bg-ochre/70" />
            <span>
              Leaves: 𝔽<Sub>1163<Sup>2</Sup></Sub>
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 bg-oxblood" />
            <span>
              Merged: 𝔽<Sub>1163</Sub>[X]
            </span>
          </span>
        </div>
        <div className="font-mono text-[11px] text-ink-muted">
          {inspected.label}:{" "}
          {inspected.inBaseField
            ? `D(X) = ${formatPolyPreview(inspected.den.map((c) => c.re), 4)} (mod 1163)`
            : "1 - v^h X"}
        </div>
      </div>
    </div>
  );
}

/** Act 3 Mobile (390px): Dual-column HTML stream race with a single crimson collision bridge across the center gutter. */
function ActStreamCollideMobile({
  trace,
  progress,
}: {
  trace: CubeRootTrace;
  progress: number;
}) {
  const { streamA, streamB, collision } = trace;
  const visibleCount = Math.max(1, Math.min(streamA.length, Math.ceil(progress * streamA.length + 0.05)));
  const showCollision = progress >= 0.72;

  const rowCenter = (idx: number) => 21 + idx * 48;
  const totalH = 6 * 42 + 5 * 6;
  const ay = rowCenter(collision.j);
  const by = rowCenter(collision.k);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-[minmax(0,1fr)_36px_minmax(0,1fr)] items-end text-xs">
        <div className="font-medium text-[var(--tone-teal-accent)]">Stream A · Known g</div>
        <div />
        <div className="font-medium text-oxblood text-right">Stream B · Target z</div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_36px_minmax(0,1fr)] items-stretch">
        <div className="space-y-1.5">
          {streamA.map((entry, idx) => {
            const revealed = idx < visibleCount;
            const isHit = showCollision && idx === collision.j;
            return (
              <div
                key={`ma-${idx}`}
                className={cn(
                  "h-[42px] px-2.5 flex items-center justify-between border font-mono tabular transition-opacity",
                  !revealed && "opacity-30",
                  isHit
                    ? "bg-paper-lift border-crimson border-2 text-crimson font-semibold"
                    : "bg-[var(--tone-teal-bg)] border-[var(--tone-teal-border)] text-ink"
                )}
              >
                <span className="text-xs text-ink-secondary">
                  g<Sup>{entry.multiplier}</Sup>
                </span>
                <span className="text-sm font-semibold">{entry.fingerprint}</span>
              </div>
            );
          })}
        </div>

        <div className="relative">
          <svg viewBox={`0 0 36 ${totalH}`} preserveAspectRatio="none" aria-hidden="true" className="h-full w-full block">
            {showCollision && (
              <>
                <path d={`M 0 ${ay} C 18 ${ay}, 18 ${by}, 36 ${by}`} fill="none" stroke="var(--accent-crimson)" strokeWidth="2.4" />
                <circle cx="18" cy={(ay + by) / 2} r="4" fill="var(--accent-crimson)" />
              </>
            )}
          </svg>
        </div>

        <div className="space-y-1.5">
          {streamB.map((entry, idx) => {
            const revealed = idx < visibleCount;
            const isHit = showCollision && idx === collision.k;
            return (
              <div
                key={`mb-${idx}`}
                className={cn(
                  "h-[42px] px-2.5 flex items-center justify-between border font-mono tabular transition-opacity",
                  !revealed && "opacity-30",
                  isHit
                    ? "bg-paper-lift border-crimson border-2 text-crimson font-semibold"
                    : "bg-paper-lift border-oxblood/40 text-ink"
                )}
              >
                <span className="text-sm font-semibold">{entry.fingerprint}</span>
                <span className="text-xs text-ink-secondary">
                  z<Sup>{entry.multiplier}</Sup>
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className={cn("ledger-status text-xs", showCollision ? "border-crimson text-ink" : "border-ink/24 text-ink-secondary")}>
        {showCollision ? (
          <>
            <span className="font-semibold text-crimson">Match at T = {collision.fingerprint}:</span>{" "}
            <span className="font-mono">
              g<Sup>{collision.eA}</Sup>
            </span>{" "}
            and{" "}
            <span className="font-mono">
              z<Sup>{collision.eB}</Sup>
            </span>{" "}
            share an H-coset →{" "}
            <span className="font-mono text-ink">
              a·{collision.eB} ≡ h·{collision.eA} (mod 97)
            </span>
          </>
        ) : (
          "Streaming both power series until two base-field fingerprints match…"
        )}
      </div>
    </div>
  );
}

/** Act 3 Desktop (840px, also captured for og-cube-root.png): Clean dual rows + ONE bold crimson collision bridge (zero 12-box spaghetti). */
function ActStreamCollideDesktopSvg({
  trace,
  progress,
}: {
  trace: CubeRootTrace;
  progress: number;
}) {
  const { streamA, streamB, collision } = trace;
  const visibleCount = Math.max(1, Math.min(streamA.length, Math.ceil(progress * streamA.length + 0.05)));
  const showCollision = progress >= 0.72;

  const tileX = (idx: number) => 90 + idx * 132;
  const hitAx = tileX(collision.j);
  const hitBx = tileX(collision.k);

  return (
    <svg
      viewBox="0 0 840 256"
      role="img"
      aria-label="Act 3: Two rational power-series streams colliding directly on a shared base-field fingerprint"
      className="w-full h-auto block select-none"
    >
      <text x="32" y="22" fill="var(--tone-teal-accent)" fontSize="12" fontWeight="600" className="font-sans">
        Stream A · Known base g
      </text>
      {streamA.map((entry, idx) => {
        const revealed = idx < visibleCount;
        const isHit = showCollision && idx === collision.j;
        const x = tileX(idx);
        const y = 58;
        return (
          <g key={`da-${idx}`} opacity={revealed ? 1 : 0.24}>
            <rect
              x={x - 58}
              y={y - 24}
              width="116"
              height="48"
              fill={isHit ? "var(--bg-paper-lift)" : "var(--tone-teal-bg)"}
              stroke={isHit ? "var(--accent-crimson)" : "var(--tone-teal-accent)"}
              strokeOpacity={isHit ? 0.95 : 0.5}
              strokeWidth={isHit ? 2.2 : 1}
            />
            <text x={x} y={y - 6} textAnchor="middle" fill="var(--ink-muted)" fontSize="11" className="font-mono">
              g^{entry.multiplier}
            </text>
            <text
              x={x}
              y={y + 14}
              textAnchor="middle"
              fill={isHit ? "var(--accent-crimson)" : "var(--ink-primary)"}
              fontSize="12"
              fontWeight="600"
              className="font-mono"
            >
              T = {entry.fingerprint}
            </text>
          </g>
        );
      })}

      {showCollision ? (
        <g>
          <path d={`M ${hitAx} 82 C ${hitAx} 130, ${hitBx} 126, ${hitBx} 174`} fill="none" stroke="var(--accent-crimson)" strokeWidth="2.6" />
          <circle cx={hitAx} cy="82" r="3.5" fill="var(--accent-crimson)" />
          <circle cx={hitBx} cy="174" r="3.5" fill="var(--accent-crimson)" />
          <rect x="242" y="112" width="356" height="32" fill="var(--bg-paper-lift)" stroke="var(--accent-crimson)" strokeWidth="1.4" />
          <text x="420" y="132" textAnchor="middle" fill="var(--accent-crimson)" fontSize="12" fontWeight="600" className="font-sans">
            Match at T = {collision.fingerprint}: a · {collision.eB} ≡ h · {collision.eA} (mod 97)
          </text>
        </g>
      ) : (
        <text x="420" y="132" textAnchor="middle" fill="var(--ink-muted)" fontSize="12" className="font-sans">
          Streaming both rational power series until two base-field fingerprints match…
        </text>
      )}

      {streamB.map((entry, idx) => {
        const revealed = idx < visibleCount;
        const isHit = showCollision && idx === collision.k;
        const x = tileX(idx);
        const y = 198;
        return (
          <g key={`db-${idx}`} opacity={revealed ? 1 : 0.24}>
            <rect
              x={x - 58}
              y={y - 24}
              width="116"
              height="48"
              fill="var(--bg-paper-lift)"
              stroke={isHit ? "var(--accent-crimson)" : "var(--accent-oxblood)"}
              strokeOpacity={isHit ? 0.95 : 0.45}
              strokeWidth={isHit ? 2.2 : 1}
            />
            <text x={x} y={y - 6} textAnchor="middle" fill="var(--ink-muted)" fontSize="11" className="font-mono">
              z^{entry.multiplier}
            </text>
            <text
              x={x}
              y={y + 14}
              textAnchor="middle"
              fill={isHit ? "var(--accent-crimson)" : "var(--ink-primary)"}
              fontSize="12"
              fontWeight="600"
              className="font-mono"
            >
              T = {entry.fingerprint}
            </text>
          </g>
        );
      })}
      <text x="32" y="244" fill="var(--accent-oxblood)" fontSize="12" fontWeight="600" className="font-sans">
        Stream B · Target z = g^a
      </text>
    </svg>
  );
}

/** Act 4 (Mobile + Desktop): 100% native HTML/CSS so every table row and formula is crisp 12px-34px typography. */
function ActRecoverScalarHtml({
  trace,
  progress,
}: {
  trace: CubeRootTrace;
  progress: number;
}) {
  const { collision, lookupTable, probeExponent, probeElement, searchProbes, foundH, recoveredSecret } = trace;
  const probeIdx = Math.min(searchProbes.length - 1, Math.floor(progress * (searchProbes.length + 0.6)));
  const currentProbe = searchProbes[probeIdx] ?? searchProbes[0];
  const foundNow = progress >= 0.76 || (currentProbe && currentProbe.cmp === 0 && progress >= 0.55);

  return (
    <div className="grid grid-cols-1 md:grid-cols-[1fr_1.35fr_0.9fr] gap-5 py-1.5">
      <div className="space-y-2.5">
        <div className="text-xs font-semibold text-ink">1. Isolate shift h</div>
        <div className="ledger-status border-oxblood space-y-2">
          <div className="font-mono text-sm font-semibold text-oxblood">
            w = z<Sup>{probeExponent}</Sup> = g<Sup>h</Sup>
          </div>
          <div className="font-mono text-xs text-ink-secondary tabular">{formatFp2(probeElement)}</div>
          <div className="border-t border-ink/12 pt-2 text-xs text-ink-secondary space-y-0.5">
            <div className="font-mono text-[11px] text-ink-muted tabular">
              Probe {currentProbe.step + 1}/{searchProbes.length} · [{currentProbe.lo}..{currentProbe.hi}], mid = {currentProbe.mid}
            </div>
            <div>
              {currentProbe.cmp === 0
                ? `Exact match at row [${currentProbe.mid}]`
                : currentProbe.cmp < 0
                  ? "w < mid → search lower indices"
                  : "w > mid → search higher indices"}
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-semibold text-ink">
          2. Sorted table {"{"}g<Sup>h</Sup> : h ∈ H{"}"}
        </div>
        <div className="border-t border-t-ink/24 border-b border-b-ink/12 divide-y divide-ink/10 font-mono text-xs tabular">
          {lookupTable.map((row) => {
            const inRange = row.index >= currentProbe.lo && row.index <= currentProbe.hi;
            const isMid = row.index === currentProbe.mid;
            const isFound = foundNow && row.h === foundH;
            return (
              <div
                key={row.index}
                className={cn(
                  "min-h-[32px] px-2.5 flex items-center justify-between gap-2 transition-colors border-l-2",
                  isFound
                    ? "bg-moss/[0.12] border-l-moss text-ink font-semibold"
                    : isMid
                      ? "bg-ochre/[0.12] border-l-ochre text-ink font-semibold"
                      : inRange
                        ? "border-l-transparent text-ink-secondary"
                        : "border-l-transparent text-ink-muted"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <span className="text-ink-muted">[{row.index}]</span>
                  <span>{formatFp2(row.gh)}</span>
                </span>
                <span className={cn("font-semibold", isFound ? "text-moss" : "text-oxblood")}>h = {row.h}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-semibold text-ink">3. Solve for secret a</div>
        <div
          className={cn(
            "border-t pt-3.5 space-y-2 transition-opacity",
            foundNow ? "border-moss opacity-100" : "border-ink/18 opacity-45"
          )}
        >
          <div className="font-mono text-sm font-semibold text-oxblood tabular">h = {foundH}</div>
          <div className="font-mono text-xs text-ink-secondary tabular">
            a = {foundH} · {collision.eA} · {collision.eB}
            <Sup>-1</Sup> (mod 97)
          </div>
          <div className="font-editorial text-[28px] sm:text-[34px] font-medium text-moss leading-none pt-1 tabular">
            a = {recoveredSecret}
          </div>
          <div className="font-mono text-xs text-moss">
            Verified: g<Sup>{recoveredSecret}</Sup> = z
          </div>
        </div>
      </div>
    </div>
  );
}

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
  const [secret, setSecret] = useState<number>(41);
  const [progress, setProgress] = useState<number>(ogMode ? 1 : 0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playAll, setPlayAll] = useState<boolean>(false);
  const [inspectedCoset, setInspectedCoset] = useState<number | null>(null);
  const [selectedTreeNode, setSelectedTreeNode] = useState<{ level: number; index: number }>({
    level: 3,
    index: 0,
  });

  const trace = useMemo(() => computeCubeRootTrace(secret), [secret]);
  const effectiveCoset = inspectedCoset ?? trace.secretCosetId;

  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);
  const activeActRef = useRef<CubeRootAct>(activeAct);
  activeActRef.current = activeAct;
  const playAllRef = useRef<boolean>(playAll);
  playAllRef.current = playAll;

  // Reset inspected coset when secret changes so Act 1 focuses on the new secret's coset
  useEffect(() => {
    setInspectedCoset(null);
  }, [secret]);

  // External "Watch Act N ↑" trigger: always resets cleanly to exact 0% and plays that act
  const lastTriggerRef = useRef<number>(playTrigger);
  useEffect(() => {
    if (playTrigger === lastTriggerRef.current) return;
    lastTriggerRef.current = playTrigger;
    setPlayAll(false);
    setProgress(0);
    setIsPlaying(true);
  }, [playTrigger]);

  // Animation loop with clean cancellation and exact 0% reset between acts
  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      lastTimeRef.current = null;
      return;
    }

    const tick = (now: number) => {
      if (lastTimeRef.current === null) {
        lastTimeRef.current = now;
      }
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

  const handleSelectTab = useCallback(
    (act: CubeRootAct) => {
      setIsPlaying(false);
      setPlayAll(false);
      setProgress(0);
      onChangeAct(act);
    },
    [onChangeAct]
  );

  const handlePlayAll = useCallback(() => {
    if (isPlaying) {
      setIsPlaying(false);
      setPlayAll(false);
      return;
    }
    if (activeAct === 3 && progress >= 0.99) {
      onChangeAct(0);
      setProgress(0);
    } else if (progress >= 0.99) {
      setProgress(0);
    }
    setPlayAll(true);
    setIsPlaying(true);
  }, [isPlaying, activeAct, progress, onChangeAct]);

  const handleStep = useCallback(() => {
    setIsPlaying(false);
    setPlayAll(false);
    setProgress((prev) => {
      if (prev < 0.32) return 0.35;
      if (prev < 0.68) return 0.75;
      if (prev < 0.99) return 1;
      if (activeAct < 3) {
        onChangeAct((activeAct + 1) as CubeRootAct);
        return 0;
      }
      return 0;
    });
  }, [activeAct, onChangeAct]);

  const handleReset = useCallback(() => {
    setIsPlaying(false);
    setPlayAll(false);
    setProgress(0);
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

        {/* Quiet single-button secret switcher */}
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
        <p className="text-sm text-ink-secondary leading-relaxed max-w-[66ch]">{actMeta.goal}</p>
      </div>

      {/* Responsive full-spine stage + silent 2px oxblood progress hairline */}
      <div
        data-og-stage="1"
        className="relative border-y border-ink/18 bg-paper-lift/65 py-3.5 px-3 sm:px-4"
      >
        {activeAct === 0 && (
          <>
            <div className="block md:hidden">
              <ActFoldOrbitsMobile
                trace={trace}
                progress={progress}
                inspectedCoset={effectiveCoset}
                onInspectCoset={setInspectedCoset}
              />
            </div>
            <div className="hidden md:block">
              <ActFoldOrbitsDesktopSvg
                trace={trace}
                progress={progress}
                inspectedCoset={effectiveCoset}
                onInspectCoset={setInspectedCoset}
              />
            </div>
          </>
        )}

        {activeAct === 1 && (
          <>
            <div className="block md:hidden">
              <ActRationalTreeMobile
                trace={trace}
                progress={progress}
                selectedNode={selectedTreeNode}
                onSelectNode={setSelectedTreeNode}
              />
            </div>
            <div className="hidden md:block">
              <ActRationalTreeDesktop
                trace={trace}
                progress={progress}
                selectedNode={selectedTreeNode}
                onSelectNode={setSelectedTreeNode}
              />
            </div>
          </>
        )}

        {activeAct === 2 && (
          <>
            <div className="block md:hidden">
              <ActStreamCollideMobile trace={trace} progress={progress} />
            </div>
            <div className="hidden md:block">
              <ActStreamCollideDesktopSvg trace={trace} progress={progress} />
            </div>
          </>
        )}

        {activeAct === 3 && <ActRecoverScalarHtml trace={trace} progress={progress} />}

        <div
          aria-hidden="true"
          className="absolute bottom-0 left-0 h-[2px] bg-oxblood transition-[width] duration-75"
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      </div>
    </section>
  );
}
