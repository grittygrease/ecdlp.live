import { type ReactNode, useCallback, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ArrowLeft, ArrowRight, Play } from "@/components/icons";
import { CubeRootExposurePlate } from "@/components/CubeRootExposurePlate";
import { CubeRootTheatre, type CubeRootAct } from "@/components/CubeRootTheatre";
import { FieldStar, Pow2, Sub, Sup } from "@/components/MathText";

interface ChapterDeepDive {
  readonly act: CubeRootAct;
  readonly number: string;
  readonly shortLabel: string;
  readonly heading: string;
  readonly intuition: ReactNode;
  readonly formulaLabel: string;
  readonly formula: ReactNode;
  readonly scaleNote: ReactNode;
}

const CHAPTERS: readonly ChapterDeepDive[] = [
  {
    act: 0,
    number: "Act 1",
    shortLabel: "Fold",
    heading: "Field addition folds d separate keys into one base-field fingerprint",
    intuition: (
      <>
        Pollard&apos;s rho treats a group as a black box where you can only multiply elements, so generic
        search hits a wall at{" "}
        <span className="font-mono text-xs text-ink">
          r<Sup>1/2</Sup>
        </span>{" "}
        steps. A pairing moves the problem into a finite field{" "}
        <FieldStar exp="k" /> where elements can also be added. Whenever{" "}
        <span className="font-mono text-xs text-ink">r - 1</span> has a smooth divisor{" "}
        <span className="font-mono text-xs text-ink">d</span> near{" "}
        <span className="font-mono text-xs text-ink">
          r<Sup>1/3</Sup>
        </span>{" "}
        that is a multiple of the embedding degree <span className="font-mono text-xs text-ink">k</span>,
        the order-<span className="font-mono text-xs text-ink">d</span> subgroup{" "}
        <span className="font-mono text-xs text-ink">H</span> partitions the exponents into{" "}
        <span className="font-mono text-xs text-ink">(r - 1)/d</span> buckets. Summing the{" "}
        <span className="font-mono text-xs text-ink">d</span> powers{" "}
        <span className="font-mono text-xs text-ink">
          x<Sup>h</Sup>
        </span>{" "}
        for <span className="font-mono text-xs text-ink">h ∈ H</span> gives the same number for every key
        in the bucket, and Frobenius conjugates cancel all extension coordinates down into the base
        field{" "}
        <span className="font-mono text-xs text-ink">
          𝔽<Sub>p</Sub>
        </span>
        .
      </>
    ),
    formulaLabel: "Gaussian period",
    formula: (
      <>
        T(x) = Σ<Sub>h ∈ H</Sub> x<Sup>h</Sup> ∈ 𝔽<Sub>p</Sub> · invariant on every H-coset
      </>
    ),
    scaleNote: (
      <>
        On BLS12-381 (<span className="font-mono">r ≈ <Pow2 exp={255} /></span>,{" "}
        <span className="font-mono">k = 12</span>), smooth factors of{" "}
        <span className="font-mono">r - 1</span> yield a balanced subgroup near{" "}
        <span className="font-mono">d ≈ <Pow2 exp={85} /></span> (or{" "}
        <span className="font-mono">d ≈ <Pow2 exp={75} /></span> in the{" "}
        <span className="font-mono">L = 56</span> unconditional configuration), collapsing exponents into{" "}
        <span className="font-mono">~<Pow2 exp={170} />–<Pow2 exp={180} /></span> coset buckets.
      </>
    ),
  },
  {
    act: 1,
    number: "Act 2",
    shortLabel: "Tree",
    heading: "A geometric walk turns a d × M grid of sums into d + M work",
    intuition: (
      <>
        Computing one bucket fingerprint directly takes{" "}
        <span className="font-mono text-xs text-ink">d</span> additions, so computing{" "}
        <span className="font-mono text-xs text-ink">
          M ≈ r<Sup>1/3</Sup>
        </span>{" "}
        fingerprints one by one would cost{" "}
        <span className="font-mono text-xs text-ink">
          d × M ≈ r<Sup>2/3</Sup>
        </span>
        , slower than Pollard&apos;s rho. Instead, walk along a geometric progression{" "}
        <span className="font-mono text-xs text-ink">
          u · v<Sup>j</Sup>
        </span>
        . Looking down each orbit column <span className="font-mono text-xs text-ink">h</span>, every row
        multiplies by the same constant{" "}
        <span className="font-mono text-xs text-ink">
          v<Sup>h</Sup>
        </span>
        , turning the entire column into one geometric series{" "}
        <span className="font-mono text-xs text-ink">
          u<Sup>h</Sup> / (1 - v<Sup>h</Sup>X)
        </span>
        . Adding all <span className="font-mono text-xs text-ink">d</span> fractions inside a binary
        subproduct tree produces a single rational function{" "}
        <span className="font-mono text-xs text-ink">N(X)/D(X)</span> in{" "}
        <span className="font-mono text-xs text-ink">Õ(d)</span> operations, skipping all{" "}
        <span className="font-mono text-xs text-ink">d × M</span> interior cells.
      </>
    ),
    formulaLabel: "Generating function",
    formula: (
      <>
        Σ<Sub>j ≥ 0</Sub> T(u·v<Sup>j</Sup>) X<Sup>j</Sup> = Σ<Sub>h ∈ H</Sub> u<Sup>h</Sup> / (1 - v
        <Sup>h</Sup>X) = N(X) / D(X) ∈ 𝔽<Sub>p</Sub>[X]
      </>
    ),
    scaleNote: (
      <>
        Pairing Frobenius conjugates at the leaves forces every node from Level 1 onward into the base
        polynomial ring{" "}
        <span className="font-mono">
          𝔽<Sub>p</Sub>[X]
        </span>{" "}
        instead of{" "}
        <span className="font-mono">
          𝔽<Sub>p<Sup>k</Sup></Sub>[X]
        </span>
        , cutting both RAM and FFT arithmetic by a factor of <span className="font-mono">k</span>.
      </>
    ),
  },
  {
    act: 2,
    number: "Act 3",
    shortLabel: "Collide",
    heading: "Power-series expansion streams two birthday lists in cube-root time",
    intuition: (
      <>
        Once <span className="font-mono text-xs text-ink">N(X)</span> and{" "}
        <span className="font-mono text-xs text-ink">D(X)</span> are built, inverting{" "}
        <span className="font-mono text-xs text-ink">D(X)</span> by Newton&apos;s method and multiplying by{" "}
        <span className="font-mono text-xs text-ink">N(X)</span> unrolls{" "}
        <span className="font-mono text-xs text-ink">M</span> fingerprints in{" "}
        <span className="font-mono text-xs text-ink">Õ(M)</span> time. Run that engine twice: Stream A
        walks from the known generator <span className="font-mono text-xs text-ink">g</span>, and Stream
        B walks from the secret target{" "}
        <span className="font-mono text-xs text-ink">
          z = g<Sup>a</Sup>
        </span>
        . Because only{" "}
        <span className="font-mono text-xs text-ink">
          r/d ≈ r<Sup>2/3</Sup>
        </span>{" "}
        coset buckets exist, the birthday bound guarantees a match once both streams reach length{" "}
        <span className="font-mono text-xs text-ink">
          M ≈ √(r<Sup>2/3</Sup>) = r<Sup>1/3</Sup>
        </span>
        .
      </>
    ),
    formulaLabel: "Coset collision",
    formula: (
      <>
        T(g<Sup>eA</Sup>) = T(z<Sup>eB</Sup>) ⇒ a·e<Sub>B</Sub> ≡ e<Sub>A</Sub>·h (mod r) for one h ∈ H
      </>
    ),
    scaleNote: (
      <>
        Cheon&apos;s 2006 attack needed a protocol or trusted setup to supply auxiliary powers{" "}
        <span className="font-mono">
          g<Sup>a<Sup>d</Sup></Sup>
        </span>
        . Field addition inside{" "}
        <span className="font-mono">
          𝔽<Sub>p<Sup>k</Sup></Sub>
        </span>{" "}
        removes that requirement: the attacker builds both streams from a single plain target{" "}
        <span className="font-mono">z</span>.
      </>
    ),
  },
  {
    act: 3,
    number: "Act 4",
    shortLabel: "Recover",
    heading: "One binary search inside H unlocks the exact secret scalar",
    intuition: (
      <>
        A verified bucket collision leaves <span className="font-mono text-xs text-ink">d</span>{" "}
        surviving suspects for <span className="font-mono text-xs text-ink">a</span>, one for each shift{" "}
        <span className="font-mono text-xs text-ink">h ∈ H</span>. Raising the target{" "}
        <span className="font-mono text-xs text-ink">z</span> to{" "}
        <span className="font-mono text-xs text-ink">
          e<Sub>B</Sub> · e<Sub>A</Sub>
          <Sup>-1</Sup> mod r
        </span>{" "}
        isolates the exact unknown group element{" "}
        <span className="font-mono text-xs text-ink">
          w = g<Sup>h</Sup>
        </span>
        . Checking <span className="font-mono text-xs text-ink">w</span> against a pre-sorted table of{" "}
        <span className="font-mono text-xs text-ink">
          {"{"}(g<Sup>h</Sup>, h){"}"}
        </span>{" "}
        takes only{" "}
        <span className="font-mono text-xs text-ink">
          log<Sub>2</Sub>(d)
        </span>{" "}
        comparisons (3 cuts on our toy curve, and just 85 cuts on BLS12-381) to recover{" "}
        <span className="font-mono text-xs text-ink">h</span> and the exact secret{" "}
        <span className="font-mono text-xs text-ink">a</span>.
      </>
    ),
    formulaLabel: "Exact recovery",
    formula: (
      <>
        w = z<Sup>eB/eA</Sup> = g<Sup>h</Sup> ⇒ binary search in O(log d) ⇒ a ≡ h·e<Sub>A</Sub>·e
        <Sub>B</Sub>
        <Sup>-1</Sup> (mod r)
      </>
    ),
    scaleNote: (
      <>
        The catch is storage: holding the subproduct tree, sorted lookup table, and length-
        <span className="font-mono">M</span> birthday lists requires{" "}
        <span className="font-mono">
          Ω(r<Sup>1/3</Sup>)
        </span>{" "}
        RAM (~<Pow2 exp={96} /> B on BLS12-381), cutting total arithmetic while keeping deployed keys safe
        in practice.
      </>
    ),
  },
];

