import { RefreshCw, X } from "@/components/icons";
import {
  cn,
  formatDropClock,
  formatReadableUtcDate,
  formatResetRemaining,
} from "@/lib/format";
import {
  useDropCountdown,
  type DropCountdownState,
} from "@/lib/useDropCountdown";

function shortUtcMonthDay(iso: string): string {
  return formatReadableUtcDate(iso).replace(/,\s*\d{4}$/, "");
}

/**
 * Masthead UTC drop indicator.
 * Quiet and minute-aligned during normal daytime (>10m left), then ticks live
 * (MM:SS -> oxblood MM:SS.t tenths in the final 10s) and automatically reports
 * drand beacon sync and live arrival at 00:00 UTC.
 */
export function CountdownWhisper({
  nextDropSec,
  countdown: externalCountdown,
  onReadyRefresh,
  className,
}: {
  nextDropSec: number | null;
  countdown?: DropCountdownState;
  onReadyRefresh?: () => void;
  className?: string;
}) {
  const internalCountdown = useDropCountdown({
    nextDropSec: externalCountdown ? null : nextDropSec,
    disabled: Boolean(externalCountdown),
    onRollover: onReadyRefresh
      ? async () => {
          onReadyRefresh();
          return true;
        }
      : undefined,
  });

  const state = externalCountdown ?? internalCountdown;
  const { phase, remainingMs, remainingSec, meta, reducedMotion, syncError, retrySync } = state;

  if (!meta) return null;

  if (phase === "live") {
    return (
      <span className={cn("tabular font-medium text-moss", className)}>
        {shortUtcMonthDay(meta.targetUtcDate)} keys live
      </span>
    );
  }

  if (phase === "syncing") {
    return (
      <span className={cn("tabular inline-flex items-center gap-1.5", className)}>
        <span className="font-medium text-ochre">
          {syncError ? "New keys ready" : `Fetching drand #${meta.round.toLocaleString("en-US")}…`}
        </span>
        {(syncError || onReadyRefresh) && (
          <>
            <span aria-hidden="true" className="text-ink-muted">·</span>
            <button
              type="button"
              onClick={syncError ? retrySync : onReadyRefresh}
              className="editorial-link text-oxblood font-medium cursor-pointer"
            >
              {syncError ? "Retry" : "Refresh"}
            </button>
          </>
        )}
      </span>
    );
  }

  if (phase === "imminent" || phase === "final-minute") {
    const clock = formatDropClock(remainingMs, {
      showTenths: phase === "imminent" && !reducedMotion,
    });
    return (
      <span
        className={cn("tabular inline-flex items-baseline gap-1.5", className)}
        title={`drand quicknet #${meta.round.toLocaleString("en-US")} at 00:00 UTC`}
      >
        <span>Next keys in</span>
        <span className="font-mono font-semibold text-oxblood">{clock}</span>
      </span>
    );
  }

  if (phase === "approaching") {
    return (
      <span
        className={cn("tabular inline-flex items-baseline gap-1.5", className)}
        title={`drand quicknet #${meta.round.toLocaleString("en-US")} at 00:00 UTC`}
      >
        <span>Next keys in</span>
        <span className="font-mono font-medium text-ink">{formatDropClock(remainingMs)}</span>
      </span>
    );
  }

  return (
    <span
      className={cn("tabular", className)}
      title={`Daily keys rotate at 00:00 UTC (drand quicknet #${meta.round.toLocaleString("en-US")})`}
    >
      Next keys in {formatResetRemaining(remainingSec)}
    </span>
  );
}

/**
 * Open-paper archival observatory countdown strip shown automatically in the
 * final 10 minutes before 00:00 UTC (or continuously on upcoming `/day/:date` routes),
 * transitioning smoothly through `drand quicknet` beacon verification into live keys.
 */
