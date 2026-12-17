import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router";
import { CurveGlyph } from "@/components/CurveGlyph";
import { FieldStar, Sub, Sup } from "@/components/MathText";
import { CURVE_PRESENTATION } from "@/lib/humanCopy";
import { cn } from "@/lib/format";
import { isAuxiliaryCurve, isCurveActiveOnDate, type CurveId } from "@worker/curves";

export interface FrontierAlternativeRow {
  label: ReactNode;
  value: ReactNode;
  highlight?: boolean;
}

export interface UnbrokenFrontierEntry {
  curveId: CurveId;
  family: ReactNode;
  fieldBits: string;
  orderBits: string;
  bestAttack: ReactNode;
  bestBits: string;
  bestDelta?: ReactNode;
  alternatives: readonly FrontierAlternativeRow[];
  buiumGain: string;
  buiumEmphasized?: boolean;
  buiumDetail?: ReactNode;
  verdict: ReactNode;
  verdictQualifier?: ReactNode;
}

/**
 * Permanent public reference matrix for the 11 unbroken non-production ecdlp.live
 * frontier curves. Audited 2026-12-10 against verbatim curve parameters via live
 * LLL, calibrated Model B (BW = 100 * (pi(B) / aut)^2), and live mod-r factorizations.
 */
export const UNBROKEN_FRONTIER_MATRIX: readonly UnbrokenFrontierEntry[] = [
  {
    curveId: "mnt6-124",
    family: "k = 6",
    fieldBits: "744b",
    orderBits: "124b",
    bestAttack: (
      <>
        Split K<Sub>3,7</Sub> ⊗ K<Sub>3</Sub>
      </>
    ),
    bestBits: "49.75b",
    bestDelta: "−1.88b vs 6D / −5.09b vs 4D SexTNFS",
    alternatives: [
      {
        label: (
          <>
            Direct Λ<Sub>g</Sub>(p)
          </>
        ),
        value: "68.85b (+19.10b loss)",
      },
      { label: "MITM / Union", value: "Dominated" },
      { label: "Split-tensor", value: "Champion (49.75b)", highlight: true },
    ],
    buiumGain: "3× / 6×",
    buiumEmphasized: true,
    buiumDetail: (
      <>
        3× (t<Sup>3</Sup> − t<Sup>2</Sup> − 2t − 1) / 6× (t<Sup>3</Sup> + 2t + 1)
      </>
    ),
    verdict: (
      <>
        Split K<Sub>3,7</Sub> ⊗ K<Sub>3</Sub> + 3×–6× Buium
      </>
    ),
    verdictQualifier: "lowest unbroken pairing target",
  },
  {
    curveId: "ss-320",
    family: "k = 2",
    fieldBits: "640b",
    orderBits: "318b",
    bestAttack: (
      <>
        Multi-Plane d = 3 K<Sub>0</Sub>
      </>
    ),
    bestBits: "50.69b",
    bestDelta: (
      <>
        −7.5b vs Conj; live ‖ν<Sub>1</Sub>‖<Sub>2</Sub> = 1.023 p<Sup>1/3</Sup>
      </>
    ),
    alternatives: [
      {
        label: (
          <>
            Direct Λ<Sub>g</Sub>(p)
          </>
        ),
        value: "N/A (η = 1)",
      },
      { label: "MITM / Union", value: "62.34b (+11.64b loss)" },
      { label: "Split-tensor", value: "N/A (prime k)" },
    ],
    buiumGain: "3×",
    buiumEmphasized: true,
    buiumDetail: (
      <>
        t<Sup>3</Sup> − t + 1 [3]
      </>
    ),
    verdict: (
      <>
        MP-d=3 K<Sub>0</Sub> + 3× Buium
      </>
    ),
  },
  {
    curveId: "cp3-240",
    family: "k = 3",
    fieldBits: "720b",
    orderBits: "118b",
    bestAttack: "Conjugation NFS",
    bestBits: "54.16b",
    bestDelta: "aut = 3, 2D",
    alternatives: [
      {
        label: (
          <>
            Direct Λ<Sub>g</Sub>(p)
          </>
        ),
        value: (
          <>
            76.34b (Λ<Sub>m</Sub>
            <Sup>(3)</Sup>, D = 5)
          </>
        ),
      },
      {
        label: "MITM / Union",
        value: "75.36b (+21.20b; α = 5/3 oracle 70.21b)",
      },
      { label: "Split-tensor", value: "N/A (prime k)" },
    ],
    buiumGain: "1×",
    buiumDetail: (
      <>
        [1<Sup>6</Sup>]
      </>
    ),
    verdict: "Conjugation undefeated",
    verdictQualifier: "prime-k wall",
  },
  {
    curveId: "ss-384",
    family: "k = 2",
    fieldBits: "768b",
    orderBits: "382b",
    bestAttack: (
      <>
        Multi-Plane d = 3 K<Sub>0</Sub>
      </>
    ),
    bestBits: "55.75b",
    bestDelta: (
      <>
        −7.5b vs Conj; live ‖ν<Sub>1</Sub>‖<Sub>2</Sub> = 0.823 p<Sup>1/3</Sup>
      </>
    ),
    alternatives: [
      {
        label: (
          <>
            Direct Λ<Sub>g</Sub>(p)
          </>
        ),
        value: "N/A (η = 1)",
      },
      { label: "MITM / Union", value: "67.83b (+12.09b loss)" },
      { label: "Split-tensor", value: "N/A (prime k)" },
    ],
    buiumGain: "2×",
    buiumEmphasized: true,
    buiumDetail: (
      <>
        t<Sup>3</Sup> + 2t + 1 [1,2]
      </>
    ),
    verdict: (
      <>
        MP-d=3 K<Sub>0</Sub> + 2× Buium
      </>
    ),
  },
  {
    curveId: "mnt6-159",
    family: "k = 6",
    fieldBits: "954b",
    orderBits: "158b",
    bestAttack: (
      <>
        Split K<Sub>3,7</Sub> ⊗ K<Sub>3</Sub>
      </>
    ),
    bestBits: "57.66b",
    bestDelta: "−1.71b vs 6D / −3.11b vs 4D SexTNFS",
    alternatives: [
      {
        label: (
          <>
            Direct Λ<Sub>g</Sub>(p)
          </>
        ),
        value: "76.31b (+18.65b loss)",
      },
      { label: "MITM / Union", value: "Dominated" },
      { label: "Split-tensor", value: "Champion (57.66b)", highlight: true },
    ],
    buiumGain: "3×",
    buiumEmphasized: true,
    buiumDetail: "all 3 cubics",
    verdict: (
      <>
        Split K<Sub>3,7</Sub> ⊗ K<Sub>3</Sub> + 3× Buium
      </>
    ),
  },
  {
    curveId: "bls12-184",
    family: "k = 12",
    fieldBits: "2,208b",
    orderBits: "124b",
    bestAttack: (
      <>
        G<Sub>T</Sub> Orbit Cube-Root (r<Sup>1/3</Sup>)
      </>
    ),
    bestBits: "46.7b",
    bestDelta: "ideal 41.1b",
    alternatives: [
      {
        label: (
          <>
            G<Sub>1</Sub> GLV-6 ρ
          </>
        ),
        value: "60.73b (+14.0b; plain 61.52b)",
      },
      {
        label: (
          <>
            G<Sub>T</Sub> STNFS
          </>
        ),
        value: "82.49b (+35.8b)",
      },
      { label: "Split-tensor", value: "104.04b (+57.3b)" },
    ],
    buiumGain: "1×",
    buiumDetail: (
      <>
        Φ<Sub>12</Sub> [1<Sup>4</Sup>]
      </>
    ),
    verdict: (
      <>
        G<Sub>T</Sub> Cube-Root-limited
      </>
    ),
    verdictQualifier: "19-bit smooth r - 1",
  },
  {
    curveId: "curve125",
    family: "prime",
    fieldBits: "125b",
    orderBits: "123b",
    bestAttack: (
      <>
        G<Sub>1</Sub> Negation Pollard’s ρ
      </>
    ),
    bestBits: "61.33b",
    alternatives: [
      {
        label: (
          <>
            Direct Λ<Sub>g</Sub>(p) / MITM / Split-tensor
          </>
        ),
        value: "N/A (k ∉ [1..100])",
      },
    ],
    buiumGain: "N/A",
    verdict: (
      <>
        Strictly G<Sub>1</Sub> ρ
      </>
    ),
    verdictQualifier: "zero NFS/MOV path",
  },
  {
    curveId: "bn-128",
    family: "k = 12",
    fieldBits: "1,536b",
    orderBits: "128b",
    bestAttack: (
      <>
        G<Sub>T</Sub> Orbit Cube-Root (r<Sup>1/3</Sup>)
      </>
    ),
    bestBits: "47.6b",
    bestDelta: "ideal 42.3b",
    alternatives: [
      {
        label: (
          <>
            G<Sub>1</Sub> GLV-6 ρ
          </>
        ),
        value: "62.53b (+14.9b; plain 63.33b)",
      },
      {
        label: (
          <>
            G<Sub>T</Sub> (6,2) SexTNFS
          </>
        ),
        value: "72.72b (+25.1b)",
      },
      { label: "Split-tensor", value: "82.83b (+35.2b)" },
    ],
    buiumGain: "3×",
    buiumEmphasized: true,
    buiumDetail: (
      <>
        on K<Sub>3</Sub>
      </>
    ),
    verdict: (
      <>
        G<Sub>T</Sub> Cube-Root-limited
      </>
    ),
    verdictQualifier: "60.9b smooth r - 1",
  },
  {
    curveId: "eccp-131",
    family: "prime",
    fieldBits: "131b",
    orderBits: "131b",
    bestAttack: (
      <>
        G<Sub>1</Sub> Negation Pollard’s ρ
      </>
    ),
    bestBits: "64.92b",
    alternatives: [
      {
        label: (
          <>
            Direct Λ<Sub>g</Sub>(p) / MITM / Split-tensor
          </>
        ),
        value: "N/A (k ∉ [1..100])",
      },
    ],
    buiumGain: "N/A",
    verdict: (
      <>
        Strictly G<Sub>1</Sub> ρ
      </>
    ),
    verdictQualifier: "zero NFS/MOV path",
  },
  {
    curveId: "ss-512",
    family: "k = 2",
    fieldBits: "1,024b",
    orderBits: "510b",
    bestAttack: (
      <>
        Multi-Plane d = 3 K<Sub>0</Sub>
      </>
    ),
    bestBits: "65.03b",
    bestDelta: (
      <>
        −7.6b vs Conj; use t<Sup>3</Sup> + 2t + 1
      </>
    ),
    alternatives: [
      {
        label: (
          <>
            Direct Λ<Sub>g</Sub>(p)
          </>
        ),
        value: "N/A (η = 1)",
      },
      { label: "MITM / Union", value: "77.67b (+12.64b loss)" },
      { label: "Split-tensor", value: "N/A (prime k)" },
    ],
    buiumGain: "1×",
    buiumDetail: (
      <>
        t<Sup>3</Sup> + 2t + 1 [1,1,1]
      </>
    ),
    verdict: (
      <>
        MP-d=3 K<Sub>0</Sub>
      </>
    ),
    verdictQualifier: (
      <>
        t<Sup>3</Sup> − t + 1 splits [1,1,1] mod p
      </>
    ),
  },
  {
    curveId: "mnt4-298",
    family: "k = 4",
    fieldBits: "1,192b",
    orderBits: "298b",
    bestAttack: (
      <>
        Relative MP-K<Sub>0</Sub>
      </>
    ),
    bestBits: "68.12b",
    bestDelta: "−0.38 to −1.28b vs 4D SexTNFS",
    alternatives: [
      {
        label: (
          <>
            Direct Λ<Sub>g</Sub>(p)
          </>
        ),
        value: "84.06b (+15.94b loss)",
      },
      { label: "MITM / Union", value: "Dominated" },
      {
        label: "Split-tensor",
        value: (
          <>
            N/A (k = 2<Sup>2</Sup> prime power)
          </>
        ),
      },
    ],
    buiumGain: "2×",
    buiumEmphasized: true,
    buiumDetail: (
      <>
        t<Sup>3</Sup> − t + 1 [1,2]
      </>
    ),
    verdict: (
      <>
        Rel MP-K<Sub>0</Sub> + 2× Buium
      </>
    ),
  },
];

