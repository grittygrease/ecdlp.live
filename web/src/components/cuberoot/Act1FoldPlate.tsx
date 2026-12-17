import { useMemo, useState } from "react";
import { Sub, Sup } from "@/components/MathText";
import { clamp01, easeOutCubic, SvgSub, SvgSup } from "@/components/cuberoot/svgMath";
import { centeredCoord, fp2Pow, modR, type CubeRootTrace } from "@/lib/cubeRootTrace";
import { cn } from "@/lib/format";

interface Act1FoldPlateProps {
  trace: CubeRootTrace;
  progress: number;
  inspectedCoset: number;
  onInspectCoset: (cid: number) => void;
}

/**
 * Act 1: Visually proves WHY field addition folds 96 isolated keys into 12 buckets of 8:
 *   1. Before (curve E): Only one isolated point g^a sits on the plane (no addition, 96 separate keys).
 *   2. Fold by H: Multiplying exponents by H = {1, 22, 33, 47, 50, 64, 75, 96} visits 8 points in 4 mirror pairs.
 *   3. Invariance: Starting from a different key in the same row (e.g. g^16 vs g^36) traces a permuted path
 *      through the EXACT SAME 8 points.
 *   4. Conjugate cancellation: Vertical mirror pairs (Re, +Im) and (Re, -Im) drop to Im = 0 and sum mod 1163
 *      to ONE shared base-field fingerprint T in F_1163.
 */
