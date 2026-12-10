import type { CSSProperties } from "react";
import { ArrowRight } from "@/components/icons";
import { ComplexityMeter } from "@/components/ComplexityMeter";
import { CurveGlyph } from "@/components/CurveGlyph";
import { Pow2, Sub } from "@/components/MathText";
import { WatchfulCanary } from "@/components/WatchfulCanary";
import {
  cn,
  formatCompactDurationMs,
  formatDurationMs,
  formatExactDurationMs,
  formatReadableUtcDate,
} from "@/lib/format";
import {
  CURVE_PRESENTATION,
  SHARED_LOG2_SCALE_MAX,
  sortCurvesByOnlineLadder,
} from "@/lib/humanCopy";
import type { CurveOverviewItem } from "@/lib/api";
import {
  PAIRING_LADDER_CURVES,
  PRIME_LADDER_CURVES,
  todayUtcDate,
  type CurveId,
  type CurveTrack,
} from "@worker/curves";

interface CanaryMatrixProps {
  curves: CurveOverviewItem[];
  track?: CurveTrack;
  effectiveDate?: string;
  anySpecialBreached?: boolean;
  onOpenCurve: (curveId: CurveId) => void;
}

export function CanaryMatrix({
  curves,
  track = "prime",
  effectiveDate,
  anySpecialBreached = false,
  onOpenCurve,
}: CanaryMatrixProps) {
  const refDate = effectiveDate ?? todayUtcDate();
  const isPairingTrack = track === "pairing";
  const trackOrder: readonly CurveId[] = sortCurvesByOnlineLadder(
    isPairingTrack ? PAIRING_LADDER_CURVES : PRIME_LADDER_CURVES
  ).map((c) => c.id);

  const byId = new Map<CurveId, CurveOverviewItem>(curves.map((c) => [c.id, c]));
  const sortedCurves = trackOrder
    .map((id) => byId.get(id))
    .filter((c): c is CurveOverviewItem => Boolean(c));

  const aboveLine = sortedCurves.filter((c) => !c.belowProductionLine);
  const belowLine = sortedCurves.filter((c) => c.belowProductionLine);
  // Check ALL production curves on this track (including auxiliary production canaries like FourQ & BrainpoolP256r1)
  const anyProductionBreached = curves.some(
    (c) => c.track === track && c.belowProductionLine && c.allTimeRecord !== null
  );
  const anyCanaryBreached = anyProductionBreached || anySpecialBreached;

  const renderRow = (curve: CurveOverviewItem, idx: number, isPreProductionRow = false) => {
    const p = CURVE_PRESENTATION[curve.id];
    const best = curve.allTimeRecord;
    const isBreachedProduction = curve.belowProductionLine && best !== null;
    const isScheduledPreview = Boolean(curve.startDate && curve.startDate > refDate);
    const workUnit = curve.expectedRhoOps.split(" ").slice(1).join(" ") || "ops";
    // Open-paper tier breath between Sprint -> Marathon and Marathon -> Legacy
    const isTierBoundary = isPairingTrack
      ? curve.id === "ss-128" || curve.id === "mnt4-126"
      : curve.id === "ecdlp-80" || curve.id === "eccp-109";

    const meterTooltip =
      p.noPrecompLog2 > p.log2Work
        ? `Online with standard precomputation: 2^${p.log2Work} ops (top bar). Cold-start without precomputation: 2^${p.noPrecompLog2} ops (darker bar).${p.secondaryFrontLabel ? ` ${p.secondaryFrontLabel}.` : ""}`
        : `Online and cold-start classical work: 2^${p.log2Work} ops on /${SHARED_LOG2_SCALE_MAX} log2 scale (curves >= 2^${SHARED_LOG2_SCALE_MAX} fill the bar).`;

    const bestTooltip = best
      ? `Wall-clock since 00:00 UTC: ${formatDurationMs(best.solveMs)}${best.computeMs !== null ? ` · self-reported compute: ${formatExactDurationMs(best.computeMs)}` : ""}`
      : undefined;

    const washStyle = {
      "--row-wash": p.rowWash,
      "--row-wash-hover": p.rowWashHover,
    } as CSSProperties;

    return (
      <li
        key={curve.id}
        data-curve-id={curve.id}
        data-track={curve.track}
        data-production={curve.belowProductionLine ? "true" : "false"}
        className={cn(idx > 0 && isTierBoundary && "pt-1.5")}
      >
        <a
          href={`/curve/${curve.id}`}
          onClick={(e) => {
            e.preventDefault();
            onOpenCurve(curve.id);
          }}
          style={washStyle}
          className="ledger-specimen-row group block sm:grid sm:grid-cols-[minmax(0,1fr)_144px_148px] lg:grid-cols-[minmax(0,1fr)_176px_200px] sm:items-center gap-x-4 py-2.5 sm:py-[9px] px-3 sm:px-3.5"
        >
          {/* Mobile + Desktop Col 1: Real E(R) curve glyph, curve identity & context */}
          <div
            className={cn(
              "min-w-0",
              isPreProductionRow && "sm:pr-[74px] lg:pr-[92px]"
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                <CurveGlyph curveId={curve.id} color={p.accent} size={14} />
                <span className="text-sm leading-[1.25] font-semibold tracking-[-0.015em] text-ink group-hover:text-oxblood transition-colors">
                  {p.curveName}
                </span>
                <span
                  style={{ color: p.accent }}
                  className="text-[11px] leading-[1.25] font-medium whitespace-nowrap"
                >
                  {p.bandLabel}
                </span>
                {p.specAlias && (
                  <span className="hidden md:inline text-xs leading-[1.25] text-ink-muted">
                    · {p.specAlias}
                  </span>
                )}
              </div>

              {/* Mobile-only compact work indicator so difficulty never disappears at 390px */}
              <span
                className="sm:hidden text-xs font-semibold tabular shrink-0"
                style={{ color: p.accent }}
                title={meterTooltip}
              >
                <Pow2 exp={p.log2Work} suffix={workUnit} />
              </span>
            </div>

            <p className="hidden sm:block mt-0.5 pl-[22px] text-xs leading-[1.25] text-ink-body truncate">
              {p.useCase}
            </p>
            <p
              className={cn(
                "sm:hidden mt-0.5 pl-[22px] text-xs text-ink-body leading-snug",
                isPreProductionRow && "pr-[68px]"
              )}
            >
              {p.mobileSummary}
            </p>
          </div>

          {/* Desktop Col 2: Dual-layer /192 vernier meter (top = online w/ precomp, bottom darker = cold-start) */}
          <ComplexityMeter
            onlineLog2={p.log2Work}
            noPrecompLog2={p.noPrecompLog2}
            accent={p.accent}
            tooltip={meterTooltip}
            ariaLabel={
              isPairingTrack
                ? `Online precomputed work 2^${p.log2Work}, cold-start 2^${p.noPrecompLog2} (/${SHARED_LOG2_SCALE_MAX} log2 scale)`
                : `Online precomputed rho work 2^${p.log2Work}, cold-start 2^${p.noPrecompLog2} (/${SHARED_LOG2_SCALE_MAX} log2 scale)`
            }
          />

          {/* Mobile + Desktop Col 3: All-time fastest verified proof */}
          <div className="mt-1.5 pt-0.5 pl-[22px] sm:mt-0 sm:pt-0 sm:pl-0 flex items-center justify-between sm:justify-end gap-2.5 shrink-0 sm:text-right">
            <div className={cn("min-w-0", isPreProductionRow && "pr-[74px] sm:pr-0 overflow-hidden")}>
              {isBreachedProduction && best ? (
                <>
                  <div
                    title={bestTooltip}
                    className="text-xs font-semibold text-crimson tabular whitespace-nowrap"
                  >
                    Breached · {formatCompactDurationMs(best.solveMs)}
                  </div>
                  <div className="text-[11px] text-ink-body whitespace-nowrap">
                    {best.handle} · {formatReadableUtcDate(best.utcDate)}
                  </div>
                </>
              ) : best ? (
                <>
                  <div
                    title={bestTooltip}
                    className="text-sm leading-[1.25] font-semibold text-ink tabular whitespace-nowrap"
                  >
                    {formatCompactDurationMs(best.solveMs)}
                  </div>
                  <div className="mt-0.5 text-[11px] leading-[1.25] text-ink-body whitespace-nowrap">
                    <span>{best.handle}</span>
                    {" · "}
                    <span className="text-ink-muted">{formatReadableUtcDate(best.utcDate)}</span>
                  </div>
                </>
              ) : isScheduledPreview && curve.startDate ? (
                <div className="text-xs text-ochre italic font-editorial tracking-[0.005em] whitespace-nowrap">
                  Starts {formatReadableUtcDate(curve.startDate).replace(/,\s*\d{4}$/, "")}
                </div>
              ) : (curve.pendingValidationCount ?? 0) > 0 ? (
                <div className="text-xs text-ochre italic font-editorial tracking-[0.005em] whitespace-nowrap">
                  Pending validation
                </div>
              ) : (
                <div className="text-xs text-ink-muted italic font-editorial tracking-[0.005em] whitespace-nowrap">
                  Unbroken
                </div>
              )}
            </div>
            <ArrowRight className="h-3.5 w-3.5 text-ink-muted/80 group-hover:text-oxblood transition-transform duration-150 group-hover:translate-x-0.5 shrink-0" />
          </div>
        </a>
      </li>
    );
  };

  const lineColor = anyCanaryBreached
    ? "var(--accent-crimson)"
    : "var(--accent-prod-line)";

  return (
    <section
      aria-labelledby="speedrun-ladder-heading"
      data-ladder-track={track}
      className="space-y-1"
    >
      {/* Clean column headers aligned flush with specimen ledger rows */}
      <div className="hidden sm:grid sm:grid-cols-[minmax(0,1fr)_144px_148px] lg:grid-cols-[minmax(0,1fr)_176px_200px] items-baseline gap-x-4 px-3.5 pb-1.5 leading-4 text-xs font-medium text-ink-muted">
        <h2 id="speedrun-ladder-heading" className="font-medium pl-[22px]">
          Curve
        </h2>
        <span
          className="justify-self-stretch flex items-baseline gap-2.5"
          title={`Top bar and log2 column: online work with standard reusable per-curve precomputation (rounded down). Darker lower bar: cold-start work without precomputation. Shared /${SHARED_LOG2_SCALE_MAX} log2 scale (ticks every 16 bits; major marks at 2^64 and 2^128; >= 2^${SHARED_LOG2_SCALE_MAX} fills the bar).`}
        >
          <span className="relative flex-1 min-w-0 flex items-baseline">
            <span className="metric-dotted">
              {isPairingTrack ? "Expected work" : "Expected ops"}
            </span>
          </span>
          <span
            aria-hidden="true"
            className="hidden lg:inline text-[11px] font-mono text-ink-muted tabular w-[48px] text-right shrink-0 whitespace-nowrap"
          >
            log<Sub>2</Sub>
          </span>
        </span>
        <span
          className="metric-dotted text-right justify-self-end pr-6"
          title="Fastest verified wall-clock break since 00:00 UTC (online phase; reusable per-curve precomputation permitted)."
        >
          Fastest online
        </span>
      </div>
      <div className="sm:hidden flex items-baseline justify-between px-3 pb-1 text-xs font-medium text-ink-muted">
        <h2 id="speedrun-ladder-heading-mobile" className="font-medium">
          Curve
        </h2>
        <span>{isPairingTrack ? "Expected work" : "Expected ops"}</span>
      </div>

      {/* Above Production Use Line: open-paper mineral washes separated by crisp 2px cotton-rag seams */}
      <ul className="space-y-[2px]">
        {aboveLine.map((curve, idx) =>
          renderRow(curve, idx, idx === aboveLine.length - 1)
        )}
      </ul>

      {/* Production Use Line: Concept 5 Tapered Gallery Wire with silent overhanging finch */}
      <div
        role="separator"
        aria-label={
          isPairingTrack
            ? "Production use line: pairing curves below secure live Ethereum, Zcash, Filecoin, and drand consensus; first verified signature triggers a global breach alert"
            : "Production use line: curves below protect live internet infrastructure; first verified signature triggers a global breach alert"
        }
        data-testid="production-use-line"
        className="relative z-10 pointer-events-none pt-4 pb-3.5 sm:pt-5 sm:pb-4"
      >
        <div data-testid="production-line-canary" className="w-full">
          <WatchfulCanary
            breached={anyCanaryBreached}
            lineColor={lineColor}
          />
        </div>
        {anyCanaryBreached && (
          <p className="pt-1.5 text-center text-xs font-medium text-crimson leading-snug">
            {anyProductionBreached && anySpecialBreached
              ? "A production curve and a famous public key have verified breaks."
              : anySpecialBreached
                ? "A famous public key has a verified break."
                : "A production curve below has a verified break."}
          </p>
        )}
      </div>

      {/* Below Production Use Line: guarded load-bearing curves */}
      <ul className="space-y-[2px]">{belowLine.map((curve, idx) => renderRow(curve, idx))}</ul>
    </section>
  );
}
