interface WatchfulCanaryProps {
  breached?: boolean;
  lineColor?: string;
  label?: string;
}

/**
 * Concept 5: Tapered Gallery Wire
 * A 1.25px hairline dissolving smoothly to zero opacity at its outer edge with an
 * editorial italic "Production use line" label and the perched Audubon crimson finch
 * resting in clean rag-paper space above the wire (never overlapping row content).
 */
export function WatchfulCanary({
  breached = false,
  lineColor,
  label = "Production use line",
}: WatchfulCanaryProps) {
  const ruleStroke =
    lineColor ?? (breached ? "var(--accent-crimson)" : "var(--accent-prod-line)");

  return (
    <div
      data-canary-state={breached ? "breached" : "intact"}
      className="relative w-full flex items-center gap-3 select-none pointer-events-none"
      role="img"
      aria-label={
        breached
          ? "Fallen crimson finch on the Production Use Line"
          : "Crimson finch perched on the Production Use Line"
      }
    >
      <span
        style={{ color: ruleStroke }}
        className="font-editorial italic text-xs font-medium leading-none tracking-[0.005em] pl-3 sm:pl-3.5 shrink-0"
      >
        {label}
      </span>

      {/* Tapered 1.25px gallery wire: anchors cleanly from the label and dissolves toward the right edge */}
      <span
        aria-hidden="true"
        style={{
          background: `linear-gradient(90deg, ${ruleStroke} 0%, ${ruleStroke} 78%, transparent 100%)`,
        }}
        className="pointer-events-none flex-1 h-[1.25px]"
      />

      {/* Perched Audubon crimson finch: 87.2% talon grip aligned flush on the wire centerline */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-[24px] bottom-[0px] w-[54px] h-[53px] sm:right-[196px] sm:bottom-[-1px] sm:w-[58px] sm:h-[57px] lg:right-[252px] lg:bottom-[-1px] lg:w-[62px] lg:h-[61px]"
      >
        {!breached ? (
          <span className="block w-full h-full finch-perched">
            <img
              src="/canary-finch.png"
              alt=""
              width={72}
              height={71}
              draggable={false}
              decoding="async"
              className="finch-day-img w-full h-full object-contain pointer-events-none"
            />
            <img
              src="/canary-finch-night.png"
              alt=""
              width={72}
              height={71}
              draggable={false}
              decoding="async"
              className="finch-night-img w-full h-full object-contain pointer-events-none"
            />
          </span>
        ) : (
          <span
            className="block w-full h-full"
            style={{
              transform: "translateY(8px) rotate(168deg)",
              filter: "saturate(1.25) contrast(1.05)",
              opacity: 0.92,
            }}
          >
            <img
              src="/canary-finch.png"
              alt=""
              width={72}
              height={71}
              draggable={false}
              decoding="async"
              className="finch-day-img w-full h-full object-contain pointer-events-none"
            />
            <img
              src="/canary-finch-night.png"
              alt=""
              width={72}
              height={71}
              draggable={false}
              decoding="async"
              className="finch-night-img w-full h-full object-contain pointer-events-none"
            />
          </span>
        )}
      </span>
    </div>
  );
}
