import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link, useSearchParams } from "react-router";
import { ArrowLeft, ArrowRight, ChevronDown, ChevronLeft, ChevronRight, RefreshCw } from "@/components/icons";
import { ComplexityMeter } from "@/components/ComplexityMeter";
import { CurveGlyph } from "@/components/CurveGlyph";
import { ProductionUseLineRule } from "@/components/ProductionUseLineRule";
import { isStagingEnvironment } from "@/components/StagingBanner";
import { Pow2, renderVaultKeyName, Sup } from "@/components/MathText";
import { Button } from "@/components/ui/button";
import {
  fetchHallOfFame,
  type BreachedCanaryAlert,
  type BreachedSpecialKeyAlert,
  type HallOfFameCurveRecord,
  type HallOfFameResponse,
  type HallOfFameSpecialKeyRecord,
  type LeaderboardEntry,
} from "@/lib/api";
import {
  cn,
  formatCompactDurationMs,
  formatDurationMs,
  formatExactDurationMs,
  formatReadableUtcDate,
} from "@/lib/format";
import {
  isHallOfFameExcludedCurve,
  selectHallOfFameHighlights,
} from "@/lib/hallOfFameHighlights";
import {
  CURVE_PRESENTATION,
  getCurvePresentation,
  SHARED_LOG2_SCALE_MAX,
  sortCurvesByOnlineLadder,
} from "@/lib/humanCopy";
import {
  getActiveAuxiliaryCurves,
  getActivePairingLadderCurves,
  getActivePrimeLadderCurves,
  getCurveMeta,
  isBelowProductionLine,
  todayUtcDate,
  type AnyCurveId,
  type CurveId,
  type CurveMetadata,
} from "@worker/curves";
import { getActiveSpecialKeys } from "@worker/specialKeys";

type HallOfFameTab = "prime" | "pairing" | "auxiliary" | "vault";

interface HallOfFamePageProps {
  onBreachedCanaries?: (breaches: BreachedCanaryAlert[]) => void;
  onBreachedSpecialKeys?: (breaches: BreachedSpecialKeyAlert[]) => void;
}

function shortColumnName(curveId: AnyCurveId): string {
  if (curveId === "ed25519") return "Ed25519";
  if (curveId === "ed448") return "Ed448";
  if (curveId === "fourq") return "FourQ";
  if (curveId === "brainpoolp256r1") return "BP256r1";
  return getCurvePresentation(curveId).curveName;
}

/** Order-of-magnitude decimal exponent for 2^log2Work (e.g. 2^56 -> 10^17, 2^128 -> 10^39). */
function decimalOrderExp(log2Work: number): number {
  return Math.round(log2Work * Math.LOG10E * Math.LN2);
}

/**
 * Logarithmic width % (10%..96%) encoding elapsed duration from ~500ms to ~7 days
 * so 854ms vs. 29h 03m 01s reads immediately as a scale jump.
 */
function logTimeBarPct(solveMs: number): number {
  const clamped = Math.max(500, Math.min(solveMs, 7 * 86_400_000));
  const minLog = Math.log10(500);
  const maxLog = Math.log10(7 * 86_400_000);
  const norm = (Math.log10(clamped) - minLog) / (maxLog - minLog);
  return Math.round(10 + norm * 86);
}

/**
 * Logarithmic pixel depth for the fading "stacked archive pages" tail beneath columns
 * whose full ledger extends past the top-5 Hall of Fame preview.
 */
function skirtHeightPx(remaining: number): number {
  if (remaining <= 0) return 0;
  return Math.round(16 + Math.log10(remaining + 1) * 30);
}

function parseTab(param: string | null): HallOfFameTab {
  const v = param?.toLowerCase();
  if (v === "pairing") return "pairing";
  if (v === "auxiliary" || v === "aux") return "auxiliary";
  if (v === "vault" || v === "special") return "vault";
  return "prime";
}

