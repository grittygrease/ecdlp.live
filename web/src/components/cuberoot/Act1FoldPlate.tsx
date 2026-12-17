import { useMemo, useState } from "react";
import { Sub, Sup } from "@/components/MathText";
import { clamp01, easeOutCubic, SvgSub, SvgSup } from "@/components/cuberoot/svgMath";
import { centeredCoord, type CubeRootTrace } from "@/lib/cubeRootTrace";
import { cn } from "@/lib/format";

interface Act1FoldPlateProps {
  trace: CubeRootTrace;
  progress: number;
  inspectedCoset: number;
  onInspectCoset: (cid: number) => void;
}

/**
 * Act 1: Visually proves WHY field addition shrinks 96 isolated keys into 12 buckets of 8:
 *   1. Before (curve E): 96 isolated keys (1..96) that cannot be added.
 *   2. After (F_{1163^2} + H): Keys partition into 12 coset buckets of 8.
 *   3. Dual-membership invariance: Compare two DIFFERENT keys in the same bucket (e.g. g^5 teal vs g^41 crimson):
 *      their H-orbits hit the EXACT SAME 8 points in F_{1163^2} (just permuted).
 *   4. Conjugate mirror cancellation: Vertical mirror pairs (Re, +Im) and (Re, -Im) collapse onto Im = 0,
 *      summing to ONE shared base-field fingerprint T in F_1163.
 */
