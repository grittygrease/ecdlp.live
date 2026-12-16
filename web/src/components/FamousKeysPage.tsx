import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { Link } from "react-router";
import { ArrowLeft, ArrowRight, RefreshCw } from "@/components/icons";
import { CurveGlyph } from "@/components/CurveGlyph";
import { Pow2, renderVaultKeyName } from "@/components/MathText";
import { Button } from "@/components/ui/button";
import {
  fetchSpecialKeys,
  type BreachedCanaryAlert,
  type BreachedSpecialKeyAlert,
  type SpecialKeysListResponse,
} from "@/lib/api";
import { formatReadableUtcDate } from "@/lib/format";
import { isStagingEnvironment } from "@/components/StagingBanner";
import { getCurvePresentation } from "@/lib/humanCopy";
import { todayUtcDate, type AnyCurveId } from "@worker/curves";
import { getActiveSpecialKeys } from "@worker/specialKeys";

function shortCurveName(curveId: AnyCurveId): string {
  if (curveId === "ed25519") return "Ed25519";
  return getCurvePresentation(curveId).curveName;
}

interface FamousKeysPageProps {
  onBreachedCanaries?: (breaches: BreachedCanaryAlert[]) => void;
  onBreachedSpecialKeys?: (breaches: BreachedSpecialKeyAlert[]) => void;
}

