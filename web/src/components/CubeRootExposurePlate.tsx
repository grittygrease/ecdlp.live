import { memo, type ReactNode, useState } from "react";
import { Link } from "react-router";
import { ArrowRight } from "@/components/icons";
import { Pow2, Sub, Sup } from "@/components/MathText";
import { SvgSub, SvgSup } from "@/components/cuberoot/svgMath";
import { DEPLOYED_CURVE_EXPOSURE, type DeployedCurveExposure } from "@/lib/cubeRootTrace";
import { cn } from "@/lib/format";

/** Formats inline factorization strings like `2^32 · p_29b · u^4` using native `<Sup>`/`<Sub>`. */
function formatMathInline(text: string): ReactNode[] {
  const parts = text.split(/([A-Za-z0-9]+\^[0-9]+|p_[0-9]+b)/g);
  return parts.map((part, idx) => {
    const powMatch = part.match(/^([A-Za-z0-9]+)\^([0-9]+)$/);
    if (powMatch) {
      return (
        <span key={idx}>
          {powMatch[1]}
          <Sup>{powMatch[2]}</Sup>
        </span>
      );
    }
    const subMatch = part.match(/^p_([0-9]+b)$/);
    if (subMatch) {
      return (
        <span key={idx}>
          p<Sub>{subMatch[1]}</Sub>
        </span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

type CostModel = "unconditional" | "ideal";

const WORK_MIN = 36;
const WORK_MAX = 220;
const RAM_MIN = 40;
const RAM_MAX = 176;
const EARTH_RAM_BITS = 75;

function workPct(bits: number): number {
  const clamped = Math.max(WORK_MIN, Math.min(WORK_MAX, bits));
  return ((clamped - WORK_MIN) / (WORK_MAX - WORK_MIN)) * 100;
}

function ramPct(bits: number): number {
  const clamped = Math.max(RAM_MIN, Math.min(RAM_MAX, bits));
  return ((clamped - RAM_MIN) / (RAM_MAX - RAM_MIN)) * 100;
}

function mapWorkX(bits: number): number {
  const clamped = Math.max(WORK_MIN, Math.min(WORK_MAX, bits));
  return 148 + ((clamped - WORK_MIN) / (WORK_MAX - WORK_MIN)) * 366;
}

function mapRamX(bits: number): number {
  const clamped = Math.max(RAM_MIN, Math.min(RAM_MAX, bits));
  return 568 + ((clamped - RAM_MIN) / (RAM_MAX - RAM_MIN)) * 234;
}

/**
 * Responsive Deployed Curves Exposure plate:
 *   - Mobile (< sm): Native-typography .ledger-specimen-row small multiples with aligned Work/RAM tracks
 *     and inline tap-to-expand breakdown (zero miniature SVG).
 *   - Desktop (>= sm): Clean 2-panel 840px SVG (Total Work vs. Required RAM) + fixed-height specimen dossier.
 */
export const CubeRootExposurePlate = memo(function CubeRootExposurePlate() {
  const [model, setModel] = useState<CostModel>("unconditional");
  const [selectedId, setSelectedId] = useState<string>("bls12-381");

  const selected: DeployedCurveExposure =
    DEPLOYED_CURVE_EXPOSURE.find((c) => c.id === selectedId) ?? DEPLOYED_CURVE_EXPOSURE[0];

  const orbitCostFor = (c: DeployedCurveExposure): number | null =>
    model === "unconditional" ? c.unconditionalWorkLog2 : c.orbitBalanceLog2;

  const rowY = (idx: number) => 56 + idx * 30;
  const chartBottom = 56 + (DEPLOYED_CURVE_EXPOSURE.length - 1) * 30 + 18;
  const svgHeight = chartBottom + 24;
  const earthRamX = mapRamX(EARTH_RAM_BITS);
  const earthRamPct = ramPct(EARTH_RAM_BITS);

  return (
    <section id="exposure" className="border-t border-ink/12 pt-8 space-y-5 scroll-mt-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-[60ch]">
          <h2 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink leading-tight text-balance">
            Exposed curves vs. the memory wall
          </h2>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Production SNARK curves hit the RAM wall; smaller pairing benchmarks reach
            single-server memory.
          </p>
        </div>

        {/* Standard site hairline underline switcher */}
        <div
          role="tablist"
          aria-label="Work accounting mode"
          className="flex items-center gap-5 border-b border-ink/12 text-xs shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={model === "unconditional"}
            onClick={() => setModel("unconditional")}
            className={cn(
              "min-h-[38px] sm:min-h-0 inline-flex items-center pb-1.5 -mb-px border-b-2 transition-colors cursor-pointer whitespace-nowrap touch-manipulation",
              model === "unconditional"
                ? "border-oxblood text-ink font-semibold"
                : "border-transparent text-ink-secondary hover:text-ink"
            )}
          >
            Unconditional work
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={model === "ideal"}
            onClick={() => setModel("ideal")}
            className={cn(
              "min-h-[38px] sm:min-h-0 inline-flex items-center pb-1.5 -mb-px border-b-2 transition-colors cursor-pointer whitespace-nowrap touch-manipulation",
              model === "ideal"
                ? "border-oxblood text-ink font-semibold"
                : "border-transparent text-ink-secondary hover:text-ink"
            )}
          >
            Ideal r<Sup>1/3</Sup>
          </button>
        </div>
      </div>

      {/* MOBILE / NARROW (< md): Native-typography .ledger-specimen-row small multiples (zero miniature SVG) */}
      <div className="block md:hidden space-y-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-secondary">
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-oxblood" />
            <span>Orbit work</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rotate-45 bg-[var(--tone-teal-accent)]" />
            <span>STNFS</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2.5 w-[2px] bg-ink-muted" />
            <span>Rho</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-1 w-3 bg-ochre" />
            <span>
              RAM vs. 2<Sup>75</Sup> B
            </span>
          </span>
        </div>

        <div className="space-y-[2px]">
          {DEPLOYED_CURVE_EXPOSURE.map((c) => {
            const isSelected = c.id === selected.id;
            const orbitBits = orbitCostFor(c);
            const isImmune = orbitBits === null;
            const isOffScaleWork = orbitBits !== null && orbitBits > WORK_MAX;
            const baselineBits =
              c.nfsColdLog2 !== null ? Math.min(c.rhoLog2, c.nfsColdLog2) : c.rhoLog2;
            const orbitBeatsBest = orbitBits !== null && orbitBits < baselineBits;

            return (
              <div
                key={c.id}
                className={cn(
                  "ledger-specimen-row transition-colors border-l-2",
                  isSelected ? "bg-oxblood/[0.07] border-l-oxblood" : "bg-paper-lift/65 border-l-transparent"
                )}
              >
                <button
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className="w-full text-left px-3 py-3 space-y-2.5 cursor-pointer touch-manipulation"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-1.5 min-w-0">
                      <span className={cn("text-sm font-semibold truncate", isSelected ? "text-oxblood" : "text-ink")}>
                        {c.name}
                      </span>
                      {c.k !== null && (
                        <span className="font-mono text-[11px] text-ink-muted shrink-0">k={c.k}</span>
                      )}
                    </div>
                    <div className="font-mono text-xs tabular shrink-0">
                      {isImmune ? (
                        <span className="text-moss font-medium">Immune</span>
                      ) : isOffScaleWork ? (
                        <span className="text-ink-muted">
                          &gt;<Pow2 exp={Math.round(orbitBits)} />
                        </span>
                      ) : (
                        <span>
                          <span className={cn("font-semibold", orbitBeatsBest ? "text-oxblood" : "text-ink")}>
                            <Pow2 exp={Number(orbitBits.toFixed(1))} />
                          </span>
                          {c.ramLog2Bytes !== null && (
                            <span className="text-ochre ml-2">
                              <Pow2 exp={Math.round(c.ramLog2Bytes)} /> B
                            </span>
                          )}
                        </span>
                      )}
                    </div>
                  </div>

                  {!isImmune && (
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="w-9 text-[11px] text-ink-muted shrink-0">Work</span>
                        <div className="relative flex-1 h-3 flex items-center">
                          <div className="w-full h-px bg-ink/15" />
                          {orbitBeatsBest && orbitBits !== null && (
                            <div
                              className="absolute h-[3px] bg-oxblood/75"
                              style={{
                                left: `${workPct(orbitBits)}%`,
                                width: `${Math.max(1, workPct(baselineBits) - workPct(orbitBits))}%`,
                              }}
                            />
                          )}
                          {c.rhoLog2 <= WORK_MAX && (
                            <div
                              className="absolute h-2.5 w-[2px] bg-ink-muted/75 -translate-x-1/2"
                              style={{ left: `${workPct(c.rhoLog2)}%` }}
                            />
                          )}
                          {c.nfsColdLog2 !== null && (
                            <div
                              className="absolute h-2 w-2 rotate-45 bg-[var(--tone-teal-accent)] -translate-x-1/2"
                              style={{ left: `${workPct(c.nfsColdLog2)}%` }}
                            />
                          )}
                          {!isOffScaleWork && orbitBits !== null && (
                            <div
                              className={cn(
                                "absolute h-2.5 w-2.5 rounded-full -translate-x-1/2",
                                orbitBeatsBest ? "bg-oxblood" : "bg-ink-muted"
                              )}
                              style={{ left: `${workPct(orbitBits)}%` }}
                            />
                          )}
                        </div>
                      </div>

                      {c.ramLog2Bytes !== null && (
                        <div className="flex items-center gap-2">
                          <span className="w-9 text-[11px] text-ink-muted shrink-0">RAM</span>
                          <div className="relative flex-1 h-3 flex items-center">
                            <div className="w-full h-px bg-ink/15" />
                            <div
                              className="absolute top-0 bottom-0 border-l border-dashed border-ochre/80"
                              style={{ left: `${earthRamPct}%` }}
                            />
                            <div
                              className="absolute left-0 h-[3px] bg-ochre/70"
                              style={{ width: `${ramPct(c.ramLog2Bytes)}%` }}
                            />
                            <div
                              className="absolute h-2 w-2 rounded-full bg-ochre -translate-x-1/2"
                              style={{ left: `${ramPct(c.ramLog2Bytes)}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </button>

                {isSelected && (
                  <div className="px-3 pb-3 pt-1.5 border-t border-ink/10 text-xs space-y-1.5">
                    <div className="text-ink-muted">{c.whereUsed}</div>
                    <p className="text-ink-body leading-relaxed">{c.verdict}</p>
                    {c.ecdlpSlug && (
                      <Link
                        to={`/curve/${c.ecdlpSlug}`}
                        className="inline-flex items-center gap-1 text-oxblood font-medium hover:underline underline-offset-2 pt-0.5"
                      >
                        <span>Inspect live canary</span>
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* DESKTOP (>= md): Clean 2-panel SVG + native legend + fixed-height specimen readout */}
      <div className="hidden md:block space-y-4">
        <div className="border-y border-ink/18 bg-paper-lift/65 py-3 px-3">
          <svg
            viewBox={`0 0 840 ${svgHeight}`}
            role="img"
            aria-label={`Comparison of Pollard rho, cold NFS/STNFS, cube-root orbit work, and physical RAM wall across ${DEPLOYED_CURVE_EXPOSURE.length} deployed and benchmark curves`}
            className="w-full h-auto block select-none"
          >
            <text x="148" y="20" fill="var(--ink-primary)" fontSize="12" fontWeight="600" className="font-sans">
              Total work (log<SvgSub sub="2" after=" operations)" />
            </text>
            <text x="568" y="20" fill="var(--ink-primary)" fontSize="12" fontWeight="600" className="font-sans">
              Required RAM (log<SvgSub sub="2" after=" bytes)" />
            </text>

            <rect
              x={earthRamX}
              y="32"
              width={814 - earthRamX}
              height={chartBottom - 32}
              fill="var(--accent-ochre)"
              fillOpacity="0.07"
            />

            {[40, 80, 128, 160, 192].map((b) => {
              const gx = mapWorkX(b);
              return (
                <g key={`wg-${b}`}>
                  <line
                    x1={gx}
                    y1="32"
                    x2={gx}
                    y2={chartBottom}
                    stroke="var(--ink-primary)"
                    strokeOpacity={b === 128 ? "0.22" : "0.09"}
                    strokeDasharray={b === 128 ? "3 3" : undefined}
                  />
                  <text x={gx} y={chartBottom + 16} textAnchor="middle" fill="var(--ink-muted)" fontSize="11" className="font-mono">
                    2<SvgSup exp={b} />
                  </text>
                </g>
              );
            })}

            {[40, 75, 100, 128, 160].map((b) => {
              const gx = mapRamX(b);
              return (
                <g key={`rg-${b}`}>
                  <line
                    x1={gx}
                    y1="32"
                    x2={gx}
                    y2={chartBottom}
                    stroke={b === 75 ? "var(--accent-ochre)" : "var(--ink-primary)"}
                    strokeOpacity={b === 75 ? "0.55" : "0.09"}
                    strokeDasharray={b === 75 ? "3 2.5" : undefined}
                  />
                  <text
                    x={gx}
                    y={chartBottom + 16}
                    textAnchor="middle"
                    fill={b === 75 ? "var(--accent-ochre)" : "var(--ink-muted)"}
                    fontSize="11"
                    className="font-mono"
                  >
                    2<SvgSup exp={b} />
                  </text>
                </g>
              );
            })}
            <text x={earthRamX + 5} y="43" fill="var(--accent-ochre)" fontSize="11" fontWeight="600" className="font-sans">
              Global storage (~2<SvgSup exp="75" after=" B)" />
            </text>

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
              const baselineBits =
                c.nfsColdLog2 !== null ? Math.min(c.rhoLog2, c.nfsColdLog2) : c.rhoLog2;
              const baselineX = mapWorkX(baselineBits);
              const orbitBeatsBest = orbitBits !== null && orbitBits < baselineBits;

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
                  <rect
                    x="10"
                    y={y - 13}
                    width="814"
                    height="26"
                    fill={isSelected ? "var(--accent-oxblood)" : "transparent"}
                    fillOpacity={isSelected ? "0.08" : "0"}
                  />
                  {isSelected && (
                    <line x1="10" y1={y - 13} x2="10" y2={y + 13} stroke="var(--accent-oxblood)" strokeWidth="2.5" />
                  )}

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

                  <line x1="148" y1={y} x2="514" y2={y} stroke="var(--ink-primary)" strokeOpacity="0.1" />

                  {orbitBeatsBest && orbitX !== null && (
                    <line x1={baselineX} y1={y} x2={orbitX} y2={y} stroke="var(--accent-oxblood)" strokeWidth="2.4" strokeOpacity="0.72" />
                  )}

                  {c.rhoLog2 <= WORK_MAX && (
                    <line x1={rhoX} y1={y - 5} x2={rhoX} y2={y + 5} stroke="var(--ink-muted)" strokeWidth="1.8" strokeOpacity="0.65" />
                  )}

                  {nfsX !== null && (
                    <polygon
                      points={`${nfsX},${y - 4.5} ${nfsX + 4.5},${y} ${nfsX},${y + 4.5} ${nfsX - 4.5},${y}`}
                      fill="var(--tone-teal-accent)"
                      fillOpacity="0.9"
                    />
                  )}

                  {isImmune ? (
                    <text x="398" y={y + 4} fill="var(--accent-moss)" fontSize="11" fontWeight="600" className="font-sans">
                      Immune (no field ring)
                    </text>
                  ) : isOffScaleWork ? (
                    <text x="512" y={y + 4} textAnchor="end" fill="var(--ink-muted)" fontSize="11" className="font-mono">
                      &gt; 2<SvgSup exp={Math.round(orbitBits)} after=" →" />
                    </text>
                  ) : (
                    orbitX !== null && (
                      <circle cx={orbitX} cy={y} r={orbitBeatsBest ? 4.8 : 3.6} fill={orbitBeatsBest ? "var(--accent-oxblood)" : "var(--ink-muted)"} />
                    )
                  )}

                  <line x1="568" y1={y} x2="814" y2={y} stroke="var(--ink-primary)" strokeOpacity="0.1" />
                  {c.ramLog2Bytes === null ? (
                    <text x="574" y={y + 4} fill="var(--ink-muted)" fontSize="11" className="font-sans">
                      N/A
                    </text>
                  ) : c.ramLog2Bytes > RAM_MAX ? (
                    <text x="812" y={y + 4} textAnchor="end" fill="var(--ink-muted)" fontSize="11" className="font-mono">
                      2<SvgSup exp={Math.round(c.ramLog2Bytes)} after=" B →" />
                    </text>
                  ) : (
                    ramX !== null && (
                      <>
                        <line x1="568" y1={y} x2={ramX} y2={y} stroke="var(--accent-ochre)" strokeOpacity="0.55" strokeWidth="2.2" />
                        <circle cx={ramX} cy={y} r="3.8" fill="var(--accent-ochre)" />
                        <text x={Math.min(808, ramX + 7)} y={y + 4} fill="var(--ink-secondary)" fontSize="11" className="font-mono">
                          2<SvgSup exp={Math.round(c.ramLog2Bytes)} />
                        </text>
                      </>
                    )
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ink-secondary">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-oxblood" />
            <span>Cube-root orbit attack</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rotate-45 bg-[var(--tone-teal-accent)]" />
            <span>Cold STNFS / NFS</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-[2px] bg-ink-muted" />
            <span>Pollard&apos;s rho</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full bg-ochre" />
            <span>Required RAM (bytes)</span>
          </span>
        </div>

        <div className="border-b border-ink/12 pb-4 min-h-[104px] space-y-2.5">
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

          <dl className="grid grid-cols-4 gap-x-5 gap-y-2 text-xs">
            <div className="min-w-0">
              <dt className="text-ink-muted">Smoothness of r - 1</dt>
              <dd className="mt-0.5 font-mono text-ink truncate">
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
                {model === "unconditional" ? "Cube-root vs. prior best" : "Ideal orbit balance"}
              </dt>
              <dd className="mt-0.5 font-mono text-oxblood font-semibold tabular">
                {orbitCostFor(selected) !== null ? (
                  <>
                    <Pow2 exp={Number(orbitCostFor(selected)!.toFixed(1))} />
                    {model === "unconditional" && selected.nfsColdLog2 !== null && (
                      <span className="font-normal text-ink-muted">
                        {" "}
                        vs. 2<Sup>{Math.min(selected.rhoLog2, selected.nfsColdLog2)}</Sup>
                      </span>
                    )}
                  </>
                ) : (
                  <span className="text-moss font-sans">
                    Immune (rho 2<Sup>{selected.rhoLog2}</Sup>)
                  </span>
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
            <span className="font-mono text-[11px] text-ink-muted mr-2">r - 1: {formatMathInline(selected.smoothSummary)}</span>
            {selected.verdict}
          </p>
        </div>
      </div>
    </section>
  );
});
