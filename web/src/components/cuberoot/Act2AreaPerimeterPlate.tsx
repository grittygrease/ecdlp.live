import { useMemo, useState } from "react";
import { Sub, Sup } from "@/components/MathText";
import { clamp01, easeOutCubic, SvgSub, SvgSup } from "@/components/cuberoot/svgMath";
import { formatFp2, fp2Pow, modR, type CubeRootTrace } from "@/lib/cubeRootTrace";
import { cn } from "@/lib/format";

interface Act2AreaPerimeterPlateProps {
  trace: CubeRootTrace;
  progress: number;
}

/**
 * Act 2 (Heart of Botrel's Paper): Visually proves how a geometric walk collapses
 *   2D Area (d x M = 48 additions -> r^(2/3), slower than Pollard's rho!)
 * into
 *   1D Perimeter (d + M = 14 ops -> O~(r^(1/3)))
 * by summing columns vertically as geometric series u^h / (1 - v^h X) into ONE base-field
 * rational fraction N(X)/D(X), then unrolling its power series across all M rows at once.
 */
export function Act2AreaPerimeterPlate({ trace, progress }: Act2AreaPerimeterPlateProps) {
  const [selectedCol, setSelectedCol] = useState<number>(0);
  const { g, H } = trace.params;
  const rows = trace.streamA; // 6 rows: e = 1, 3, 5, 7, 9, 11

  // Exact 6 x 8 matrix entries (g^(e_j * h_c)) for the geometric walk u * v^j (u = g^1, v = g^2)
  const matrix = useMemo(
    () =>
      rows.map((row) =>
        H.map((h) => fp2Pow(g, modR(row.multiplier * h)))
      ),
    [rows, H, g]
  );

  // Beats:
  //   0.00 -> 0.28: Naive Area scan across all 6 x 8 = 48 cells
  //   0.28 -> 0.68: Interior cells skipped; 8 column geometric series merge into N(X)/D(X) in F_1163[X]
  //   0.68 -> 1.00: Power-series unroll drops all 6 coefficients 292, 489, 537, 971, 439, 964 into right margin
  const naivePhase = clamp01(progress / 0.28);
  const treePhase = easeOutCubic(clamp01((progress - 0.26) / 0.42));
  const unrollPhase = easeOutCubic(clamp01((progress - 0.66) / 0.34));
  const skippedInterior = progress >= 0.3;

  const hSel = H[selectedCol];
  const colSample0 = matrix[0][selectedCol];
  const colSample1 = matrix[1][selectedCol];
  const colSample2 = matrix[2][selectedCol];
  const pairIdx = Math.floor(selectedCol / 2);
  const pairH0 = H[pairIdx * 2];
  const pairH1 = H[pairIdx * 2 + 1];

  // Desktop SVG coordinates (840 x 320)
  const gx0 = 66;
  const cellW = 47;
  const cellH = 20;
  const gy0 = 42;
  const colX = (c: number) => gx0 + c * cellW + cellW / 2;
  const rowY = (r: number) => gy0 + r * cellH + cellH / 2;
  const outX = 468;

  // Mobile SVG coordinates (326 x 252)
  const mx0 = 36;
  const mCellW = 28;
  const mCellH = 18;
  const my0 = 28;
  const mColX = (c: number) => mx0 + c * mCellW + mCellW / 2;
  const mRowY = (r: number) => my0 + r * mCellH + mCellH / 2;

  return (
    <div className="space-y-3">
      {/* DESKTOP (>= md): Full 840x320 Matrix-to-Perimeter Proof + Tufte Area vs. Perimeter Sidebar */}
      <div className="hidden md:block">
        <svg
          viewBox="0 0 840 322"
          role="img"
          aria-label="Act 2: A 6 by 8 geometric-walk matrix collapses from 48 row-by-row additions (Area d*M) to summing 8 column fractions into N(X)/D(X) and unrolling 6 coefficients (Perimeter d+M)"
          className="w-full h-auto block select-none"
        >
          {/* Left-center zone header */}
          <text x={gx0} y="16" fill="var(--ink-primary)" fontSize="12" fontWeight="600" className="font-sans">
            Geometric walk matrix: M = 6 rows × d = 8 orbit columns
          </text>
          <text x={outX + 46} y="16" textAnchor="middle" fill="var(--accent-oxblood)" fontSize="11" fontWeight="600" className="font-sans">
            Row sum T
          </text>

          {/* Top 4 conjugate-pair brackets */}
          {[0, 1, 2, 3].map((pIdx) => {
            const xL = gx0 + pIdx * 2 * cellW + 4;
            const xR = gx0 + (pIdx * 2 + 2) * cellW - 4;
            return (
              <g key={`pair-top-${pIdx}`}>
                <path
                  d={`M ${xL} 37 L ${xL} 33 L ${xR} 33 L ${xR} 37`}
                  fill="none"
                  stroke="var(--tone-ochre-accent)"
                  strokeOpacity="0.65"
                  strokeWidth="1"
                />
                <text
                  x={(xL + xR) / 2}
                  y="30"
                  textAnchor="middle"
                  fill="var(--ink-muted)"
                  fontSize="11"
                  className="font-mono"
                >
                  {`{${H[pIdx * 2]}, ${H[pIdx * 2 + 1]}}`}
                </text>
              </g>
            );
          })}

          {/* Left row labels g^1..g^11 */}
          {rows.map((r, rIdx) => (
            <text
              key={`rl-${rIdx}`}
              x={gx0 - 8}
              y={rowY(rIdx) + 4}
              textAnchor="end"
              fill="var(--ink-secondary)"
              fontSize="11"
              className="font-mono"
            >
              g<SvgSup exp={r.multiplier} />
            </text>
          ))}

          {/* The 6 x 8 interior matrix cells */}
          {rows.map((_, rIdx) =>
            H.map((h, cIdx) => {
              const x = gx0 + cIdx * cellW;
              const y = gy0 + rIdx * cellH;
              const isColSel = cIdx === selectedCol;
              const linearIdx = rIdx * 8 + cIdx;
              const scanned = !skippedInterior && linearIdx / 48 <= naivePhase + 0.04;
              return (
                <g
                  key={`cell-${rIdx}-${cIdx}`}
                  onClick={() => setSelectedCol(cIdx)}
                  className="cursor-pointer"
                >
                  <rect
                    x={x + 1}
                    y={y + 1}
                    width={cellW - 2}
                    height={cellH - 2}
                    fill={
                      isColSel && skippedInterior
                        ? "var(--tone-ochre-bg)"
                        : scanned
                          ? "var(--accent-crimson)"
                          : "var(--bg-paper)"
                    }
                    fillOpacity={
                      isColSel && skippedInterior ? 0.9 : scanned ? 0.14 : skippedInterior ? 0.45 : 0.7
                    }
                    stroke={isColSel && skippedInterior ? "var(--tone-ochre-accent)" : "var(--ink-primary)"}
                    strokeOpacity={isColSel && skippedInterior ? 0.75 : skippedInterior ? 0.1 : 0.22}
                    strokeWidth="1"
                  />
                  <text
                    x={x + cellW / 2}
                    y={y + 13}
                    textAnchor="middle"
                    fill={isColSel && skippedInterior ? "var(--ink-primary)" : "var(--ink-muted)"}
                    fillOpacity={isColSel && skippedInterior ? 0.95 : skippedInterior ? 0.38 : 0.85}
                    fontSize="11"
                    className="font-mono"
                  >
                    {rIdx === 0 ? (
                      <>
                        u<SvgSup exp={h} />
                      </>
                    ) : (
                      <>
                        ·v<SvgSup exp={h} />
                      </>
                    )}
                  </text>
                </g>
              );
            })
          )}

          {/* Ghost badge across skipped interior */}
          {skippedInterior && (
            <g opacity={0.2 + 0.8 * treePhase} pointerEvents="none">
              <rect
                x={gx0 + 102}
                y={gy0 + 44}
                width="172"
                height="26"
                fill="var(--bg-paper-lift)"
                fillOpacity="0.92"
                stroke="var(--ink-primary)"
                strokeOpacity="0.2"
              />
              <text
                x={gx0 + 188}
                y={gy0 + 61}
                textAnchor="middle"
                fill="var(--ink-secondary)"
                fontSize="11"
                fontWeight="600"
                className="font-sans"
              >
                48 interior cells skipped
              </text>
            </g>
          )}

          {/* Column geometric series collapse -> 8 column fractions -> 4 real pairs -> 1 N(X)/D(X) */}
          <g opacity={0.22 + 0.78 * treePhase}>
            {H.map((h, cIdx) => {
              const cx = colX(cIdx);
              const isColSel = cIdx === selectedCol;
              return (
                <g key={`cf-${cIdx}`} onClick={() => setSelectedCol(cIdx)} className="cursor-pointer">
                  <line
                    x1={cx}
                    y1={gy0 + 6 * cellH + 2}
                    x2={cx}
                    y2="178"
                    stroke={isColSel ? "var(--accent-oxblood)" : "var(--tone-ochre-accent)"}
                    strokeWidth={isColSel ? 1.8 : 1.1}
                  />
                  <rect
                    x={cx - 21}
                    y="179"
                    width="42"
                    height="32"
                    fill={isColSel ? "var(--bg-paper-lift)" : "var(--tone-ochre-bg)"}
                    stroke={isColSel ? "var(--accent-oxblood)" : "var(--tone-ochre-accent)"}
                    strokeWidth={isColSel ? 1.6 : 1}
                  />
                  <text x={cx} y="191" textAnchor="middle" fill="var(--ink-primary)" fontSize="11" className="font-mono">
                    u<SvgSup exp={h} />
                  </text>
                  <line x1={cx - 15} y1="195" x2={cx + 15} y2="195" stroke="var(--ink-primary)" strokeOpacity="0.35" />
                  <text x={cx} y="207" textAnchor="middle" fill="var(--ink-secondary)" fontSize="11" className="font-mono">
                    1-v<SvgSup exp={h} after="X" />
                  </text>
                </g>
              );
            })}

            {/* Pair merges into base field F_1163[X] -> N(X)/D(X) */}
            {[0, 1, 2, 3].map((pIdx) => {
              const xL = colX(pIdx * 2);
              const xR = colX(pIdx * 2 + 1);
              const xM = (xL + xR) / 2;
              return (
                <g key={`pm-${pIdx}`}>
                  <path
                    d={`M ${xL} 211 C ${xL} 224, ${xM} 224, ${xM} 234`}
                    fill="none"
                    stroke="var(--tone-ochre-accent)"
                    strokeWidth="1.2"
                  />
                  <path
                    d={`M ${xR} 211 C ${xR} 224, ${xM} 224, ${xM} 234`}
                    fill="none"
                    stroke="var(--tone-ochre-accent)"
                    strokeWidth="1.2"
                  />
                  <path
                    d={`M ${xM} 234 C ${xM} 250, 254 246, 254 260`}
                    fill="none"
                    stroke="var(--accent-oxblood)"
                    strokeWidth="1.4"
                  />
                  <circle cx={xM} cy="234" r="3" fill="var(--accent-oxblood)" />
                </g>
              );
            })}

            {/* One rational fraction capsule */}
            <rect
              x="120"
              y="260"
              width="268"
              height="44"
              fill="var(--bg-paper-lift)"
              stroke="var(--accent-oxblood)"
              strokeWidth="1.8"
            />
            <text x="254" y="279" textAnchor="middle" fill="var(--accent-oxblood)" fontSize="12" fontWeight="600" className="font-mono">
              N(X) / D(X) in 𝔽<SvgSub sub="1163" after="[X]" />
            </text>
            <text x="254" y="296" textAnchor="middle" fill="var(--ink-secondary)" fontSize="11" className="font-sans">
              Sum d = 8 fractions once: O~(d) work
            </text>
          </g>

          {/* Sweeping power-series unroll from N(X)/D(X) up into the M=6 output column */}
          <g opacity={0.18 + 0.82 * unrollPhase}>
            <path
              d="M 388 282 C 446 282, 444 210, 466 152"
              fill="none"
              stroke="var(--accent-oxblood)"
              strokeWidth="2.2"
            />
            <polygon points="468,147 461,155 469,157" fill="var(--accent-oxblood)" />
            <text x="470" y="226" fill="var(--accent-oxblood)" fontSize="11" fontWeight="600" className="font-sans">
              Unroll series
            </text>
            <text x="470" y="241" fill="var(--ink-secondary)" fontSize="11" className="font-sans">
              O~(M) work
            </text>
            <text x="470" y="258" fill="var(--ink-muted)" fontSize="11" className="font-mono">
              292 + 489X
            </text>
            <text x="470" y="272" fill="var(--ink-muted)" fontSize="11" className="font-mono">
              + 537X<SvgSup exp="2" after=" + …" />
            </text>

            {/* Right-margin output column (all M=6 row sums) */}
            {rows.map((r, rIdx) => {
              const y = gy0 + rIdx * cellH;
              const isColl = rIdx === trace.collision.j;
              return (
                <g key={`out-${rIdx}`}>
                  <rect
                    x={outX}
                    y={y + 1}
                    width="92"
                    height={cellH - 2}
                    fill={isColl ? "var(--bg-paper-lift)" : "var(--tone-teal-bg)"}
                    stroke={isColl ? "var(--accent-crimson)" : "var(--tone-teal-accent)"}
                    strokeWidth={isColl ? 1.6 : 1}
                  />
                  <text
                    x={outX + 10}
                    y={y + 13}
                    fill="var(--ink-muted)"
                    fontSize="11"
                    className="font-mono"
                  >
                    X<SvgSup exp={rIdx} />
                  </text>
                  <text
                    x={outX + 82}
                    y={y + 13}
                    textAnchor="end"
                    fill={isColl ? "var(--accent-crimson)" : "var(--ink-primary)"}
                    fontSize="11"
                    fontWeight="600"
                    className="font-mono"
                  >
                    {r.fingerprint}
                  </text>
                </g>
              );
            })}
          </g>

          {/* Right Tufte Sidebar (x = 588..828): Geometric Proof, 2D Area vs. 1D Perimeter */}
          <line x1="582" y1="18" x2="582" y2="306" stroke="var(--ink-primary)" strokeOpacity="0.14" />

          <text x="600" y="26" fill="var(--ink-primary)" fontSize="12" fontWeight="600" className="font-sans">
            Why it is faster: Area vs. Perimeter
          </text>

          {/* Card 1: Naive Area d * M */}
          <text x="600" y="54" fill="var(--ink-secondary)" fontSize="11" fontWeight="600" className="font-sans">
            Naive: fill the whole grid
          </text>
          <rect
            x="600"
            y="64"
            width="92"
            height="62"
            fill="var(--accent-crimson)"
            fillOpacity="0.12"
            stroke="var(--accent-crimson)"
            strokeOpacity="0.55"
          />
          <text x="646" y="99" textAnchor="middle" fill="var(--accent-crimson)" fontSize="12" fontWeight="600" className="font-mono">
            d × M
          </text>
          <text x="706" y="84" fill="var(--ink-primary)" fontSize="12" fontWeight="600" className="font-mono">
            Area = r<SvgSup exp="2/3" />
          </text>
          <text x="706" y="102" fill="var(--ink-muted)" fontSize="11" className="font-sans">
            48 additions here
          </text>
          <text x="706" y="118" fill="var(--accent-crimson)" fontSize="11" className="font-sans">
            Slower than Pollard r<SvgSup exp="1/2" />
          </text>

          {/* Card 2: Botrel Perimeter d + M */}
          <text x="600" y="164" fill="var(--accent-oxblood)" fontSize="11" fontWeight="600" className="font-sans">
            Geometric walk: trace two edges
          </text>
          <rect
            x="600"
            y="174"
            width="92"
            height="62"
            fill="transparent"
            stroke="var(--ink-primary)"
            strokeOpacity="0.18"
            strokeDasharray="3 2"
          />
          {/* Bold Top Edge d + Bold Right Edge M */}
          <line x1="600" y1="174" x2="692" y2="174" stroke="var(--tone-ochre-accent)" strokeWidth="3.2" />
          <line x1="692" y1="174" x2="692" y2="236" stroke="var(--accent-oxblood)" strokeWidth="3.2" />
          <text x="646" y="191" textAnchor="middle" fill="var(--tone-ochre-accent)" fontSize="11" fontWeight="600" className="font-mono">
            build d
          </text>
          <text x="646" y="214" textAnchor="middle" fill="var(--ink-muted)" fontSize="11" className="font-sans">
            interior
          </text>
          <text x="646" y="227" textAnchor="middle" fill="var(--ink-muted)" fontSize="11" className="font-sans">
            skipped
          </text>
          <text x="706" y="194" fill="var(--accent-oxblood)" fontSize="12" fontWeight="600" className="font-mono">
            d + M = O~(r<SvgSup exp="1/3" after=")" />
          </text>
          <text x="706" y="212" fill="var(--ink-secondary)" fontSize="11" className="font-sans">
            8 + 6 = 14 ops here
          </text>
          <text x="706" y="228" fill="var(--accent-moss)" fontSize="11" fontWeight="600" className="font-sans">
            Beats Pollard r<SvgSup exp="1/2" />
          </text>

          {/* Scale footnote */}
          <line x1="600" y1="256" x2="824" y2="256" stroke="var(--ink-primary)" strokeOpacity="0.12" />
          <text x="600" y="276" fill="var(--ink-secondary)" fontSize="11" className="font-sans">
            On BLS12-381 (r ≈ 2<SvgSup exp="255" after="):" />
          </text>
          <text x="600" y="294" fill="var(--ink-muted)" fontSize="11" className="font-mono">
            d×M ≈ 2<SvgSup exp="170" after="  →  d+M ≈ 2" /><SvgSup exp="94" />
          </text>
        </svg>
      </div>

      {/* MOBILE (< md): 1:1 326px Matrix-to-Perimeter SVG + 2-column Area vs. Perimeter Cards */}
      <div className="block md:hidden space-y-3">
        <svg
          viewBox="0 0 326 254"
          role="img"
          aria-label="Act 2: A 6 by 8 geometric-walk matrix skips 48 cells, sums 8 column fractions into N(X)/D(X), and unrolls all 6 outputs"
          className="w-full h-auto block select-none"
        >
          <text x={mx0} y="16" fill="var(--ink-primary)" fontSize="11" fontWeight="600" className="font-sans">
            6 × 8 walk grid (tap a column)
          </text>
          <text x="322" y="16" textAnchor="end" fill="var(--accent-oxblood)" fontSize="11" fontWeight="600" className="font-sans">
            Sum T
          </text>

          {/* Left row exponents g^1..g^11 */}
          {rows.map((r, rIdx) => (
            <text
              key={`mrl-${rIdx}`}
              x={mx0 - 5}
              y={mRowY(rIdx) + 4}
              textAnchor="end"
              fill="var(--ink-secondary)"
              fontSize="11"
              className="font-mono"
            >
              g<SvgSup exp={r.multiplier} />
            </text>
          ))}

          {/* 6 x 8 grid cells */}
          {rows.map((_, rIdx) =>
            H.map((h, cIdx) => {
              const x = mx0 + cIdx * mCellW;
              const y = my0 + rIdx * mCellH;
              const isColSel = cIdx === selectedCol;
              const scanned = !skippedInterior && (rIdx * 8 + cIdx) / 48 <= naivePhase + 0.04;
              return (
                <g key={`mc-${rIdx}-${cIdx}`} onClick={() => setSelectedCol(cIdx)} className="cursor-pointer">
                  <rect
                    x={x + 0.8}
                    y={y + 0.8}
                    width={mCellW - 1.6}
                    height={mCellH - 1.6}
                    fill={
                      isColSel && skippedInterior
                        ? "var(--tone-ochre-bg)"
                        : scanned
                          ? "var(--accent-crimson)"
                          : "var(--bg-paper)"
                    }
                    fillOpacity={isColSel && skippedInterior ? 0.95 : scanned ? 0.16 : skippedInterior ? 0.45 : 0.7}
                    stroke={isColSel && skippedInterior ? "var(--tone-ochre-accent)" : "var(--ink-primary)"}
                    strokeOpacity={isColSel && skippedInterior ? 0.85 : skippedInterior ? 0.12 : 0.22}
                  />
                  {rIdx === 0 && (
                    <text
                      x={x + mCellW / 2}
                      y={y + 12}
                      textAnchor="middle"
                      fill={isColSel ? "var(--ink-primary)" : "var(--ink-muted)"}
                      fontSize="11"
                      className="font-mono"
                    >
                      {h}
                    </text>
                  )}
                </g>
              );
            })
          )}

          {skippedInterior && (
            <g opacity={0.25 + 0.75 * treePhase} pointerEvents="none">
              <rect
                x={mx0 + 36}
                y={my0 + 44}
                width="152"
                height="24"
                fill="var(--bg-paper-lift)"
                fillOpacity="0.94"
                stroke="var(--ink-primary)"
                strokeOpacity="0.22"
              />
              <text
                x={mx0 + 112}
                y={my0 + 60}
                textAnchor="middle"
                fill="var(--ink-secondary)"
                fontSize="11"
                fontWeight="600"
                className="font-sans"
              >
                48 cells skipped
              </text>
            </g>
          )}

          {/* Right output column (6 streamed fingerprints) */}
          <g opacity={0.2 + 0.8 * unrollPhase}>
            {rows.map((r, rIdx) => {
              const y = my0 + rIdx * mCellH;
              const isColl = rIdx === trace.collision.j;
              return (
                <g key={`mo-${rIdx}`}>
                  <rect
                    x="270"
                    y={y + 0.8}
                    width="54"
                    height={mCellH - 1.6}
                    fill={isColl ? "var(--bg-paper-lift)" : "var(--tone-teal-bg)"}
                    stroke={isColl ? "var(--accent-crimson)" : "var(--tone-teal-accent)"}
                    strokeWidth={isColl ? 1.5 : 1}
                  />
                  <text
                    x="297"
                    y={y + 12.5}
                    textAnchor="middle"
                    fill={isColl ? "var(--accent-crimson)" : "var(--ink-primary)"}
                    fontSize="11"
                    fontWeight="600"
                    className="font-mono"
                  >
                    {r.fingerprint}
                  </text>
                </g>
              );
            })}
          </g>

          {/* Column merges below the matrix -> N(X)/D(X) -> sweeping arrow up to outputs */}
          <g opacity={0.25 + 0.75 * treePhase}>
            {[0, 1, 2, 3].map((pIdx) => {
              const xL = mColX(pIdx * 2);
              const xR = mColX(pIdx * 2 + 1);
              const xM = (xL + xR) / 2;
              return (
                <g key={`mpm-${pIdx}`}>
                  <path
                    d={`M ${xL} 138 C ${xL} 152, ${xM} 152, ${xM} 164`}
                    fill="none"
                    stroke="var(--tone-ochre-accent)"
                    strokeWidth="1.2"
                  />
                  <path
                    d={`M ${xR} 138 C ${xR} 152, ${xM} 152, ${xM} 164`}
                    fill="none"
                    stroke="var(--tone-ochre-accent)"
                    strokeWidth="1.2"
                  />
                  <path
                    d={`M ${xM} 164 C ${xM} 184, 148 182, 148 198`}
                    fill="none"
                    stroke="var(--accent-oxblood)"
                    strokeWidth="1.4"
                  />
                  <circle cx={xM} cy="164" r="3" fill="var(--accent-oxblood)" />
                </g>
              );
            })}

            <rect
              x="44"
              y="198"
              width="206"
              height="44"
              fill="var(--bg-paper-lift)"
              stroke="var(--accent-oxblood)"
              strokeWidth="1.8"
            />
            <text x="147" y="216" textAnchor="middle" fill="var(--accent-oxblood)" fontSize="12" fontWeight="600" className="font-mono">
              N(X) / D(X) in 𝔽<SvgSub sub="1163" after="[X]" />
            </text>
            <text x="147" y="233" textAnchor="middle" fill="var(--ink-secondary)" fontSize="11" className="font-sans">
              Sum 8 column series once
            </text>
          </g>

          {/* Unroll sweep up to right column */}
          <g opacity={0.2 + 0.8 * unrollPhase}>
            <path
              d="M 250 220 C 296 220, 297 180, 297 142"
              fill="none"
              stroke="var(--accent-oxblood)"
              strokeWidth="2.2"
            />
            <polygon points="297,138 293,146 301,146" fill="var(--accent-oxblood)" />
            <text x="296" y="246" textAnchor="middle" fill="var(--accent-oxblood)" fontSize="11" fontWeight="600" className="font-sans">
              Unroll M
            </text>
          </g>
        </svg>

        {/* 2-Column Area vs. Perimeter Summary Cards */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="border border-crimson/35 bg-crimson/[0.06] p-2.5 space-y-0.5">
            <div className="font-medium text-crimson">Naive Area (d × M)</div>
            <div className="font-mono text-sm font-semibold text-ink">
              48 ops → r<Sup>2/3</Sup>
            </div>
            <div className="text-[11px] text-ink-muted">Slower than Pollard rho</div>
          </div>
          <div className="border border-oxblood/45 bg-oxblood/[0.06] p-2.5 space-y-0.5">
            <div className="font-medium text-oxblood">Perimeter (d + M)</div>
            <div className="font-mono text-sm font-semibold text-ink">
              14 ops → r<Sup>1/3</Sup>
            </div>
            <div className="text-[11px] text-moss font-medium">Beats Pollard rho</div>
          </div>
        </div>
      </div>

      {/* Shared 1-line clickable column geometric-series inspector */}
      <div className="border-t border-ink/12 pt-2.5 text-xs space-y-1">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="font-medium text-ink">
            Column <span className="font-mono text-oxblood">h = {hSel}</span> geometric series:
          </span>
          <span className="text-[11px] text-ink-muted">
            Paired with <span className="font-mono">{`{${pairH0}, ${pairH1}}`}</span> to cancel i into 𝔽
            <Sub>1163</Sub>[X]
          </span>
        </div>
        <div className="font-mono text-[11px] text-ink-secondary break-words">
          ({formatFp2(colSample0)}) + ({formatFp2(colSample1)})X + ({formatFp2(colSample2)})X
          <Sup>2</Sup> + … = u<Sup>{hSel}</Sup> / (1 - v<Sup>{hSel}</Sup>X)
        </div>
      </div>
    </div>
  );
}
