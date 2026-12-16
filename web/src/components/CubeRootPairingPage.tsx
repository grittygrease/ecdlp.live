import { useCallback, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ArrowLeft, ArrowRight, Play } from "@/components/icons";
import { CubeRootExposurePlate } from "@/components/CubeRootExposurePlate";
import { CubeRootTheatre, type CubeRootAct } from "@/components/CubeRootTheatre";
import { FieldStar, Pow2, Sub, Sup } from "@/components/MathText";

interface ChapterNote {
  readonly act: CubeRootAct;
  readonly number: string;
  readonly heading: string;
  readonly body: string;
  readonly detail: string;
}

const CHAPTERS: readonly ChapterNote[] = [
  {
    act: 0,
    number: "Act 1",
    heading: "Field addition folds d exponents into one base-field fingerprint",
    body: "Pollard's rho treats a group as a black box. You can only multiply elements, so generic search stops at the square root of the group order r. Inside a pairing's target field, elements can also be added. Suppose r - 1 has a divisor d near r^(1/3) that is a multiple of the embedding degree k. Summing an element's powers over the order-d subgroup H yields a Gaussian period T(x). That sum depends only on the H-coset of the exponent and collapses into the base field F_p.",
    detail:
      "On BLS12-381 (r ~ 2^255, k = 12), smooth factors in r - 1 give a subgroup H of size d ~ 2^77. That folds 2^255 exponents into roughly 2^178 cosets. Combining L = 56 random multipliers removes accidental collisions unconditionally, with zero heuristic assumptions.",
  },
  {
    act: 1,
    number: "Act 2",
    heading: "A geometric walk packs M fingerprints into one rational fraction",
    body: "Evaluating one Gaussian period directly costs d additions. Computing M ~ r^(1/3) fingerprints one by one would cost d * M ~ r^(2/3), slower than Pollard's rho. The speed comes from walking along a geometric progression u * v^j instead of independent points. Each orbit term becomes a geometric series u^h / (1 - v^h X). Adding all d fractions inside a binary subproduct tree yields one rational function N(X) / D(X) in O~(d) operations.",
    detail:
      "Pairing Frobenius conjugates at the leaves forces every higher node into the base field F_p[X] instead of F_{p^k}[X]. That cuts both memory and FFT work by a factor of k.",
  },
  {
    act: 2,
    number: "Act 3",
    heading: "Power-series expansion streams two birthday lists in cube-root time",
    body: "Once N(X) and D(X) are built, the rest is fast polynomial algebra. Inverting D(X) by Newton's method and multiplying by N(X) streams M fingerprints at once in O~(d + M) operations. One stream starts from the known base g, and a second starts from the target z = g^a. Because only (r - 1) / d ~ r^(2/3) cosets exist, two lists of length M ~ r^(1/3) collide with constant probability.",
    detail:
      "Cheon's 2006 attack required a protocol or trusted setup to supply auxiliary powers g^(a^d). Field addition inside F_{p^k} removes that requirement: the attacker builds every coset sum from a single plain target z.",
  },
  {
    act: 3,
    number: "Act 4",
    heading: "One binary search inside H unlocks the secret scalar",
    body: "A verified collision between stream step j and stream step k pins down the secret up to one shift h in H. Specifically, a * e_B == h * e_A (mod r). Raising the target z to e_B * e_A^-1 mod r isolates g^h directly. One binary search in the sorted size-d table takes O(log d) comparisons and reveals both h and the exact secret a.",
    detail:
      "The catch is storage. Holding the subproduct tree, lookup table, and length-M collision lists takes Omega(r^(1/3)) memory, around 2^96 bytes on BLS12-381. The attack slashes total operation count rather than breaking deployed keys today.",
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
            <a href="#exposure" className="hover:text-oxblood transition-colors">
              Deployed curves ↓
            </a>
            <Link to="/pairings" className="hover:text-oxblood transition-colors">
              Pairing ladder →
            </Link>
          </div>
        </div>

        <h1 className="font-editorial text-[28px] sm:text-[34px] font-medium tracking-[-0.02em] text-ink leading-[1.08]">
          How the Dec 2026 cube-root pairing attack works
        </h1>

        <p className="text-sm text-ink-body leading-[1.7] max-w-[70ch]">
          In December 2026, Gautam Botrel demonstrated an unconditional{" "}
          <span className="font-mono text-xs text-ink">
            O~(r<Sup>1/3</Sup>)
          </span>{" "}
          discrete-logarithm attack on pairing target groups with smooth{" "}
          <span className="font-mono text-xs text-ink">r - 1</span>. On BLS12-381, total arithmetic
          work drops from Pollard&apos;s rho (<Pow2 exp={127} />) and heuristic STNFS (
          <Pow2 exp={108} />) to roughly <Pow2 exp={92.5} />–<Pow2 exp={95.9} />. The attack needs
          no auxiliary powers and no heuristic assumptions. Inside a pairing&apos;s target field{" "}
          <FieldStar exp="k" />, elements can be added as well as multiplied, letting one rational
          fraction stream millions of orbit sums at once. Press{" "}
          <span className="font-medium text-ink">Play all</span> to run the exact algebra live on a
          small supersingular pairing curve (
          <span className="font-mono text-xs text-ink">p = 1163, r = 97, d = 8</span>).
        </p>

        {/* Quiet 4-column specimen summary bar */}
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-5 gap-y-2.5 border-y border-ink/12 py-3 text-xs">
          <div>
            <dt className="text-ink-muted">BLS12-381 total work</dt>
            <dd className="mt-0.5 font-mono font-semibold text-oxblood tabular">
              ~<Pow2 exp={92.5} />–<Pow2 exp={95.9} />
            </dd>
          </div>
          <div>
            <dt className="text-ink-muted">Required RAM</dt>
            <dd className="mt-0.5 font-mono font-semibold text-ochre tabular">
              ~<Pow2 exp={96} /> B (unrealizable)
            </dd>
          </div>
          <div>
            <dt className="text-ink-muted">Extra assumptions</dt>
            <dd className="mt-0.5 text-ink font-medium">None (zero heuristics)</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Affected curves</dt>
            <dd className="mt-0.5 text-ink font-medium">
              Pairing curves with smooth <span className="whitespace-nowrap">r - 1</span>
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

      {/* Four concise plain-English chapters linked back to the theatre */}
      <section aria-label="Step-by-step explanation" className="space-y-6">
        <div className="space-y-1">
          <h2 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink">
            Why the four steps fit together
          </h2>
          <p className="text-sm text-ink-secondary max-w-[66ch] leading-relaxed">
            Each chapter below matches one act in the stage above. Click{" "}
            <span className="font-medium text-ink">Watch act</span> to replay that step from 0%.
          </p>
        </div>

        <div className="divide-y divide-ink/12 border-y border-ink/12">
          {CHAPTERS.map((ch) => (
            <article key={ch.act} className="py-5 grid sm:grid-cols-[120px_minmax(0,1fr)] gap-3 sm:gap-6">
              <div className="flex sm:flex-col items-baseline sm:items-start justify-between gap-2">
                <span className="font-editorial italic text-sm text-oxblood">{ch.number}</span>
                <button
                  type="button"
                  onClick={() => handleWatchAct(ch.act)}
                  className="inline-flex items-center gap-1 text-xs text-ink-secondary hover:text-oxblood transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Play className="h-2.5 w-2.5 fill-current" />
                  <span>Watch act ↑</span>
                </button>
              </div>
              <div className="space-y-2 max-w-[66ch]">
                <h3 className="text-base font-semibold tracking-[-0.01em] text-ink leading-snug">
                  {ch.heading}
                </h3>
                <p className="text-sm text-ink-body leading-[1.7]">{ch.body}</p>
                <p className="text-xs text-ink-muted leading-relaxed">{ch.detail}</p>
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
              F<Sub>r</Sub>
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
            Primary attribution: Gautam Botrel (Dec 2026), unconditional weighted Gaussian-period
            rational-series attack on smooth-(r - 1) pairing target groups (publicly demonstrated on
            BLS12-381, preprint under independent review). Historical ancestor: Jung Hee Cheon,
            &ldquo;Security Analysis of the Strong Diffie-Hellman Problem,&rdquo; EUROCRYPT 2006
            (which required auxiliary powers{" "}
            <code className="font-mono text-[11px]">g^(a^d)</code> from a trusted setup or oracle).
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