export function Act1FoldPlate({
  trace,
  progress,
  inspectedCoset,
  onInspectCoset,
}: Act1FoldPlateProps) {
  const { p } = trace.params;
  const activeCoset = trace.cosets[inspectedCoset] ?? trace.cosets[trace.secretCosetId];
  const [pickedExpB, setPickedExpB] = useState<number | null>(null);

  const expA = activeCoset.sortedExponents[0];
  const defaultExpB = activeCoset.sortedExponents.includes(trace.secret) && trace.secret !== expA
    ? trace.secret
    : activeCoset.sortedExponents[3];
  const expB =
    pickedExpB !== null &&
    pickedExpB !== expA &&
    activeCoset.sortedExponents.includes(pickedExpB)
      ? pickedExpB
      : defaultExpB;

  const pairs = useMemo(
    () =>
      [0, 2, 4, 6].map((idx) => ({
        e1: activeCoset.exponents[idx],
        e2: activeCoset.exponents[idx + 1],
        p1: activeCoset.points[idx],
        p2: activeCoset.points[idx + 1],
      })),
    [activeCoset]
  );

  // Beat progression:
  //   0.00 -> 0.25: Unfolded 96 keys on curve E (Before)
  //   0.25 -> 0.65: Folded into 12 buckets + dual orbit invariance (g^expA teal == g^expB crimson)
  //   0.65 -> 1.00: Mirror pairs cancel vertically onto Im = 0 -> T = fingerprint
  const isFolded = progress >= 0.22;
  const dualReveal = easeOutCubic(clamp01((progress - 0.18) / 0.35));
  const collapse = easeOutCubic(clamp01((progress - 0.56) / 0.42));

  // Shared helper for the 2D complex plane (renders at 1:1 pixels on desktop 436px and mobile 326px)
  const renderComplexPlaneSvg = (w: number, h: number) => {
    const px0 = 20;
    const px1 = w - 16;
    const pyMid = Math.round(h * 0.46);
    const pyHalf = Math.round(h * 0.31);
    const mapRe = (re: number) => px0 + (re / (p - 1)) * (px1 - px0);
    const mapIm = (im: number) => pyMid - (centeredCoord(im) / ((p - 1) / 2)) * pyHalf;
    const fpX = mapRe(activeCoset.fingerprint);
    const rulerY = h - 30;

    return (
      <svg
        viewBox={`0 0 ${w} ${h}`}
        role="img"
        aria-label={`Act 1: Orbits of g^${expA} and g^${expB} hit the identical 8 points in F_1163^2 and mirror-cancel to base-field fingerprint T = ${activeCoset.fingerprint}`}
        className="w-full h-auto block select-none"
      >
        {/* Top live invariance statement */}
        <text x={px0} y="16" fill="var(--ink-primary)" fontSize="12" fontWeight="600" className="font-sans">
          <tspan fill="var(--tone-teal-accent)">
            g<SvgSup exp={expA} after=" " />
          </tspan>
          and{" "}
          <tspan fill="var(--accent-crimson)">
            g<SvgSup exp={expB} after=" " />
          </tspan>
          hit the exact same 8 points
        </text>
        <text x={px1} y="16" textAnchor="end" fill="var(--ink-muted)" fontSize="11" className="font-sans">
          +Im cancels -Im
        </text>

        {/* Coordinate axes */}
        <line
          x1={px0}
          y1={pyMid}
          x2={px1}
          y2={pyMid}
          stroke="var(--ink-primary)"
          strokeOpacity={0.28 + 0.28 * collapse}
          strokeWidth={1.1 + 0.5 * collapse}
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
        <text x={px0 + 5} y={pyMid - pyHalf + 11} fill="var(--ink-muted)" fontSize="11" className="font-sans">
          +Im
        </text>
        <text x={px0 + 5} y={pyMid + pyHalf - 2} fill="var(--ink-muted)" fontSize="11" className="font-sans">
          -Im
        </text>
        <text x={px1} y={pyMid - pyHalf + 11} textAnchor="end" fill="var(--ink-muted)" fontSize="11" className="font-sans">
          Im = 0 (𝔽<SvgSub sub="1163" after=")" />
        </text>

        {/* 4 vertical conjugate mirror pairs */}
        {pairs.map((pair, idx) => {
          const x1 = mapRe(pair.p1.re);
          const y1Start = mapIm(pair.p1.im);
          const y2Start = mapIm(pair.p2.im);
          const y1Cur = y1Start + (pyMid - y1Start) * collapse;
          const y2Cur = y2Start + (pyMid - y2Start) * collapse;
          return (
            <g key={idx}>
              {/* Mirror bracket showing x and x^p = x^-1 share Re and flip Im */}
              <line
                x1={x1}
                y1={y1Start}
                x2={x1}
                y2={y2Start}
                stroke="var(--accent-oxblood)"
                strokeOpacity={0.24 + 0.16 * dualReveal}
                strokeWidth="1.2"
                strokeDasharray="3 2.5"
              />
              {/* Faint origin ghosts so the vertical drop is unmistakable at progress = 1 */}
              <circle cx={x1} cy={y1Start} r="2.6" fill="var(--tone-teal-accent)" fillOpacity="0.28" />
              <circle cx={x1} cy={y2Start} r="2.6" fill="var(--tone-ochre-accent)" fillOpacity="0.28" />

              {/* Dual-membership dots: outer teal ring (orbit of g^expA) + inner crimson core (orbit of g^expB) */}
              <g opacity={0.95 - 0.35 * collapse}>
                <circle
                  cx={x1}
                  cy={y1Cur}
                  r="5.6"
                  fill="var(--bg-paper-lift)"
                  stroke="var(--tone-teal-accent)"
                  strokeWidth="2"
                />
                <circle
                  cx={x1}
                  cy={y1Cur}
                  r="2.4"
                  fill="var(--accent-crimson)"
                  fillOpacity={dualReveal}
                />
                <circle
                  cx={x1}
                  cy={y2Cur}
                  r="5.6"
                  fill="var(--bg-paper-lift)"
                  stroke="var(--tone-teal-accent)"
                  strokeWidth="2"
                />
                <circle
                  cx={x1}
                  cy={y2Cur}
                  r="2.4"
                  fill="var(--accent-crimson)"
                  fillOpacity={dualReveal}
                />
              </g>

              {/* Summation arcs along Im = 0 into the base-field fingerprint T */}
              {collapse > 0.3 && (
                <path
                  d={`M ${x1} ${pyMid} Q ${(x1 + fpX) / 2} ${pyMid - 24 - idx * 6} ${fpX} ${pyMid}`}
                  fill="none"
                  stroke="var(--accent-oxblood)"
                  strokeOpacity={0.28 * ((collapse - 0.3) / 0.7)}
                  strokeWidth="1.3"
                />
              )}
            </g>
          );
        })}

        {/* Final base-field sum dot T on Im = 0 */}
        <g opacity={0.2 + 0.8 * collapse}>
          <circle cx={fpX} cy={pyMid} r={5.5 + 1.5 * collapse} fill="var(--accent-oxblood)" />
          <circle
            cx={fpX}
            cy={pyMid}
            r={9.5 + 2 * collapse}
            fill="none"
            stroke="var(--accent-oxblood)"
            strokeWidth="1.4"
            strokeOpacity="0.45"
          />
          <text
            x={Math.max(px0 + 44, Math.min(px1 - 44, fpX))}
            y={pyMid + 26}
            textAnchor="middle"
            fill="var(--accent-oxblood)"
            fontSize="12"
            fontWeight="600"
            className="font-mono"
            style={{
              paintOrder: "stroke",
              stroke: "var(--bg-paper-lift)",
              strokeWidth: 4,
              strokeLinejoin: "round",
            }}
          >
            T = {activeCoset.fingerprint} + 0i
          </text>
        </g>

        {/* Bottom 12-bucket real-axis ruler */}
        <line
          x1={px0}
          y1={rulerY}
          x2={px1}
          y2={rulerY}
          stroke="var(--ink-primary)"
          strokeOpacity="0.2"
          strokeWidth="1"
        />
        <text x={px0} y={rulerY + 18} fill="var(--ink-muted)" fontSize="11" className="font-mono">
          0
        </text>
        <text x={px1} y={rulerY + 18} textAnchor="end" fill="var(--ink-muted)" fontSize="11" className="font-mono">
          1162
        </text>
        {trace.cosets.map((c) => {
          const tx = mapRe(c.fingerprint);
          const isSel = c.id === activeCoset.id;
          const isSec = c.id === trace.secretCosetId;
          return (
            <g key={c.id} onClick={() => onInspectCoset(c.id)} className="cursor-pointer">
              <rect x={tx - 10} y={rulerY - 12} width="20" height="24" fill="transparent" />
              <line
                x1={tx}
                y1={isSel ? rulerY - 8 : rulerY - 4}
                x2={tx}
                y2={isSel ? rulerY + 8 : rulerY + 4}
                stroke={isSel ? "var(--accent-oxblood)" : isSec ? "var(--accent-crimson)" : "var(--tone-teal-accent)"}
                strokeWidth={isSel ? 2.6 : 1.5}
              />
              <circle
                cx={tx}
                cy={rulerY}
                r={isSel ? 3.8 : 2.3}
                fill={isSel ? "var(--accent-oxblood)" : isSec ? "var(--accent-crimson)" : "var(--tone-teal-accent)"}
              />
            </g>
          );
        })}
        <text
          x={(px0 + px1) / 2}
          y={rulerY + 18}
          textAnchor="middle"
          fill="var(--ink-secondary)"
          fontSize="11"
          className="font-sans"
        >
          12 unique fingerprints in 𝔽<SvgSub sub="1163" />
        </text>
      </svg>
    );
  };

  return (
    <div className="space-y-3">
      {/* Contrast strip: Before (96 isolated keys) -> After (12 buckets of 8) */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-ink/12 pb-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={cn("font-medium", !isFolded ? "text-ink" : "text-ink-muted line-through")}>
            Curve E: 96 isolated keys
          </span>
          <span className="text-ink-muted">→</span>
          <span className={cn("font-semibold", isFolded ? "text-oxblood" : "text-ink-secondary")}>
            𝔽<Sub>1163<Sup>2</Sup></Sub> + H: 12 buckets of 8
          </span>
        </div>
        <span className="text-[11px] text-ink-muted">
          Tap any bucket or key to verify invariance
        </span>
      </div>

      {/* DESKTOP (>= md): Left 12x8 folding ledger + Right 1:1 436px complex-plane visual proof */}
      <div className="hidden md:grid md:grid-cols-[minmax(0,1fr)_436px] gap-5 items-start">
        <div className="space-y-1">
          {!isFolded ? (
            <>
              <div className="text-[11px] text-ink-muted pb-1">
                Generic group (multiplication only): every key 1..96 sits alone
              </div>
              <div className="grid grid-cols-8 gap-1 font-mono text-[11px] tabular">
                {Array.from({ length: 96 }, (_, i) => {
                  const e = i + 1;
                  const isSec = e === trace.secret;
                  return (
                    <div
                      key={e}
                      className={cn(
                        "h-[20px] flex items-center justify-center border",
                        isSec
                          ? "border-crimson bg-crimson/10 text-crimson font-semibold"
                          : "border-ink/12 text-ink-secondary"
                      )}
                    >
                      {e}
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between text-[11px] text-ink-muted pb-1">
                <span>12 coset buckets (each row shares 1 fingerprint)</span>
                <span className="font-mono">T in 𝔽<Sub>1163</Sub></span>
              </div>
              <div className="space-y-[2px]">
                {trace.cosets.map((c) => {
                  const isSel = c.id === activeCoset.id;
                  const hasSecret = c.id === trace.secretCosetId;
                  return (
                    <div
                      key={c.id}
                      onClick={() => onInspectCoset(c.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onInspectCoset(c.id);
                        }
                      }}
                      className={cn(
                        "px-2 py-0.5 flex items-center justify-between gap-2 border-l-2 transition-colors cursor-pointer",
                        isSel
                          ? "bg-oxblood/[0.09] border-l-oxblood"
                          : "bg-paper/60 border-l-transparent hover:bg-ink/[0.04]"
                      )}
                    >
                      <div className="flex items-center gap-1 font-mono text-[11px] tabular">
                        {c.sortedExponents.map((e) => {
                          const isA = isSel && e === expA;
                          const isB = isSel && e === expB;
                          return (
                            <button
                              key={e}
                              type="button"
                              onClick={(ev) => {
                                ev.stopPropagation();
                                if (!isSel) onInspectCoset(c.id);
                                if (e !== c.sortedExponents[0]) setPickedExpB(e);
                              }}
                              className={cn(
                                "w-[26px] h-[20px] flex items-center justify-center transition-colors cursor-pointer",
                                isA
                                  ? "bg-[var(--tone-teal-bg)] border border-[var(--tone-teal-accent)] text-[var(--tone-teal-accent)] font-semibold"
                                  : isB
                                    ? "bg-crimson/10 border border-crimson text-crimson font-semibold"
                                    : isSel
                                      ? "text-ink hover:border hover:border-ink/30"
                                      : "text-ink-muted"
                              )}
                            >
                              {e}
                            </button>
                          );
                        })}
                      </div>
                      <span
                        className={cn(
                          "font-mono text-[11px] tabular shrink-0",
                          isSel
                            ? "text-oxblood font-semibold"
                            : hasSecret
                              ? "text-crimson"
                              : "text-ink-muted"
                        )}
                      >
                        {c.fingerprint}
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div className="border-l border-ink/12 pl-4">{renderComplexPlaneSvg(436, 286)}</div>
      </div>

      {/* MOBILE (< md): Compact 12-bucket selector + 8-key comparison bar + 1:1 326px complex plane */}
      <div className="block md:hidden space-y-3">
        {/* 12 bucket selector grid */}
        <div className="grid grid-cols-4 gap-1.5">
          {trace.cosets.map((c) => {
            const isSel = c.id === activeCoset.id;
            const hasSec = c.id === trace.secretCosetId;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onInspectCoset(c.id)}
                className={cn(
                  "min-h-[38px] px-1.5 flex flex-col items-center justify-center border font-mono text-xs tabular transition-colors cursor-pointer touch-manipulation",
                  isSel
                    ? "border-oxblood bg-oxblood/[0.09] text-oxblood font-semibold"
                    : hasSec
                      ? "border-crimson/45 text-crimson"
                      : "border-ink/18 text-ink-secondary"
                )}
              >
                <span>{c.fingerprint}</span>
                <span className="text-[11px] font-sans text-ink-muted leading-none">
                  {hasSec ? "has a" : "8 keys"}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active 8-key invariance bar: tap any key to compare against expA */}
        <div className="border-y border-ink/12 py-2.5 space-y-1.5">
          <div className="text-xs text-ink-secondary">
            Bucket <span className="font-mono font-semibold text-oxblood">T = {activeCoset.fingerprint}</span>{" "}
            holds 8 keys; compare{" "}
            <span className="font-mono font-semibold text-[var(--tone-teal-accent)]">
              g<Sup>{expA}</Sup>
            </span>{" "}
            and{" "}
            <span className="font-mono font-semibold text-crimson">
              g<Sup>{expB}</Sup>
            </span>
            :
          </div>
          <div className="grid grid-cols-8 gap-1">
            {activeCoset.sortedExponents.map((e) => {
              const isA = e === expA;
              const isB = e === expB;
              return (
                <button
                  key={e}
                  type="button"
                  onClick={() => {
                    if (e !== expA) setPickedExpB(e);
                  }}
                  className={cn(
                    "min-h-[36px] flex items-center justify-center font-mono text-xs tabular border transition-colors cursor-pointer touch-manipulation",
                    isA
                      ? "border-[var(--tone-teal-accent)] bg-[var(--tone-teal-bg)] text-[var(--tone-teal-accent)] font-semibold"
                      : isB
                        ? "border-crimson bg-crimson/10 text-crimson font-semibold"
                        : "border-ink/18 text-ink-secondary"
                  )}
                >
                  {e}
                </button>
              );
            })}
          </div>
        </div>

        {/* 1:1 326px complex-plane SVG */}
        {renderComplexPlaneSvg(326, 214)}
      </div>
    </div>
  );
}
