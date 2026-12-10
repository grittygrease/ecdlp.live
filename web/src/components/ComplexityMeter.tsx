import type { CSSProperties } from "react";
import { Pow2 } from "@/components/MathText";
import { cn } from "@/lib/format";
import { SHARED_LOG2_SCALE_MAX } from "@/lib/humanCopy";

interface ComplexityMeterProps {
  /** Online work exponent (log2) with standard reusable per-curve precomputation. */
  onlineLog2: number;
  /** Cold-start work exponent (log2) without precomputation. */
  noPrecompLog2: number;
  /** Mineral pigment CSS variable for the primary online bar. */
  accent: string;
  /** Layout variant: full ledger gauge with right-aligned log2 readout, or compact Hall of Fame column micro-bar. */
  variant?: "ladder" | "compact";
  /** Reduced ink opacity for unbroken columns in Hall of Fame compact headers. */
  muted?: boolean;
  /** Tooltip describing both complexity estimates. */
  tooltip?: string;
  /** Accessible label for the primary meter. */
  ariaLabel?: string;
  className?: string;
}

function clampBarPct(log2Bits: number, minPct: number): number {
  return Math.min(100, Math.max(minPct, Math.round((log2Bits / SHARED_LOG2_SCALE_MAX) * 100)));
}

/**
 * Dual-layer /192-capped vernier complexity meter:
 * - Top colored bar + right-aligned log2 exponent: online complexity with standard per-curve precomputation.
 * - Bottom darker colored bar (no text): cold-start complexity without precomputation.
 * Curves at >= 192 bits fill 100% of the bar.
 */
export function ComplexityMeter({
  onlineLog2,
  noPrecompLog2,
  accent,
  variant = "ladder",
  muted = false,
  tooltip,
  ariaLabel,
  className,
}: ComplexityMeterProps) {
  const minPct = variant === "compact" ? 8 : 6;
  const onlinePct = clampBarPct(onlineLog2, minPct);
  const coldPct = clampBarPct(Math.max(onlineLog2, noPrecompLog2), minPct);
  const accentVarStyle = { "--bar-accent": accent } as CSSProperties;
  const graduationSize = `${(16 / SHARED_LOG2_SCALE_MAX) * 100}% 100%`;

  if (variant === "compact") {
    const barOpacity = muted ? 0.44 : 0.92;
    return (
      <div
        aria-hidden="true"
        style={accentVarStyle}
        title={tooltip}
        className={cn("relative mt-1.5 w-full overflow-visible", className)}
      >
        <span
          style={{ left: `${(64 / SHARED_LOG2_SCALE_MAX) * 100}%` }}
          className="pointer-events-none absolute -top-[1px] -bottom-[1px] z-10 w-px bg-ink/16"
        />
        <span
          style={{ left: `${(128 / SHARED_LOG2_SCALE_MAX) * 100}%` }}
          className="pointer-events-none absolute -top-[1px] -bottom-[1px] z-10 w-px bg-ink/16"
        />
        <div className="relative h-[3px] w-full rounded-[1px] bg-ink/10 overflow-hidden">
          <div
            className="h-full rounded-[1px]"
            style={{
              width: `${onlinePct}%`,
              backgroundColor: accent,
              opacity: barOpacity,
            }}
          />
        </div>
        <div className="relative mt-[2px] h-[2px] w-full rounded-[1px] bg-ink/8 overflow-hidden">
          <div
            className="meter-bar-cold h-full rounded-[1px]"
            style={{
              width: `${coldPct}%`,
              opacity: barOpacity,
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      style={accentVarStyle}
      className={cn("hidden sm:flex items-center gap-2.5", className)}
      title={tooltip}
    >
      <div
        role="meter"
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={SHARED_LOG2_SCALE_MAX}
        aria-valuenow={Math.min(onlineLog2, SHARED_LOG2_SCALE_MAX)}
        aria-valuetext={`2^${onlineLog2} online with precomputation; 2^${noPrecompLog2} without precomputation`}
        className="relative flex-1 overflow-visible"
      >
        {/* Vernier calibration hairlines at 2^64 (33.3%) and 2^128 (66.7%) on the /192 scale */}
        <span
          aria-hidden="true"
          style={{ left: `${(64 / SHARED_LOG2_SCALE_MAX) * 100}%` }}
          className="pointer-events-none absolute -top-[2px] -bottom-[2px] z-10 w-px bg-ink/18"
        />
        <span
          aria-hidden="true"
          style={{ left: `${(128 / SHARED_LOG2_SCALE_MAX) * 100}%` }}
          className="pointer-events-none absolute -top-[2px] -bottom-[2px] z-10 w-px bg-ink/18"
        />

        {/* Primary colored bar: online work with standard reusable precomputation */}
        <div className="relative h-[4px] w-full rounded-[1px] bg-ink/12 overflow-hidden">
          <div
            data-meter-layer="precomp"
            className="relative h-full rounded-[1px] transition-[width] duration-300"
            style={{
              width: `${onlinePct}%`,
              backgroundColor: accent,
            }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                "repeating-linear-gradient(to right, transparent 0, transparent calc(100% - 1px), var(--bg-paper) calc(100% - 1px), var(--bg-paper) 100%)",
              backgroundSize: graduationSize,
              opacity: 0.45,
            }}
          />
        </div>

        {/* Secondary darker colored bar (no text): cold-start work without precomputation */}
        <div className="relative mt-[3px] h-[3px] w-full rounded-[1px] bg-ink/10 overflow-hidden">
          <div
            data-meter-layer="no-precomp"
            className="meter-bar-cold relative h-full rounded-[1px] transition-[width] duration-300"
            style={{
              width: `${coldPct}%`,
            }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                "repeating-linear-gradient(to right, transparent 0, transparent calc(100% - 1px), var(--bg-paper) calc(100% - 1px), var(--bg-paper) 100%)",
              backgroundSize: graduationSize,
              opacity: 0.35,
            }}
          />
        </div>
      </div>

      <span className="text-[11px] font-medium text-ink-secondary tabular w-[48px] text-right shrink-0 whitespace-nowrap">
        <Pow2 exp={onlineLog2} />
      </span>
    </div>
  );
}