export function Act1FoldPlate({
  trace,
  progress,
  inspectedCoset,
  onInspectCoset,
}: Act1FoldPlateProps) {
  const { p, g, H } = trace.params;
  const activeCoset = trace.cosets[inspectedCoset] ?? trace.cosets[trace.secretCosetId];
  const [pickedExpB, setPickedExpB] = useState<number | null>(null);

  const expA = activeCoset.sortedExponents[0];
  const defaultExpB =
    activeCoset.sortedExponents.includes(trace.secret) && trace.secret !== expA
      ? trace.secret
      : activeCoset.sortedExponents[3];
  const expB =
    pickedExpB !== null &&
    pickedExpB !== expA &&
    activeCoset.sortedExponents.includes(pickedExpB)
      ? pickedExpB
      : defaultExpB;

  // 4 vertical conjugate pairs sorted by real part (for clean spacing and arithmetic receipt)
  const pairs = useMemo(() => {
    const raw = [0, 2, 4, 6].map((idx) => {
      const e1 = activeCoset.exponents[idx];
      const e2 = activeCoset.exponents[idx + 1];
      const p1 = activeCoset.points[idx];
      const p2 = activeCoset.points[idx + 1];
      // Ensure topPt has centeredIm >= 0 and botPt has centeredIm < 0
      const im1 = centeredCoord(p1.im);
      if (im1 >= 0) {
        return { re: p1.re, topExp: e1, botExp: e2, topPt: p1, botPt: p2 };
      }
      return { re: p2.re, topExp: e2, botExp: e1, topPt: p2, botPt: p1 };
    });
    return raw.sort((a, b) => a.re - b.re);
  }, [activeCoset]);

  // Cyclic multiplication-by-omega (33) orbit order from expA (teal) vs expB (crimson)
  // Using powers of generator omega = 33 visits all 8 points in one clean cycle!
  const cycleOrder = useMemo(() => {
    const powers: number[] = [];
    let cur = 1;
    for (let i = 0; i < H.length; i++) {
      powers.push(cur);
      cur = modR(cur * trace.params.omega);
    }
    const pathFor = (startExp: number) =>
      powers.map((pw) => {
        const ex = modR(startExp * pw);
        const idx = activeCoset.exponents.indexOf(ex);
        return { exp: ex, pt: activeCoset.points[idx] ?? fp2Pow(g, ex) };
      });
    return {
      pathA: pathFor(expA),
      pathB: pathFor(expB),
    };
  }, [H.length, trace.params.omega, activeCoset, expA, expB, g]);

  const secretPt = useMemo(() => fp2Pow(g, trace.secret), [g, trace.secret]);

  // Strict 4-beat causal staging:
  //   0.00 -> 0.22: Beat 1: Isolated curve key g^a alone (96 keys cannot combine)
  //   0.22 -> 0.50: Beat 2: Fold into 12 buckets; orbit of g^expA populates 8 points in 4 mirror pairs
  //   0.50 -> 0.74: Beat 3: Orbit of g^expB lands on the EXACT SAME 8 points (inner crimson cores)
  //   0.74 -> 1.00: Beat 4: Mirror pairs cancel vertically onto Im = 0 and sum to T + 0i
  const isFolded = progress >= 0.22;
  const orbitRevealA = easeOutCubic(clamp01((progress - 0.22) / 0.24));
  const dualReveal = easeOutCubic(clamp01((progress - 0.48) / 0.22));
  const collapse = easeOutCubic(clamp01((progress - 0.72) / 0.26));

  const renderComplexPlaneSvg = (w: number, h: number) => {
    const compact = w < 380;
    const px0 = 20;
    const px1 = w - 16;
    const pyTop = compact ? 32 : 34;
    const pyBot = h - (compact ? 64 : 68);
    const pyMid = Math.round((pyTop + pyBot) / 2);
    const pyHalf = Math.round((pyBot - pyTop) / 2 - 12);
    const mapRe = (re: number) => px0 + 10 + (re / (p - 1)) * (px1 - px0 - 20);
    const mapIm = (im: number) => pyMid - (centeredCoord(im) / ((p - 1) / 2)) * pyHalf;
    const fpX = mapRe(activeCoset.fingerprint);
    const receiptY = h - (compact ? 42 : 44);
    const rulerY = h - 22;

    const secX = mapRe(secretPt.re);
    const secY = mapIm(secretPt.im);
    const secIm = centeredCoord(secretPt.im);

    // Precompute smart label anchor offsets when two real parts sit close together
    const pairXs = pairs.map((pr) => mapRe(pr.re));
    const labelDx = pairs.map((_, idx) => {
      const leftClose = idx > 0 && pairXs[idx] - pairXs[idx - 1] < 28;
      const rightClose = idx < pairs.length - 1 && pairXs[idx + 1] - pairXs[idx] < 28;
      if (leftClose && !rightClose) return 10;
      if (rightClose && !leftClose) return -10;
      return 0;
    });

    // Subtle orbit hop polyline for Beat 2/3 before collapse
    const hopOpacityA = isFolded ? 0.24 * orbitRevealA * (1 - 0.85 * collapse) : 0;
    const hopOpacityB = isFolded ? 0.34 * dualReveal * (1 - 0.85 * collapse) : 0;
    const polyPts = (seq: readonly { pt: { re: number; im: number } }[]) =>
      seq.map((s) => `${mapRe(s.pt.re).toFixed(1)},${mapIm(s.pt.im).toFixed(1)}`).join(" ");

    return (
      <svg
        viewBox={`0 0 ${w} ${h}`}
        role="img"
        aria-label={`Act 1: Orbits of g^${expA} and g^${expB} hit the identical 8 points in F_1163^2 and mirror-cancel to base-field fingerprint T = ${activeCoset.fingerprint}`}
        className="w-full h-auto block select-none"
      >
        {/* Top live status statement synced to current beat */}
        <text x={px0} y="15" fill="var(--ink-primary)" fontSize="12" fontWeight="600" className="font-sans">
          {!isFolded ? (
            <>
              Isolated key{" "}
              <tspan fill="var(--accent-crimson)" className="font-mono">
                g<SvgSup exp={trace.secret} />
              </tspan>{" "}
              alone (no addition)
            </>
          ) : dualReveal < 0.08 ? (
            <>
              Orbit{" "}
              <tspan fill="var(--tone-teal-accent)" className="font-mono">
                g<SvgSup exp={expA} after="·H" />
              </tspan>{" "}
              visits 8 points in 𝔽<SvgSub sub="1163" />
              <SvgSup exp="2" />
            </>
          ) : (
            <>
              <tspan fill="var(--tone-teal-accent)" className="font-mono">
                g<SvgSup exp={expA} after=" " />
              </tspan>
              and{" "}
              <tspan fill="var(--accent-crimson)" className="font-mono">
                g<SvgSup exp={expB} after=" " />
              </tspan>
              {compact ? "hit the same 8 points" : "hit the exact same 8 points"}
            </>
          )}
        </text>
        {!compact && (
          <text x={px1} y="15" textAnchor="end" fill="var(--ink-muted)" fontSize="11" className="font-sans">
            {!isFolded ? "96 separate keys" : collapse > 0.2 ? "+Im cancels -Im" : "×H permutes orbit"}
          </text>
        )}

        {/* Coordinate axes */}
        <line
          x1={px0}
          y1={pyMid}
          x2={px1}
          y2={pyMid}
          stroke="var(--ink-primary)"
          strokeOpacity={isFolded ? 0.26 + 0.3 * collapse : 0.2}
          strokeWidth={1 + 0.6 * collapse}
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
        <text x={px0 + 5} y={pyMid - pyHalf + 10} fill="var(--ink-muted)" fontSize="11" className="font-sans">
          +Im
        </text>
        <text x={px0 + 5} y={pyMid + pyHalf - 2} fill="var(--ink-muted)" fontSize="11" className="font-sans">
          -Im
        </text>
        <text
          x={px0 + 5}
          y={pyMid - 5}
          fill="var(--ink-muted)"
          fontSize="10.5"
          className="font-sans"
          style={{
            paintOrder: "stroke",
            stroke: "var(--bg-paper-lift)",
            strokeWidth: 3,
            strokeLinejoin: "round",
          }}
        >
          Im = 0
        </text>

        {/* BEAT 1 ONLY: Unfolded curve E shows ONLY the single isolated target point */}
        {!isFolded && (
          <g>
            <circle
              cx={secX}
              cy={secY}
              r="11"
              fill="none"
              stroke="var(--accent-crimson)"
              strokeOpacity="0.28"
              strokeWidth="1.2"
              strokeDasharray="3 2.5"
            />
            <circle cx={secX} cy={secY} r="5.5" fill="var(--accent-crimson)" />
            <text
              x={Math.max(px0 + 54, Math.min(px1 - 54, secX))}
              y={secY + (secY > pyMid ? 20 : -14)}
              textAnchor="middle"
              fill="var(--accent-crimson)"
              fontSize="11"
              fontWeight="600"
              className="font-mono"
            >
              z = g<SvgSup exp={trace.secret} after={` (${secretPt.re}, ${secIm >= 0 ? "+" : ""}${secIm}i)`} />
            </text>
            <text
              x={(px0 + px1) / 2}
              y={receiptY}
              textAnchor="middle"
              fill="var(--ink-muted)"
              fontSize="11"
              className="font-sans"
            >
              Curve E only multiplies: cannot sum points, so all 96 keys stay separate
            </text>
          </g>
        )}

        {/* BEATS 2-4: Folded 8-point orbit + dual-key permutation + vertical mirror collapse */}
        {isFolded && (
          <g opacity={orbitRevealA}>
            {/* Subtle orbit hop traces showing both keys trace the same 8 vertices */}
            {hopOpacityA > 0.02 && (
              <polygon
                points={polyPts(cycleOrder.pathA)}
                fill="none"
                stroke="var(--tone-teal-accent)"
                strokeOpacity={hopOpacityA}
                strokeWidth="1.1"
                strokeDasharray="3 3"
              />
            )}
            {hopOpacityB > 0.02 && (
              <polygon
                points={polyPts(cycleOrder.pathB)}
                fill="none"
                stroke="var(--accent-crimson)"
                strokeOpacity={hopOpacityB}
                strokeWidth="1.1"
                strokeDasharray="2 3"
              />
            )}

            {/* 4 vertical conjugate mirror pairs */}
            {pairs.map((pair, idx) => {
              const x1 = pairXs[idx];
              const dx = labelDx[idx];
              const yTopStart = mapIm(pair.topPt.im);
              const yBotStart = mapIm(pair.botPt.im);
              const yTopCur = yTopStart + (pyMid - yTopStart) * collapse;
              const yBotCur = yBotStart + (pyMid - yBotStart) * collapse;
              const showExpLabels = !compact || pairs.length <= 4;
              const labelOpacity = Math.max(0, 1 - 1.35 * collapse);

              return (
                <g key={pair.re}>
                  {/* Vertical mirror bracket showing x and x^p = x^-1 share Re and cancel +/-Im */}
                  <line
                    x1={x1}
                    y1={yTopStart}
                    x2={x1}
                    y2={yBotStart}
                    stroke="var(--accent-oxblood)"
                    strokeOpacity={0.26 + 0.16 * dualReveal}
                    strokeWidth="1.2"
                    strokeDasharray="3 2.5"
                  />
                  {/* Origin ghosts so the vertical drop onto Im = 0 stays readable at progress = 1 */}
                  <circle cx={x1} cy={yTopStart} r="2.6" fill="var(--tone-teal-accent)" fillOpacity="0.32" />
                  <circle cx={x1} cy={yBotStart} r="2.6" fill="var(--tone-ochre-accent)" fillOpacity="0.32" />

                  {/* Exponent labels on the 8 points before collapse (proving which keys land where) */}
                  {showExpLabels && labelOpacity > 0.05 && (
                    <g opacity={labelOpacity}>
                      <text
                        x={x1 + dx}
                        y={Math.max(pyTop + 2, yTopStart - 9)}
                        textAnchor={dx > 0 ? "start" : dx < 0 ? "end" : "middle"}
                        fill={
                          pair.topExp === expA
                            ? "var(--tone-teal-accent)"
                            : pair.topExp === expB
                              ? "var(--accent-crimson)"
                              : "var(--ink-muted)"
                        }
                        fontSize="11"
                        fontWeight={pair.topExp === expA || pair.topExp === expB ? "600" : "400"}
                        className="font-mono"
                      >
                        g<SvgSup exp={pair.topExp} />
                      </text>
                      <text
                        x={x1 + dx}
                        y={Math.min(pyBot + 4, yBotStart + 16)}
                        textAnchor={dx > 0 ? "start" : dx < 0 ? "end" : "middle"}
                        fill={
                          pair.botExp === expA
                            ? "var(--tone-teal-accent)"
                            : pair.botExp === expB
                              ? "var(--accent-crimson)"
                              : "var(--ink-muted)"
                        }
                        fontSize="11"
                        fontWeight={pair.botExp === expA || pair.botExp === expB ? "600" : "400"}
                        className="font-mono"
                      >
                        g<SvgSup exp={pair.botExp} />
                      </text>
                    </g>
                  )}

                  {/* Dual-membership dots: outer teal ring (orbit of g^expA) + inner crimson core (orbit of g^expB) */}
                  <g opacity={0.96 - 0.34 * collapse}>
                    <circle
                      cx={x1}
                      cy={yTopCur}
                      r="5.4"
                      fill="var(--bg-paper-lift)"
                      stroke="var(--tone-teal-accent)"
                      strokeWidth="2"
                    />
                    <circle
                      cx={x1}
                      cy={yTopCur}
                      r="2.4"
                      fill="var(--accent-crimson)"
                      fillOpacity={dualReveal}
                    />
                    <circle
                      cx={x1}
                      cy={yBotCur}
                      r="5.4"
                      fill="var(--bg-paper-lift)"
                      stroke="var(--tone-teal-accent)"
                      strokeWidth="2"
                    />
                    <circle
                      cx={x1}
                      cy={yBotCur}
                      r="2.4"
                      fill="var(--accent-crimson)"
                      fillOpacity={dualReveal}
                    />
                  </g>

                  {/* Real-part tick label when collapsed onto Im = 0 */}
                  {collapse > 0.6 && !compact && (
                    <text
                      x={x1 + dx}
                      y={pyMid - 10}
                      textAnchor={dx > 0 ? "start" : dx < 0 ? "end" : "middle"}
                      fill="var(--ink-muted)"
                      fontSize="11"
                      opacity={(collapse - 0.6) / 0.4}
                      className="font-mono"
                    >
                      2·{pair.re}
                    </text>
                  )}

                  {/* Summation arcs along Im = 0 into the base-field fingerprint T */}
                  {collapse > 0.35 && (
                    <path
                      d={`M ${x1} ${pyMid} Q ${(x1 + fpX) / 2} ${pyMid - 22 - idx * 7} ${fpX} ${pyMid}`}
                      fill="none"
                      stroke="var(--accent-oxblood)"
                      strokeOpacity={0.34 * ((collapse - 0.35) / 0.65)}
                      strokeWidth="1.3"
                    />
                  )}
                </g>
              );
            })}

            {/* Final base-field sum dot T on Im = 0 (only appears during Beat 4 collapse, zero ghost collision!) */}
            {collapse > 0.2 && (
              <g opacity={clamp01((collapse - 0.2) / 0.6)}>
                <circle cx={fpX} cy={pyMid} r={5.2 + 1.8 * collapse} fill="var(--accent-oxblood)" />
                <circle
                  cx={fpX}
                  cy={pyMid}
                  r={9 + 2.5 * collapse}
                  fill="none"
                  stroke="var(--accent-oxblood)"
                  strokeWidth="1.4"
                  strokeOpacity="0.45"
                />
                <text
                  x={Math.max(px0 + 48, Math.min(px1 - 48, fpX))}
                  y={pyMid + 24}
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
            )}

            {/* Live arithmetic receipt explaining WHY the 8 points sum to T in F_1163 */}
            <text
              x={(px0 + px1) / 2}
              y={receiptY}
              textAnchor="middle"
              fill={collapse > 0.5 ? "var(--ink-secondary)" : "var(--ink-muted)"}
              fontSize={compact ? "10.5" : "11"}
              className="font-mono"
            >
              {collapse > 0.45
                ? `2·(${pairs.map((pr) => pr.re).join("+")}) ≡ ${activeCoset.fingerprint} (mod 1163)`
                : dualReveal > 0.3
                  ? compact
                    ? `${expA}·H = ${expB}·H (mod 97) · same 8 pts`
                    : `H = {1,22,33,47,50,64,75,96} · ${expA}·H = ${expB}·H (mod 97)`
                  : compact
                    ? `Pairs {e, 97-e}: same Re, opposite Im`
                    : `Pair {e, 97-e}: same Re, opposite Im (since p ≡ -1 ∈ H)`}
            </text>
          </g>
        )}

        {/* Bottom 12-bucket real-axis ruler */}
        <g opacity={isFolded ? 0.35 + 0.65 * collapse : 0.22}>
          <line
            x1={px0}
            y1={rulerY}
            x2={px1}
            y2={rulerY}
            stroke="var(--ink-primary)"
            strokeOpacity="0.2"
            strokeWidth="1"
          />
          <text x={px0} y={rulerY + 17} fill="var(--ink-muted)" fontSize="11" className="font-mono">
            0
          </text>
          <text x={px1} y={rulerY + 17} textAnchor="end" fill="var(--ink-muted)" fontSize="11" className="font-mono">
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
                  y1={isSel ? rulerY - 7 : rulerY - 4}
                  x2={tx}
                  y2={isSel ? rulerY + 7 : rulerY + 4}
                  stroke={isSel ? "var(--accent-oxblood)" : isSec ? "var(--accent-crimson)" : "var(--tone-teal-accent)"}
                  strokeWidth={isSel ? 2.5 : 1.5}
                />
                <circle
                  cx={tx}
                  cy={rulerY}
                  r={isSel ? 3.6 : 2.2}
                  fill={isSel ? "var(--accent-oxblood)" : isSec ? "var(--accent-crimson)" : "var(--tone-teal-accent)"}
                />
              </g>
            );
          })}
          <text
            x={(px0 + px1) / 2}
            y={rulerY + 17}
            textAnchor="middle"
            fill="var(--ink-secondary)"
            fontSize="11"
            className="font-sans"
          >
            12 unique fingerprints in 𝔽<SvgSub sub="1163" />
          </text>
        </g>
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
                <span className="font-mono">
                  T in 𝔽<Sub>1163</Sub>
                </span>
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

        <div className="border-l border-ink/12 pl-4">{renderComplexPlaneSvg(436, 302)}</div>
      </div>

      {/* MOBILE (< md): Compact 12-bucket selector + 8-key comparison bar + 1:1 326px complex plane */}
      <div className="block md:hidden space-y-3">
        {!isFolded ? (
          <div className="border border-ink/16 bg-paper px-3 py-2.5 text-xs text-ink-secondary space-y-1">
            <div className="font-medium text-ink">Before folding: 96 isolated keys</div>
            <div>
              On curve E, elements can only be multiplied. Secret{" "}
              <span className="font-mono font-semibold text-crimson">a = {trace.secret}</span> sits alone among 96
              separate powers of g.
            </div>
          </div>
        ) : (
          <>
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
          </>
        )}

        {renderComplexPlaneSvg(326, 236)}
      </div>
    </div>
  );
}
