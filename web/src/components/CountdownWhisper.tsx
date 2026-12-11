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

function buildMilestoneAnnouncement(
  phase: DropCountdownState["phase"],
  shortDate: string,
  round: number
): string {
  if (phase === "live") {
    return `${shortDate} daily keys are now live from drand quicknet round ${round}.`;
  }
  if (phase === "syncing") {
    return `Midnight UTC reached. Fetching drand quicknet round ${round}.`;
  }
  if (phase === "final-minute") {
    return `One minute remaining until ${shortDate} daily keys go live.`;
  }
  return "";
}

/**
 * In-place archival masthead chronometer (zero banner box, zero layout shift).
 * Quiet minute-aligned whisper during normal daytime (>10m left), stepping up
 * cleanly on the locked 6-step type scale in the final 10 minutes:
 *   12px muted -> 16px mono ink -> 22px oxblood (10 Hz tenths <10s)
 *   -> 22px ochre syncing -> 12px moss verified.
 */
export function CountdownWhisper({
  nextDropSec,
  countdown: externalCountdown,
  variant = "home",
  onReadyRefresh,
  className,
}: {
  nextDropSec: number | null;
  countdown?: DropCountdownState;
  variant?: "home" | "curve";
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
  const {
    phase,
    remainingMs,
    remainingSec,
    meta,
    isPreview,
    reducedMotion,
    syncError,
    retrySync,
  } = state;

  if (!meta) return null;

  const shortDate = shortUtcMonthDay(meta.targetUtcDate);
  const roundLabel = `#${meta.round.toLocaleString("en-US")}`;
  const srAnnouncement = buildMilestoneAnnouncement(phase, shortDate, meta.round);
  const desktopHide = variant === "curve" ? "hidden lg:inline" : "hidden sm:inline";
  const mobileShow = variant === "curve" ? "lg:hidden" : "sm:hidden";

  if (phase === "live") {
    return (
      <span
        data-drop-phase={phase}
        className={cn("tabular inline-flex items-baseline gap-1.5 text-xs font-medium text-moss", className)}
      >
        <span role="status" aria-live="polite" className="sr-only">
          {srAnnouncement}
        </span>
        {variant === "curve" ? (
          <span>
            {shortDate} key live · <span className="font-mono">{roundLabel}</span>
          </span>
        ) : isPreview ? (
          <span>
            {shortDate} keys live · <span className="font-mono">{roundLabel}</span>
          </span>
        ) : (
          <span>
            drand <span className="font-mono">{roundLabel}</span>
            <span className="hidden sm:inline"> verified</span>
          </span>
        )}
        {isPreview && (
          <span className="hidden sm:inline text-[11px] font-editorial italic font-normal text-ink-muted">
            (preview)
          </span>
        )}
      </span>
    );
  }

  if (phase === "syncing") {
    if (syncError) {
      return (
        <span
          data-drop-phase={phase}
          className={cn("tabular inline-flex items-baseline gap-1.5 text-xs", className)}
        >
          <span role="status" aria-live="polite" className="sr-only">
            {srAnnouncement}
          </span>
          <span className="font-medium text-ochre">Beacon delayed</span>
          <span aria-hidden="true" className="text-ink-muted">·</span>
          <button
            type="button"
            onClick={retrySync}
            className="editorial-link text-xs font-medium text-oxblood cursor-pointer"
          >
            Retry
          </button>
        </span>
      );
    }

    const zeroClock = reducedMotion ? "00:00" : "00:00.0";
    return (
      <span
        data-drop-phase={phase}
        className={cn("tabular inline-flex items-baseline gap-2", className)}
        title={`Fetching drand quicknet ${roundLabel}`}
      >
        <span role="status" aria-live="polite" className="sr-only">
          {srAnnouncement}
        </span>
        <span className="text-xs font-medium text-ochre">
          <span className={desktopHide}>
            Fetching drand <span className="font-mono">{roundLabel}</span>…
          </span>
          <span className={mobileShow}>Fetching beacon…</span>
        </span>
        <span
          data-testid="daily-drop-clock"
          className="font-mono tabular text-[22px] font-medium text-ochre leading-none tracking-[-0.02em]"
        >
          {zeroClock}
        </span>
      </span>
    );
  }

  if (phase === "imminent" || phase === "final-minute") {
    const clock = formatDropClock(remainingMs, {
      showTenths: phase === "imminent" && !reducedMotion,
    });
    return (
      <span
        data-drop-phase={phase}
        className={cn("tabular inline-flex items-baseline gap-2", className)}
        title={`${shortDate} keys auto-load from drand quicknet ${roundLabel} at 00:00 UTC`}
      >
        <span role="status" aria-live="polite" className="sr-only">
          {srAnnouncement}
        </span>
        <span className="text-xs text-ink-secondary">
          <span className={desktopHide}>
            {shortDate} · drand <span className="font-mono text-ink">{roundLabel}</span>
          </span>
          <span className={mobileShow}>{shortDate} in</span>
        </span>
        <span
          data-testid="daily-drop-clock"
          className="font-mono tabular text-[22px] font-semibold text-oxblood leading-none tracking-[-0.02em]"
        >
          {clock}
        </span>
        {isPreview && (
          <span className="hidden sm:inline text-[11px] font-editorial italic text-ink-muted">
            (preview)
          </span>
        )}
      </span>
    );
  }

  if (phase === "approaching") {
    return (
      <span
        data-drop-phase={phase}
        className={cn("tabular inline-flex items-baseline gap-2", className)}
        title={`${shortDate} keys auto-load from drand quicknet ${roundLabel} at 00:00 UTC`}
      >
        <span className="text-xs text-ink-muted">
          <span className={desktopHide}>
            {shortDate} · drand <span className="font-mono text-ink-secondary">{roundLabel}</span>
          </span>
          <span className={mobileShow}>{shortDate} in</span>
        </span>
        <span
          data-testid="daily-drop-clock"
          className="font-mono tabular text-base font-medium text-ink leading-none tracking-[-0.02em]"
        >
          {formatDropClock(remainingMs)}
        </span>
        {isPreview && (
          <span className="hidden sm:inline text-[11px] font-editorial italic text-ink-muted">
            (preview)
          </span>
        )}
      </span>
    );
  }

  return (
    <span
      data-drop-phase={phase}
      className={cn("tabular text-xs text-ink-muted", className)}
      title={`Daily keys rotate at 00:00 UTC (drand quicknet ${roundLabel})`}
    >
      {variant === "curve" ? "Next key in " : "Next keys in "}
      {formatResetRemaining(remainingSec)}
    </span>
  );
}

/**
 * Bare-paper booktabs chronometer reserved strictly for upcoming `/day/YYYY-MM-DD`
 * routes (mounted from frame 1 with zero box tint, zero left bar, zero progress bar).
 */
export function UpcomingDayBanner({
  countdown,
  upcomingRouteLabel,
  className,
}: {
  countdown: DropCountdownState;
  upcomingRouteLabel: string;
  className?: string;
}) {
  const { phase, remainingMs, meta, reducedMotion, syncError, retrySync } = countdown;

  if (!meta) return null;

  const shortDate = shortUtcMonthDay(meta.targetUtcDate);
  const roundLabel = `#${meta.round.toLocaleString("en-US")}`;
  const isHot = phase === "final-minute" || phase === "imminent";
  const isSyncing = phase === "syncing";
  const isLive = phase === "live";
  const srAnnouncement = buildMilestoneAnnouncement(phase, shortDate, meta.round);

  const clockText = isSyncing
    ? reducedMotion
      ? "00:00"
      : "00:00.0"
    : formatDropClock(remainingMs, {
        showTenths: phase === "imminent" && !reducedMotion,
      });

  return (
    <div
      data-testid="upcoming-day-banner"
      data-drop-phase={phase}
      className={cn(
        "border-t border-t-ink/24 border-b border-b-ink/12 py-2.5 sm:py-3",
        className
      )}
    >
      <span role="status" aria-live="polite" className="sr-only">
        {srAnnouncement}
      </span>

      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1.5 sm:gap-6">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 leading-snug">
            <span
              className={cn(
                "font-editorial italic text-base font-medium",
                isLive
                  ? "text-moss"
                  : isSyncing
                    ? "text-ochre"
                    : isHot
                      ? "text-oxblood"
                      : "text-ink"
              )}
            >
              {isLive
                ? `${upcomingRouteLabel} is live`
                : isSyncing
                  ? syncError
                    ? "Beacon delayed"
                    : `Fetching drand ${roundLabel}…`
                  : `${upcomingRouteLabel} opens at 00:00 UTC`}
            </span>
            {isSyncing && syncError && (
              <button
                type="button"
                onClick={retrySync}
                className="editorial-link text-xs font-medium text-oxblood cursor-pointer"
              >
                Retry
              </button>
            )}
          </div>

          <p className="text-xs text-ink-muted tabular">
            {formatReadableUtcDate(meta.targetUtcDate)} · drand quicknet{" "}
            <span className="font-mono text-ink-secondary">{roundLabel}</span>
          </p>
        </div>

        {!isLive && !(isSyncing && syncError) && (
          <div
            data-testid="daily-drop-clock"
            className={cn(
              "shrink-0 font-mono tabular text-[22px] leading-none tracking-[-0.02em]",
              isSyncing
                ? "font-medium text-ochre"
                : isHot
                  ? "font-semibold text-oxblood"
                  : "font-medium text-ink"
            )}
          >
            {clockText}
          </div>
        )}
      </div>
    </div>
  );
}
