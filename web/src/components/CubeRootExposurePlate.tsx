import { memo, useState } from "react";
import { Link } from "react-router";
import { ArrowRight } from "@/components/icons";
import { Pow2, Sup } from "@/components/MathText";
import { DEPLOYED_CURVE_EXPOSURE, type DeployedCurveExposure } from "@/lib/cubeRootTrace";
import { cn } from "@/lib/format";

type CostModel = "unconditional" | "ideal";

const WORK_MIN = 60;
const WORK_MAX = 220;
const RAM_MIN = 40;
const RAM_MAX = 176;

function mapWorkX(bits: number): number {
  const clamped = Math.max(WORK_MIN, Math.min(WORK_MAX, bits));
  return 148 + ((clamped - WORK_MIN) / (WORK_MAX - WORK_MIN)) * 366;
}

function mapRamX(bits: number): number {
  const clamped = Math.max(RAM_MIN, Math.min(RAM_MAX, bits));
  return 568 + ((clamped - RAM_MIN) / (RAM_MAX - RAM_MIN)) * 234;
}

/**
 * Isolated zero-jank 2-panel SVG explorer comparing deployed curves across:
 *   Panel A: Total classical work (Pollard's rho vs. cold STNFS/NFS vs. cube-root orbit attack)
 *   Panel B: Physical memory wall (required Omega(r^(1/3)) RAM vs. 1 TiB and global storage)
 */
