import type { ReactNode } from "react";
import { cn } from "@/lib/format";

/**
 * Editorial inline superscript/subscript helpers using native ASCII Archivo glyphs.
 * Avoids Google Fonts' latin unicode-range gap (U+2070-2089) where ¹²³ render in
 * Archivo while ⁰⁴⁵⁶⁷⁸⁹ and ₁₂ silently fall back to mismatched system fonts.
 */
export function Sup({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <sup
      className={cn(
        "text-[0.70em] leading-none relative -top-[0.42em] align-baseline ml-[0.5px]",
        className
      )}
    >
      {children}
    </sup>
  );
}

export function Sub({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <sub
      className={cn(
        "text-[0.72em] leading-none relative top-[0.20em] align-baseline",
        className
      )}
    >
      {children}
    </sub>
  );
}

export function Pow2({
  exp,
  approx = false,
  suffix,
  className,
}: {
  exp: number;
  approx?: boolean;
  suffix?: string;
  className?: string;
}) {
  return (
    <span className={cn("tabular whitespace-nowrap", className)}>
      {approx ? "~" : ""}2<Sup>{exp}</Sup>
      {suffix ? ` ${suffix}` : ""}
    </span>
  );
}

export function FieldStar({ exp }: { exp: ReactNode }) {
  return (
    <span className="whitespace-nowrap">
      𝔽
      <Sub>
        p
        <sup className="text-[0.82em] leading-none relative -top-[0.32em] align-baseline ml-[0.5px]">
          {exp}
        </sup>
      </Sub>
      <Sup>*</Sup>
    </span>
  );
}

/** Formats Vault key names containing Unicode G₁ with native Archivo `<Sub>1</Sub>`. */
export function renderVaultKeyName(name: string): ReactNode {
  if (!name.includes("G₁")) return name;
  const parts = name.split("G₁");
  return (
    <>
      {parts[0]}G<Sub>1</Sub>
      {parts.slice(1).join("G₁")}
    </>
  );
}

const MATH_TOKEN_RE =
  /(F_\{p\^(\d+)\}|K_\{([0-9,]+)\}|Phi_(\d+)|sqrt\((\d+)\)|([A-Za-z0-9]+)\^([0-9.]+)|([A-Za-z])_(\d+))/g;

/**
 * Renders lightweight inline math tokens (`2^127`, `GF(p^12)`, `G_1`, `F_{p^2}`,
 * `K_{3,7}`, `Phi_8`, `sqrt(6)`) using native Archivo `<Sup>` / `<Sub>` glyphs.
 */
export function renderMathInline(text: string): ReactNode {
  const nodes: ReactNode[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  MATH_TOKEN_RE.lastIndex = 0;

  while ((match = MATH_TOKEN_RE.exec(text)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(text.slice(lastIdx, match.index));
    }
    const key = match.index;
    if (match[2]) {
      // F_{p^k}
      nodes.push(
        <span key={key} className="whitespace-nowrap">
          F
          <Sub>
            p<sup className="text-[0.82em] leading-none relative -top-[0.32em] align-baseline ml-[0.5px]">{match[2]}</sup>
          </Sub>
        </span>
      );
    } else if (match[3]) {
      // K_{3,7}
      nodes.push(
        <span key={key} className="whitespace-nowrap">
          K<Sub>{match[3]}</Sub>
        </span>
      );
    } else if (match[4]) {
      // Phi_8
      nodes.push(
        <span key={key} className="whitespace-nowrap">
          Φ<Sub>{match[4]}</Sub>
        </span>
      );
    } else if (match[5]) {
      // sqrt(6)
      nodes.push(
        <span key={key} className="whitespace-nowrap">
          √{match[5]}
        </span>
      );
    } else if (match[6] && match[7]) {
      // base^exp
      nodes.push(
        <span key={key} className="whitespace-nowrap">
          {match[6]}
          <Sup>{match[7]}</Sup>
        </span>
      );
    } else if (match[8] && match[9]) {
      // base_sub
      nodes.push(
        <span key={key} className="whitespace-nowrap">
          {match[8]}
          <Sub>{match[9]}</Sub>
        </span>
      );
    }
    lastIdx = match.index + match[0].length;
  }

  if (lastIdx === 0) return text;
  if (lastIdx < text.length) {
    nodes.push(text.slice(lastIdx));
  }
  return <>{nodes}</>;
}