export function FamousKeysPage({
  onBreachedCanaries,
  onBreachedSpecialKeys,
}: FamousKeysPageProps) {
  const [data, setData] = useState<SpecialKeysListResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const activeSpecialKeys = getActiveSpecialKeys(todayUtcDate(), isStagingEnvironment());
  const trapdoorCount = activeSpecialKeys.filter((k) => k.nonNumsTrapdoor).length;
  const prodVaultCount = activeSpecialKeys.length - trapdoorCount;

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchSpecialKeys(signal);
        if (signal?.aborted) return;
        setData(res);
        onBreachedCanaries?.(res.breachedCanaries ?? []);
        onBreachedSpecialKeys?.(res.breachedSpecialKeys ?? []);
      } catch (err) {
        if (signal?.aborted) return;
        setError(err instanceof Error ? err.message : "Failed to load famous public keys");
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

  return (
    <main className="mx-auto w-full max-w-[920px] flex-1 px-5 pt-7 sm:px-8 space-y-10">
      <section className="space-y-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 py-1.5 text-xs text-ink-secondary hover:text-oxblood transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to leaderboard</span>
        </Link>

        <h1 className="font-editorial text-[28px] sm:text-[34px] font-medium tracking-[-0.02em] text-ink leading-[1.08]">
          The Vault
        </h1>

        <p className="text-sm text-ink-secondary leading-relaxed max-w-[66ch]">
          {trapdoorCount > 0
            ? `${activeSpecialKeys.length} static elliptic curve public keys, easiest to hardest: ${prodVaultCount} real-world keys below the Production Use Line and ${trapdoorCount} non-NUMS trapdoor ${trapdoorCount === 1 ? "demo" : "demos"}. Production keys enter offline audit before publication.`
            : `${activeSpecialKeys.length} famous real-world public keys below the Production Use Line, easiest to hardest. Valid submissions enter offline audit before publication.`}
        </p>
      </section>

      {error && (
        <div className="border-y border-crimson/30 py-4 flex items-center justify-between gap-4 text-sm text-crimson">
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={() => void load()}>
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry</span>
          </Button>
        </div>
      )}

      {loading && !data ? (
        <div className="space-y-[2px]" aria-label="Loading famous public keys">
          {Array.from({ length: activeSpecialKeys.length }, (_, idx) => (
            <div key={idx} className="h-[58px] bg-linen/28 animate-pulse" />
          ))}
        </div>
      ) : data ? (
        <section aria-label="Tracked famous public keys" className="space-y-1">
          <div className="hidden sm:grid sm:grid-cols-[minmax(0,1fr)_148px_156px] lg:grid-cols-[minmax(0,1fr)_172px_188px] items-baseline gap-x-4 px-3.5 pb-1.5 leading-4 text-xs font-medium text-ink-muted">
            <span className="pl-[22px]">Public key</span>
            <span>Curve &amp; work</span>
            <span className="text-right pr-6">Status</span>
          </div>

          <ul className="space-y-[2px]" data-testid="famous-keys-list">
            {data.keys.map((item) => {
              const pres = getCurvePresentation(item.curveId);
              const isBreached = item.firstBreak !== null;
              const isTrapdoorDemo = Boolean(item.nonNumsTrapdoor);
              const breachedUtcDate = item.firstBreak
                ? new Date(item.firstBreak.verifiedAtMs).toISOString().slice(0, 10)
                : null;
              const washStyle = {
                "--row-wash": pres.rowWash,
                "--row-wash-hover": pres.rowWashHover,
              } as CSSProperties;

              return (
                <li key={item.slug} data-special-slug={item.slug}>
                  <Link
                    to={`/vault/${item.slug}`}
                    style={washStyle}
                    className="ledger-specimen-row group block sm:grid sm:grid-cols-[minmax(0,1fr)_148px_156px] lg:grid-cols-[minmax(0,1fr)_172px_188px] sm:items-center gap-x-4 py-2.5 sm:py-[10px] px-3 sm:px-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-start sm:items-center justify-between gap-2">
                        <div className="flex items-start sm:items-center gap-x-2 min-w-0">
                          <span className="mt-[2px] sm:mt-0 shrink-0">
                            <CurveGlyph curveId={item.curveId} color={pres.accent} size={14} />
                          </span>
                          <div className="min-w-0">
                            <span className="text-sm leading-[1.25] font-semibold tracking-[-0.015em] text-ink group-hover:text-oxblood transition-colors">
                              {renderVaultKeyName(item.name)}
                            </span>
                            <span className="ml-2 text-xs text-ink-muted tabular whitespace-nowrap">
                              {item.year}
                            </span>
                            {isTrapdoorDemo && (
                              <span
                                style={{ color: pres.accent }}
                                className="ml-2 text-[11px] font-medium whitespace-nowrap"
                              >
                                Trapdoor demo
                              </span>
                            )}
                          </div>
                        </div>

                        <span className="sm:hidden inline-flex items-baseline gap-1.5 text-xs shrink-0 pt-[2px]">
                          <span className="font-medium whitespace-nowrap" style={{ color: pres.accent }}>
                            {shortCurveName(item.curveId)}
                          </span>
                          <span
                            className="text-[11px] text-ink-muted tabular whitespace-nowrap"
                            title={`Single-key cold-start work: 2^${pres.noPrecompLog2}`}
                          >
                            <Pow2 exp={pres.noPrecompLog2} />
                          </span>
                        </span>
                      </div>

                      <p className="mt-0.5 pl-[22px] text-xs leading-snug text-ink-body sm:truncate">
                        {item.shortContext}
                      </p>
                    </div>

                    <div className="hidden sm:flex items-baseline gap-2 min-w-0">
                      <span
                        style={{ color: pres.accent }}
                        className="text-xs font-medium whitespace-nowrap"
                      >
                        {shortCurveName(item.curveId)}
                      </span>
                      <span
                        className="text-xs text-ink-muted tabular whitespace-nowrap"
                        title={`Single-key cold-start work: 2^${pres.noPrecompLog2}`}
                      >
                        <Pow2 exp={pres.noPrecompLog2} />
                      </span>
                    </div>

                    <div className="mt-1.5 pt-0.5 pl-[22px] sm:mt-0 sm:pt-0 sm:pl-0 flex items-center justify-between sm:justify-end gap-2.5 shrink-0 sm:text-right">
                      <div className="min-w-0">
                        {isBreached && item.firstBreak && breachedUtcDate ? (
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
                            <div className="text-[11px] text-ink-muted tabular whitespace-nowrap">
                              {formatReadableUtcDate(breachedUtcDate)}
                            </div>
                          </>
                        ) : (item.pendingValidationCount ?? 0) > 0 ? (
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
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