export function DailyDropBanner({
  countdown,
  upcomingRouteLabel,
  curveName,
  className,
}: {
  countdown: DropCountdownState;
  /** Optional explicit label when viewing an upcoming `/day/YYYY-MM-DD` route. */
  upcomingRouteLabel?: string | null;
  /** Optional curve name when rendered inside `/curve/:id`. */
  curveName?: string;
  className?: string;
}) {
  const {
    phase,
    remainingMs,
    progress,
    meta,
    clockSynced,
    isPreview,
    reducedMotion,
    syncError,
    retrySync,
    dismissLive,
    liveDismissed,
  } = countdown;

  if (!meta) return null;
  if (phase === "quiet") return null;
  if (phase === "live" && liveDismissed) return null;

  const shortDate = shortUtcMonthDay(meta.targetUtcDate);
  const roundLabel = `#${meta.round.toLocaleString("en-US")}`;
  const isHot = phase === "final-minute" || phase === "imminent";
  const isSyncing = phase === "syncing";
  const isLive = phase === "live";

  const heading = isLive
    ? curveName
      ? `${shortDate} ${curveName} key is live`
      : `${shortDate} keys are live`
    : isSyncing
      ? syncError
        ? "Waiting on new daily beacon"
        : `Fetching drand ${roundLabel}…`
      : phase === "imminent"
        ? "Drand beacon imminent"
        : phase === "final-minute"
          ? "Final minute before 00:00 UTC"
          : upcomingRouteLabel
            ? `${upcomingRouteLabel} goes live at 00:00 UTC`
            : "Next daily drop approaching";

  const clockText = isSyncing
    ? reducedMotion
      ? "00:00"
      : "00:00.0"
    : formatDropClock(remainingMs, {
        showTenths: phase === "imminent" && !reducedMotion,
      });

  // Announce discrete phase milestones to screen readers without spamming every tick
  const srAnnouncement = isLive
    ? `${shortDate} daily keys are now live from drand quicknet round ${meta.round}.`
    : isSyncing
      ? `Midnight UTC reached. Fetching drand quicknet round ${meta.round}.`
      : phase === "final-minute"
        ? `One minute remaining until ${shortDate} daily keys go live.`
        : "";

  return (
    <div
      data-testid="daily-drop-banner"
      data-drop-phase={phase}
      className={cn(
        "relative overflow-hidden border-y border-l-2 px-3.5 py-2.5 sm:px-4 sm:py-3 transition-colors animate-reveal",
        isLive
          ? "border-y-moss/24 border-l-moss bg-moss/[0.05]"
          : isSyncing
            ? "border-y-ochre/24 border-l-ochre bg-ochre/[0.05]"
            : isHot
              ? "border-y-oxblood/24 border-l-oxblood bg-oxblood/[0.035]"
              : "border-y-ink/12 border-l-ochre bg-paper-lift/65",
        className
      )}
    >
      <span role="status" aria-live="polite" className="sr-only">
        {srAnnouncement}
      </span>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-4">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm leading-snug">
            <span
              aria-hidden="true"
              className={cn(
                "inline-block h-1.5 w-1.5 rounded-full shrink-0",
                isLive
                  ? "bg-moss"
                  : isSyncing
                    ? "bg-ochre animate-pulse"
                    : isHot
                      ? "bg-oxblood animate-pulse"
                      : "bg-ochre"
              )}
            />
            <span
              className={cn(
                "font-editorial italic font-medium",
                isLive
                  ? "text-moss"
                  : isSyncing
                    ? "text-ochre"
                    : isHot
                      ? "text-oxblood"
                      : "text-ink"
              )}
            >
              {heading}
            </span>
            {isPreview && (
              <span className="text-[11px] font-editorial italic text-ink-muted">
                (staging preview)
              </span>
            )}
          </div>

          <p className="text-xs text-ink-muted leading-relaxed tabular">
            {isLive ? (
              <>
                drand quicknet{" "}
                <span className="font-mono text-ink-secondary">{roundLabel}</span> verified ·{" "}
                {curveName ? "fresh public key Q loaded" : "40 daily keys derived"}
              </>
            ) : isSyncing ? (
              syncError ? (
                <>
                  <span>{syncError}</span>{" "}
                  <button
                    type="button"
                    onClick={retrySync}
                    className="inline-flex items-center gap-1 editorial-link text-oxblood font-medium cursor-pointer ml-1"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    <span>Retry now</span>
                  </button>
                </>
              ) : (
                <>
                  Verifying BLS12-381 beacon{" "}
                  <span className="font-mono text-ink-secondary">{roundLabel}</span> and deriving{" "}
                  {shortDate} keys
                </>
              )
            ) : (
              <>
                {shortDate} {curveName ? `${curveName} key` : "keys"} · drand quicknet{" "}
                <span className="font-mono text-ink-secondary">{roundLabel}</span> · auto-loads at
                00:00 UTC
              </>
            )}
          </p>
        </div>

        <div className="shrink-0 flex items-baseline sm:flex-col sm:items-end justify-between sm:justify-center gap-x-3">
          {isLive ? (
            <div className="inline-flex items-center gap-2.5">
              <span className="font-editorial italic text-base font-medium text-moss leading-none">
                Live
              </span>
              <button
                type="button"
                onClick={dismissLive}
                aria-label="Dismiss live drop confirmation"
                className="p-0.5 text-ink-muted hover:text-ink transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <>
              <div
                data-testid="daily-drop-clock"
                className={cn(
                  "font-mono tabular text-[22px] leading-none tracking-[-0.02em]",
                  isSyncing
                    ? "font-medium text-ochre"
                    : isHot
                      ? "font-semibold text-oxblood"
                      : "font-medium text-ink"
                )}
              >
                {clockText}
              </div>
              <div className="text-[11px] text-ink-muted tabular sm:mt-1">
                {isSyncing
                  ? syncError
                    ? "retry needed"
                    : "polling beacon"
                  : clockSynced
                    ? "synced to UTC"
                    : "until 00:00 UTC"}
              </div>
            </>
          )}
        </div>
      </div>

      {!isLive && (
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[2px] bg-ink/8"
        >
          <div
            className={cn(
              "h-full w-full origin-left transition-transform duration-150",
              isSyncing
                ? "bg-ochre/75"
                : isHot
                  ? "bg-oxblood/80"
                  : "bg-ochre/65"
            )}
            style={{ transform: `scaleX(${progress.toFixed(4)})` }}
          />
        </div>
      )}
    </div>
  );
}
