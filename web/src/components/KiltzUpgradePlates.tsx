import { Sup } from "@/components/MathText";

/**
 * Concise Stage IV comparison ledger (Kiltz Section 1.1):
 * Summarizes why cutting Y^6 down to Y^2 drops the leading constant from sqrt(12) to 2
 * across every elliptic curve in a clean 4-row booktabs ledger.
 */
export function Plate4UpgradeSideBySide() {
  return (
    <section
      id="plate-budget"
      className="pt-6 border-t border-ink/12 space-y-5 scroll-mt-20"
    >
      <h2 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink leading-tight">
        Why nesting two sums cuts the constant from √12 to 2
      </h2>

      <p className="max-w-[68ch] text-sm leading-relaxed text-ink-body">
        Both methods split an <code className="font-mono text-xs text-ink">n</code>-bit secret key
        into <code className="font-mono text-xs text-ink">d</code> blocks of size{" "}
        <code className="font-mono text-xs text-ink">
          Y ≈ 2<Sup>n/d</Sup>
        </code>{" "}
        and reuse the same bell-weighted phase sums from Plates II and III. Kiltz removes both the{" "}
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
        .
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
                4D torus limit on E<Sup>4</Sup>; precompute [c]([B<Sup>j</Sup>]P) &amp; single
                level-4 trace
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
                Nested outer v(x)P → inner u(x)P sums preserve phase coherence on all curves
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
