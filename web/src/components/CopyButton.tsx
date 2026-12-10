import { Check, Copy } from "@/components/icons";
import { cn } from "@/lib/format";

interface CopyButtonProps {
  copied: boolean;
  onClick: () => void;
  label?: string;
  copiedLabel?: string;
  ariaLabel?: string;
  className?: string;
}

/**
 * Quiet open-paper editorial copy trigger used uniformly across curve keys,
 * protocol snippets, proof certificates, and CLI commands.
 */
export function CopyButton({
  copied,
  onClick,
  label = "Copy",
  copiedLabel = "Copied",
  ariaLabel,
  className,
}: CopyButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={cn(
        "inline-flex items-center gap-1 py-1 px-1 -my-1 text-xs font-medium text-ink-secondary hover:text-oxblood transition-colors cursor-pointer shrink-0",
        className
      )}
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-moss shrink-0" aria-hidden="true" />
          <span className="text-moss">{copiedLabel}</span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}
