import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Play, RotateCcw, Square, StepForward } from "@/components/icons";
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
  readonly title: string;
  readonly goal: string;
  readonly formula: string;
}

const ACTS: readonly ActMeta[] = [
  {
    id: 0,
    shortTab: "1. Fold orbits",
    title: "Sum an 8-point orbit in F_p^2 to collapse 96 exponents into 12 base-field fingerprints",
    goal: "Because k = 2 divides d = 8, conjugate pairs cancel imaginary coordinates to 0i.",
    formula: "T(x) = sum_{h in H} x^h in F_p   (invariant on each coset e*H)",
  },
  {
    id: 1,
    shortTab: "2. Rational fraction",
    title: "Walk a geometric progression so all M fingerprints pack into one fraction N(X) / D(X)",
    goal: "Pairing conjugates at the leaves drops the entire binary tree into the base field F_p[X].",
    formula: "sum_{j>=0} T(u * v^j) X^j = sum_{h in H} u^h / (1 - v^h X) = N(X) / D(X)",
  },
  {
    id: 2,
    shortTab: "3. Stream & collide",
    title: "Stream two length-M lists from N(X)/D(X) to hit a coset birthday match",
    goal: "Two lists of size M ~ sqrt((r - 1)/d) ~ r^(1/3) collide on a shared base-field fingerprint.",
    formula: "T(g^eA) = T(z^eB)  =>  a * eB == h * eA (mod r) for some h in H",
  },
  {
    id: 3,
    shortTab: "4. Recover scalar",
    title: "Binary-search the sorted size-d table {g^h : h in H} to recover the exact secret a",
    goal: "Computing w = z^(eB * eA^-1) isolates g^h; 3 comparisons in H unlock a.",
    formula: "w = z^(eB * eA^-1 mod r) = g^h  =>  a = h * eA * eB^-1 mod r",
  },
];

const ACT_DURATION_MS = 4600;
const PRESET_SECRETS = [7, 41, 73] as const;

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

