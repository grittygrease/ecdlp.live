import { useMemo } from "react";
import { Sub, Sup } from "@/components/MathText";
import { buildKiltzTraceForSecret, formatVec4 } from "@/lib/kiltzTrace";

interface Plate1UpgradeSideBySideProps {
  secretD: number;
  onInspectInWalkthrough?: () => void;
}

/**
 * Concise side-by-side comparison for Stage I (no duplicate canvas/SVG widgets):
 * Contrasts Zhang's 5-round binary search against Kiltz's one-shot 4D zero-wall test
 * synced live to secretD, with a minimal link to orbit the 3D 7x7x7 cube in #sequence.
 */
export function Plate1UpgradeSideBySide({
  secretD,
  onInspectInWalkthrough,
}: Plate1UpgradeSideBySideProps) {
  const kiltzTrace = useMemo(() => buildKiltzTraceForSecret(secretD), [secretD]);

  return (
    <div className="lg:col-span-12 pt-5 mt-1 border-t border-ink/12 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1.5">
        <h3 className="font-editorial italic text-base font-medium tracking-[-0.01em] text-ink leading-snug">
          How Kiltz replaces 20 Questions with four 4D walls
        </h3>
        {onInspectInWalkthrough && (
          <button
            type="button"
            onClick={onInspectInWalkthrough}
            className="text-xs text-moss hover:underline underline-offset-2 cursor-pointer"
          >
            Inspect 4D walls in walkthrough ↑
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        <div className="space-y-2 border-t border-oxblood/35 pt-3">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-sans text-xs font-semibold text-oxblood">
              1st · Zhang (Dec 15 · L<Sub>q</Sub>[1/2, √12])
            </span>
            <span className="font-mono text-[11px] text-ink-muted">5 rounds · spike Ω</span>
          </div>
          <p className="text-xs leading-[1.65] text-ink-body">
            Five rounds of binary search narrow{" "}
            <code className="font-mono text-[11px] text-ink">[0, 19)</code> to{" "}
            <code className="font-mono text-[11px] text-ink">d = {secretD}</code> using an
            elliptic-net spike <code className="font-mono text-[11px] text-ink">Ω</code> that
            vanishes everywhere else. Expanding its denominator doubles the digit depth to{" "}
            <code className="font-mono text-[11px] text-ink">2g</code> and adds a{" "}
            <code className="font-mono text-[11px] text-ink">
              Y<Sup>2</Sup>
            </code>{" "}
            curve-interpolation cost (
            <code className="font-mono text-[11px] text-oxblood">
              Y<Sup>6</Sup>
            </code>{" "}
            total).
          </p>
        </div>

        <div className="space-y-2 border-t border-moss/45 pt-3">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-sans text-xs font-semibold text-moss">
              2nd · Kiltz (Dec 16 · L<Sub>ℓ</Sub>[1/2, 2])
            </span>
            <span className="font-mono text-[11px] text-ink-muted">
              1-shot lock · X = {kiltzTrace.uniqueRoot}
            </span>
          </div>
          <p className="text-xs leading-[1.65] text-ink-body">
            Kiltz embeds the problem in 4D space (four copies of the curve), building two 4D
            vectors{" "}
            <code className="font-mono text-[11px] text-ink">
              u({secretD}) = {formatVec4(kiltzTrace.u)}
            </code>{" "}
            and <code className="font-mono text-[11px] text-ink">v({secretD})</code> from{" "}
            <code className="font-mono text-[11px] text-ink">P</code> and{" "}
            <code className="font-mono text-[11px] text-ink">Q</code> without knowing{" "}
            <code className="font-mono text-[11px] text-ink">d</code>. They define four
            perpendicular integer walls <code className="font-mono text-[11px] text-ink">M</code>{" "}
            where the secret vector vanishes. Because 4D space cannot be drawn directly, the
            walkthrough above fixes the fourth coordinate (
            <code className="font-mono text-[11px] text-ink">
              z<Sub>4</Sub> = 2
            </code>
            ) to take a 3D{" "}
            <code className="font-mono text-[11px] text-ink">7×7×7</code> slice where each wall
            carves <code className="font-mono text-[11px] text-ink">49</code> zeros (plus a
            horizontal{" "}
            <code className="font-mono text-[11px] text-ink">
              z<Sub>3</Sub> = 1
            </code>{" "}
            reference plane), and combining primes builds one check{" "}
            <code className="font-mono text-[11px] text-ink">
              F(W, u(X)) ≡ W<Sup>4</Sup> (mod 19)
            </code>{" "}
            that fits all four walls only at{" "}
            <code className="font-mono text-[11px] text-moss font-semibold">
              X = {kiltzTrace.uniqueRoot}
            </code>
            .
          </p>
        </div>
      </div>
    </div>
  );
}

interface Plate4UpgradeSideBySideProps {
  onInspectInWalkthrough?: () => void;
}

/**
 * Concise Stage IV comparison ledger (Kiltz Section 1.1):
 * Explains in plain language why nesting two sums cuts the constant from sqrt(12) to 2,
 * backed by the 4-row booktabs ledger and a jump link to the 3D nested gimbal in #sequence.
 */
export function Plate4UpgradeSideBySide({
  onInspectInWalkthrough,
}: Plate4UpgradeSideBySideProps) {
  return (
    <section
      id="plate-budget"
      className="pt-6 border-t border-ink/12 space-y-5 scroll-mt-20"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1.5">
        <h2 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink leading-tight">
          Why nesting two sums cuts the constant from √12 to 2
        </h2>
        {onInspectInWalkthrough && (
          <button
            type="button"
            onClick={onInspectInWalkthrough}
            className="text-xs text-moss hover:underline underline-offset-2 cursor-pointer"
          >
            Inspect nested sums in walkthrough ↑
          </button>
        )}
      </div>

      <p className="max-w-[68ch] text-sm leading-relaxed text-ink-body">
        Both methods split an <code className="font-mono text-xs text-ink">n</code>-bit secret key
        into <code className="font-mono text-xs text-ink">d</code> blocks of size{" "}
        <code className="font-mono text-xs text-ink">
          Y ≈ 2<Sup>n/d</Sup>
        </code>{" "}
        and reuse the same bell-weighted phase sums from Plates II to IV. Kiltz removes both the{" "}
        <code className="font-mono text-xs text-oxblood">
          Y<Sup>2</Sup>
        </code>{" "}
        curve interpolation and half the digit levels, dropping the{" "}
        <code className="font-mono text-xs text-ink">Y</code> multiplier from{" "}
        <code className="font-mono text-xs text-oxblood">
          Y<Sup>6</Sup>
        </code>{" "}
        to{" "}
        <code className="font-mono text-xs text-moss">
          Y<Sup>2</Sup>
        </code>
        . To keep arrow cancellation alive without the denominator expansion, Kiltz runs an inner
        sum along <code className="font-mono text-xs text-ink">v(x)P</code> inside an outer sum
        along <code className="font-mono text-xs text-ink">u(x)P</code> with matching scaling,
        needing only{" "}
        <code className="font-mono text-xs text-ink">
          2<Sup>O(√log ℓ)</Sup>
        </code>{" "}
        inner runs.
      </p>

      {/* Compact 4-row booktabs ledger matching Kiltz Section 1.1 */}
      <div className="overflow-x-auto">
        <table className="w-full sm:table-fixed text-left border-collapse text-xs border-t border-t-ink/24 border-b border-b-ink/12">
          <thead>
            <tr className="border-b border-ink/12 text-[11px] text-ink-muted">
              <th className="py-2 pr-3 font-medium sm:w-[24%]">Pipeline stage</th>
              <th className="py-2 px-3 font-medium sm:w-[20%] text-oxblood">1st · Zhang (Dec 15)</th>
              <th className="py-2 px-3 font-medium sm:w-[20%] text-moss">2nd · Kiltz (Dec 16)</th>
              <th className="py-2 pl-3 font-medium sm:w-[36%]">What changed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink/12 font-mono text-[11px] tabular">
            <tr>
              <td className="py-2 pr-3 font-sans font-medium text-ink">
                Curve interpolations (II)
              </td>
              <td className="py-2 px-3 text-oxblood">
                Y<Sup>2</Sup>
              </td>
              <td className="py-2 px-3 text-moss font-semibold">1</td>
              <td className="py-2 pl-3 font-sans text-ink-body">
                Precompute [c]([B<Sup>j</Sup>]P); read a single trace on E<Sup>4</Sup>
              </td>
            </tr>
            <tr>
              <td className="py-2 pr-3 font-sans font-medium text-ink">
                Frequencies per point (III)
              </td>
              <td className="py-2 px-3 text-oxblood">
                Y<Sup>4</Sup> = (B<Sup>2</Sup>)<Sup>2g</Sup>
              </td>
              <td className="py-2 px-3 text-moss font-semibold">
                Y<Sup>2</Sup> = (B<Sup>2</Sup>)<Sup>g</Sup>
              </td>
              <td className="py-2 pl-3 font-sans text-ink-body">
                Drop denominator series; digit levels fall from 2g to g
              </td>
            </tr>
            <tr>
              <td className="py-2 pr-3 font-sans font-medium text-ink">Cost per frequency</td>
              <td className="py-2 px-3 text-ink">
                n<Sup>d/2</Sup>
              </td>
              <td className="py-2 px-3 text-ink">
                n<Sup>d/2</Sup>
              </td>
              <td className="py-2 pl-3 font-sans text-ink-body">
                Same smoothed interval check across d radix-Y blocks
              </td>
            </tr>
            <tr className="bg-paper-lift">
              <td className="py-2 pr-3 font-sans font-semibold text-ink">
                Total (omitting 2<Sup>O(√n)</Sup>)
              </td>
              <td className="py-2 px-3 text-oxblood font-semibold">
                Y<Sup>6</Sup>n<Sup>d/2</Sup> → √12
              </td>
              <td className="py-2 px-3 text-moss font-semibold">
                Y<Sup>2</Sup>n<Sup>d/2</Sup> → 2
              </td>
              <td className="py-2 pl-3 font-sans text-ink-body">
                Nested u(x)P → v(x)P sums keep cancellation alive on all curves
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