export function HallOfFamePage({
  onBreachedCanaries,
  onBreachedSpecialKeys,
}: HallOfFamePageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab: HallOfFameTab = parseTab(searchParams.get("track"));

  const [data, setData] = useState<HallOfFameResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedMobile, setExpandedMobile] = useState<Record<string, boolean>>({});
  const [unbrokenExpanded, setUnbrokenExpanded] = useState<boolean>(false);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchHallOfFame(signal);
        if (signal?.aborted) return;
        setData(res);
        onBreachedCanaries?.(res.breachedCanaries ?? []);
        onBreachedSpecialKeys?.(res.breachedSpecialKeys ?? []);
      } catch (err) {
        if (signal?.aborted) return;
        setError(err instanceof Error ? err.message : "Failed to load Hall of Fame");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [onBreachedCanaries, onBreachedSpecialKeys]
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  function selectTab(next: HallOfFameTab) {
    setUnbrokenExpanded(false);
    const nextParams = new URLSearchParams(searchParams);
    if (next === "prime") {
      nextParams.delete("track");
    } else {
      nextParams.set("track", next);
    }
    setSearchParams(nextParams, { replace: true });
  }

  const today = data?.utcDate ?? todayUtcDate();
  const includeScheduled = isStagingEnvironment();
  const activePrimeLadder = getActivePrimeLadderCurves(today, includeScheduled);
  const activePairingLadder = getActivePairingLadderCurves(today, includeScheduled);
  const activeAuxiliary = getActiveAuxiliaryCurves(today, includeScheduled);
  const activeSpecialKeys = getActiveSpecialKeys(today, includeScheduled);

  const byId = new Map<CurveId, HallOfFameCurveRecord>(
    (data?.curveRecords ?? []).map((r) => [r.curveId, r])
  );
  const keepInHallOfFame = (meta: CurveMetadata) =>
    !isHallOfFameExcludedCurve(meta.id, byId.get(meta.id)?.fastestRecord?.solveMs);
  const hofPrimeLadder = activePrimeLadder.filter(keepInHallOfFame);
  const hofPairingLadder = activePairingLadder.filter(keepInHallOfFame);
  const hofAuxiliary = activeAuxiliary.filter(keepInHallOfFame);

  const statheadHighlights = useMemo(
    () => (data ? selectHallOfFameHighlights(data) : []),
    [data]
  );

  const specialRecords: HallOfFameSpecialKeyRecord[] =
    data?.specialKeyRecords && data.specialKeyRecords.length > 0
      ? data.specialKeyRecords
      : activeSpecialKeys.map((spec) => ({
          slug: spec.slug,
          name: spec.name,
          curveId: spec.curveId,
          year: spec.year,
          keyNature: spec.keyNature,
          ...(spec.nonNumsTrapdoor ? { nonNumsTrapdoor: true } : {}),
          shortContext: spec.shortContext,
          totalSolves: 0,
          pendingValidationCount: 0,
          firstBreak: null,
          topRecords: [],
        }));

  const tabCurves: readonly CurveMetadata[] = sortCurvesByOnlineLadder(
    activeTab === "pairing"
      ? hofPairingLadder
      : activeTab === "auxiliary"
        ? hofAuxiliary
        : hofPrimeLadder
  );

  const columns = tabCurves.map((meta) => {
    const rec = byId.get(meta.id);
    const records: LeaderboardEntry[] =
      rec?.topRecords && rec.topRecords.length > 0
        ? rec.topRecords
        : rec?.fastestRecord
          ? [rec.fastestRecord]
          : [];
    const totalSolves = rec?.totalSolves ?? records.length;
    const remaining = Math.max(0, totalSolves - records.length);
    return {
      curveId: meta.id,
      meta,
      pres: CURVE_PRESENTATION[meta.id],
      isProduction: isBelowProductionLine(meta.id),
      records,
      totalSolves,
      pendingValidationCount: rec?.pendingValidationCount ?? 0,
      remaining,
    };
  });

  const aboveColumns = columns.filter((c) => !c.isProduction);
  const prodColumns = columns.filter((c) => c.isProduction);
  const solvedColumns = columns.filter((c) => c.totalSolves > 0);

  // Collapsed rightward fold: show every solved/pending curve plus one next unbroken frontier curve,
  // folding the remaining unbroken tail rightward into an expandable stacked-pages skirt.
  let lastActiveColIdx = -1;
  for (let i = 0; i < columns.length; i++) {
    if (columns[i].totalSolves > 0 || columns[i].pendingValidationCount > 0) {
      lastActiveColIdx = i;
    }
  }
  const collapsedVisibleCount =
    lastActiveColIdx >= 0
      ? Math.min(columns.length, lastActiveColIdx + 2)
      : Math.min(columns.length, 2);
  const hiddenUnbrokenColumns = columns.slice(collapsedVisibleCount);
  const canFoldUnbroken = hiddenUnbrokenColumns.length > 0;
  const visibleColumns =
    canFoldUnbroken && !unbrokenExpanded ? columns.slice(0, collapsedVisibleCount) : columns;
  const visibleAboveColumns = visibleColumns.filter((c) => !c.isProduction);
  const visibleProdColumns = visibleColumns.filter((c) => c.isProduction);
  const firstHiddenUnbroken = hiddenUnbrokenColumns[0] ?? null;
  const lastHiddenUnbroken = hiddenUnbrokenColumns[hiddenUnbrokenColumns.length - 1] ?? null;
  const hiddenProdCount = hiddenUnbrokenColumns.filter((c) => c.isProduction).length;
  const rightwardSkirtPx = Math.min(72, 24 + hiddenUnbrokenColumns.length * 4);
  const rightwardMaskGrad =
    "linear-gradient(to right, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.52) 52%, rgba(0,0,0,0) 100%)";

  const allMobileExpanded =
    solvedColumns.length > 0 && solvedColumns.every((c) => Boolean(expandedMobile[c.curveId]));
  const anyProdBreached = prodColumns.some((c) => c.totalSolves > 0);
  const trackTotalSolves = columns.reduce((sum, c) => sum + c.totalSolves, 0);
  const trackSolvedCurves = solvedColumns.length;

  const prodSpecialRecords = specialRecords.filter((s) => !s.nonNumsTrapdoor);
  const vaultProdBrokenCount = prodSpecialRecords.filter((s) => s.totalSolves > 0).length;
  const vaultDemoSolvedCount = specialRecords.filter(
    (s) => Boolean(s.nonNumsTrapdoor) && s.totalSolves > 0
  ).length;
  const vaultTotalSolves = prodSpecialRecords.reduce((sum, s) => sum + s.totalSolves, 0);
  const vaultPendingCount = specialRecords.reduce((sum, s) => sum + s.pendingValidationCount, 0);

  const isAuxTab = activeTab === "auxiliary";
  const isVaultTab = activeTab === "vault";
  const hasMixedAuxTracks =
    isAuxTab &&
    hofAuxiliary.some((c) => c.track === "prime") &&
    hofAuxiliary.some((c) => c.track === "pairing");

  function toggleMobileCurve(curveId: CurveId) {
    setExpandedMobile((prev) => ({ ...prev, [curveId]: !prev[curveId] }));
  }

  function toggleAllMobileCurves() {
    if (allMobileExpanded) {
      setExpandedMobile({});
      return;
    }
    const next: Record<string, boolean> = {};
    for (const c of solvedColumns) next[c.curveId] = true;
    setExpandedMobile(next);
  }

  const prodWireStyle: CSSProperties = {
    background: `linear-gradient(180deg, transparent 0%, ${
      anyProdBreached ? "var(--accent-crimson)" : "var(--accent-prod-line)"
    } 10%, ${
      anyProdBreached ? "var(--accent-crimson)" : "var(--accent-prod-line)"
    } 72%, transparent 100%)`,
  };

  function renderDesktopColumn(col: (typeof columns)[number]) {
    const isSolvedCurve = col.totalSolves > 0;
    const decExp = decimalOrderExp(col.pres.log2Work);
    const hPx = skirtHeightPx(col.remaining);
    const maskGrad =
      "linear-gradient(to bottom, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.52) 52%, rgba(0,0,0,0) 100%)";
    const headerWashStyle = {
      "--row-wash": isSolvedCurve
        ? `linear-gradient(180deg, color-mix(in srgb, ${col.pres.accent} 22%, var(--bg-paper-lift)) 0%, color-mix(in srgb, ${col.pres.accent} 18%, var(--bg-paper-lift)) 100%)`
        : `linear-gradient(180deg, color-mix(in srgb, ${col.pres.accent} 6%, var(--bg-paper-lift)) 0%, color-mix(in srgb, ${col.pres.accent} 4%, var(--bg-paper-lift)) 100%)`,
      "--row-wash-hover": isSolvedCurve
        ? `color-mix(in srgb, ${col.pres.accent} 28%, var(--bg-paper-lift))`
        : `color-mix(in srgb, ${col.pres.accent} 12%, var(--bg-paper-lift))`,
    } as CSSProperties;

    return (
      <div
        key={col.curveId}
        data-hof-curve={col.curveId}
        data-hof-solved={isSolvedCurve ? "true" : "false"}
        className="w-[140px] shrink-0 min-w-0 flex flex-col"
      >
        {/* Open-paper mineral column header: zero top accent bar or spreadsheet box chrome */}
        <Link
          to={`/curve/${col.curveId}`}
          style={headerWashStyle}
          className="ledger-specimen-row group block px-1.5 py-2.5"
        >
          <div
            className={cn(
              "flex items-center justify-between gap-1 text-[11px] leading-tight tracking-[-0.02em] whitespace-nowrap transition-colors",
              isSolvedCurve
                ? "font-semibold text-ink group-hover:text-oxblood"
                : "font-medium text-ink-secondary group-hover:text-oxblood"
            )}
          >
            <span className="inline-flex items-center gap-1 min-w-0">
              <CurveGlyph curveId={col.curveId} color={col.pres.accent} size={10} />
              <span className="truncate">{shortColumnName(col.curveId)}</span>
            </span>
            {hasMixedAuxTracks && (
              <span className="text-[11px] font-normal text-ink-muted shrink-0">
                {col.meta.track === "pairing" ? "Pairing" : "Prime"}
              </span>
            )}
          </div>

          <div className="mt-1.5 flex items-baseline justify-between gap-1 tabular">
            <span
              style={{ color: col.pres.accent }}
              className="text-[11px] font-semibold leading-none"
            >
              <Pow2 exp={col.pres.log2Work} />
            </span>
            <span
              className={cn(
                "text-[11px] leading-none tracking-[-0.02em] whitespace-nowrap",
                isSolvedCurve ? "text-ink-secondary" : "text-ink-muted"
              )}
              title={`~10^${decExp} online operations`}
            >
              ~10<Sup>{decExp}</Sup> ops
            </span>
          </div>

          {/* Dual-layer /192 vernier micro-bar (top = precomp, bottom darker = cold-start) */}
          <ComplexityMeter
            variant="compact"
            onlineLog2={col.pres.log2Work}
            noPrecompLog2={col.pres.noPrecompLog2}
            accent={col.pres.accent}
            muted={!isSolvedCurve}
            tooltip={`Online w/ precomp: 2^${col.pres.log2Work} · Cold-start: 2^${col.pres.noPrecompLog2}`}
          />
        </Link>

        {/* Floating vibrant specimen tiles ONLY where verified breaks exist */}
        {isSolvedCurve ? (
          <div className="mt-[2px] flex flex-col gap-[2px]">
            {col.records.map((entry, rowIdx) => {
              const mixPct = rowIdx === 0 ? 28 : Math.max(14, 23 - rowIdx * 2);
              const hoverMixPct = Math.min(36, mixPct + 6);
              const barPct = logTimeBarPct(entry.solveMs);
              const tileStyle = {
                "--row-wash": `linear-gradient(180deg, color-mix(in srgb, ${col.pres.accent} ${mixPct}%, var(--bg-paper-lift)) 0%, color-mix(in srgb, ${col.pres.accent} ${Math.max(10, mixPct - 4)}%, var(--bg-paper-lift)) 100%)`,
                "--row-wash-hover": `color-mix(in srgb, ${col.pres.accent} ${hoverMixPct}%, var(--bg-paper-lift))`,
              } as CSSProperties;

              return (
                <div
                  key={entry.id}
                  data-hof-cell-solved="true"
                  style={tileStyle}
                  className="ledger-specimen-row relative overflow-hidden px-1.5 pt-2 pb-2.5 transition-colors"
                >
                  <Link
                    to={`/proof/${entry.id}`}
                    title={`#${rowIdx + 1} · Proof #${entry.id} · ${entry.handle} · Elapsed ${formatDurationMs(entry.solveMs)} · ${formatReadableUtcDate(entry.utcDate)} UTC${entry.computeMs !== null ? ` · self-reported compute ${formatExactDurationMs(entry.computeMs)}` : ""}`}
                    className={cn(
                      "block text-ink hover:text-oxblood transition-colors tabular tracking-[-0.02em] whitespace-nowrap leading-tight truncate",
                      rowIdx === 0 ? "text-xs font-semibold" : "text-[11px] font-medium"
                    )}
                  >
                    {formatCompactDurationMs(entry.solveMs)}
                  </Link>

                  <Link
                    to={`/solver/${encodeURIComponent(entry.handle)}`}
                    title={`View ${entry.handle}'s verified proof history (${formatReadableUtcDate(entry.utcDate)} UTC)`}
                    className="mt-0.5 block text-[11px] text-ink-body hover:text-oxblood hover:underline underline-offset-2 decoration-ink/30 truncate transition-colors"
                  >
                    {entry.handle}
                  </Link>

                  {/* Subtle log-time duration rule at base of tile */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-1.5 bottom-1 h-[2px] rounded-[1px]"
                    style={{
                      width: `calc((100% - 12px) * ${barPct / 100})`,
                      backgroundColor: col.pres.accent,
                      opacity: rowIdx === 0 ? 0.78 : 0.45,
                    }}
                  />
                </div>
              );
            })}

            {/* Stacked archive pages depth skirt spilling onto open rag paper */}
            {col.remaining > 0 && (
              <Link
                to={`/curve/${col.curveId}`}
                data-hof-skirt-curve={col.curveId}
                data-hof-remaining={col.remaining}
                title={`${col.totalSolves.toLocaleString("en-US")} verified breaks total (${col.remaining.toLocaleString("en-US")} more beyond top 5); click to inspect full ledger`}
                className="group block focus-visible:outline-2 focus-visible:outline-oxblood"
              >
                <div
                  className="px-2 pt-1.5 pb-1 text-[11px] font-semibold tabular transition-colors group-hover:text-oxblood"
                  style={{
                    color: col.pres.accent,
                    backgroundColor: `color-mix(in srgb, ${col.pres.accent} 13%, var(--bg-paper))`,
                  }}
                >
                  +{col.remaining.toLocaleString("en-US")}
                </div>
                <div
                  aria-hidden="true"
                  style={{
                    height: `${hPx}px`,
                    backgroundImage: `repeating-linear-gradient(to bottom, color-mix(in srgb, ${col.pres.accent} 30%, var(--bg-paper)) 0px, color-mix(in srgb, ${col.pres.accent} 30%, var(--bg-paper)) 2px, transparent 2px, transparent 5px)`,
                    WebkitMaskImage: maskGrad,
                    maskImage: maskGrad,
                  }}
                />
              </Link>
            )}
          </div>
        ) : col.pendingValidationCount > 0 ? (
          <div className="px-2 pt-2.5 text-[11px] font-editorial italic text-ochre">
            Pending validation
          </div>
        ) : (
          <div className="px-2 pt-2.5 text-[11px] font-editorial italic text-ink-faint">
            Unbroken
          </div>
        )}
      </div>
    );
  }

  return (
    <main className="w-full flex-1 pt-7 space-y-6">
      {/* Editorial masthead & track rail locked to 920px matching TelemetryHeader & Footer */}
      <div className="mx-auto w-full max-w-[920px] px-5 sm:px-8 space-y-6">
        <section className="relative space-y-1.5">
          <Link
            to={
              activeTab === "pairing"
                ? "/pairings"
                : activeTab === "vault"
                  ? "/vault"
                  : "/"
            }
            className="inline-flex items-center gap-1.5 py-1.5 text-xs text-ink-secondary hover:text-oxblood transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>
              {activeTab === "vault"
                ? "Back to The Vault"
                : activeTab === "pairing"
                  ? "Back to pairing ladder"
                  : "Back to leaderboard"}
            </span>
          </Link>

          <h1 className="font-editorial text-[28px] sm:text-[34px] font-medium tracking-[-0.02em] leading-[1.08] text-ink">
            Hall of Fame
          </h1>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-ink-muted">
            <span>
              {isVaultTab
                ? "Verified breaks across famous real-world public keys"
                : "Top 5 fastest verified breaks per curve"}
            </span>
            {data && (
              <>
                <span className="hidden sm:inline text-ink-faint">·</span>
                {isVaultTab ? (
                  <span className="tabular">
                    {vaultProdBrokenCount > 0 ? (
                      <>
                        <span className="font-medium text-crimson">
                          {vaultTotalSolves.toLocaleString("en-US")}
                        </span>{" "}
                        verified {vaultTotalSolves === 1 ? "break" : "breaks"} across{" "}
                        <span className="font-medium text-crimson">
                          {vaultProdBrokenCount} of {prodSpecialRecords.length}
                        </span>{" "}
                        production Vault keys
                      </>
                    ) : vaultPendingCount > 0 ? (
                      <span className="font-medium text-ochre">
                        {vaultPendingCount} pending offline validation across {prodSpecialRecords.length} production Vault keys
                      </span>
                    ) : (
                      <>
                        <span className="font-medium text-ink">
                          0 of {prodSpecialRecords.length}
                        </span>{" "}
                        production Vault keys broken
                        {vaultDemoSolvedCount > 0
                          ? ` · ${vaultDemoSolvedCount} non-NUMS demo solved`
                          : ""}
                      </>
                    )}
                  </span>
                ) : (
                  <span className="tabular">
                    <span className="font-medium text-ink">
                      {trackTotalSolves.toLocaleString("en-US")}
                    </span>{" "}
                    verified {trackTotalSolves === 1 ? "break" : "breaks"} across{" "}
                    <span className="font-medium text-ink">
                      {trackSolvedCurves} of {columns.length}
                    </span>{" "}
                    {activeTab === "pairing"
                      ? "pairing curves"
                      : activeTab === "auxiliary"
                        ? columns.length === 1
                          ? "auxiliary curve"
                          : "auxiliary curves"
                        : "prime curves"}
                  </span>
                )}
              </>
            )}
          </div>
        </section>

        {/* Archival Stathead Highlights (4 max: historic breakthroughs & leading solvers) */}
        {statheadHighlights.length > 0 && (
          <section
            aria-label="Hall of Fame highlights"
            data-testid="hof-stathead-highlights"
            className="border-t border-t-ink/24 border-b border-b-ink/12 py-[2px]"
          >
            <div
              className={cn(
                "grid grid-cols-2 gap-[2px]",
                statheadHighlights.length === 3
                  ? "lg:grid-cols-3"
                  : statheadHighlights.length >= 4
                    ? "lg:grid-cols-4"
                    : "lg:grid-cols-2"
              )}
            >
              {statheadHighlights.map((item) => {
                const washStyle =
                  item.kind === "breakthrough"
                    ? ({
                        "--row-wash": `linear-gradient(180deg, color-mix(in srgb, ${item.accent} ${item.isBreach ? 18 : 13}%, var(--bg-paper-lift)) 0%, color-mix(in srgb, ${item.accent} ${item.isBreach ? 8 : 5}%, var(--bg-paper-lift)) 100%)`,
                        "--row-wash-hover": `color-mix(in srgb, ${item.accent} ${item.isBreach ? 24 : 18}%, var(--bg-paper-lift))`,
                      } as CSSProperties)
                    : ({
                        "--row-wash":
                          "linear-gradient(180deg, var(--bg-paper-lift) 0%, color-mix(in srgb, var(--bg-linen) 42%, var(--bg-paper-lift)) 100%)",
                        "--row-wash-hover":
                          "color-mix(in srgb, var(--bg-linen) 75%, var(--bg-paper-lift))",
                      } as CSSProperties);

                return (
                  <Link
                    key={item.key}
                    to={item.to}
                    title={item.title}
                    data-hof-highlight={item.key}
                    style={washStyle}
                    className="ledger-specimen-row group flex flex-col justify-between gap-2 px-3.5 py-3 min-w-0"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            "text-[11px] font-medium truncate",
                            item.kind === "breakthrough" && item.isBreach
                              ? "text-crimson"
                              : "text-ink-muted"
                          )}
                        >
                          {item.kicker}
                        </span>
                        <ArrowRight
                          aria-hidden="true"
                          className="h-3 w-3 text-ink-muted opacity-70 group-hover:opacity-100 group-hover:text-oxblood group-hover:translate-x-0.5 transition-[color,transform,opacity] duration-150 shrink-0"
                        />
                      </div>

                      <div className="font-editorial text-base font-medium tracking-[-0.015em] leading-[1.2] text-ink group-hover:text-oxblood transition-colors flex items-center gap-1.5 min-w-0">
                        {item.kind === "breakthrough" && (
                          <CurveGlyph
                            curveId={item.curveId}
                            color={item.accent}
                            size={13}
                          />
                        )}
                        <span className="truncate">
                          {item.kind === "breakthrough" ? item.curveLabel : item.handle}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-baseline gap-1.5 tabular min-w-0">
                        <span
                          style={
                            item.kind === "breakthrough"
                              ? { color: item.accent }
                              : undefined
                          }
                          className={cn(
                            "text-sm font-semibold leading-tight whitespace-nowrap",
                            item.kind === "player" && "text-oxblood"
                          )}
                        >
                          {item.metricText}
                        </span>
                        {item.kind === "breakthrough" && (
                          <span className="text-xs text-ink-muted whitespace-nowrap truncate">
                            · <Pow2 exp={item.log2Work} />{" "}
                            {item.workUnit}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-ink-secondary truncate tabular">
                        {item.footnote}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Track & Challenge Switcher: full parity across Prime, Pairing, Auxiliary, and The Vault */}
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2.5 sm:gap-3">
          <div
            role="tablist"
            aria-label="Hall of Fame category"
            className="flex flex-nowrap items-center gap-x-4 sm:gap-x-5 overflow-x-auto max-w-full border-b border-ink/12 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <button
              type="button"
              role="tab"
              data-testid="hof-tab-prime"
              aria-selected={activeTab === "prime"}
              onClick={() => selectTab("prime")}
              className={cn(
                "inline-flex items-baseline gap-1.5 pb-2 -mb-px text-sm border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0",
                activeTab === "prime"
                  ? "border-oxblood text-ink font-semibold"
                  : "border-transparent text-ink-secondary hover:text-ink"
              )}
            >
              <span>Prime curves</span>
              <span className="text-xs text-ink-muted tabular">({hofPrimeLadder.length})</span>
            </button>

            <button
              type="button"
              role="tab"
              data-testid="hof-tab-pairing"
              aria-selected={activeTab === "pairing"}
              onClick={() => selectTab("pairing")}
              className={cn(
                "inline-flex items-baseline gap-1.5 pb-2 -mb-px text-sm border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0",
                activeTab === "pairing"
                  ? "border-oxblood text-ink font-semibold"
                  : "border-transparent text-ink-secondary hover:text-ink"
              )}
            >
              <span>Pairing-friendly</span>
              <span className="text-xs text-ink-muted tabular">({hofPairingLadder.length})</span>
            </button>

            {hofAuxiliary.length > 0 && (
              <button
                type="button"
                role="tab"
                data-testid="hof-tab-auxiliary"
                aria-selected={activeTab === "auxiliary"}
                onClick={() => selectTab("auxiliary")}
                className={cn(
                  "inline-flex items-baseline gap-1.5 pb-2 -mb-px text-sm border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0",
                  activeTab === "auxiliary"
                    ? "border-oxblood text-ink font-semibold"
                    : "border-transparent text-ink-secondary hover:text-ink"
                )}
              >
                <span>Auxiliary</span>
                <span className="text-xs text-ink-muted tabular">({hofAuxiliary.length})</span>
              </button>
            )}

            <button
              type="button"
              role="tab"
              data-testid="hof-tab-vault"
              aria-selected={activeTab === "vault"}
              onClick={() => selectTab("vault")}
              className={cn(
                "inline-flex items-baseline gap-1.5 pb-2 -mb-px text-sm border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0",
                activeTab === "vault"
                  ? "border-oxblood text-ink font-semibold"
                  : "border-transparent text-ink-secondary hover:text-ink"
              )}
            >
              <span>The Vault</span>
              <span className="text-xs text-ink-muted tabular">({activeSpecialKeys.length})</span>
            </button>
          </div>

          {!isVaultTab && solvedColumns.length > 0 && (
            <button
              type="button"
              onClick={toggleAllMobileCurves}
              className="sm:hidden self-start text-xs text-oxblood hover:underline underline-offset-2 cursor-pointer whitespace-nowrap"
            >
              {allMobileExpanded ? "Collapse top 5" : "Expand all top 5"}
            </button>
          )}
        </div>

        {error && (
          <div className="border-y border-crimson/30 py-3.5 flex items-center justify-between gap-3 text-sm text-crimson">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => void load()}>
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </Button>
          </div>
        )}
      </div>

      {loading && !data ? (
        <div className="mx-auto w-full max-w-[920px] px-5 sm:px-8">
          <div className="flex flex-wrap gap-[3px]">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="w-[140px] h-56 bg-linen/30 animate-pulse" />
            ))}
          </div>
        </div>
      ) : data && isVaultTab ? (
        /* The Vault: Famous Public Keys / Special Challenges Hall of Fame (920px ledger rail) */
        <section
          aria-label="Famous public keys Hall of Fame"
          data-testid="hof-vault-section"
          className="mx-auto w-full max-w-[920px] px-5 sm:px-8 space-y-4"
        >
          <p className="text-xs text-ink-secondary max-w-[66ch]">
            Historical and production elliptic curve keys tracked as permanent special challenges.
            Valid signatures enter offline validation before publishing or flipping the global canary.
          </p>

          <div className="space-y-1">
            <div className="hidden sm:grid sm:grid-cols-[minmax(0,1fr)_188px_220px] items-baseline gap-x-4 px-3.5 pb-1.5 text-xs font-medium text-ink-muted">
              <span className="pl-[22px]">Famous public key</span>
              <span>Curve &amp; work</span>
              <span className="text-right pr-6">Hall of Fame status</span>
            </div>

            <ul className="space-y-[2px]" data-testid="hof-vault-list">
              {specialRecords.map((item) => {
                const pres = getCurvePresentation(item.curveId);
                const meta = getCurveMeta(item.curveId);
                const decExp = decimalOrderExp(pres.noPrecompLog2);
                const scalePct = Math.min(
                  100,
                  Math.max(8, Math.round((pres.noPrecompLog2 / SHARED_LOG2_SCALE_MAX) * 100))
                );
                const isTrapdoorDemo = Boolean(item.nonNumsTrapdoor);
                const isBreached = item.totalSolves > 0 && item.firstBreak !== null;
                const firstDate = item.firstBreak
                  ? new Date(item.firstBreak.verifiedAtMs).toISOString().slice(0, 10)
                  : null;
                const solvedAccentVar = isTrapdoorDemo
                  ? "var(--accent-ochre)"
                  : "var(--accent-crimson)";
                const washStyle = {
                  "--row-wash": isBreached
                    ? `linear-gradient(90deg, color-mix(in srgb, ${solvedAccentVar} 18%, var(--bg-paper-lift)) 0%, color-mix(in srgb, ${solvedAccentVar} 7%, var(--bg-paper-lift)) 100%)`
                    : pres.rowWash,
                  "--row-wash-hover": isBreached
                    ? `color-mix(in srgb, ${solvedAccentVar} 22%, var(--bg-paper-lift))`
                    : pres.rowWashHover,
                } as CSSProperties;

                return (
                  <li key={item.slug} data-hof-special={item.slug}>
                    <Link
                      to={`/vault/${item.slug}`}
                      style={washStyle}
                      className="ledger-specimen-row group block sm:grid sm:grid-cols-[minmax(0,1fr)_188px_220px] sm:items-center gap-x-4 py-2.5 px-3 sm:px-3.5 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2 min-w-0">
                          <CurveGlyph curveId={item.curveId} color={pres.accent} size={13} />
                          <span className="text-sm font-semibold tracking-[-0.015em] text-ink group-hover:text-oxblood transition-colors truncate">
                            {renderVaultKeyName(item.name)}
                          </span>
                          <span className="text-[11px] text-ink-muted tabular shrink-0">
                            {item.year}
                          </span>
                        </div>
                        <p className="mt-0.5 pl-[21px] text-xs text-ink-secondary sm:truncate">
                          {item.shortContext}
                        </p>
                      </div>

                      <div className="mt-1.5 pl-[21px] sm:mt-0 sm:pl-0 flex items-center gap-2.5 tabular">
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-baseline justify-between gap-2 text-xs">
                            <span
                              style={{ color: pres.accent }}
                              className="font-semibold whitespace-nowrap"
                            >
                              {shortColumnName(item.curveId)}
                            </span>
                            <span className="text-ink-muted whitespace-nowrap">
                              <Pow2 exp={pres.noPrecompLog2} />{" "}
                              <span className="text-[11px] text-ink-muted">
                                (~10<Sup>{decExp}</Sup>)
                              </span>
                            </span>
                          </div>
                          <div
                            aria-hidden="true"
                            className="relative h-[3px] w-full rounded-[1px] bg-ink/10"
                          >
                            <div
                              className="h-full rounded-[1px]"
                              style={{
                                width: `${scalePct}%`,
                                backgroundColor: pres.accent,
                                opacity: isBreached ? 0.95 : 0.55,
                              }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="mt-1.5 pl-[21px] sm:mt-0 sm:pl-0 flex items-center justify-between sm:justify-end gap-2.5 sm:text-right">
                        <div className="min-w-0">
                          {isBreached && item.firstBreak && firstDate ? (
                            <>
                              <div
                                className={
                                  isTrapdoorDemo
                                    ? "text-xs font-semibold text-ochre whitespace-nowrap"
                                    : "text-xs font-semibold text-crimson whitespace-nowrap"
                                }
                              >
                                {isTrapdoorDemo ? "Solved" : "Breached"} · {item.firstBreak.handle}
                              </div>
                              <div className="text-[11px] text-ink-body tabular whitespace-nowrap">
                                {formatReadableUtcDate(firstDate)}
                                {item.totalSolves > 1 ? ` · +${item.totalSolves - 1} more` : ""}
                              </div>
                            </>
                          ) : item.pendingValidationCount > 0 ? (
                            <div className="font-editorial italic text-xs text-ochre whitespace-nowrap">
                              Pending validation
                            </div>
                          ) : (
                            <div
                              className="font-editorial italic text-xs text-ink-muted whitespace-nowrap"
                              title={`Expected work: ${meta.expectedRhoOps}`}
                            >
                              Unbroken
                            </div>
                          )}
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 text-ink-muted/80 group-hover:text-oxblood transition-transform duration-150 group-hover:translate-x-0.5 shrink-0" />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="pt-1 flex justify-end">
            <Link
              to="/vault"
              className="inline-flex items-center gap-1.5 text-xs text-oxblood hover:underline underline-offset-2"
            >
              <span>Inspect public keys &amp; submit in The Vault</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      ) : data ? (
        <div className="space-y-8 sm:space-y-10">
          {isAuxTab && (
            <div className="mx-auto w-full max-w-[920px] px-5 sm:px-8">
              <p className="text-xs text-ink-secondary max-w-[66ch]">
                Historical, specialized, and secondary curves tracked alongside the main Prime and
                Pairing ladders. Every active NUMS auxiliary curve also appears on its track&apos;s{" "}
                <Link to="/history#scaling" className="editorial-link text-oxblood">
                  scaling chart
                </Link>
                .
              </p>
            </div>
          )}

          {/* Gallery locked to the 920px editorial spine with uniform fixed-width (140px) curve columns */}
          <div className="mx-auto w-full max-w-[920px] px-5 sm:px-8">
            {/* Multi-column stalactite shelf (>= sm / 640px) with uniform 140px curve columns and rightward fold */}
            <section
              aria-label="Fastest verified breaks gallery"
              data-testid="hof-desktop-gallery"
              className="hidden sm:block space-y-3"
            >
            {canFoldUnbroken && unbrokenExpanded && (
              <div className="flex justify-end">
                <button
                  type="button"
                  data-testid="hof-collapse-unbroken"
                  onClick={() => setUnbrokenExpanded(false)}
                  className="inline-flex items-center gap-1 text-xs text-ink-secondary hover:text-oxblood transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Fold {hiddenUnbrokenColumns.length} unbroken</span>
                </button>
              </div>
            )}

            {canFoldUnbroken && !unbrokenExpanded && firstHiddenUnbroken ? (
              <div className="flex flex-wrap items-start gap-x-[3px] gap-y-4">
                {visibleAboveColumns.map(renderDesktopColumn)}

                {visibleProdColumns.length > 0 && (
                  <>
                    <div
                      aria-label="Production use line"
                      className="relative flex flex-col items-center self-stretch px-1.5 shrink-0 select-none"
                      title="Production use line: curves to the right protect live infrastructure"
                    >
                      <span aria-hidden="true" style={prodWireStyle} className="w-[1.5px] flex-1" />
                    </div>
                    {visibleProdColumns.map(renderDesktopColumn)}
                  </>
                )}

                {/* Rightward stacked-archive-pages skirt mirroring the downward +N fold */}
                <button
                  type="button"
                  data-testid="hof-expand-unbroken"
                  aria-expanded={false}
                  onClick={() => setUnbrokenExpanded(true)}
                  title={`Expand ${hiddenUnbrokenColumns.length} unbroken ${hiddenUnbrokenColumns.length === 1 ? "curve" : "curves"} (${shortColumnName(firstHiddenUnbroken.curveId)}${lastHiddenUnbroken && lastHiddenUnbroken.curveId !== firstHiddenUnbroken.curveId ? ` to ${shortColumnName(lastHiddenUnbroken.curveId)}` : ""}${hiddenProdCount > 0 ? `, including ${hiddenProdCount} production` : ""})`}
                  className="group flex items-stretch shrink-0 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-oxblood"
                >
                  <div
                    className="flex flex-col justify-between border-l border-ink/12 px-2.5 py-2.5 min-h-[70px] transition-colors"
                    style={{
                      backgroundColor: `color-mix(in srgb, ${firstHiddenUnbroken.pres.accent} 13%, var(--bg-paper))`,
                    }}
                  >
                    <div
                      className="inline-flex items-center gap-0.5 text-xs font-semibold tabular whitespace-nowrap transition-colors group-hover:text-oxblood"
                      style={{ color: firstHiddenUnbroken.pres.accent }}
                    >
                      <span>+{hiddenUnbrokenColumns.length}</span>
                      <ChevronRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                    </div>
                    <div className="mt-1 space-y-0.5">
                      <div className="font-editorial italic text-[11px] leading-tight text-ink-secondary group-hover:text-oxblood transition-colors whitespace-nowrap">
                        unbroken
                      </div>
                      <div className="text-[11px] leading-tight text-ink-muted whitespace-nowrap">
                        {hiddenProdCount > 0
                          ? `incl. ${hiddenProdCount} prod`
                          : shortColumnName(firstHiddenUnbroken.curveId)}
                      </div>
                    </div>
                  </div>
                  <div
                    aria-hidden="true"
                    className="self-stretch"
                    style={{
                      width: `${rightwardSkirtPx}px`,
                      backgroundImage: `repeating-linear-gradient(to right, color-mix(in srgb, ${firstHiddenUnbroken.pres.accent} 30%, var(--bg-paper)) 0px, color-mix(in srgb, ${firstHiddenUnbroken.pres.accent} 30%, var(--bg-paper)) 2px, transparent 2px, transparent 5px)`,
                      WebkitMaskImage: rightwardMaskGrad,
                      maskImage: rightwardMaskGrad,
                    }}
                  />
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {aboveColumns.length > 0 && (
                  <div className="flex flex-wrap items-start gap-x-[3px] gap-y-4">
                    {aboveColumns.map(renderDesktopColumn)}
                  </div>
                )}

                {prodColumns.length > 0 && (
                  <>
                    <ProductionUseLineRule
                      breached={anyProdBreached}
                      title="Production use line: curves below protect live internet infrastructure"
                      className="pt-1"
                    />
                    <div className="flex flex-wrap items-start gap-x-[3px] gap-y-4">
                      {prodColumns.map(renderDesktopColumn)}
                    </div>
                  </>
                )}
              </div>
            )}
          </section>

          {/* Phone (< sm / 640px): Open-paper scannable specimen ledger with clear tap-to-expand Top 5 */}
          <section
            aria-label="Fastest verified breaks list"
            data-testid="hof-mobile-ledger"
            className="sm:hidden space-y-[2px]"
          >
            {[
              { key: "above", items: visibleAboveColumns },
              { key: "prod", items: visibleProdColumns },
            ]
              .filter((g) => g.items.length > 0)
              .map((group) => (
                <div key={group.key} className="space-y-[2px]">
                  {group.key === "prod" && (
                    <ProductionUseLineRule
                      breached={anyProdBreached}
                      className="py-2.5 px-0.5"
                    />
                  )}

                  {group.items.map((col) => {
                    const decExp = decimalOrderExp(col.pres.log2Work);
                    const isSolved = col.totalSolves > 0 && col.records.length > 0;
                    const first = col.records[0];
                    const isExpanded = Boolean(expandedMobile[col.curveId]);

                    if (!isSolved || !first) {
                      const quietWash = {
                        "--row-wash": `linear-gradient(90deg, color-mix(in srgb, ${col.pres.accent} 7%, var(--bg-paper-lift)) 0%, color-mix(in srgb, ${col.pres.accent} 3%, var(--bg-paper-lift)) 100%)`,
                        "--row-wash-hover": `color-mix(in srgb, ${col.pres.accent} 12%, var(--bg-paper-lift))`,
                      } as CSSProperties;

                      return (
                        <Link
                          key={col.curveId}
                          to={`/curve/${col.curveId}`}
                          data-hof-mobile-curve={col.curveId}
                          style={quietWash}
                          className="ledger-specimen-row flex items-baseline justify-between gap-3 px-3 py-2"
                        >
                          <div className="flex items-baseline gap-2 min-w-0">
                            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary">
                              <CurveGlyph curveId={col.curveId} color={col.pres.accent} size={12} />
                              <span className="truncate">{shortColumnName(col.curveId)}</span>
                            </span>
                            <span
                              style={{ color: col.pres.accent }}
                              className="text-[11px] font-medium opacity-80 tabular whitespace-nowrap"
                            >
                              <Pow2 exp={col.pres.log2Work} />
                            </span>
                            <span className="text-[11px] text-ink-muted tabular whitespace-nowrap">
                              ~10<Sup>{decExp}</Sup> ops
                            </span>
                            {hasMixedAuxTracks && (
                              <span className="text-[11px] text-ink-muted shrink-0">
                                · {col.meta.track === "pairing" ? "Pairing" : "Prime"}
                              </span>
                            )}
                          </div>
                          <span
                            className={cn(
                              "font-editorial italic text-xs shrink-0",
                              col.pendingValidationCount > 0 ? "text-ochre" : "text-ink-muted"
                            )}
                          >
                            {col.pendingValidationCount > 0 ? "Pending validation" : "Unbroken"}
                          </span>
                        </Link>
                      );
                    }

                    const firstBarPct = logTimeBarPct(first.solveMs);
                    const solvedWash = {
                      "--row-wash": `linear-gradient(90deg, color-mix(in srgb, ${col.pres.accent} 24%, var(--bg-paper-lift)) 0%, color-mix(in srgb, ${col.pres.accent} 13%, var(--bg-paper-lift)) 65%, color-mix(in srgb, ${col.pres.accent} 7%, var(--bg-paper-lift)) 100%)`,
                      "--row-wash-hover": `color-mix(in srgb, ${col.pres.accent} 28%, var(--bg-paper-lift))`,
                    } as CSSProperties;

                    return (
                      <div
                        key={col.curveId}
                        data-hof-mobile-curve={col.curveId}
                        data-hof-mobile-expanded={isExpanded ? "true" : "false"}
                        className="space-y-[1px]"
                      >
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() => toggleMobileCurve(col.curveId)}
                          style={solvedWash}
                          className="ledger-specimen-row relative w-full text-left px-3 pt-2.5 pb-3 cursor-pointer"
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <div className="flex items-baseline gap-2 min-w-0">
                              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink">
                                <CurveGlyph curveId={col.curveId} color={col.pres.accent} size={13} />
                                <span className="truncate">{shortColumnName(col.curveId)}</span>
                              </span>
                              <span
                                style={{ color: col.pres.accent }}
                                className="text-xs font-semibold tabular whitespace-nowrap"
                              >
                                <Pow2 exp={col.pres.log2Work} />
                              </span>
                              <span className="text-[11px] text-ink-muted tabular whitespace-nowrap">
                                ~10<Sup>{decExp}</Sup> ops
                              </span>
                              {hasMixedAuxTracks && (
                                <span className="text-[11px] text-ink-muted shrink-0">
                                  · {col.meta.track === "pairing" ? "Pairing" : "Prime"}
                                </span>
                              )}
                            </div>

                            <div className="inline-flex items-center gap-2 shrink-0">
                              <span
                                title={`Elapsed since 00:00 UTC: ${formatDurationMs(first.solveMs)}`}
                                className="text-sm font-semibold text-ink tabular whitespace-nowrap"
                              >
                                {formatCompactDurationMs(first.solveMs)}
                              </span>
                              <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-oxblood">
                                <span>{isExpanded ? "Hide" : "Top 5"}</span>
                                <ChevronDown
                                  className={cn(
                                    "h-3.5 w-3.5 transition-transform duration-150",
                                    isExpanded && "rotate-180"
                                  )}
                                />
                              </span>
                            </div>
                          </div>

                          <div className="mt-1 pl-[19px] flex items-baseline justify-between gap-2 text-xs">
                            <span className="text-ink-body truncate">
                              <span className="text-ink-muted">#1</span> {first.handle}
                            </span>
                            <span
                              style={{ color: col.pres.accent }}
                              className="text-[11px] font-medium tabular shrink-0"
                            >
                              {col.totalSolves.toLocaleString("en-US")}{" "}
                              {col.totalSolves === 1 ? "break" : "breaks"}
                            </span>
                          </div>

                          {/* Log-time duration bar at foot of row */}
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute left-3 bottom-1 h-[2px] rounded-[1px]"
                            style={{
                              width: `calc((100% - 24px) * ${firstBarPct / 100})`,
                              backgroundColor: col.pres.accent,
                              opacity: 0.72,
                            }}
                          />
                        </button>

                        {/* Expanded Top 5 stepped mineral rows */}
                        {isExpanded && (
                          <div className="animate-reveal space-y-[1px]">
                            <ol className="space-y-[1px]">
                              {col.records.map((entry, idx) => {
                                const mixPct = Math.max(10, 19 - idx * 2);
                                const rowBarPct = logTimeBarPct(entry.solveMs);
                                const rowStyle = {
                                  backgroundColor: `color-mix(in srgb, ${col.pres.accent} ${mixPct}%, var(--bg-paper-lift))`,
                                } as CSSProperties;

                                return (
                                  <li
                                    key={entry.id}
                                    style={rowStyle}
                                    className="relative px-3 py-2 flex items-baseline justify-between gap-3 text-xs"
                                  >
                                    <div className="flex items-baseline gap-2.5 min-w-0">
                                      <span className="text-[11px] font-mono text-ink-muted tabular w-3.5 shrink-0">
                                        #{idx + 1}
                                      </span>
                                      <Link
                                        to={`/solver/${encodeURIComponent(entry.handle)}`}
                                        className="font-medium text-ink hover:text-oxblood truncate"
                                      >
                                        {entry.handle}
                                      </Link>
                                    </div>
                                    <Link
                                      to={`/proof/${entry.id}`}
                                      title={`Elapsed since 00:00 UTC: ${formatDurationMs(entry.solveMs)}`}
                                      className={cn(
                                        "tabular whitespace-nowrap shrink-0 text-ink hover:text-oxblood",
                                        idx === 0 ? "font-semibold" : "font-medium"
                                      )}
                                    >
                                      {formatCompactDurationMs(entry.solveMs)}
                                    </Link>
                                    <span
                                      aria-hidden="true"
                                      className="pointer-events-none absolute left-3 bottom-0.5 h-[1.5px] rounded-[1px]"
                                      style={{
                                        width: `calc((100% - 24px) * ${rowBarPct / 100})`,
                                        backgroundColor: col.pres.accent,
                                        opacity: idx === 0 ? 0.65 : 0.35,
                                      }}
                                    />
                                  </li>
                                );
                              })}
                            </ol>

                            <Link
                              to={`/curve/${col.curveId}`}
                              style={{
                                color: col.pres.accent,
                                backgroundColor: `color-mix(in srgb, ${col.pres.accent} 8%, var(--bg-paper))`,
                              }}
                              className="flex items-center justify-between px-3 py-2 text-xs font-medium tabular hover:underline underline-offset-2"
                            >
                              <span>
                                {col.remaining > 0
                                  ? `+${col.remaining.toLocaleString("en-US")} more verified ${col.remaining === 1 ? "break" : "breaks"}`
                                  : `Inspect ${shortColumnName(col.curveId)} ledger`}
                              </span>
                              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                            </Link>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}

            {canFoldUnbroken && firstHiddenUnbroken && (
              <button
                type="button"
                aria-expanded={unbrokenExpanded}
                onClick={() => setUnbrokenExpanded((v) => !v)}
                style={{
                  color: firstHiddenUnbroken.pres.accent,
                  backgroundColor: `color-mix(in srgb, ${firstHiddenUnbroken.pres.accent} 10%, var(--bg-paper))`,
                }}
                className="w-full flex items-center justify-between px-3 py-2.5 text-xs font-medium cursor-pointer transition-colors hover:text-oxblood"
              >
                <span className="tabular">
                  {unbrokenExpanded
                    ? `Fold ${hiddenUnbrokenColumns.length} unbroken ${hiddenUnbrokenColumns.length === 1 ? "curve" : "curves"}`
                    : `Unfold +${hiddenUnbrokenColumns.length} unbroken ${hiddenUnbrokenColumns.length === 1 ? "curve" : "curves"}${hiddenProdCount > 0 ? ` (incl. ${hiddenProdCount} prod)` : ""}`}
                </span>
                {unbrokenExpanded ? (
                  <ChevronDown className="h-3.5 w-3.5 rotate-180 transition-transform" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 transition-transform" />
                )}
              </button>
            )}
          </section>
          </div>
        </div>
      ) : null}
    </main>
  );
}