/** Act 1 SVG: 96-exponent circle -> conjugate pairs in F_{1163^2} -> collapse onto F_{1163} real axis. */
function ActFoldOrbitsSvg({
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
  const collapse = easeOutCubic((progress - 0.15) / 0.65);
  const rulerReveal = easeOutCubic((progress - 0.55) / 0.4);

  const cx = 148;
  const cy = 166;
  const ringR = 104;
  const posForExp = (e: number) => {
    const theta = ((e - 1) / (r - 1)) * Math.PI * 2 - Math.PI / 2;
    return { x: cx + ringR * Math.cos(theta), y: cy + ringR * Math.sin(theta) };
  };

  // Right plane F_{1163^2}: x in [380..804], y in [42..226], real axis at y = 134
  const px0 = 382;
  const px1 = 804;
  const pyMid = 134;
  const pyHalf = 82;
  const mapRe = (re: number) => px0 + (re / (p - 1)) * (px1 - px0);
  const mapIm = (im: number) => pyMid - (centeredCoord(im) / ((p - 1) / 2)) * pyHalf;

  // 4 conjugate pairs inside activeCoset (ordered as [0,1], [2,3], [4,5], [6,7])
  const pairs = [0, 2, 4, 6].map((idx) => ({
    e1: activeCoset.exponents[idx],
    e2: activeCoset.exponents[idx + 1],
    p1: activeCoset.points[idx],
    p2: activeCoset.points[idx + 1],
  }));

  const fpX = mapRe(activeCoset.fingerprint);

  return (
    <svg
      viewBox="0 0 840 356"
      role="img"
      aria-label="Act 1: Folding an 8-element multiplicative orbit in F_1163^2 onto a single base-field fingerprint in F_1163"
      className="w-full h-auto block select-none"
    >
      {/* Left panel title */}
      <text
        x="148"
        y="24"
        textAnchor="middle"
        fill="var(--ink-primary)"
        fontSize="12"
        fontWeight="600"
        className="font-sans"
      >
        96 exponents on Z_97*
      </text>
      <text
        x="148"
        y="40"
        textAnchor="middle"
        fill="var(--ink-muted)"
        fontSize="11"
        className="font-sans"
      >
        Coset #{activeCoset.id + 1} of 12 ({activeCoset.exponents.length} orbit points)
      </text>

      {/* Engraved ring */}
      <circle
        cx={cx}
        cy={cy}
        r={ringR}
        fill="none"
        stroke="var(--ink-primary)"
        strokeOpacity="0.14"
        strokeWidth="1"
      />

      {/* Conjugate chords across the ring */}
      {pairs.map((pair, idx) => {
        const a = posForExp(pair.e1);
        const b = posForExp(pair.e2);
        return (
          <line
            key={idx}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke="var(--accent-oxblood)"
            strokeOpacity={0.28 + 0.35 * collapse}
            strokeWidth="1.15"
            strokeDasharray="3 2.5"
          />
        );
      })}

      {/* All 96 non-zero exponents */}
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
              r={isSecret ? 5.2 : inActive ? 3.8 : 1.7}
              fill={
                isSecret
                  ? "var(--accent-crimson)"
                  : inActive
                    ? "var(--accent-oxblood)"
                    : "var(--ink-muted)"
              }
              fillOpacity={inActive ? 0.95 : 0.32}
            />
            {isSecret && (
              <circle
                cx={pt.x}
                cy={pt.y}
                r="8.2"
                fill="none"
                stroke="var(--accent-crimson)"
                strokeWidth="1.2"
                strokeOpacity="0.55"
              />
            )}
          </g>
        );
      })}

      {/* Center summary inside the ring */}
      <text
        x={cx}
        y={cy - 8}
        textAnchor="middle"
        fill="var(--accent-oxblood)"
        fontSize="12"
        fontWeight="600"
        className="font-mono"
      >
        d = 8
      </text>
      <text
        x={cx}
        y={cy + 9}
        textAnchor="middle"
        fill="var(--ink-secondary)"
        fontSize="11"
        className="font-sans"
      >
        96 / 8 = 12 cosets
      </text>
      <text
        x={cx}
        y={cy + 25}
        textAnchor="middle"
        fill="var(--ink-muted)"
        fontSize="11"
        className="font-mono"
      >
        a = {trace.secret}
      </text>

      {/* Left footnote: orbit exponents */}
      <text
        x="148"
        y="300"
        textAnchor="middle"
        fill="var(--ink-muted)"
        fontSize="11"
        className="font-sans"
      >
        Exponents in this orbit (mod 97):
      </text>
      <text
        x="148"
        y="318"
        textAnchor="middle"
        fill="var(--ink-secondary)"
        fontSize="11"
        className="font-mono"
      >
        {`{${activeCoset.sortedExponents.join(", ")}}`}
      </text>

      {/* Subtle transfer bridge */}
      <line
        x1="274"
        y1="166"
        x2="342"
        y2="166"
        stroke="var(--ink-primary)"
        strokeOpacity="0.22"
        strokeWidth="1.2"
      />
      <polygon points="346,166 338,162 338,170" fill="var(--ink-primary)" fillOpacity="0.34" />
      <text
        x="310"
        y="154"
        textAnchor="middle"
        fill="var(--ink-muted)"
        fontSize="11"
        className="font-sans"
      >
        Add in F_p^2
      </text>

      {/* Right panel title */}
      <text
        x="593"
        y="24"
        textAnchor="middle"
        fill="var(--ink-primary)"
        fontSize="12"
        fontWeight="600"
        className="font-sans"
      >
        Conjugate cancellation in F_1163^2
      </text>
      <text
        x="593"
        y="40"
        textAnchor="middle"
        fill="var(--ink-muted)"
        fontSize="11"
        className="font-sans"
      >
        {collapse > 0.65
          ? `Imaginary sum = 0i -> base-field fingerprint T = ${activeCoset.fingerprint}`
          : "Symmetric pairs (g^h, g^-h) share Re and opposite Im"}
      </text>

      {/* Coordinate axes for F_{1163^2} */}
      <line
        x1={px0}
        y1={pyMid}
        x2={px1}
        y2={pyMid}
        stroke="var(--ink-primary)"
        strokeOpacity={0.28 + 0.25 * collapse}
        strokeWidth={1 + 0.5 * collapse}
      />
      <line
        x1={px0}
        y1={pyMid - pyHalf}
        x2={px0}
        y2={pyMid + pyHalf}
        stroke="var(--ink-primary)"
        strokeOpacity="0.16"
        strokeWidth="1"
      />
      <text
        x={px1}
        y={pyMid - 6}
        textAnchor="end"
        fill="var(--ink-muted)"
        fontSize="11"
        className="font-sans"
      >
        Real axis (Im = 0, base field F_1163)
      </text>
      <text
        x={px0 + 6}
        y={pyMid - pyHalf + 11}
        fill="var(--ink-muted)"
        fontSize="11"
        className="font-sans"
      >
        +Im
      </text>
      <text
        x={px0 + 6}
        y={pyMid + pyHalf - 4}
        fill="var(--ink-muted)"
        fontSize="11"
        className="font-sans"
      >
        -Im
      </text>

      {/* 4 conjugate pairs sweeping vertically onto the real axis */}
      {pairs.map((pair, idx) => {
        const x1 = mapRe(pair.p1.re);
        const y1Start = mapIm(pair.p1.im);
        const y2Start = mapIm(pair.p2.im);
        const y1Cur = y1Start + (pyMid - y1Start) * collapse;
        const y2Cur = y2Start + (pyMid - y2Start) * collapse;
        return (
          <g key={idx}>
            {/* Original ghost line showing vertical mirror symmetry */}
            <line
              x1={x1}
              y1={y1Start}
              x2={x1}
              y2={y2Start}
              stroke="var(--accent-oxblood)"
              strokeOpacity="0.22"
              strokeWidth="1"
              strokeDasharray="2.5 2.5"
            />
            <circle cx={x1} cy={y1Start} r="2.2" fill="var(--ink-muted)" fillOpacity="0.22" />
            <circle cx={x1} cy={y2Start} r="2.2" fill="var(--ink-muted)" fillOpacity="0.22" />
            {/* Moving conjugate dots */}
            <circle
              cx={x1}
              cy={y1Cur}
              r="4.2"
              fill="var(--tone-teal-accent)"
              fillOpacity={0.9 - 0.35 * collapse}
            />
            <circle
              cx={x1}
              cy={y2Cur}
              r="4.2"
              fill="var(--tone-ochre-accent)"
              fillOpacity={0.9 - 0.35 * collapse}
            />
            {/* Convergence arc toward final base-field sum T */}
            {collapse > 0.35 && (
              <path
                d={`M ${x1} ${pyMid} Q ${(x1 + fpX) / 2} ${pyMid - 28 - idx * 8} ${fpX} ${pyMid}`}
                fill="none"
                stroke="var(--accent-oxblood)"
                strokeOpacity={0.22 * ((collapse - 0.35) / 0.65)}
                strokeWidth="1.2"
              />
            )}
          </g>
        );
      })}

      {/* Final base-field sum dot on Im = 0 */}
      <g opacity={0.25 + 0.75 * collapse}>
        <circle
          cx={fpX}
          cy={pyMid}
          r={5.5 + 1.5 * collapse}
          fill="var(--accent-oxblood)"
        />
        <circle
          cx={fpX}
          cy={pyMid}
          r={9 + 2 * collapse}
          fill="none"
          stroke="var(--accent-oxblood)"
          strokeWidth="1.2"
          strokeOpacity="0.45"
        />
        <text
          x={Math.max(px0 + 44, Math.min(px1 - 44, fpX))}
          y={pyMid + 26}
          textAnchor="middle"
          fill="var(--accent-oxblood)"
          fontSize="11"
          fontWeight="600"
          className="font-mono"
        >
          T = {activeCoset.fingerprint} + 0i
        </text>
      </g>

      {/* Bottom 12-coset interactive base-field ruler */}
      <g transform="translate(0, 266)">
        <text
          x={px0}
          y="0"
          fill="var(--ink-secondary)"
          fontSize="11"
          fontWeight="600"
          className="font-sans"
        >
          All 12 distinct coset fingerprints in F_1163 (click any tick to inspect)
        </text>
        <line
          x1={px0}
          y1="26"
          x2={px1}
          y2="26"
          stroke="var(--ink-primary)"
          strokeOpacity="0.22"
          strokeWidth="1"
        />
        <text x={px0} y="56" fill="var(--ink-muted)" fontSize="11" className="font-mono">
          0
        </text>
        <text x={px1} y="56" textAnchor="end" fill="var(--ink-muted)" fontSize="11" className="font-mono">
          1162
        </text>

        {trace.cosets.map((c) => {
          const tx = mapRe(c.fingerprint);
          const isSelected = c.id === activeCoset.id;
          const isSecretCoset = c.id === trace.secretCosetId;
          const op = isSelected ? 1 : 0.35 + 0.65 * rulerReveal;
          return (
            <g
              key={c.id}
              onClick={() => onInspectCoset(c.id)}
              className="cursor-pointer"
              opacity={op}
            >
              <rect x={tx - 8} y="10" width="16" height="32" fill="transparent" />
              <line
                x1={tx}
                y1={isSelected ? 14 : 19}
                x2={tx}
                y2={isSelected ? 36 : 32}
                stroke={
                  isSelected
                    ? "var(--accent-oxblood)"
                    : isSecretCoset
                      ? "var(--accent-crimson)"
                      : "var(--tone-teal-accent)"
                }
                strokeWidth={isSelected ? 2.6 : 1.6}
              />
              <circle
                cx={tx}
                cy="26"
                r={isSelected ? 4.2 : 2.6}
                fill={
                  isSelected
                    ? "var(--accent-oxblood)"
                    : isSecretCoset
                      ? "var(--accent-crimson)"
                      : "var(--tone-teal-accent)"
                }
              />
              {isSelected && (
                <text
                  x={Math.max(px0 + 26, Math.min(px1 - 26, tx))}
                  y="56"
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

/** Act 2 SVG: Conjugate-paired 4-level binary subproduct tree merging 8 fractions into N(X)/D(X) in F_1163[X]. */
function ActRationalTreeSvg({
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
  const levelY = [82, 160, 232, 300];
  const xMin = 128;
  const xMax = 824;

  const nodeX = (lvl: number, idx: number) => {
    const count = levels[lvl].length;
    const step = (xMax - xMin) / count;
    return xMin + step * (idx + 0.5);
  };

  // Progressive lighting across levels 0 -> 1 -> 2 -> 3
  const levelAlpha = (lvl: number) => {
    if (lvl === 0) return 1;
    const start = (lvl - 1) * 0.28 + 0.08;
    return clamp01((progress - start) / 0.26);
  };

  return (
    <svg
      viewBox="0 0 840 356"
      role="img"
      aria-label="Act 2: Conjugate-paired binary subproduct tree merging 8 fractions into a single base-field rational function N(X)/D(X)"
      className="w-full h-auto block select-none"
    >
      {/* Top identity banner */}
      <text
        x="420"
        y="22"
        textAnchor="middle"
        fill="var(--ink-primary)"
        fontSize="12"
        fontWeight="600"
        className="font-sans"
      >
        Stream A geometric walk (x_j = g^(1 + 2j) = u * v^j): one binary tree builds N(X) / D(X)
      </text>
      <text
        x="420"
        y="40"
        textAnchor="middle"
        fill="var(--ink-muted)"
        fontSize="11"
        className="font-sans"
      >
        Leaves start in F_1163^2 (ochre); every merge from Level 1 down lives strictly in base field F_1163[X] (oxblood)
      </text>

      {/* Left level annotations */}
      {[
        { lvl: 0, label: "8 leaves", deg: "deg 1 in F_p^2" },
        { lvl: 1, label: "4 pairs", deg: "deg 2 in F_p" },
        { lvl: 2, label: "2 quads", deg: "deg 4 in F_p" },
        { lvl: 3, label: "1 fraction", deg: "deg 8 in F_p" },
      ].map((row) => (
        <g key={row.lvl} opacity={0.35 + 0.65 * levelAlpha(row.lvl)}>
          <text
            x="16"
            y={levelY[row.lvl] - 2}
            fill="var(--ink-secondary)"
            fontSize="11"
            fontWeight="600"
            className="font-sans"
          >
            {row.label}
          </text>
          <text
            x="16"
            y={levelY[row.lvl] + 12}
            fill="var(--ink-muted)"
            fontSize="11"
            className="font-mono"
          >
            {row.deg}
          </text>
        </g>
      ))}

      {/* Connecting edges between levels */}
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
                d={`M ${lx} ${cy + 16} C ${lx} ${(cy + py) / 2}, ${px} ${(cy + py) / 2}, ${px} ${py - 18}`}
                fill="none"
                stroke={lvl === 0 ? "var(--tone-ochre-accent)" : "var(--accent-oxblood)"}
                strokeWidth={1.2 + 0.5 * alpha}
              />
              <path
                d={`M ${rx} ${cy + 16} C ${rx} ${(cy + py) / 2}, ${px} ${(cy + py) / 2}, ${px} ${py - 18}`}
                fill="none"
                stroke={lvl === 0 ? "var(--tone-ochre-accent)" : "var(--accent-oxblood)"}
                strokeWidth={1.2 + 0.5 * alpha}
              />
            </g>
          );
        });
      })}

      {/* Tree nodes */}
      {levels.map((row, lvl) => {
        const alpha = levelAlpha(lvl);
        return row.map((node, idx) => {
          const x = nodeX(lvl, idx);
          const y = levelY[lvl];
          const isSelected = selectedNode.level === lvl && selectedNode.index === idx;
          const isRoot = lvl === 3;
          const w = lvl === 0 ? 78 : lvl === 1 ? 148 : lvl === 2 ? 196 : 340;
          const h = lvl === 0 || isRoot ? 38 : 30;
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
                  <text
                    x="0"
                    y="-4"
                    textAnchor="middle"
                    fill="var(--ink-primary)"
                    fontSize="11"
                    className="font-mono"
                  >
                    u^{trace.params.H[idx]}
                  </text>
                  <line
                    x1="-28"
                    y1="0"
                    x2="28"
                    y2="0"
                    stroke="var(--ink-primary)"
                    strokeOpacity="0.4"
                    strokeWidth="0.9"
                  />
                  <text
                    x="0"
                    y="13"
                    textAnchor="middle"
                    fill="var(--ink-secondary)"
                    fontSize="11"
                    className="font-mono"
                  >
                    1-v^{trace.params.H[idx]}X
                  </text>
                </>
              ) : isRoot ? (
                <>
                  <text
                    x="0"
                    y="-3"
                    textAnchor="middle"
                    fill="var(--accent-oxblood)"
                    fontSize="11"
                    fontWeight="600"
                    className="font-mono"
                  >
                    N_A(X) / D_A(X) in F_1163[X]
                  </text>
                  <text
                    x="0"
                    y="12"
                    textAnchor="middle"
                    fill="var(--ink-secondary)"
                    fontSize="11"
                    className="font-sans"
                  >
                    deg 7 / deg 8 palindromic (Im = 0)
                  </text>
                </>
              ) : (
                <text
                  x="0"
                  y="4"
                  textAnchor="middle"
                  fill="var(--ink-primary)"
                  fontSize="11"
                  className="font-mono"
                >
                  {lvl === 1 ? node.label : `${node.label} · F_1163[X]`}
                </text>
              )}
            </g>
          );
        });
      })}

      {/* Bottom complexity takeaway bar */}
      <text
        x="420"
        y="342"
        textAnchor="middle"
        fill="var(--ink-secondary)"
        fontSize="11"
        className="font-sans"
      >
        Tree assembly costs O~(d) instead of d * M: click any node above to inspect its exact polynomial below
      </text>
    </svg>
  );
}

