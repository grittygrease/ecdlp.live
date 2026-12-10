import { cn } from "@/lib/format";

interface ProductionUseLineRuleProps {
  /** Label rendered beside the tapered wire. Defaults to "Production use line". */
  label?: string;
  /** Switches the tapered wire and italic label to crimson when a production canary is breached. */
  breached?: boolean;
  /** Optional tooltip explaining the boundary. */
  title?: string;
  className?: string;
}

/**
 * Shared horizontal Production Use Line rule for secondary routes (Hall of Fame, History,
 * Algorithms, How It Works, and Auxiliary drawer). Uses a single 1.25px tapered gallery wire
 * echoing WatchfulCanary on the homepage instead of ad-hoc dashed or solid borders.
 */
export function ProductionUseLineRule({
  label = "Production use line",
  breached = false,
  title,
  className,
}: ProductionUseLineRuleProps) {
  const wireColor = breached ? "var(--accent-crimson)" : "var(--accent-prod-line)";
  return (
    <div
      role="separator"
      aria-label={label}
      title={title}
      className={cn("flex items-center gap-3 select-none", className)}
    >
      <span
        className={cn(
          "font-editorial italic text-xs font-medium shrink-0",
          breached ? "text-crimson" : "text-prod-line"
        )}
      >
        {label}
      </span>
      <div
        aria-hidden="true"
        className="flex-1 h-[1.25px]"
        style={{
          background: `linear-gradient(90deg, ${wireColor} 0%, ${wireColor} 78%, transparent 100%)`,
        }}
      />
    </div>
  );
}
