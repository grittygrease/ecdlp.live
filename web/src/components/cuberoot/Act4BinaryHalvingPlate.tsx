import { useMemo } from "react";
import { Sup } from "@/components/MathText";
import { SvgSup } from "@/components/cuberoot/svgMath";
import { formatFp2, invModR, modR, type CubeRootTrace } from "@/lib/cubeRootTrace";
import { cn } from "@/lib/format";

interface Act4BinaryHalvingPlateProps {
  trace: CubeRootTrace;
  progress: number;
}

/**
 * Act 4: Shows HOW binary search collapses the 8 surviving candidate secrets from Act 3
 * down to the exact secret a (8 -> 4 -> 2 -> 1) in <= log2(d) comparisons (<= 3 here; just 85 on BLS12-381
 * instead of 2^85 group operations). Full (re, im) sort keys of g^h stay visible on every tile so
 * tie-breaking and exact equality against w = z^(eB/eA) are 100% transparent on desktop and mobile.
 */
export function Act4BinaryHalvingPlate({ trace, progress }: Act4BinaryHalvingPlateProps) {
  const {
    collision,
    lookupTable,
    probeExponent,
    probeElement,
    searchProbes,
    foundH,
    recoveredSecret,
  } = trace;

  // Map each sorted table entry g^h to its implied candidate secret a = h * eA * eB^-1 mod 97
  const candidates = useMemo(() => {
    const scale = modR(collision.eA * invModR(collision.eB));
    return lookupTable.map((row) => ({
      ...row,
      candA: modR(row.h * scale),
    }));
  }, [lookupTable, collision.eA, collision.eB]);

  // Strict causal staging:
  //   progress < 0.16: Beat 1 (8 alive, no cuts yet)
  //   0.16 .. 0.88: Step cleanly across searchProbes[0 .. N-1]
  //   >= 0.88: Final lock (exact match highlighted, all 7 non-matching suspects crossed out)
  const beforeCuts = progress < 0.16;
  const cutProgress = Math.max(0, Math.min(0.9999, (progress - 0.16) / 0.72));
  const activeProbeIdx = beforeCuts
    ? -1
    : Math.min(searchProbes.length - 1, Math.floor(cutProgress * searchProbes.length));
  const currentProbe = activeProbeIdx >= 0 ? searchProbes[activeProbeIdx] : null;
  const foundNow = !beforeCuts && currentProbe !== null && currentProbe.cmp === 0 && progress >= 0.82;

  // Desktop tile layout inside 840x318 SVG
  const tileX = (idx: number) => 16 + idx * 102;
  const tileW = 94;
  const tileCenter = (idx: number) => tileX(idx) + tileW / 2;

  // Mobile 8-row bracket geometry (row pitch 34px, height 30px)
  const mRowPitch = 34;
  const mTotalH = 8 * mRowPitch;

  const probeFormulaNote =
    collision.eA === 1
      ? `a·${collision.eB} ≡ h (mod 97) → w = z`
      : `a·${collision.eB} ≡ ${collision.eA}·h (mod 97) → w = z`;

  return (
    <div className="space-y-3">
      {/* DESKTOP (>= md): 840x318 Candidate Secret Elimination Funnel */}
      <div className="hidden md:block">
        <svg
          viewBox="0 0 840 318"
          role="img"
          aria-label={`Act 4: Binary search halves the 8 surviving candidate secrets in ${searchProbes.length} cuts to isolate secret a = ${recoveredSecret}`}
          className="w-full h-auto block select-none"
        >
          {/* Top bridge bar linking Act 3's collision directly to the probe w = g^h */}
          <text x="16" y="17" fill="var(--ink-primary)" fontSize="12" fontWeight="600" className="font-sans">
            8 surviving suspects from Act 3 (sorted by g<SvgSup exp="h" after=" = (Re, Im))" />
          </text>
          <text x="824" y="17" textAnchor="end" fill="var(--accent-oxblood)" fontSize="11.5" fontWeight="600" className="font-mono">
            {probeFormulaNote}
            <SvgSup exp={probeExponent} after={` = (${probeElement.re}, ${probeElement.im})`} />
          </text>

          {/* Row of 8 HERO Candidate Secret Tiles with full (Re, Im) sort key */}
          {candidates.map((row) => {
            const x = tileX(row.index);
            const inRange =
              beforeCuts ||
              (currentProbe !== null && row.index >= currentProbe.lo && row.index <= currentProbe.hi);
            const isMid = !beforeCuts && currentProbe !== null && row.index === currentProbe.mid;
            const isFound = foundNow && row.h === foundH;
            const eliminated = foundNow ? !isFound : !inRange;
            return (
              <g key={row.index} opacity={eliminated ? 0.28 : 1}>
                <rect
                  x={x}
                  y="30"
                  width={tileW}
                  height="68"
                  fill={
                    isFound
                      ? "var(--tone-forest-bg)"
                      : isMid
                        ? "var(--tone-ochre-bg)"
                        : "var(--bg-paper)"
                  }
                  stroke={
                    isFound
                      ? "var(--accent-moss)"
                      : isMid
                        ? "var(--accent-ochre)"
                        : "var(--ink-primary)"
                  }
                  strokeOpacity={isFound || isMid ? 0.95 : 0.2}
                  strokeWidth={isFound || isMid ? 2 : 1}
                />
                <text
                  x={x + tileW / 2}
                  y="54"
                  textAnchor="middle"
                  fill={isFound ? "var(--accent-moss)" : "var(--ink-primary)"}
                  fontSize="16"
                  fontWeight="700"
                  className="font-mono"
                >
                  a = {row.candA}
                </text>
                <text
                  x={x + tileW / 2}
                  y="72"
                  textAnchor="middle"
                  fill="var(--ink-muted)"
                  fontSize="10.5"
                  className="font-mono"
                >
                  h = {row.h}
                </text>
                <text
                  x={x + tileW / 2}
                  y="88"
                  textAnchor="middle"
                  fill={isFound ? "var(--accent-moss)" : isMid ? "var(--ink-primary)" : "var(--ink-secondary)"}
                  fontSize="10.5"
                  fontWeight={isFound || isMid ? "600" : "400"}
                  className="font-mono"
                >
                  ({row.gh.re}, {row.gh.im})
                </text>
                {eliminated && (
                  <line
                    x1={x + 6}
                    y1="92"
                    x2={x + tileW - 6}
                    y2="36"
                    stroke="var(--ink-muted)"
                    strokeOpacity="0.65"
                    strokeWidth="1.2"
                  />
                )}
              </g>
            );
          })}

          {/* Beat 1 pre-cut prompt */}
          {beforeCuts && (
            <g>
              <path
                d={`M ${tileX(0)} 114 L ${tileX(0)} 120 L ${tileX(7) + tileW} 120 L ${tileX(7) + tileW} 114`}
                fill="none"
                stroke="var(--ink-primary)"
                strokeOpacity="0.28"
                strokeWidth="1.3"
              />
              <text x="420" y="138" textAnchor="middle" fill="var(--ink-secondary)" fontSize="11.5" className="font-sans">
                All 8 candidates alive. Compare probe w = ({probeElement.re}, {probeElement.im}) against the middle tile to halve the list.
              </text>
            </g>
          )}

          {/* Shrinking Binary-Search Elimination Brackets directly underneath the 8 tiles */}
          {!beforeCuts &&
            searchProbes.map((probe, pIdx) => {
              const active = pIdx <= activeProbeIdx;
              const isCurrent = pIdx === activeProbeIdx;
              const xL = tileX(probe.lo);
              const xR = tileX(probe.hi) + tileW;
              const xM = tileCenter(probe.mid);
              const stepPitch = searchProbes.length > 3 ? 28 : 34;
              const by = 118 + pIdx * stepPitch;
              const midCand = candidates[probe.mid]?.candA;
              const aliveCount = probe.hi - probe.lo + 1;
              const isHit = probe.cmp === 0;
              const strokeColor = isHit ? "var(--accent-moss)" : "var(--accent-ochre)";
              const midCoord = `(${probe.entry.gh.re}, ${probe.entry.gh.im})`;
              const actionText = isHit
                ? `w == mid ${midCoord} → Lock: a = ${midCand}!`
                : probe.cmp < 0
                  ? `w < mid ${midCoord} → drop right half`
                  : `w > mid ${midCoord} → drop left half`;

              return (
                <g key={`pb-${pIdx}`} opacity={active ? (isCurrent ? 1 : 0.58) : 0.14}>
                  <path
                    d={`M ${xL} ${by - 6} L ${xL} ${by} L ${xR} ${by} L ${xR} ${by - 6}`}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={isCurrent ? 2 : 1.3}
                  />
                  <line x1={xM} y1={by - 10} x2={xM} y2={by + 4} stroke={strokeColor} strokeWidth="2" />
                  <circle cx={xM} cy={by} r="3.5" fill={strokeColor} />
                  <text
                    x={Math.max(18, Math.min(390, xL))}
                    y={by + 16}
                    fill={isHit ? "var(--accent-moss)" : "var(--ink-secondary)"}
                    fontSize="11"
                    fontWeight={isCurrent ? "600" : "400"}
                    className="font-sans"
                  >
                    Cut {pIdx + 1} ({aliveCount} alive, mid a = {midCand}): {actionText}
                  </text>
                </g>
              );
            })}

          {/* Bottom Result + Scale Punchline */}
          <line x1="16" y1="252" x2="824" y2="252" stroke="var(--ink-primary)" strokeOpacity="0.14" />

          {/* Left: Verified recovered secret */}
          <g opacity={foundNow ? 1 : 0.3}>
            <line x1="16" y1="262" x2="16" y2="306" stroke="var(--accent-moss)" strokeWidth="3" />
            <text x="28" y="286" fill="var(--accent-moss)" fontSize="22" fontWeight="600" className="font-editorial">
              Secret a = {recoveredSecret} unlocked
            </text>
            <text x="28" y="304" fill="var(--ink-secondary)" fontSize="11" className="font-mono">
              h = {foundH} · Verified g<SvgSup exp={recoveredSecret} after={` = z (${formatFp2(trace.targetZ)}) in ${searchProbes.length} cuts`} />
            </text>
          </g>

          {/* Right: Why binary search matters at cryptographic scale */}
          <line x1="456" y1="262" x2="456" y2="306" stroke="var(--ink-primary)" strokeOpacity="0.14" />
          <text x="470" y="278" fill="var(--ink-primary)" fontSize="12" fontWeight="600" className="font-sans">
            Why binary search beats testing all d candidates
          </text>
          <text x="470" y="298" fill="var(--ink-secondary)" fontSize="11" className="font-mono">
            Toy d = 8 → ≤ 3 cuts · BLS12-381 d ≈ 2<SvgSup exp="85" after=" → just 85 cuts!" />
          </text>
        </svg>
      </div>

      {/* MOBILE (< md): Probe Compass + Shrinking SVG Bracket Rail beside 8 Hero Candidate Rows */}
      <div className="block md:hidden space-y-3">
        <div className="ledger-status border-oxblood text-xs space-y-1">
          <div className="font-mono font-semibold text-oxblood">
            {probeFormulaNote}
            <Sup>{probeExponent}</Sup> = ({probeElement.re}, {probeElement.im})
          </div>
          <div className="text-ink-secondary">
            {beforeCuts || !currentProbe ? (
              <>
                All 8 suspects alive (sorted by g<Sup>h</Sup>). Ready to halve.
              </>
            ) : (
              <>
                Cut {currentProbe.step + 1}/{searchProbes.length} ({currentProbe.hi - currentProbe.lo + 1} alive):{" "}
                {currentProbe.cmp === 0
                  ? `exact match on a = ${candidates[currentProbe.mid]?.candA}`
                  : currentProbe.cmp < 0
                    ? "w < mid → drop bottom half"
                    : "w > mid → drop top half"}
              </>
            )}
          </div>
        </div>

        {/* Left 26px live shrinking bracket rail + 8 native HTML hero candidate rows */}
        <div className="grid grid-cols-[26px_minmax(0,1fr)] gap-2 items-stretch">
          <svg
            viewBox={`0 0 26 ${mTotalH}`}
            preserveAspectRatio="none"
            aria-hidden="true"
            className="w-full h-full block"
          >
            <line x1="12" y1="15" x2="12" y2={mTotalH - 19} stroke="var(--ink-primary)" strokeOpacity="0.14" strokeWidth="2" />
            <line
              x1="12"
              y1={(currentProbe ? currentProbe.lo : 0) * mRowPitch + 15}
              x2="12"
              y2={(currentProbe ? currentProbe.hi : 7) * mRowPitch + 15}
              stroke={foundNow ? "var(--accent-moss)" : beforeCuts ? "var(--ink-muted)" : "var(--accent-ochre)"}
              strokeWidth="3"
            />
            {currentProbe && (
              <polygon
                points={`24,${currentProbe.mid * mRowPitch + 15} 15,${currentProbe.mid * mRowPitch + 10} 15,${currentProbe.mid * mRowPitch + 20}`}
                fill={foundNow ? "var(--accent-moss)" : "var(--accent-ochre)"}
              />
            )}
          </svg>

          <div className="space-y-1">
            {candidates.map((row) => {
              const inRange =
                beforeCuts ||
                (currentProbe !== null && row.index >= currentProbe.lo && row.index <= currentProbe.hi);
              const isMid = !beforeCuts && currentProbe !== null && row.index === currentProbe.mid;
              const isFound = foundNow && row.h === foundH;
              const eliminated = foundNow ? !isFound : !inRange;
              return (
                <div
                  key={row.index}
                  className={cn(
                    "h-[30px] px-2.5 flex items-center justify-between border font-mono tabular transition-opacity",
                    isFound
                      ? "bg-moss/[0.12] border-moss text-moss font-semibold"
                      : isMid
                        ? "bg-ochre/[0.12] border-ochre text-ink font-semibold"
                        : eliminated
                          ? "border-ink/10 text-ink-muted opacity-35 line-through"
                          : "border-ink/18 text-ink"
                  )}
                >
                  <span className="text-sm font-semibold">a = {row.candA}</span>
                  <span className="text-[11px] text-ink-muted no-underline">
                    h={row.h} · ({row.gh.re}, {row.gh.im})
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Survivor & BLS12-381 Scale Card */}
        <div
          className={cn(
            "border-t pt-3 space-y-1 transition-opacity",
            foundNow ? "border-moss opacity-100" : "border-ink/18 opacity-45"
          )}
        >
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-editorial text-[28px] font-medium text-moss leading-none tabular">
              a = {recoveredSecret}
            </span>
            <span className="font-mono text-xs text-moss">
              Verified g<Sup>{recoveredSecret}</Sup> = z
            </span>
          </div>
          <div className="text-xs text-ink-secondary">
            BLS12-381 scale: <span className="font-mono text-ink">2<Sup>85</Sup></span> suspects collapse in just{" "}
            <span className="font-mono font-semibold text-ink">85</span> cuts.
          </div>
        </div>
      </div>
    </div>
  );
}
