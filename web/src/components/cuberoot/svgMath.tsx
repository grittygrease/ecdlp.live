import type { ReactNode } from "react";

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - (1 - x) * (1 - x) * (1 - x);
}

/**
 * Clean typographic SVG superscript. Pass non-empty `after` text whenever more characters follow
 * so Chromium always applies the baseline reset tspan reliably.
 */
export function SvgSup({ exp, after }: { exp: ReactNode; after?: ReactNode }) {
  return (
    <>
      <tspan dy="-3.2" fontSize="0.72em">
        {exp}
      </tspan>
      {after !== undefined && after !== "" && <tspan dy="3.2">{after}</tspan>}
    </>
  );
}

/** Clean typographic SVG subscript with reliable baseline reset when `after` is non-empty. */
export function SvgSub({ sub, after }: { sub: ReactNode; after?: ReactNode }) {
  return (
    <>
      <tspan dy="2.5" fontSize="0.72em">
        {sub}
      </tspan>
      {after !== undefined && after !== "" && <tspan dy="-2.5">{after}</tspan>}
    </>
  );
}
