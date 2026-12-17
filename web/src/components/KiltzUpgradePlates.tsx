import { useMemo, useState } from "react";
import { SvgSub, SvgSup } from "@/components/cuberoot/svgMath";
import { Sub, Sup } from "@/components/MathText";
import { cn } from "@/lib/format";
import {
  buildKiltzTraceForSecret,
  formatVec4,
  KILTZ_SLICE_Z3,
  KILTZ_SLICE_Z4,
  KILTZ_TOY_ELL,
  KILTZ_TOY_R,
} from "@/lib/kiltzTrace";
import { buildBinarySearchTraceForSecret } from "@/lib/subexpTrace";

interface Plate1UpgradeSideBySideProps {
  secretD: number;
  onSecretDChange: (d: number) => void;
}

/**
 * Side-by-side visual upgrade for Stage I:
 *   Left  (Zhang, Dec 15): 5-round binary search via elliptic-net spike Omega on E/F_17 (order 19)
 *   Right (Kiltz, Dec 16): Live E^4 isotropic-plane zero hyperplanes on r = 7 torsion slice & CRT root
 * Both columns synchronize live to the same user-selected secret d in {0..18}.
 */
export function Plate1UpgradeSideBySide({
  secretD,
  onSecretDChange,
}: Plate1UpgradeSideBySideProps) {
  const [focusRow, setFocusRow] = useState<number | null>(null);

  const zhangTrace = useMemo(() => buildBinarySearchTraceForSecret(secretD), [secretD]);
  const kiltzTrace = useMemo(() => buildKiltzTraceForSecret(secretD), [secretD]);

  // Grid geometry for the 7x7 torsion slice inside the right SVG (viewBox 0 0 380 226)
  const cellSz = 20;
  const gridX = 28;
  const gridY = 22;
  const gridW = KILTZ_TOY_R * cellSz; // 140

  // Row badge colors (all WCAG AA archival accents / neutral ink)
  const rowStroke = [
    "var(--accent-moss)",
    "var(--accent-ochre)",
    "var(--accent-oxblood)",
    "var(--ink-primary)",
  ] as const;

  const stepSecret = (delta: number) => {
    const next = (secretD + delta + KILTZ_TOY_ELL) % KILTZ_TOY_ELL;
    onSecretDChange(next);
  };

  return (
    <div className="lg:col-span-12 pt-5 mt-1 border-t border-ink/12 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <div className="space-y-0.5">
          <div className="font-sans text-[11px] uppercase tracking-[0.08em] text-moss font-semibold">
            Dec 16 upgrade · Stage I side-by-side
          </div>
          <h3 className="font-editorial italic text-base font-medium tracking-[-0.01em] text-ink leading-snug">
            Replace 20 Questions with 4D zero hyperplanes on E<Sup>4</Sup>
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] tabular">
          <span className="font-sans text-ink-muted">Shared toy secret:</span>
          <button
            type="button"
            onClick={() => stepSecret(-1)}
            aria-label="Previous secret d"
            className="min-w-[26px] min-h-[26px] inline-flex items-center justify-center text-ink-secondary hover:text-oxblood transition-colors cursor-pointer"
          >
            −
          </button>
          <span className="text-ink font-semibold min-w-[4.5ch] text-center">d = {secretD}</span>
          <button
            type="button"
            onClick={() => stepSecret(1)}
            aria-label="Next secret d"
            className="min-w-[26px] min-h-[26px] inline-flex items-center justify-center text-ink-secondary hover:text-oxblood transition-colors cursor-pointer"
          >
            +
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-start">
        {/* LEFT: Zhang Dec 15 binary search summary on exact same secretD */}
        <div className="space-y-3 border-t border-oxblood/35 pt-3">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-sans text-xs font-semibold text-oxblood">
              Zhang (Dec 15 · L<Sub>q</Sub>[1/2, √12])
            </span>
            <span className="font-mono text-[11px] text-ink-muted tabular">
              5 halving rounds · spike Ω
            </span>
          </div>

          <div className="border-y border-ink/18 bg-paper-lift py-2 px-1">
            <svg
              viewBox="0 0 412 226"
              role="img"
              aria-label={`Zhang five-round binary search narrowing [0, 19) to secret d = ${secretD}`}
              className="w-full h-auto block"
            >
              <text
                x="12"
                y="15"
                fontSize="11"
                fontFamily="Archivo, sans-serif"
                fill="var(--ink-muted)"
              >
                Halving [0, 19) via elliptic-net spike Ω
              </text>

              {/* Axis ticks 0..18 (bar plot x = 44..338, leaving right gutter x = 346..400 for [lo,hi) labels) */}
              {[0, 4, 8, 12, 16, 18].map((tick) => {
                const tx = 44 + (tick / 19) * 294;
                return (
                  <g key={tick}>
                    <line
                      x1={tx}
                      y1="26"
                      x2={tx}
                      y2="178"
                      stroke="var(--rule-hairline)"
                      strokeWidth="1"
                    />
                    <text
                      x={tx}
                      y="192"
                      textAnchor="middle"
                      fontSize="11"
                      fontFamily="IBM Plex Mono, monospace"
                      fill="var(--ink-muted)"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {/* Vertical marker at secretD */}
              {(() => {
                const sx = 44 + ((secretD + 0.5) / 19) * 294;
                return (
                  <line
                    x1={sx}
                    y1="26"
                    x2={sx}
                    y2="178"
                    stroke="var(--accent-oxblood)"
                    strokeWidth="1.2"
                    strokeDasharray="3 3"
                    opacity="0.7"
                  />
                );
              })()}

              {/* Five halving rows */}
              {zhangTrace.steps.map((step, idx) => {
                const ry = 32 + idx * 29;
                const xKeep0 = 44 + (step.retained[0] / 19) * 294;
                const xKeep1 = 44 + (step.retained[1] / 19) * 294;
                const xTest0 = 44 + (step.testedHalf[0] / 19) * 294;
                const xTest1 = 44 + (step.testedHalf[1] / 19) * 294;
                const hitTested = step.count > 0;
                return (
                  <g key={idx}>
                    <text
                      x="12"
                      y={ry + 13}
                      fontSize="11"
                      fontFamily="IBM Plex Mono, monospace"
                      fill="var(--ink-secondary)"
                    >
                      R{idx + 1}
                    </text>
                    {/* Full prior span */}
                    <rect
                      x={44 + (Math.min(step.testedHalf[0], step.retained[0]) / 19) * 294}
                      y={ry}
                      width={
                        ((Math.max(step.testedHalf[1], step.retained[1]) -
                          Math.min(step.testedHalf[0], step.retained[0])) /
                          19) *
                        294
                      }
                      height="18"
                      fill="var(--rule-hairline)"
                      opacity="0.45"
                    />
                    {/* Tested half outline */}
                    <rect
                      x={xTest0}
                      y={ry}
                      width={Math.max(4, xTest1 - xTest0)}
                      height="18"
                      fill={hitTested ? "var(--accent-oxblood)" : "transparent"}
                      fillOpacity={hitTested ? "0.22" : "0"}
                      stroke="var(--accent-oxblood)"
                      strokeWidth="1"
                      strokeDasharray={hitTested ? undefined : "2 2"}
                      opacity={hitTested ? "0.95" : "0.5"}
                    />
                    {/* Retained interval bar */}
                    <rect
                      x={xKeep0}
                      y={ry + 2}
                      width={Math.max(5, xKeep1 - xKeep0)}
                      height="14"
                      fill="var(--accent-oxblood)"
                      opacity="0.82"
                    />
                    <text
                      x="400"
                      y={ry + 13}
                      textAnchor="end"
                      fontSize="11"
                      fontFamily="IBM Plex Mono, monospace"
                      fill="var(--ink-primary)"
                    >
                      [{step.retained[0]},{step.retained[1]})
                    </text>
                  </g>
                );
              })}

              <text
                x="12"
                y="214"
                fontSize="11"
                fontFamily="Archivo, sans-serif"
                fill="var(--accent-oxblood)"
              >
                d = {secretD} in 5 rounds · spike denominator costs Y
                <SvgSup exp="6" />
              </text>
            </svg>
          </div>

          <p className="text-xs leading-[1.65] text-ink-body">
            Binary search narrows{" "}
            <code className="font-mono text-[11px] text-ink">[0, 19)</code> bit by bit using a
            point-equality spike{" "}
            <code className="font-mono text-[11px] text-ink">Ω</code> that vanishes off{" "}
            <code className="font-mono text-[11px] text-ink">d = {secretD}</code>. Expanding that
            spike’s elliptic-net denominator pushes interpolation degree to{" "}
            <code className="font-mono text-[11px] text-ink">
              Y<Sup>2</Sup>
            </code>{" "}
            and doubles the base-
            <code className="font-mono text-[11px] text-ink">B</code> digit levels from{" "}
            <code className="font-mono text-[11px] text-ink">g</code> to{" "}
            <code className="font-mono text-[11px] text-ink">2g</code>.
          </p>
        </div>

        {/* RIGHT: Kiltz Dec 16 live E^4 isotropic plane + r = 7 zero-hyperplane slice */}
        <div className="space-y-3 border-t border-moss/45 pt-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-sans text-xs font-semibold text-moss">
              Kiltz (Dec 16 · L<Sub>ℓ</Sub>[1/2, 2])
            </span>
            <div className="flex items-center gap-2 font-mono text-[11px] tabular">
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
              {[0, 1, 2, 3].map((idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setFocusRow(focusRow === idx ? null : idx)}
                  aria-pressed={focusRow === idx}
                  className={cn(
                    "border-b pb-0.5 cursor-pointer transition-colors",
                    focusRow === idx
                      ? "border-moss text-ink font-semibold"
                      : "border-transparent text-ink-muted hover:text-ink"
                  )}
                >
                  m<Sub>{idx + 1}</Sub>
                </button>
              ))}
            </div>
          </div>

          <div className="border-y border-ink/18 bg-paper-lift py-2 px-1">
            <svg
              viewBox="0 0 412 226"
              role="img"
              aria-label={`Kiltz 7 by 7 torsion slice on E^4 for secret d = ${secretD} showing ${kiltzTrace.zeroCellCount} of 49 zeros along four orthogonal hyperplanes and unique root X = ${kiltzTrace.uniqueRoot}`}
              className="w-full h-auto block"
            >
              <text
                x="12"
                y="15"
                fontSize="11"
                fontFamily="Archivo, sans-serif"
                fill="var(--ink-muted)"
              >
                Slice z = (z
                <SvgSub sub="1" after=", z" />
                <SvgSub
                  sub="2"
                  after={`, ${KILTZ_SLICE_Z3}, ${KILTZ_SLICE_Z4}) mod 7 · shaded: S(zT`}
                />
                <SvgSub sub="7" after=") = 0" />
              </text>

              {/* 7x7 grid cells */}
              {kiltzTrace.sliceCells.map((cell) => {
                const cx = gridX + cell.z1 * cellSz;
                const cy = gridY + (KILTZ_TOY_R - 1 - cell.z2) * cellSz;
                const isZero = cell.hitRows.length > 0;
                const isFocused =
                  focusRow === null ? isZero : cell.hitRows.includes(focusRow);
                const multi = cell.hitRows.length >= 2;
                const fillColor =
                  focusRow !== null && isFocused
                    ? rowStroke[focusRow]
                    : "var(--accent-moss)";
                const fillOp = !isZero
                  ? 0
                  : focusRow !== null
                    ? isFocused
                      ? 0.78
                      : 0.1
                    : multi
                      ? 0.85
                      : 0.42;

                return (
                  <g key={`${cell.z1}-${cell.z2}`}>
                    <rect
                      x={cx}
                      y={cy}
                      width={cellSz - 1}
                      height={cellSz - 1}
                      fill={fillColor}
                      fillOpacity={fillOp}
                      stroke="var(--rule-hairline)"
                      strokeWidth="0.8"
                    />
                    {isFocused && (
                      <circle
                        cx={cx + (cellSz - 1) / 2}
                        cy={cy + (cellSz - 1) / 2}
                        r={multi && focusRow === null ? 3 : 2}
                        fill="var(--bg-paper-lift)"
                        opacity={multi || focusRow !== null ? 0.92 : 0.75}
                      />
                    )}
                  </g>
                );
              })}

              {/* Grid axis labels */}
              {[0, 3, 6].map((tk) => (
                <g key={tk}>
                  <text
                    x={gridX + tk * cellSz + cellSz / 2}
                    y={gridY + gridW + 13}
                    textAnchor="middle"
                    fontSize="11"
                    fontFamily="IBM Plex Mono, monospace"
                    fill="var(--ink-muted)"
                  >
                    {tk}
                  </text>
                  <text
                    x={gridX - 7}
                    y={gridY + (KILTZ_TOY_R - 1 - tk) * cellSz + 14}
                    textAnchor="end"
                    fontSize="11"
                    fontFamily="IBM Plex Mono, monospace"
                    fill="var(--ink-muted)"
                  >
                    {tk}
                  </text>
                </g>
              ))}

              {/* Orthogonal rows M (M M^T = 19 I_4) on right side of SVG */}
              <text
                x="186"
                y="34"
                fontSize="11"
                fontFamily="Archivo, sans-serif"
                fontWeight="600"
                fill="var(--ink-primary)"
              >
                Lattice M (MM
                <SvgSup exp="T" after=" = 19 I" />
                <SvgSub sub="4" after=")" />
              </text>
              {kiltzTrace.M.map((row, idx) => {
                const ry = 54 + idx * 24;
                const active = focusRow === null || focusRow === idx;
                return (
                  <g
                    key={idx}
                    role="button"
                    tabIndex={0}
                    aria-label={`Highlight hyperplane m${idx + 1}`}
                    onClick={() => setFocusRow(focusRow === idx ? null : idx)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setFocusRow(focusRow === idx ? null : idx);
                      }
                    }}
                    className="cursor-pointer"
                    opacity={active ? 1 : 0.42}
                  >
                    <circle cx="192" cy={ry - 4} r="3.5" fill={rowStroke[idx]} />
                    <text
                      x="202"
                      y={ry}
                      fontSize="11"
                      fontFamily="IBM Plex Mono, monospace"
                      fill="var(--ink-primary)"
                    >
                      m<SvgSub sub={idx + 1} after={` = ${formatVec4(row)}`} />
                    </text>
                  </g>
                );
              })}

              <text
                x="186"
                y="156"
                fontSize="11"
                fontFamily="Archivo, sans-serif"
                fill="var(--ink-muted)"
              >
                {`Zeros: ${kiltzTrace.zeroCellCount}/49 (4/4 lines)`}
              </text>

              {/* 19-candidate root ruler: F(W, u(X)) == W^4 mod 19 uniquely at X = d */}
              <text
                x="12"
                y="194"
                fontSize="11"
                fontFamily="Archivo, sans-serif"
                fill="var(--ink-secondary)"
              >
                CRT test F(W, u(X)) = W<SvgSup exp="4" after=" mod 19:" />
              </text>
              <g transform="translate(12, 200)">
                {kiltzTrace.candidates.map((cand) => {
                  const bx = cand.x * 20.4;
                  return (
                    <g
                      key={cand.x}
                      role="button"
                      tabIndex={0}
                      aria-label={`Select secret d = ${cand.x}`}
                      onClick={() => onSecretDChange(cand.x)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSecretDChange(cand.x);
                        }
                      }}
                      className="cursor-pointer"
                    >
                      <rect
                        x={bx}
                        y="0"
                        width="18"
                        height="18"
                        fill={cand.isMatch ? "var(--accent-moss)" : "transparent"}
                        stroke={cand.isMatch ? "var(--accent-moss)" : "var(--rule-hairline)"}
                        strokeWidth={cand.isMatch ? "1.2" : "0.8"}
                      />
                      <text
                        x={bx + 9}
                        y="13"
                        textAnchor="middle"
                        fontSize="11"
                        fontFamily="IBM Plex Mono, monospace"
                        fontWeight={cand.isMatch ? "700" : "400"}
                        fill={cand.isMatch ? "var(--bg-paper-lift)" : "var(--ink-muted)"}
                      >
                        {cand.x}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>

          <p className="text-xs leading-[1.65] text-ink-body">
            Kiltz drops binary search and the spike weight. Two generators{" "}
            <code className="font-mono text-[11px] text-ink">u(d)P, v(d)P</code> (built from{" "}
            <code className="font-mono text-[11px] text-ink">P, Q</code> without knowing{" "}
            <code className="font-mono text-[11px] text-ink">d</code>) span an isotropic plane{" "}
            <code className="font-mono text-[11px] text-ink">
              V<Sub>d</Sub> ⊂ 𝔽<Sub>19</Sub>
              <Sup>4</Sup>
            </code>
            . A complete 4-theta sum vanishes on{" "}
            <code className="font-mono text-[11px] text-ink">
              m<Sub>i</Sub> · z ≡ 0 (mod r)
            </code>
            ; CRT builds{" "}
            <code className="font-mono text-[11px] text-ink">
              ∏(W - (m<Sub>i</Sub> · z)<Sup>2</Sup>)
            </code>{" "}
            with zero row-matching across primes, singling out{" "}
            <code className="font-mono text-[11px] text-moss font-semibold">
              X = {kiltzTrace.uniqueRoot}
            </code>
            .
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * Side-by-side visual upgrade for Stage IV:
 * Contrasts Zhang's Y^6 * n^(d/2) single-sum Gram-halving budget (leading constant sqrt(12))
 * against Kiltz's Y^2 * n^(d/2) two-nested-sum budget (leading constant 2), followed by a
 * compact 4-row booktabs ledger matching Kiltz Section 1.1.
 */
export function Plate4UpgradeSideBySide() {
  return (
    <section
      id="plate-budget"
      className="pt-6 border-t border-ink/12 space-y-5 scroll-mt-20"
    >
      <div className="max-w-[68ch] space-y-1.5">
        <div className="font-sans text-[11px] uppercase tracking-[0.08em] text-moss font-semibold">
          Dec 16 upgrade · Stage IV side-by-side
        </div>
        <h2 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink leading-tight">
          Why two nested sums cut the constant from √12 to 2
        </h2>
        <p className="text-sm leading-relaxed text-ink-body">
          Both preprints split an <code className="font-mono text-xs text-ink">n</code>-bit index
          into <code className="font-mono text-xs text-ink">d</code> blocks of radix{" "}
          <code className="font-mono text-xs text-ink">
            Y = B<Sup>g</Sup> ≈ 2<Sup>n/d</Sup>
          </code>{" "}
          and reuse the same Gaussian-sum engine from Plates II–IV. Kiltz lowers the exponent from{" "}
          <code className="font-mono text-xs text-oxblood">
            Y<Sup>6</Sup>
          </code>{" "}
          to{" "}
          <code className="font-mono text-xs text-moss">
            Y<Sup>2</Sup>
          </code>{" "}
          across three upgrades, then composes two complete sums (along{" "}
          <code className="font-mono text-xs text-ink">u(x)P</code>, then{" "}
          <code className="font-mono text-xs text-ink">v(x)P</code>) with compatible normalization
          so cancellation survives while calling only{" "}
          <code className="font-mono text-xs text-ink">
            2<Sup>O(√log ℓ)</Sup>
          </code>{" "}
          inner sums.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-start">
        {/* LEFT: Zhang Y^6 * n^(d/2) -> sqrt(12) */}
        <div className="space-y-2.5 border-t border-oxblood/35 pt-3">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-sans text-xs font-semibold text-oxblood">
              Zhang (Dec 15): Y<Sup>6</Sup> · n<Sup>d/2</Sup> → √12
            </span>
            <span className="font-mono text-[11px] text-ink-muted">c ≈ 3.464</span>
          </div>

          <div className="border-y border-ink/18 bg-paper-lift py-2 px-1">
            <svg
              viewBox="0 0 412 164"
              role="img"
              aria-label="Zhang cost pipeline: Y squared interpolation points times Y to the fourth frequencies times n to the d over 2 rows equals Y to the sixth n to the d over 2, giving constant square root of 12"
              className="w-full h-auto block"
            >
              <text
                x="12"
                y="17"
                fontSize="11"
                fontFamily="Archivo, sans-serif"
                fill="var(--ink-muted)"
              >
                Single weighted sum (omitting 2<SvgSup exp="O(√n)" after=" terms)" />
              </text>

              {/* Proportional exponent bar (total width 388) */}
              <rect
                x="12"
                y="32"
                width="98"
                height="30"
                fill="var(--accent-oxblood)"
                fillOpacity="0.16"
                stroke="var(--accent-oxblood)"
                strokeWidth="1.2"
              />
              <text
                x="61"
                y="51"
                textAnchor="middle"
                fontSize="12"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="600"
                fill="var(--accent-oxblood)"
              >
                Y<SvgSup exp="2" after=" interp" />
              </text>

              <rect
                x="114"
                y="32"
                width="184"
                height="30"
                fill="var(--accent-oxblood)"
                fillOpacity="0.28"
                stroke="var(--accent-oxblood)"
                strokeWidth="1.2"
              />
              <text
                x="206"
                y="51"
                textAnchor="middle"
                fontSize="12"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="600"
                fill="var(--accent-oxblood)"
              >
                Y<SvgSup exp="4" after=" freq (2g levels)" />
              </text>

              <rect
                x="302"
                y="32"
                width="98"
                height="30"
                fill="var(--ink-primary)"
                fillOpacity="0.08"
                stroke="var(--ink-secondary)"
                strokeWidth="1.1"
              />
              <text
                x="351"
                y="51"
                textAnchor="middle"
                fontSize="12"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="600"
                fill="var(--ink-primary)"
              >
                n<SvgSup exp="d/2" />
              </text>

              {/* Sub-captions */}
              <text
                x="61"
                y="77"
                textAnchor="middle"
                fontSize="11"
                fontFamily="Archivo, sans-serif"
                fill="var(--ink-muted)"
              >
                Plate II degree
              </text>
              <text
                x="206"
                y="77"
                textAnchor="middle"
                fontSize="11"
                fontFamily="Archivo, sans-serif"
                fill="var(--ink-muted)"
              >
                Plate III Ward denom.
              </text>
              <text
                x="351"
                y="77"
                textAnchor="middle"
                fontSize="11"
                fontFamily="Archivo, sans-serif"
                fill="var(--ink-muted)"
              >
                d row intervals
              </text>

              {/* Balance line */}
              <line
                x1="12"
                y1="96"
                x2="400"
                y2="96"
                stroke="var(--rule-hairline)"
                strokeWidth="1"
              />
              <text
                x="12"
                y="117"
                fontSize="11"
                fontFamily="IBM Plex Mono, monospace"
                fill="var(--ink-primary)"
              >
                log<SvgSub sub="2" after=" time = 6n / d + (d / 2) log" />
                <SvgSub sub="2" after=" n" />
              </text>
              <text
                x="12"
                y="137"
                fontSize="11"
                fontFamily="Archivo, sans-serif"
                fill="var(--ink-secondary)"
              >
                Balance κ = 6 against d / 2 → √(2κ) =
              </text>
              <text
                x="236"
                y="137"
                fontSize="12"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="700"
                fill="var(--accent-oxblood)"
              >
                √12 ≈ 3.464
              </text>
              <text
                x="12"
                y="155"
                fontSize="11"
                fontFamily="Archivo, sans-serif"
                fill="var(--ink-muted)"
              >
                Field-size bound L<SvgSub sub="q" after="[1/2, √12] (√6 on small-CM curves)" />
              </text>
            </svg>
          </div>
        </div>

        {/* RIGHT: Kiltz Y^2 * n^(d/2) -> 2 */}
        <div className="space-y-2.5 border-t border-moss/45 pt-3">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-sans text-xs font-semibold text-moss">
              Kiltz (Dec 16): Y<Sup>2</Sup> · n<Sup>d/2</Sup> → 2
            </span>
            <span className="font-mono text-[11px] text-ink-muted">c = 2.000 (all curves)</span>
          </div>

          <div className="border-y border-ink/18 bg-paper-lift py-2 px-1">
            <svg
              viewBox="0 0 412 164"
              role="img"
              aria-label="Kiltz cost pipeline: 1 interpolation point times Y squared frequencies times n to the d over 2 rows equals Y squared n to the d over 2 via two nested complete sums, giving constant 2"
              className="w-full h-auto block"
            >
              <text
                x="12"
                y="17"
                fontSize="11"
                fontFamily="Archivo, sans-serif"
                fill="var(--ink-muted)"
              >
                Nested u(x)P then v(x)P sums (2<SvgSup exp="O(√log ℓ)" after=" calls)" />
              </text>

              {/* Same scale as Zhang: 1 interp sliver + Y^2 freq + dashed saved space + n^(d/2) */}
              <rect
                x="12"
                y="32"
                width="36"
                height="30"
                fill="var(--accent-moss)"
                fillOpacity="0.14"
                stroke="var(--accent-moss)"
                strokeWidth="1.2"
              />
              <text
                x="30"
                y="51"
                textAnchor="middle"
                fontSize="11"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="700"
                fill="var(--accent-moss)"
              >
                1
              </text>

              <rect
                x="52"
                y="32"
                width="102"
                height="30"
                fill="var(--accent-moss)"
                fillOpacity="0.28"
                stroke="var(--accent-moss)"
                strokeWidth="1.2"
              />
              <text
                x="103"
                y="51"
                textAnchor="middle"
                fontSize="11"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="600"
                fill="var(--accent-moss)"
              >
                Y<SvgSup exp="2" after=" (g lvl)" />
              </text>

              {/* Dashed saved space (Y^4 eliminated) */}
              <rect
                x="158"
                y="32"
                width="140"
                height="30"
                fill="transparent"
                stroke="var(--accent-moss)"
                strokeWidth="1"
                strokeDasharray="3 3"
                opacity="0.55"
              />
              <text
                x="228"
                y="51"
                textAnchor="middle"
                fontSize="11"
                fontFamily="Newsreader, Georgia, serif"
                fontStyle="italic"
                fill="var(--accent-moss)"
              >
                Y<SvgSup exp="4" after=" factor eliminated" />
              </text>

              <rect
                x="302"
                y="32"
                width="98"
                height="30"
                fill="var(--ink-primary)"
                fillOpacity="0.08"
                stroke="var(--ink-secondary)"
                strokeWidth="1.1"
              />
              <text
                x="351"
                y="51"
                textAnchor="middle"
                fontSize="12"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="600"
                fill="var(--ink-primary)"
              >
                n<SvgSup exp="d/2" />
              </text>

              {/* Sub-captions */}
              <text
                x="30"
                y="77"
                textAnchor="middle"
                fontSize="11"
                fontFamily="Archivo, sans-serif"
                fill="var(--ink-muted)"
              >
                trace
              </text>
              <text
                x="103"
                y="77"
                textAnchor="middle"
                fontSize="11"
                fontFamily="Archivo, sans-serif"
                fill="var(--ink-muted)"
              >
                no denom.
              </text>
              <text
                x="228"
                y="77"
                textAnchor="middle"
                fontSize="11"
                fontFamily="Archivo, sans-serif"
                fill="var(--accent-moss)"
              >
                inner → outer sum
              </text>
              <text
                x="351"
                y="77"
                textAnchor="middle"
                fontSize="11"
                fontFamily="Archivo, sans-serif"
                fill="var(--ink-muted)"
              >
                d row intervals
              </text>

              {/* Balance line */}
              <line
                x1="12"
                y1="96"
                x2="400"
                y2="96"
                stroke="var(--rule-hairline)"
                strokeWidth="1"
              />
              <text
                x="12"
                y="117"
                fontSize="11"
                fontFamily="IBM Plex Mono, monospace"
                fill="var(--ink-primary)"
              >
                log<SvgSub sub="2" after=" time = 2n / d + (d / 2) log" />
                <SvgSub sub="2" after=" n" />
              </text>
              <text
                x="12"
                y="137"
                fontSize="11"
                fontFamily="Archivo, sans-serif"
                fill="var(--ink-secondary)"
              >
                Balance κ = 2 against d / 2 → √(2κ) =
              </text>
              <text
                x="236"
                y="137"
                fontSize="12"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="700"
                fill="var(--accent-moss)"
              >
                2.000
              </text>
              <text
                x="12"
                y="155"
                fontSize="11"
                fontFamily="Archivo, sans-serif"
                fill="var(--ink-muted)"
              >
                Subgroup-order bound L<SvgSub sub="ℓ" after="[1/2, 2] on all E / 𝔽" />
                <SvgSub sub="q" />
              </text>
            </svg>
          </div>
        </div>
      </div>

      {/* Compact 4-row booktabs ledger matching Kiltz Section 1.1 */}
      <div className="overflow-x-auto">
        <table className="w-full sm:table-fixed text-left border-collapse text-xs border-t border-t-ink/24 border-b border-b-ink/12">
          <thead>
            <tr className="border-b border-ink/12 text-[11px] text-ink-muted">
              <th className="py-2 pr-3 font-medium sm:w-[24%]">Pipeline stage</th>
              <th className="py-2 px-3 font-medium sm:w-[20%] text-oxblood">Zhang (Dec 15)</th>
              <th className="py-2 px-3 font-medium sm:w-[20%] text-moss">Kiltz (Dec 16)</th>
              <th className="py-2 pl-3 font-medium sm:w-[36%]">Mechanism behind the change</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink/12 font-mono text-[11px] tabular">
            <tr>
              <td className="py-2 pr-3 font-sans font-medium text-ink">
                Interpolation points (II)
              </td>
              <td className="py-2 px-3 text-oxblood">
                Y<Sup>2</Sup>
              </td>
              <td className="py-2 px-3 text-moss font-semibold">1</td>
              <td className="py-2 pl-3 font-sans text-ink-body">
                Precompute [c]([B<Sup>j</Sup>]P) and use fixed-degree projection plus trace on E
                <Sup>4</Sup>
              </td>
            </tr>
            <tr>
              <td className="py-2 pr-3 font-sans font-medium text-ink">
                Frequencies / point (III)
              </td>
              <td className="py-2 px-3 text-oxblood">
                Y<Sup>4</Sup> = (B<Sup>2</Sup>)<Sup>2g</Sup>
              </td>
              <td className="py-2 px-3 text-moss font-semibold">
                Y<Sup>2</Sup> = (B<Sup>2</Sup>)<Sup>g</Sup>
              </td>
              <td className="py-2 pl-3 font-sans text-ink-body">
                No denominator-series expansion; digit levels drop from 2g to g
              </td>
            </tr>
            <tr>
              <td className="py-2 pr-3 font-sans font-medium text-ink">Cost per frequency</td>
              <td className="py-2 px-3 text-ink">
                n<Sup>d/2</Sup>
              </td>
              <td className="py-2 px-3 text-ink">
                n<Sup>d/2</Sup>
              </td>
              <td className="py-2 pl-3 font-sans text-ink-body">
                Shared smoothed-interval indicator across d radix-Y blocks
              </td>
            </tr>
            <tr className="bg-paper-lift">
              <td className="py-2 pr-3 font-sans font-semibold text-ink">
                Total (omitting 2<Sup>O(√n)</Sup>)
              </td>
              <td className="py-2 px-3 text-oxblood font-semibold">
                Y<Sup>6</Sup>n<Sup>d/2</Sup> → √12
              </td>
              <td className="py-2 px-3 text-moss font-semibold">
                Y<Sup>2</Sup>n<Sup>d/2</Sup> → 2
              </td>
              <td className="py-2 pl-3 font-sans text-ink-body">
                Nested u(x)P → v(x)P sums preserve cancellation; constant applies to all curves
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