export function CubeRootPairingPage() {
  const [searchParams] = useSearchParams();
  const ogMode = searchParams.get("og") === "1";

  const [activeAct, setActiveAct] = useState<CubeRootAct>(ogMode ? 2 : 0);
  const [playTrigger, setPlayTrigger] = useState<number>(0);

  const handleWatchAct = useCallback((act: CubeRootAct) => {
    setActiveAct(act);
    setPlayTrigger((n) => n + 1);
    document.getElementById("theatre")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  return (
    <main className="mx-auto w-full max-w-[920px] flex-1 px-5 pt-7 sm:px-8 pb-16 space-y-11">
      {/* Editorial masthead */}
      <header className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
          <Link
            to="/algorithms#pairings"
            className="inline-flex items-center gap-1.5 py-1 hover:text-oxblood transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to algorithms</span>
          </Link>
          <div className="flex flex-wrap items-center gap-4">
            <a href="#deep-dives" className="hover:text-oxblood transition-colors">
              4-act breakdown ↓
            </a>
            <a href="#exposure" className="hover:text-oxblood transition-colors">
              Deployed curves ↓
            </a>
            <Link to="/pairings" className="hover:text-oxblood transition-colors">
              Pairing ladder →
            </Link>
          </div>
        </div>

        <h1 className="font-editorial text-[28px] sm:text-[34px] font-medium tracking-[-0.02em] text-ink leading-[1.08] text-balance">
          How the Dec 2026 cube-root pairing attack works
        </h1>

        <p className="text-sm text-ink-body leading-[1.7] max-w-[66ch]">
          In December 2026, Gautam Botrel demonstrated an unconditional{" "}
          <span className="font-mono text-xs text-ink">
            Õ(r<Sup>1/3</Sup>)
          </span>{" "}
          attack on pairing target groups with smooth{" "}
          <span className="font-mono text-xs text-ink">r - 1</span>. Addition inside{" "}
          <FieldStar exp="k" /> folds orbits into one rational fraction, cutting total work while
          hitting a steep RAM wall.
        </p>

        {/* Quiet 4-column specimen summary bar */}
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-5 gap-y-2.5 border-y border-ink/12 py-3 text-xs">
          <div>
            <dt className="text-ink-muted">BLS12-381 work</dt>
            <dd className="mt-0.5 font-mono font-semibold text-oxblood tabular">
              ~<Pow2 exp={92.5} />–<Pow2 exp={95.9} />
            </dd>
          </div>
          <div>
            <dt className="text-ink-muted">Required RAM</dt>
            <dd className="mt-0.5 font-mono font-semibold text-ochre tabular">
              ~<Pow2 exp={96} /> B
            </dd>
          </div>
          <div>
            <dt className="text-ink-muted">Assumptions</dt>
            <dd className="mt-0.5 text-ink font-medium">None</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Affected curves</dt>
            <dd className="mt-0.5 text-ink font-medium">
              Smooth <span className="whitespace-nowrap">r - 1</span> pairings
            </dd>
          </div>
        </dl>
      </header>

      {/* Unified 4-act interactive SVG theatre (single stage, zero duplicates) */}
      <CubeRootTheatre
        activeAct={activeAct}
        onChangeAct={setActiveAct}
        playTrigger={playTrigger}
        ogMode={ogMode}
      />

      {/* Visible 4-act plain-English deep dives synced to the interactive theatre above */}
      <section id="deep-dives" aria-label="Step-by-step algebraic breakdown" className="border-t border-ink/12 pt-8 space-y-6 scroll-mt-16">
        <div className="space-y-1.5 max-w-[64ch]">
          <h2 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink leading-tight">
            Why each act works
          </h2>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Plain-English mechanics and exact formulas behind each step in the animation above.
          </p>
        </div>

        <div className="divide-y divide-ink/12 border-t border-ink/12">
          {CHAPTERS.map((ch) => (
            <article key={ch.act} className="py-6 grid sm:grid-cols-[136px_minmax(0,1fr)] gap-3 sm:gap-6">
              <div className="flex sm:flex-col items-baseline sm:items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="font-editorial italic text-sm text-oxblood">{ch.number}</div>
                  <div className="text-xs text-ink-muted">{ch.shortLabel}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleWatchAct(ch.act)}
                  className="inline-flex items-center gap-1.5 text-xs text-ink-secondary hover:text-oxblood transition-colors cursor-pointer whitespace-nowrap min-h-[34px] sm:min-h-0 touch-manipulation"
                >
                  <Play className="h-2.5 w-2.5 fill-current" />
                  <span>Replay act ↑</span>
                </button>
              </div>
              <div className="space-y-3 max-w-[66ch]">
                <h3 className="text-base font-semibold tracking-[-0.01em] text-ink leading-snug">
                  {ch.heading}
                </h3>
                <p className="text-sm text-ink-body leading-[1.7]">{ch.intuition}</p>
                <div className="border-l-2 border-oxblood/45 bg-paper-lift/65 pl-3 pr-3 py-2 space-y-0.5">
                  <div className="text-[11px] font-medium text-ink-muted">{ch.formulaLabel}</div>
                  <div className="font-mono text-xs text-ink break-words leading-relaxed">{ch.formula}</div>
                </div>
                <p className="text-xs text-ink-muted leading-relaxed">{ch.scaleNote}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Isolated deployed-curves Work vs. Memory plate */}
      <CubeRootExposurePlate />

      {/* Practical context, design lesson, and cross-links */}
      <section className="border-t border-ink/12 pt-7 space-y-4">
        <h2 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink">
          Design takeaway and references
        </h2>
        <div className="space-y-3 text-sm text-ink-body leading-[1.7] max-w-[68ch]">
          <p>
            Zero-knowledge proof systems often pick pairing curves where a large power of 2 divides{" "}
            <code className="font-mono text-xs text-ink">r - 1</code>. That choice lets fast radix-2
            FFTs run natively over{" "}
            <code className="font-mono text-xs text-ink">
              𝔽<Sub>r</Sub>
            </code>
            . Cyclotomic pairing families such as BLS12 and BLS24 also split{" "}
            <code className="font-mono text-xs text-ink">r - 1</code> algebraically in the curve
            seed <code className="font-mono text-xs text-ink">u</code>. Under total-operation
            accounting, that smoothness caps unconditional security near{" "}
            <code className="font-mono text-xs text-ink">
              r<Sup>1/3</Sup>
            </code>
            . Non-pairing curves (P-256, secp256k1, Ed25519) have no small finite-field ring
            embedding and remain untouched.
          </p>
          <p className="text-xs text-ink-muted leading-relaxed">
            Sources: Gautam Botrel (Dec 2026), weighted Gaussian-period rational-series attack
            (preprint under independent review); Jung Hee Cheon, &ldquo;Security Analysis of the
            Strong Diffie-Hellman Problem,&rdquo; EUROCRYPT 2006.
          </p>
        </div>

        <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
          <Link
            to="/subexponential"
            className="inline-flex items-center gap-1 text-oxblood hover:underline underline-offset-2"
          >
            <span>Compare: Dec 2026 prime-field subexponential walkthrough</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
          <Link
            to="/pairings"
            className="inline-flex items-center gap-1 text-ink-secondary hover:text-oxblood transition-colors"
          >
            <span>Browse live pairing challenges</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </section>
    </main>
  );
}