interface UnbrokenFrontierSectionProps {
  today: string;
  includeScheduled: boolean;
}

export function UnbrokenFrontierSection({
  today,
  includeScheduled,
}: UnbrokenFrontierSectionProps) {
  const rows = UNBROKEN_FRONTIER_MATRIX.filter((entry) =>
    isCurveActiveOnDate(entry.curveId, today, includeScheduled)
  );
  if (rows.length === 0) return null;

  return (
    <section id="frontier" className="space-y-6 scroll-mt-20">
      {/* Editorial header locked to 920px rail */}
      <div className="mx-auto w-full max-w-[920px] px-5 sm:px-8">
        <div className="max-w-[66ch] space-y-2.5">
          <h2 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink leading-tight">
            Unbroken frontier: accelerator &amp; open-problem matrix
          </h2>
          <p className="text-sm leading-relaxed text-ink-body">
            Concrete attack audit (2026-12-10) across {rows.length} unbroken frontier targets
            against verbatim curve parameters via live LLL, calibrated Model B (
            <code className="font-mono text-xs text-ink">
              BW = 100 · (π(B) / aut)<Sup>2</Sup>
            </code>
            ), and live mod-
            <code className="font-mono text-xs text-ink">r</code> polynomial factorizations.
            Alternative fronts compare asymptotic direct{" "}
            <code className="font-mono text-xs text-ink">
              Λ<Sub>g</Sub>(p)
            </code>
            , MITM / union-of-lattices (
            <code className="font-mono text-xs text-ink">
              T = 2<Sup>40</Sup>
            </code>
            ), and split-tensor Galois towers (
            <code className="font-mono text-xs text-ink">ω(k) ≥ 2</code>).
          </p>
        </div>
      </div>

      {/* Wide symmetric 1060px booktabs breakout (mobile stacks cleanly into mineral cards) */}
      <div className="mx-auto w-full max-w-[1060px] px-5 sm:px-8">
        {/* Mobile (< md): stacked mineral-washed specimen rows */}
        <ul className="md:hidden space-y-[2px]">
          {rows.map((entry) => {
            const pres = CURVE_PRESENTATION[entry.curveId];
            const isAux = isAuxiliaryCurve(entry.curveId);
            const washStyle = {
              "--row-wash": pres.rowWash,
              "--row-wash-hover": pres.rowWashHover,
            } as CSSProperties;

            return (
              <li
                key={entry.curveId}
                style={washStyle}
                className="ledger-specimen-row px-3 py-3 space-y-2 text-xs"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <Link
                    to={`/curve/${entry.curveId}`}
                    className="group inline-flex items-center gap-2 text-ink hover:text-oxblood transition-colors min-w-0"
                  >
                    <CurveGlyph curveId={entry.curveId} color={pres.accent} size={14} />
                    <span className="font-semibold truncate">{pres.curveName}</span>
                    {isAux && (
                      <span className="text-[11px] font-normal text-ink-muted shrink-0">aux</span>
                    )}
                  </Link>
                  <span className="font-mono text-xs font-medium text-oxblood tabular whitespace-nowrap shrink-0">
                    {entry.bestBits}
                  </span>
                </div>

                <div className="font-mono text-[11px] text-ink-muted tabular">
                  {entry.family} · Q {entry.fieldBits} / r {entry.orderBits}
                </div>

                <div className="space-y-0.5">
                  <div className="font-semibold text-ink leading-snug">{entry.bestAttack}</div>
                  {entry.bestDelta && (
                    <div className="font-mono text-[11px] text-ink-secondary tabular leading-snug">
                      {entry.bestDelta}
                    </div>
                  )}
                </div>

                <dl className="space-y-1 border-t border-ink/12 pt-2 text-[11px] leading-snug">
                  {entry.alternatives.map((alt, i) => (
                    <div key={i} className="flex flex-wrap items-baseline gap-x-1.5">
                      <dt className="text-ink-muted">{alt.label}:</dt>
                      <dd
                        className={cn(
                          "font-mono tabular",
                          alt.highlight ? "font-semibold text-ink" : "text-ink-body"
                        )}
                      >
                        {alt.value}
                      </dd>
                    </div>
                  ))}
                  <div className="flex flex-wrap items-baseline gap-x-1.5">
                    <dt className="text-ink-muted">Buium Schirokauer:</dt>
                    <dd className="font-mono tabular text-ink-body">
                      <span
                        className={cn(
                          entry.buiumEmphasized ? "font-semibold text-ink" : "text-ink-muted"
                        )}
                      >
                        {entry.buiumGain}
                      </span>
                      {entry.buiumDetail ? (
                        <span className="text-ink-muted"> ({entry.buiumDetail})</span>
                      ) : null}
                    </dd>
                  </div>
                </dl>

                <div className="border-t border-ink/12 pt-1.5 text-[11px] leading-snug">
                  <span className="font-semibold text-ink">{entry.verdict}</span>
                  {entry.verdictQualifier && (
                    <span className="text-ink-muted"> ({entry.verdictQualifier})</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        {/* Desktop (>= md): open-paper mineral booktabs table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full md:table-fixed text-left border-collapse text-xs border-t border-t-ink/24 border-b border-b-ink/12">
            <thead>
              <tr className="border-b border-ink/12 text-[11px] text-ink-muted">
                <th className="py-2.5 pl-3 pr-3 font-medium md:w-[152px]">Curve · Q / r</th>
                <th className="py-2.5 px-3 font-medium md:w-[228px]">Best concrete (Model B)</th>
                <th className="py-2.5 px-3 font-medium md:w-[244px]">Alternative fronts</th>
                <th className="py-2.5 px-3 font-medium md:w-[172px]">Buium Schirokauer</th>
                <th className="py-2.5 pl-3 pr-3 font-medium">Frontier verdict</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((entry, idx) => {
                const pres = CURVE_PRESENTATION[entry.curveId];
                const isAux = isAuxiliaryCurve(entry.curveId);
                const washStyle = {
                  "--row-wash": pres.rowWash,
                  "--row-wash-hover": pres.rowWashHover,
                } as CSSProperties;

                return (
                  <tr
                    key={entry.curveId}
                    style={washStyle}
                    className={cn(
                      "ledger-specimen-row align-top",
                      idx > 0 && "border-t-[2px] border-paper"
                    )}
                  >
                    <td className="py-3 pl-3 pr-3">
                      <Link
                        to={`/curve/${entry.curveId}`}
                        className="group inline-flex items-center gap-2 text-ink hover:text-oxblood transition-colors whitespace-nowrap"
                      >
                        <CurveGlyph curveId={entry.curveId} color={pres.accent} size={14} />
                        <span className="font-semibold">{pres.curveName}</span>
                        {isAux && (
                          <span className="text-[11px] font-normal text-ink-muted">aux</span>
                        )}
                      </Link>
                      <div className="mt-1 font-mono text-[11px] text-ink-muted tabular leading-snug">
                        {entry.family} · {entry.fieldBits} / {entry.orderBits}
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 leading-snug">
                        <span className="font-mono text-xs font-medium text-oxblood tabular whitespace-nowrap">
                          {entry.bestBits}
                        </span>
                        <span className="font-semibold text-ink">{entry.bestAttack}</span>
                      </div>
                      {entry.bestDelta && (
                        <div className="mt-1 font-mono text-[11px] text-ink-secondary tabular leading-snug">
                          {entry.bestDelta}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-3">
                      <div className="space-y-0.5 text-[11px] leading-[1.45]">
                        {entry.alternatives.map((alt, i) => (
                          <div key={i}>
                            <span className="text-ink-muted">{alt.label}: </span>
                            <span
                              className={cn(
                                "font-mono tabular",
                                alt.highlight ? "font-semibold text-ink" : "text-ink-body"
                              )}
                            >
                              {alt.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      <div
                        className={cn(
                          "font-mono text-xs tabular leading-snug",
                          entry.buiumEmphasized ? "font-semibold text-ink" : "text-ink-muted"
                        )}
                      >
                        {entry.buiumGain}
                      </div>
                      {entry.buiumDetail && (
                        <div className="mt-1 font-mono text-[11px] text-ink-muted tabular leading-snug [overflow-wrap:anywhere]">
                          {entry.buiumDetail}
                        </div>
                      )}
                    </td>

                    <td className="py-3 pl-3 pr-3">
                      <div className="font-semibold text-ink leading-snug">{entry.verdict}</div>
                      {entry.verdictQualifier && (
                        <div className="mt-1 text-[11px] text-ink-muted leading-snug">
                          {entry.verdictQualifier}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Open-Problem Obstruction Note locked to 920px rail */}
      <div className="mx-auto w-full max-w-[920px] px-5 sm:px-8">
        <p className="max-w-[66ch] border-l-2 border-ink/24 pl-3.5 text-sm leading-relaxed text-ink-body">
          <span className="font-editorial italic text-sm text-ink">
            Open-problem obstruction note:
          </span>{" "}
          Across{" "}
          <code className="font-mono text-xs text-ink">
            <FieldStar exp="2η" />
          </code>
          ,{" "}
          <code className="font-mono text-xs text-ink">
            <FieldStar exp="3" />
          </code>
          , and RSA <code className="font-mono text-xs text-ink">N = pq</code>, neither non-monic
          rational-root parameterizations (
          <code className="font-mono text-xs text-ink">
            C<Sup>*</Sup> = M<Sup>3/(d+1)</Sup>
          </code>
          ), multivariate Coppersmith on{" "}
          <code className="font-mono text-xs text-ink">
            disc(f) ≡ 0 (mod M<Sup>2</Sup>)
          </code>
          , Kleinjung CRT-MITM (non-additive derivative coupling on{" "}
          <code className="font-mono text-xs text-ink">
            M ∣ F<Sub>x</Sub>(b, a)
          </code>
          ), nor any blind, 2-stage MITM, or optimal Wagner{" "}
          <code className="font-mono text-xs text-ink">
            2<Sup>t</Sup>
          </code>
          -list search over <code className="font-mono text-xs text-ink">m</code> shifts the{" "}
          <code className="font-mono text-xs text-ink">
            L<Sub>Q</Sub>[1/3]
          </code>{" "}
          balancer constants (
          <code className="font-mono text-xs text-ink tabular">1.7472</code>,{" "}
          <code className="font-mono text-xs text-ink tabular">1.9230</code>,{" "}
          <code className="font-mono text-xs text-ink tabular">2.2013</code>).
        </p>
      </div>
    </section>
  );
}