export const CubeRootExposurePlate = memo(function CubeRootExposurePlate() {
  const [model, setModel] = useState<CostModel>("unconditional");
  const [selectedId, setSelectedId] = useState<string>("bls12-381");

  const selected: DeployedCurveExposure =
    DEPLOYED_CURVE_EXPOSURE.find((c) => c.id === selectedId) ?? DEPLOYED_CURVE_EXPOSURE[0];

  const orbitCostFor = (c: DeployedCurveExposure): number | null =>
    model === "unconditional" ? c.unconditionalWorkLog2 : c.orbitBalanceLog2;

  const rowY = (idx: number) => 62 + idx * 30;
  const earthRamX = mapRamX(75);
  const tibRamX = mapRamX(40);

  return (
    <section id="exposure" className="border-t border-ink/12 pt-8 space-y-5 scroll-mt-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-[64ch]">
          <h2 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink leading-tight">
            Which deployed curves are exposed (and why BLS12-381 is not broken today)
          </h2>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Click any curve to inspect its exact{" "}
            <code className="font-mono text-xs text-ink">r - 1</code> smooth divisor. Smooth SNARK
            curves drop sharply in total arithmetic operations, yet every exposed curve hits an
            unrealizable RAM wall far past global storage.
          </p>
        </div>

        {/* Smooth two-option model toggle */}
        <div
          role="group"
          aria-label="Work accounting mode"
          className="inline-flex border border-ink/18 text-xs shrink-0"
        >
          <button
            type="button"
            onClick={() => setModel("unconditional")}
            className={cn(
              "px-2.5 py-1 transition-colors cursor-pointer whitespace-nowrap",
              model === "unconditional"
                ? "bg-ink text-paper font-medium"
                : "text-ink-secondary hover:text-ink"
            )}
          >
            Unconditional ledger
          </button>
          <button
            type="button"
            onClick={() => setModel("ideal")}
            className={cn(
              "px-2.5 py-1 border-l border-ink/18 transition-colors cursor-pointer whitespace-nowrap",
              model === "ideal"
                ? "bg-ink text-paper font-medium"
                : "text-ink-secondary hover:text-ink"
            )}
          >
            Ideal r<Sup>1/3</Sup> balance
          </button>
        </div>
      </div>

      {/* 2-panel SVG monograph plate */}
      <div className="border-y border-ink/18 bg-paper-lift/65 py-3 px-2 sm:px-3">
        <svg
          viewBox="0 0 840 318"
          role="img"
          aria-label="Comparison of Pollard rho, cold NFS/STNFS, cube-root orbit work, and physical RAM wall across 8 deployed curves"
          className="w-full h-auto block select-none"
        >
          {/* Panel A title */}
          <text x="148" y="20" fill="var(--ink-primary)" fontSize="12" fontWeight="600" className="font-sans">
            Total work (log2 operations)
          </text>
          <text x="514" y="20" textAnchor="end" fill="var(--ink-muted)" fontSize="11" className="font-sans">
            Lower is easier to attack
          </text>

          {/* Panel B title */}
          <text x="568" y="20" fill="var(--ink-primary)" fontSize="12" fontWeight="600" className="font-sans">
            Required RAM (log2 bytes)
          </text>

          {/* Subtle unrealizable RAM shading past ~2^75 B */}
          <rect
            x={earthRamX}
            y="36"
            width={814 - earthRamX}
            height="244"
            fill="var(--accent-ochre)"
            fillOpacity="0.07"
          />

          {/* Vertical grid ticks Panel A */}
          {[80, 100, 128, 160, 192].map((b) => {
            const gx = mapWorkX(b);
            return (
              <g key={`wg-${b}`}>
                <line
                  x1={gx}
                  y1="36"
                  x2={gx}
                  y2="280"
                  stroke="var(--ink-primary)"
                  strokeOpacity={b === 128 ? "0.22" : "0.09"}
                  strokeDasharray={b === 128 ? "3 3" : undefined}
                />
                <text
                  x={gx}
                  y="296"
                  textAnchor="middle"
                  fill="var(--ink-muted)"
                  fontSize="11"
                  className="font-mono"
                >
                  2^{b}
                </text>
              </g>
            );
          })}

          {/* Vertical grid ticks Panel B */}
          {[40, 75, 100, 128, 160].map((b) => {
            const gx = mapRamX(b);
            return (
              <g key={`rg-${b}`}>
                <line
                  x1={gx}
                  y1="36"
                  x2={gx}
                  y2="280"
                  stroke={b === 75 ? "var(--accent-ochre)" : "var(--ink-primary)"}
                  strokeOpacity={b === 75 ? "0.55" : "0.09"}
                  strokeDasharray={b === 75 ? "3 2.5" : undefined}
                />
                <text
                  x={gx}
                  y="296"
                  textAnchor="middle"
                  fill={b === 75 ? "var(--accent-ochre)" : "var(--ink-muted)"}
                  fontSize="11"
                  className="font-mono"
                >
                  2^{b}
                </text>
              </g>
            );
          })}
          <text
            x={tibRamX + 3}
            y="47"
            fill="var(--ink-muted)"
            fontSize="11"
            className="font-sans"
          >
            1 TiB
          </text>
          <text
            x={earthRamX + 4}
            y="47"
            fill="var(--accent-ochre)"
            fontSize="11"
            fontWeight="600"
            className="font-sans"
          >
            Global storage (~2^75 B)
          </text>

          {/* Curve rows */}
          {DEPLOYED_CURVE_EXPOSURE.map((c, idx) => {
            const y = rowY(idx);
            const isSelected = c.id === selected.id;
            const orbitBits = orbitCostFor(c);
            const isImmune = orbitBits === null;
            const isOffScaleWork = orbitBits !== null && orbitBits > WORK_MAX;
            const rhoX = mapWorkX(c.rhoLog2);
            const nfsX = c.nfsColdLog2 !== null ? mapWorkX(c.nfsColdLog2) : null;
            const orbitX = orbitBits !== null ? mapWorkX(orbitBits) : null;
            const ramX = c.ramLog2Bytes !== null ? mapRamX(c.ramLog2Bytes) : null;
            const orbitBeatsNfs = orbitBits !== null && c.nfsColdLog2 !== null && orbitBits < c.nfsColdLog2;

            return (
              <g
                key={c.id}
                onClick={() => setSelectedId(c.id)}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedId(c.id);
                  }
                }}
              >
                {/* Row wash on selection */}
                <rect
                  x="10"
                  y={y - 13}
                  width="814"
                  height="26"
                  fill={isSelected ? "var(--accent-oxblood)" : "transparent"}
                  fillOpacity={isSelected ? "0.08" : "0"}
                />
                {isSelected && (
                  <line
                    x1="10"
                    y1={y - 13}
                    x2="10"
                    y2={y + 13}
                    stroke="var(--accent-oxblood)"
                    strokeWidth="2.5"
                  />
                )}

                {/* Curve name */}
                <text
                  x="20"
                  y={y + 4}
                  fill={isSelected ? "var(--accent-oxblood)" : "var(--ink-primary)"}
                  fontSize="12"
                  fontWeight={isSelected ? "600" : "500"}
                  className="font-sans"
                >
                  {c.name}
                </text>

                {/* Horizontal baseline */}
                <line
                  x1="148"
                  y1={y}
                  x2="514"
                  y2={y}
                  stroke="var(--ink-primary)"
                  strokeOpacity="0.1"
                />

                {/* Drop arrow from NFS to Cube-Root when Cube-Root beats NFS */}
                {orbitBeatsNfs && nfsX !== null && orbitX !== null && (
                  <line
                    x1={nfsX}
                    y1={y}
                    x2={orbitX}
                    y2={y}
                    stroke="var(--accent-oxblood)"
                    strokeWidth="2.4"
                    strokeOpacity="0.72"
                  />
                )}

                {/* Pollard's rho vertical tick (omitted when off-scale > WORK_MAX) */}
                {c.rhoLog2 <= WORK_MAX && (
                  <line
                    x1={rhoX}
                    y1={y - 5}
                    x2={rhoX}
                    y2={y + 5}
                    stroke="var(--ink-muted)"
                    strokeWidth="1.8"
                    strokeOpacity="0.65"
                  />
                )}

                {/* Cold STNFS / NFS diamond */}
                {nfsX !== null && (
                  <polygon
                    points={`${nfsX},${y - 4.5} ${nfsX + 4.5},${y} ${nfsX},${y + 4.5} ${nfsX - 4.5},${y}`}
                    fill="var(--tone-teal-accent)"
                    fillOpacity="0.9"
                  />
                )}

                {/* Cube-root orbit dot or Immune label */}
                {isImmune ? (
                  <text
                    x="398"
                    y={y + 4}
                    fill="var(--accent-moss)"
                    fontSize="11"
                    fontWeight="600"
                    className="font-sans"
                  >
                    Immune (no field ring)
                  </text>
                ) : isOffScaleWork ? (
                  <text
                    x="512"
                    y={y + 4}
                    textAnchor="end"
                    fill="var(--ink-muted)"
                    fontSize="11"
                    className="font-mono"
                  >
                    &gt; 2^{Math.round(orbitBits)} →
                  </text>
                ) : (
                  orbitX !== null && (
                    <circle
                      cx={orbitX}
                      cy={y}
                      r={orbitBeatsNfs ? 4.8 : 3.6}
                      fill={orbitBeatsNfs ? "var(--accent-oxblood)" : "var(--ink-muted)"}
                    />
                  )
                )}

                {/* Panel B: RAM bar & dot */}
                <line
                  x1="568"
                  y1={y}
                  x2="814"
                  y2={y}
                  stroke="var(--ink-primary)"
                  strokeOpacity="0.1"
                />
                {c.ramLog2Bytes === null ? (
                  <text x="574" y={y + 4} fill="var(--ink-muted)" fontSize="11" className="font-sans">
                    N/A
                  </text>
                ) : c.ramLog2Bytes > RAM_MAX ? (
                  <text
                    x="812"
                    y={y + 4}
                    textAnchor="end"
                    fill="var(--ink-muted)"
                    fontSize="11"
                    className="font-mono"
                  >
                    2^{Math.round(c.ramLog2Bytes)} B →
                  </text>
                ) : (
                  ramX !== null && (
                    <>
                      <line
                        x1="568"
                        y1={y}
                        x2={ramX}
                        y2={y}
                        stroke="var(--accent-ochre)"
                        strokeOpacity="0.55"
                        strokeWidth="2.2"
                      />
                      <circle cx={ramX} cy={y} r="3.8" fill="var(--accent-ochre)" />
                      <text
                        x={Math.min(808, ramX + 7)}
                        y={y + 4}
                        fill="var(--ink-secondary)"
                        fontSize="11"
                        className="font-mono"
                      >
                        2^{Math.round(c.ramLog2Bytes)}
                      </text>
                    </>
                  )
                )}
              </g>
            );
          })}

          {/* Legend */}
          <g transform="translate(20, 313)">
            <circle cx="4" cy="-4" r="4" fill="var(--accent-oxblood)" />
            <text x="13" y="0" fill="var(--ink-secondary)" fontSize="11" className="font-sans">
              Cube-root orbit attack
            </text>
            <polygon points="154,-8 158,-4 154,0 150,-4" fill="var(--tone-teal-accent)" />
            <text x="165" y="0" fill="var(--ink-secondary)" fontSize="11" className="font-sans">
              Cold STNFS / NFS
            </text>
            <line x1="286" y1="-9" x2="286" y2="1" stroke="var(--ink-muted)" strokeWidth="1.8" />
            <text x="294" y="0" fill="var(--ink-secondary)" fontSize="11" className="font-sans">
              Pollard&apos;s rho
            </text>
            <circle cx="394" cy="-4" r="3.6" fill="var(--accent-ochre)" />
            <text x="403" y="0" fill="var(--ink-secondary)" fontSize="11" className="font-sans">
              Required RAM (bytes)
            </text>
          </g>
        </svg>
      </div>

      {/* Fixed-height 2-row specimen readout for the selected curve (zero vertical layout bounce) */}
      <div className="border-b border-ink/12 pb-4 min-h-[112px] space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span className="font-editorial text-[22px] font-medium text-ink">{selected.name}</span>
            <span className="text-xs text-ink-muted">{selected.whereUsed}</span>
          </div>
          {selected.ecdlpSlug && (
            <Link
              to={`/curve/${selected.ecdlpSlug}`}
              className="inline-flex items-center gap-1 text-xs text-oxblood hover:underline underline-offset-2 whitespace-nowrap"
            >
              <span>Inspect live canary</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          )}
        </div>

        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-5 gap-y-2 text-xs">
          <div className="min-w-0">
            <dt className="text-ink-muted">Smoothness of r - 1</dt>
            <dd className="mt-0.5 font-mono text-ink truncate" title={selected.smoothSummary}>
              {selected.k !== null ? `${selected.smoothBits.toFixed(1)}b / ${selected.rBits.toFixed(1)}b` : "N/A"}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-ink-muted">Best k | d orbit size</dt>
            <dd className="mt-0.5 font-mono text-ink tabular">
              {selected.bestDLog2 !== null ? (
                <>
                  <Pow2 exp={Math.round(selected.bestDLog2)} /> (k={selected.k})
                </>
              ) : (
                "No pairing ring"
              )}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-ink-muted">
              {model === "unconditional" ? "Cube-root vs. STNFS" : "Ideal orbit balance"}
            </dt>
            <dd className="mt-0.5 font-mono text-oxblood font-semibold tabular">
              {orbitCostFor(selected) !== null ? (
                <>
                  <Pow2 exp={Number(orbitCostFor(selected)!.toFixed(1))} />
                  {selected.nfsColdLog2 !== null && (
                    <span className="font-normal text-ink-muted"> vs. 2<Sup>{selected.nfsColdLog2}</Sup></span>
                  )}
                </>
              ) : (
                <span className="text-moss font-sans">Immune (rho 2<Sup>{selected.rhoLog2}</Sup>)</span>
              )}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-ink-muted">Required RAM</dt>
            <dd className="mt-0.5 font-mono text-ochre font-semibold tabular">
              {selected.ramLog2Bytes !== null ? (
                <>
                  <Pow2 exp={Number(selected.ramLog2Bytes.toFixed(1))} /> B
                </>
              ) : (
                <span className="text-ink-muted font-normal">N/A</span>
              )}
            </dd>
          </div>
        </dl>

        <p className="text-xs text-ink-body leading-relaxed">
          <span className="font-mono text-[11px] text-ink-muted mr-2">
            r - 1: {selected.smoothSummary}
          </span>
          {selected.verdict}
        </p>
      </div>
    </section>
  );
});