/** Act 3 SVG: Stream A (known base g) and Stream B (target z = g^a) race into the 12-slot coset ledger until collision. */
function ActStreamCollideSvg({
  trace,
  progress,
}: {
  trace: CubeRootTrace;
  progress: number;
}) {
  const { streamA, streamB, collision, cosets } = trace;
  const visibleCount = Math.max(1, Math.min(streamA.length, Math.ceil(progress * streamA.length + 0.05)));
  const showCollision = progress >= 0.72;

  const slotX = (cid: number) => 112 + (cid / 11) * 688;
  const tileX = (idx: number) => 128 + idx * 128;

  return (
    <svg
      viewBox="0 0 840 360"
      role="img"
      aria-label="Act 3: Two rational power-series streams colliding on a shared base-field coset fingerprint"
      className="w-full h-auto block select-none"
    >
      {/* Stream A header (above tiles, clear of curves) */}
      <text x="20" y="22" fill="var(--tone-teal-accent)" fontSize="12" fontWeight="600" className="font-sans">
        Stream A (known base g): N_A(X) / D_A(X) mod X^6
      </text>
      <text x="816" y="22" textAnchor="end" fill="var(--ink-muted)" fontSize="11" className="font-mono">
        e_A(j) = 1 + 2j
      </text>

      {/* Stream A tiles */}
      {streamA.map((entry, idx) => {
        const revealed = idx < visibleCount;
        const isHit = showCollision && idx === collision.j;
        const x = tileX(idx);
        const y = 58;
        const sx = slotX(entry.cosetId);
        return (
          <g key={`a-${idx}`} opacity={revealed ? 1 : 0.22}>
            {revealed && (
              <path
                d={`M ${x} ${y + 22} C ${x} 114, ${sx} 114, ${sx} 146`}
                fill="none"
                stroke={isHit ? "var(--accent-crimson)" : "var(--tone-teal-accent)"}
                strokeOpacity={isHit ? 0.95 : 0.36}
                strokeWidth={isHit ? 2.2 : 1.1}
              />
            )}
            <rect
              x={x - 48}
              y={y - 22}
              width="96"
              height="44"
              fill={isHit ? "var(--bg-paper-lift)" : "var(--tone-teal-bg)"}
              stroke={isHit ? "var(--accent-crimson)" : "var(--tone-teal-accent)"}
              strokeOpacity={isHit ? 0.95 : 0.5}
              strokeWidth={isHit ? 2 : 1}
            />
            <text
              x={x}
              y={y - 5}
              textAnchor="middle"
              fill="var(--ink-muted)"
              fontSize="11"
              className="font-mono"
            >
              j={entry.step} · g^{entry.multiplier}
            </text>
            <text
              x={x}
              y={y + 13}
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

      {/* Middle 12-slot coset fingerprint ledger (label sits strictly in left gutter x < 86, zero curve overlap) */}
      <text x="16" y="164" fill="var(--ink-secondary)" fontSize="11" fontWeight="600" className="font-sans">
        12 cosets
      </text>
      <text x="16" y="179" fill="var(--ink-muted)" fontSize="11" className="font-mono">
        in F_1163
      </text>
      <line
        x1="89"
        y1="168"
        x2="823"
        y2="168"
        stroke="var(--ink-primary)"
        strokeOpacity="0.18"
        strokeWidth="1"
      />

      {cosets.map((c) => {
        const sx = slotX(c.id);
        const hitA = streamA.slice(0, visibleCount).some((e) => e.cosetId === c.id);
        const hitB = streamB.slice(0, visibleCount).some((e) => e.cosetId === c.id);
        const isCollisionBin = showCollision && c.id === collision.cosetId;
        return (
          <g key={`bin-${c.id}`}>
            <rect
              x={sx - 23}
              y="146"
              width="46"
              height="44"
              fill={isCollisionBin ? "var(--bg-paper-lift)" : "transparent"}
              stroke={isCollisionBin ? "var(--accent-crimson)" : "var(--ink-primary)"}
              strokeOpacity={isCollisionBin ? 0.95 : hitA || hitB ? 0.35 : 0.12}
              strokeWidth={isCollisionBin ? 2 : 1}
            />
            <text
              x={sx}
              y="172"
              textAnchor="middle"
              fill={isCollisionBin ? "var(--accent-crimson)" : "var(--ink-secondary)"}
              fontSize="11"
              fontWeight={isCollisionBin ? "700" : "500"}
              className="font-mono"
            >
              {c.fingerprint}
            </text>
            {hitA && (
              <circle cx={sx - 10} cy="152" r="3" fill="var(--tone-teal-accent)" />
            )}
            {hitB && (
              <circle cx={sx + 10} cy="184" r="3" fill="var(--accent-oxblood)" />
            )}
          </g>
        );
      })}

      {/* Stream B tiles (curves occupy y = 190..246 with zero text in the corridor) */}
      {streamB.map((entry, idx) => {
        const revealed = idx < visibleCount;
        const isHit = showCollision && idx === collision.k;
        const x = tileX(idx);
        const y = 268;
        const sx = slotX(entry.cosetId);
        return (
          <g key={`b-${idx}`} opacity={revealed ? 1 : 0.22}>
            {revealed && (
              <path
                d={`M ${x} ${y - 22} C ${x} 218, ${sx} 218, ${sx} 190`}
                fill="none"
                stroke={isHit ? "var(--accent-crimson)" : "var(--accent-oxblood)"}
                strokeOpacity={isHit ? 0.95 : 0.36}
                strokeWidth={isHit ? 2.2 : 1.1}
              />
            )}
            <rect
              x={x - 48}
              y={y - 22}
              width="96"
              height="44"
              fill="var(--bg-paper-lift)"
              stroke={isHit ? "var(--accent-crimson)" : "var(--accent-oxblood)"}
              strokeOpacity={isHit ? 0.95 : 0.45}
              strokeWidth={isHit ? 2 : 1}
            />
            <text
              x={x}
              y={y - 5}
              textAnchor="middle"
              fill="var(--ink-muted)"
              fontSize="11"
              className="font-mono"
            >
              k={entry.step} · z^{entry.multiplier}
            </text>
            <text
              x={x}
              y={y + 13}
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

      {/* Stream B header placed cleanly below Stream B tiles */}
      <text x="20" y="314" fill="var(--accent-oxblood)" fontSize="12" fontWeight="600" className="font-sans">
        Stream B (target z = g^a): N_B(X) / D_B(X) mod X^6
      </text>
      <text x="816" y="314" textAnchor="end" fill="var(--ink-muted)" fontSize="11" className="font-mono">
        e_B(k) = 1 + k
      </text>

      {/* Collision verdict line */}
      <text
        x="420"
        y="344"
        textAnchor="middle"
        fill={showCollision ? "var(--accent-crimson)" : "var(--ink-muted)"}
        fontSize="12"
        fontWeight={showCollision ? "600" : "400"}
        className="font-sans"
      >
        {showCollision
          ? `Collision at T = ${collision.fingerprint}: g^${collision.eA} and z^${collision.eB} share one H-coset  =>  a * ${collision.eB} == h * ${collision.eA} (mod 97)`
          : "Advancing both power series mod X^6 until two fingerprints match in the same coset bin…"}
      </text>
    </svg>
  );
}

/** Act 4 SVG: Compute probe w = g^h, binary-search sorted size-8 table, and verify exact recovered secret a. */
function ActRecoverScalarSvg({
  trace,
  progress,
}: {
  trace: CubeRootTrace;
  progress: number;
}) {
  const { collision, lookupTable, probeExponent, probeElement, searchProbes, foundH, recoveredSecret, targetZ } =
    trace;
  const probeIdx = Math.min(
    searchProbes.length - 1,
    Math.floor(progress * (searchProbes.length + 0.6))
  );
  const currentProbe = searchProbes[probeIdx] ?? searchProbes[0];
  const foundNow = progress >= 0.76 || (currentProbe && currentProbe.cmp === 0 && progress >= 0.55);

  return (
    <svg
      viewBox="0 0 840 356"
      role="img"
      aria-label="Act 4: Binary searching the sorted size-8 table of g^h to isolate h and recover the exact secret scalar"
      className="w-full h-auto block select-none"
    >
      {/* Left panel: algebraic reduction */}
      <text x="24" y="28" fill="var(--ink-primary)" fontSize="12" fontWeight="600" className="font-sans">
        1. Isolate the orbit shift h
      </text>
      <rect
        x="24"
        y="42"
        width="256"
        height="278"
        fill="var(--bg-paper-lift)"
        stroke="var(--ink-primary)"
        strokeOpacity="0.16"
        strokeWidth="1"
      />

      <text x="40" y="68" fill="var(--ink-muted)" fontSize="11" className="font-sans">
        Matched coset relation (mod 97):
      </text>
      <text x="40" y="88" fill="var(--ink-primary)" fontSize="12" fontWeight="600" className="font-mono">
        a * {collision.eB} == h * {collision.eA}
      </text>

      <line x1="40" y1="106" x2="264" y2="106" stroke="var(--ink-primary)" strokeOpacity="0.12" />

      <text x="40" y="130" fill="var(--ink-muted)" fontSize="11" className="font-sans">
        Raise target z to e_B * e_A^-1 mod 97:
      </text>
      <text x="40" y="150" fill="var(--accent-oxblood)" fontSize="12" fontWeight="600" className="font-mono">
        w = z^{probeExponent} = g^h
      </text>
      <text x="40" y="172" fill="var(--ink-secondary)" fontSize="12" className="font-mono">
        w = {formatFp2(probeElement)}
      </text>

      <line x1="40" y1="194" x2="264" y2="194" stroke="var(--ink-primary)" strokeOpacity="0.12" />

      <text x="40" y="218" fill="var(--ink-muted)" fontSize="11" className="font-sans">
        Search step {currentProbe.step + 1} of {searchProbes.length}:
      </text>
      <text x="40" y="238" fill="var(--ink-secondary)" fontSize="11" className="font-mono">
        range [{currentProbe.lo}..{currentProbe.hi}], mid = {currentProbe.mid}
      </text>
      <text x="40" y="258" fill="var(--ink-secondary)" fontSize="11" className="font-sans">
        {currentProbe.cmp === 0
          ? `Exact hit: table[${currentProbe.mid}] equals w`
          : currentProbe.cmp < 0
            ? "w < table[mid] -> search lower indices"
            : "w > table[mid] -> search higher indices"}
      </text>

      <text x="40" y="300" fill="var(--ink-muted)" fontSize="11" className="font-sans">
        Cost: O(log d) comparisons
      </text>

      {/* Center panel: sorted size-8 table */}
      <text x="312" y="28" fill="var(--ink-primary)" fontSize="12" fontWeight="600" className="font-sans">
        2. Sorted lookup table {`{g^h : h in H}`} (d = 8)
      </text>

      {lookupTable.map((row) => {
        const ry = 44 + row.index * 34;
        const inRange = row.index >= currentProbe.lo && row.index <= currentProbe.hi;
        const isMid = row.index === currentProbe.mid;
        const isFound = foundNow && row.h === foundH;
        return (
          <g key={row.index} opacity={isFound || inRange ? 1 : 0.28}>
            <rect
              x="312"
              y={ry}
              width="284"
              height="28"
              fill={
                isFound
                  ? "var(--tone-forest-bg)"
                  : isMid
                    ? "var(--tone-ochre-bg)"
                    : "var(--bg-paper-lift)"
              }
              stroke={
                isFound
                  ? "var(--accent-moss)"
                  : isMid
                    ? "var(--accent-ochre)"
                    : "var(--ink-primary)"
              }
              strokeOpacity={isFound || isMid ? 0.9 : 0.16}
              strokeWidth={isFound || isMid ? 1.8 : 1}
            />
            <text
              x="324"
              y={ry + 18}
              fill="var(--ink-muted)"
              fontSize="11"
              className="font-mono"
            >
              [{row.index}]
            </text>
            <text
              x="362"
              y={ry + 18}
              fill="var(--ink-primary)"
              fontSize="11"
              fontWeight={isFound || isMid ? "600" : "400"}
              className="font-mono"
            >
              {formatFp2(row.gh)}
            </text>
            <text
              x="584"
              y={ry + 18}
              textAnchor="end"
              fill={isFound ? "var(--accent-moss)" : "var(--accent-oxblood)"}
              fontSize="11"
              fontWeight="600"
              className="font-mono"
            >
              h = {row.h}
            </text>
          </g>
        );
      })}

      {/* Right panel: exact recovered secret */}
      <text x="626" y="28" fill="var(--ink-primary)" fontSize="12" fontWeight="600" className="font-sans">
        3. Solve for secret a
      </text>
      <rect
        x="626"
        y="42"
        width="190"
        height="278"
        fill={foundNow ? "var(--tone-forest-bg)" : "var(--bg-paper-lift)"}
        stroke={foundNow ? "var(--accent-moss)" : "var(--ink-primary)"}
        strokeOpacity={foundNow ? 0.7 : 0.16}
        strokeWidth={foundNow ? 1.6 : 1}
      />

      <g opacity={foundNow ? 1 : 0.32}>
        <text x="721" y="84" textAnchor="middle" fill="var(--ink-muted)" fontSize="11" className="font-sans">
          Recovered shift h
        </text>
        <text
          x="721"
          y="112"
          textAnchor="middle"
          fill="var(--accent-oxblood)"
          fontSize="22"
          fontWeight="600"
          className="font-mono"
        >
          h = {foundH}
        </text>

        <line x1="646" y1="134" x2="796" y2="134" stroke="var(--ink-primary)" strokeOpacity="0.14" />

        <text x="721" y="160" textAnchor="middle" fill="var(--ink-muted)" fontSize="11" className="font-mono">
          a = h * {collision.eA} * {collision.eB}^-1
        </text>
        <text x="721" y="176" textAnchor="middle" fill="var(--ink-muted)" fontSize="11" className="font-mono">
          (mod 97)
        </text>

        <text
          x="721"
          y="222"
          textAnchor="middle"
          fill="var(--accent-moss)"
          fontSize="34"
          fontWeight="600"
          className="font-editorial"
        >
          a = {recoveredSecret}
        </text>

        <text
          x="721"
          y="258"
          textAnchor="middle"
          fill="var(--accent-moss)"
          fontSize="11"
          fontWeight="600"
          className="font-sans"
        >
          Verified: g^{recoveredSecret} == z
        </text>
        <text
          x="721"
          y="278"
          textAnchor="middle"
          fill="var(--ink-secondary)"
          fontSize="11"
          className="font-mono"
        >
          {formatFp2(targetZ)}
        </text>
      </g>
    </svg>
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

  const actMeta = ACTS[activeAct];
  const inspectedTreeNode: SubproductTreeNode =
    trace.treeA[selectedTreeNode.level]?.[selectedTreeNode.index] ?? trace.treeA[3][0];

  return (
    <section
      id="theatre"
      aria-label="Interactive 4-act walkthrough of the cube-root pairing attack"
      className="space-y-4 scroll-mt-20"
    >
      {/* Top control spine: Secret scalar picker + Play / Step / Reset */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-t-ink/24 pt-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePlayAll}
            data-testid="cuberoot-play-btn"
            className="inline-flex items-center gap-1.5 bg-oxblood-btn hover:bg-oxblood-btn-hover text-oxblood-btn-text px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer"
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
            className="inline-flex items-center gap-1.5 border border-ink/24 hover:border-ink/35 px-2.5 py-1.5 text-xs text-ink transition-colors cursor-pointer"
          >
            <StepForward className="h-3.5 w-3.5" />
            <span>Step</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            data-testid="cuberoot-reset-btn"
            className="inline-flex items-center gap-1.5 border border-ink/18 hover:border-ink/35 px-2.5 py-1.5 text-xs text-ink-secondary hover:text-ink transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>

          <span className="ml-1 font-mono text-[11px] text-ink-muted tabular">
            {Math.round(progress * 100)}%
          </span>
        </div>

        {/* Live toy-curve secret selector */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-ink-muted">Toy secret</span>
          <span className="font-mono font-semibold text-ink tabular">a = {secret}</span>
          <span className="text-ink-muted">(mod 97):</span>
          {PRESET_SECRETS.map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => setSecret(val)}
              className={cn(
                "px-2 py-0.5 font-mono text-[11px] border transition-colors cursor-pointer tabular",
                secret === val
                  ? "border-oxblood text-oxblood font-semibold"
                  : "border-ink/18 text-ink-secondary hover:border-ink/35 hover:text-ink"
              )}
            >
              {val}
            </button>
          ))}
          <button
            type="button"
            aria-label="Decrease secret scalar"
            onClick={() => setSecret((s) => (s > 1 ? s - 1 : 96))}
            className="px-1.5 py-0.5 font-mono text-[11px] border border-ink/18 hover:border-ink/35 text-ink-secondary hover:text-ink cursor-pointer"
          >
            -
          </button>
          <button
            type="button"
            aria-label="Increase secret scalar"
            onClick={() => setSecret((s) => (s < 96 ? s + 1 : 1))}
            className="px-1.5 py-0.5 font-mono text-[11px] border border-ink/18 hover:border-ink/35 text-ink-secondary hover:text-ink cursor-pointer"
          >
            +
          </button>
        </div>
      </div>

      {/* Single-row hairline act tabs */}
      <div
        role="tablist"
        aria-label="Algorithm stages"
        className="flex flex-nowrap overflow-x-auto gap-5 border-b border-ink/12"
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
                "pb-2 -mb-px text-sm border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0",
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

      {/* Active stage headline + exact derivation ribbon */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink leading-snug">
            {actMeta.title}
          </h2>
          <span className="inline-flex items-center gap-1 text-[11px] text-moss font-medium whitespace-nowrap">
            <CheckCircle2 className="h-3 w-3" />
            <span>
              Live E / F<Sub>1163</Sub> trace (r = 97, d = 8)
            </span>
          </span>
        </div>
        <p className="text-sm text-ink-secondary leading-relaxed max-w-[74ch]">{actMeta.goal}</p>
      </div>

      {/* Full-spine crisp vector plate */}
      <div className="border-y border-ink/18 bg-paper-lift/65 py-3 px-2 sm:px-3">
        {activeAct === 0 && (
          <ActFoldOrbitsSvg
            trace={trace}
            progress={progress}
            inspectedCoset={effectiveCoset}
            onInspectCoset={setInspectedCoset}
          />
        )}
        {activeAct === 1 && (
          <ActRationalTreeSvg
            trace={trace}
            progress={progress}
            selectedNode={selectedTreeNode}
            onSelectNode={setSelectedTreeNode}
          />
        )}
        {activeAct === 2 && <ActStreamCollideSvg trace={trace} progress={progress} />}
        {activeAct === 3 && <ActRecoverScalarSvg trace={trace} progress={progress} />}
      </div>

      {/* Concise live equation + interactive node readout below the SVG */}
      <div
        className={cn(
          "flex flex-col gap-1.5 text-xs border-b border-ink/12 pb-3",
          activeAct !== 1 && "sm:flex-row sm:items-baseline sm:justify-between"
        )}
      >
        <div className="font-mono text-ink-secondary overflow-x-auto whitespace-nowrap">
          {actMeta.formula}
        </div>
        {activeAct === 1 && (
          <div className="font-mono text-[11px] text-ink-muted overflow-x-auto whitespace-nowrap">
            Selected node ({inspectedTreeNode.label}):{" "}
            {inspectedTreeNode.inBaseField
              ? `D(X) = ${formatPolyPreview(
                  inspectedTreeNode.den.map((c) => c.re),
                  4
                )} (mod 1163, all Im = 0)`
              : `leaf in F_1163^2[X]`}
          </div>
        )}
        {activeAct !== 1 && (
          <div className="font-mono text-[11px] text-ink-muted whitespace-nowrap tabular">
            g = {formatFp2(trace.params.g)} · z = g<Sup>{trace.secret}</Sup> ={" "}
            {formatFp2(trace.targetZ)}
          </div>
        )}
      </div>
    </section>
  );
}
