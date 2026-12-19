import { ALL_CURVES, formatWorkAscii, getCurveMeta, type CurveId } from "./curves";
import { formatNotifyDurationMs } from "./notify";
import { SOLVER_LINKS, lookupSolverLinks, type SolverLinkRegistry } from "./solverLinks";

export interface HistoricalBenchmarkContext {
  /** Concise historical comparison sentence for first-ever or major record breaks */
  benchmarkNote: string;
  /** Compact comparison clause for tighter 280-char templates */
  shortBenchmark: string;
  /** Real-world systems affected (for production canary curves) */
  productionScope?: string;
}

/**
 * Plain-English context and historical milestones for significant curves.
 * Explains in layman's terms what each curve represents and why breaking it
 * is interesting, leaving technical parameters and proofs on the website.
 */
export const CURVE_HISTORICAL_BENCHMARKS: Partial<Record<CurveId, HistoricalBenchmarkContext>> = {
  "ecdlp-96": {
    benchmarkNote: "This 96-bit test curve is well past laptop range and typically needs a cluster of GPUs to crack.",
    shortBenchmark: "96-bit GPU-cluster test curve",
  },
  "eccp-109": {
    benchmarkNote: "In 2002, cracking this 109-bit Certicom puzzle took 10,000 volunteers' PCs 549 days.",
    shortBenchmark: "took 10,000 PCs 549 days in 2002",
  },
  secp112r1: {
    benchmarkNote: "In 2009, researchers set a world record cracking this curve with 200 PlayStation 3s over 6 months.",
    shortBenchmark: "2009 record: 200 PlayStation 3s over 6 months",
  },
  curve125: {
    benchmarkNote: "This 125-bit curve is roughly 45x harder than the famous 2009 PlayStation 3 world record.",
    shortBenchmark: "roughly 45x harder than the 2009 PS3 world record",
  },
  "eccp-131": {
    benchmarkNote: "Certicom's 1997 131-bit puzzle (over 500x harder than the 2009 PS3 record) had never been cracked publicly.",
    shortBenchmark: "unsolved 1997 Certicom puzzle, over 500x past 2009's record",
  },
  secp144k1: {
    benchmarkNote: "A smaller cousin of Bitcoin's curve, tens of thousands of times harder than the 2009 PS3 world record.",
    shortBenchmark: "smaller cousin of Bitcoin's curve",
  },
  p160: {
    benchmarkNote: "A classic 160-bit curve millions of times harder than the 2009 record, long out of reach for public hardware.",
    shortBenchmark: "classic 160-bit curve long out of reach for public hardware",
  },
  p192: {
    benchmarkNote: "A retired US government (NIST) standard curve that had never been broken publicly.",
    shortBenchmark: "retired US government NIST standard curve",
  },
  "ss-68": {
    benchmarkNote: "A small pairing test curve showing how extra mathematical structure opens shortcuts.",
    shortBenchmark: "small pairing test curve with math shortcuts",
  },
  "ss-192": {
    benchmarkNote: "Its 192-bit key looks strong on paper, yet pairing shortcuts let solvers bypass its size.",
    shortBenchmark: "192-bit pairing curve bypassed by math shortcuts",
  },
  "ss-224": {
    benchmarkNote: "A 224-bit pairing curve whose extra structure lets solvers sidestep its large key size.",
    shortBenchmark: "224-bit pairing curve weakened by math shortcuts",
  },
  "bn-96": {
    benchmarkNote: "A miniature test version of the pairing curve family used in Ethereum zero-knowledge proofs.",
    shortBenchmark: "mini cousin of Ethereum's ZK pairing curve",
  },
  "ss-256": {
    benchmarkNote: "Same 256-bit key size as Bitcoin, yet its pairing structure opens a shortcut that makes it crackable today.",
    shortBenchmark: "Bitcoin-sized key weakened by pairing shortcuts",
  },
  "char3-97": {
    benchmarkNote: "A classic characteristic-3 pairing curve whose small base prime lets specialized attacks bypass its 151-bit group size.",
    shortBenchmark: "classic characteristic-3 pairing benchmark",
  },
  "mnt4-126": {
    benchmarkNote: "A smaller cousin of the pairing curves built for recursive zero-knowledge proofs.",
    shortBenchmark: "mini cousin of recursive-ZK pairing curves",
  },
  "mnt6-124": {
    benchmarkNote: "A miniature test version of the MNT6 pairing family used in zero-knowledge proof systems.",
    shortBenchmark: "mini MNT6 zero-knowledge pairing curve",
  },
  "ss-320": {
    benchmarkNote: "Its 320-bit key is larger than Bitcoin's, yet pairing shortcuts still bring it within reach of modern hardware.",
    shortBenchmark: "320-bit key larger than Bitcoin's, weakened by pairing shortcuts",
  },
  "cp3-240": {
    benchmarkNote: "A 240-bit Cocks-Pinch pairing test curve measuring where general pairing attacks start to bite.",
    shortBenchmark: "240-bit Cocks-Pinch pairing frontier curve",
  },
  "mnt6-159": {
    benchmarkNote: "A 159-bit pairing curve from the zero-knowledge family, sitting near the edge of modern attacks.",
    shortBenchmark: "159-bit MNT6 zero-knowledge pairing frontier curve",
  },
  "ss-384": {
    benchmarkNote: "Same 384-bit key size as high-security web encryption, yet pairing shortcuts open a path past that size.",
    shortBenchmark: "384-bit pairing curve bypassed by math shortcuts",
  },
  "bls12-184": {
    benchmarkNote: "A miniature cousin of BLS12-381 (used by Ethereum and Zcash) built to test new pairing shortcuts. Real-world 381-bit keys stay safe.",
    shortBenchmark: "mini cousin of Ethereum's BLS12-381 (real-world keys stay safe)",
  },
  "bn-128": {
    benchmarkNote: "A half-size cousin of Ethereum's BN254 pairing curve, sitting well past the last public pairing record from 2017.",
    shortBenchmark: "half-size cousin of Ethereum's BN254, past 2017's pairing record",
  },
  "char3-163": {
    benchmarkNote: "Its 259-bit group is larger than Bitcoin's curve, yet characteristic-3 pairing shortcuts sharply cut its security.",
    shortBenchmark: "259-bit characteristic-3 pairing curve, bigger group than Bitcoin's",
  },
  "ss-512": {
    benchmarkNote: "A 512-bit pairing curve from early identity-based encryption, showing how pairing shortcuts shrink large keys.",
    shortBenchmark: "classic 512-bit identity-based pairing curve",
  },
  "ss-512-trapdoor": {
    benchmarkNote: "A deliberate backdoor-demo curve (separate from our verifiable main ladders) showing why hidden curve choices matter.",
    shortBenchmark: "deliberate backdoor demo, separate from verifiable SS-512",
  },
  "mnt4-298": {
    benchmarkNote: "A retired real-world zero-knowledge proof curve (from early libsnark) that had never been cracked publicly.",
    shortBenchmark: "retired libsnark zero-knowledge curve, never broken publicly",
  },
  "bls12-256": {
    benchmarkNote: "The final pairing stepping stone before Ethereum's live BN254 curve, never cracked publicly before.",
    shortBenchmark: "final pairing stepping stone before Ethereum's BN254",
  },
  fourq: {
    benchmarkNote: "FourQ is a high-speed elliptic curve designed for 128-bit real-world security.",
    shortBenchmark: "FourQ high-speed production curve",
    productionScope: "FourQ high-speed elliptic curve cryptography",
  },
  ed25519: {
    benchmarkNote: "Curve25519 / Ed25519 protects SSH logins, Signal messaging, WireGuard VPNs, and HTTPS connections.",
    shortBenchmark: "SSH, Signal, WireGuard, and HTTPS",
    productionScope: "SSH, Signal, WireGuard, and HTTPS",
  },
  secp256k1: {
    benchmarkNote: "secp256k1 secures Bitcoin and Ethereum wallets and transaction signatures.",
    shortBenchmark: "Bitcoin and Ethereum wallets",
    productionScope: "Bitcoin and Ethereum signatures",
  },
  p256: {
    benchmarkNote: "NIST P-256 secures HTTPS websites, Passkeys, and WebAuthn logins across the internet.",
    shortBenchmark: "HTTPS websites, Passkeys, and WebAuthn",
    productionScope: "HTTPS websites, Passkeys, and WebAuthn",
  },
  brainpoolp256r1: {
    benchmarkNote: "BrainpoolP256r1 secures European national eID cards and German BSI standards.",
    shortBenchmark: "European eID cards and German BSI standards",
    productionScope: "European eID cards and German BSI standards",
  },
  p384: {
    benchmarkNote: "NIST P-384 secures high-assurance government networks and enterprise HTTPS.",
    shortBenchmark: "high-security government and web encryption",
    productionScope: "high-security government and web encryption",
  },
  ed448: {
    benchmarkNote: "Ed448 / X448 provides high-margin encryption for TLS 1.3 and modern secure messaging.",
    shortBenchmark: "high-margin TLS 1.3 and Ed448/X448 encryption",
    productionScope: "high-margin TLS 1.3 and Ed448/X448 encryption",
  },
  p521: {
    benchmarkNote: "NIST P-521 is the highest-margin standard elliptic curve on the public ladder.",
    shortBenchmark: "high-assurance NIST P-521 certificates",
    productionScope: "high-assurance NIST P-521 certificates",
  },
  rfc6509: {
    benchmarkNote: "RFC 6509 MIKEY-SAKKE is standardized for encrypted emergency-services voice networks (3GPP MCPTT and UK ESN).",
    shortBenchmark: "RFC 6509 MIKEY-SAKKE encrypted voice systems",
    productionScope: "RFC 6509 MIKEY-SAKKE encrypted voice (3GPP MCPTT and UK ESN)",
  },
  bn254: {
    benchmarkNote: "BN254 powers Ethereum zero-knowledge proofs (pairing-specific; separate from Bitcoin and HTTPS).",
    shortBenchmark: "Ethereum zero-knowledge proofs (pairing-specific)",
    productionScope: "Ethereum zero-knowledge proofs (pairing-specific, not Bitcoin or HTTPS)",
  },
  "bls12-381": {
    benchmarkNote: "BLS12-381 secures Ethereum consensus, Zcash, and the public drand randomness beacons.",
    shortBenchmark: "Ethereum consensus, Zcash, and drand",
    productionScope: "Ethereum consensus, Zcash, and drand beacons",
  },
  "bls24-509": {
    benchmarkNote: "BLS24-509 is a high-security pairing curve built for 192-bit zero-knowledge proof systems.",
    shortBenchmark: "high-security zero-knowledge pairing curve",
    productionScope: "high-security zero-knowledge proof systems",
  },
};

export interface SubmissionTemplateVars {
  curveId: CurveId;
  curveName: string;
  bits: number;
  work: string;
  handle: string;
  solveStr: string;
  solveMs: number;
  computeNote: string;
  prevStr: string | null;
  prevMs: number | null;
  speedupLabel: string | null;
  savedStr: string | null;
  challengeLabel: string;
  prevPhrase: string;
  isPrevious: boolean;
  round: number;
  proofUrl: string;
  benchmark: HistoricalBenchmarkContext | null;
}

export interface DailyDropTemplateVars {
  label: string;
  challengeNum: number | null;
  round: number;
  curveCount: number;
  primeCount: number;
  pairingCount: number;
  hardestPrimeName: string;
  u6: string;
  u4: string;
  uShort: string;
  origin: string;
}

export interface UpcomingTemplateVars {
  label: string;
  countdown: string;
  round: number;
  curveCount: number;
  debutNote: string;
  u5: string;
  u3: string;
  origin: string;
}

export type TweetCandidateBuilder<T> = (v: T) => string[];

/**
 * Formats a solver's handle for X posts. Only handles with a reviewed entry in
 * `solverLinks.json` receive an `@mention` (using their mapped X username); unmapped
 * handles stay plain text so unrelated X accounts are never tagged.
 */
export function formatXHandleMention(
  handle: string,
  registry: SolverLinkRegistry = SOLVER_LINKS
): string {
  const clean = handle.trim().replace(/^@+/, "");
  if (clean.length === 0) return "";
  const links = lookupSolverLinks(registry, clean);
  return links?.x ? `@${links.x}` : clean;
}

/** Formats a clean speedup multiplier (e.g. "12x", "2.4x") when previous > current. */
export function formatSpeedupMultiple(prevMs: number, solveMs: number): string | null {
  if (!Number.isFinite(prevMs) || !Number.isFinite(solveMs) || solveMs <= 0 || prevMs <= solveMs) {
    return null;
  }
  const ratio = prevMs / solveMs;
  if (ratio >= 10) return `${Math.round(ratio)}x`;
  if (ratio >= 1.5) return `${ratio.toFixed(1).replace(/\.0$/, "")}x`;
  return null;
}

export function isMilestoneChallengeNumber(num: number | null): boolean {
  if (num === null || num < 10) return false;
  return num === 10 || num === 25 || num === 50 || num === 365 || num % 100 === 0;
}

/**
 * 24 plain-English daily drop templates rotated sequentially by Challenge #N.
 * Zero em-dashes, accessible voice explaining the daily encryption puzzles.
 */
export const DAILY_DROP_STANDARD_TEMPLATES: readonly TweetCandidateBuilder<DailyDropTemplateVars>[] = [
  (v) => [
    `${v.label} is live: ${v.curveCount} fresh elliptic curve public keys generated from today's public randomness beacon. Nobody knows the private keys.\n\n${v.u6}\n\n${v.origin}`,
    `${v.label} is live with ${v.curveCount} fresh public keys and no known private keys.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} is live. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `Midnight UTC, fresh targets. ${v.label} just opened with ${v.curveCount} new encryption puzzles ranging from browser warm-ups to real-world standards.\n\n${v.u6}\n\n${v.origin}`,
    `Midnight UTC, fresh targets. ${v.label} is live with ${v.curveCount} new puzzles.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} is live. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `${v.curveCount} secret keys are hiding inside today's elliptic curve puzzles for ${v.label}. Warm up the GPUs.\n\n${v.u6}\n\n${v.origin}`,
    `${v.label} is open with ${v.curveCount} fresh elliptic curve puzzles.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label}: ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `The canary is still singing, and today's keys are fresh. ${v.label} just opened with ${v.curveCount} elliptic curve challenges.\n\n${v.u6}\n\n${v.origin}`,
    `The canary is still singing. ${v.label} is live with ${v.curveCount} fresh challenges.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} is live. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `Good morning UTC. ${v.label} is open with ${v.curveCount} brand-new public keys waiting for solvers and GPUs.\n\n${v.u6}\n\n${v.origin}`,
    `Good morning UTC. ${v.label} is live with ${v.curveCount} fresh puzzles.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} is open. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `${v.label} just landed. No private keys were generated or stored in making today's ${v.curveCount} encryption puzzles.\n\n${v.u6}\n\n${v.origin}`,
    `${v.label} just landed with ${v.curveCount} fresh puzzles.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} landed. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `Fresh randomness beacon, fresh puzzles. Today's 00:00 UTC beacon just created ${v.curveCount} new public keys for ${v.label}.\n\n${v.u6}\n\n${v.origin}`,
    `Fresh beacon, fresh puzzles. ${v.label} is live.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} is live. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `New day, ${v.curveCount} new secret keys nobody knows. ${v.label} is live on ecdlp.live.\n\n${v.u6}\n\n${v.origin}`,
    `New secret keys nobody knows: ${v.label} is live.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} is live. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `00:00 UTC has spoken. ${v.label} is open across all ${v.curveCount} standard and pairing elliptic curves.\n\n${v.u6}\n\n${v.origin}`,
    `00:00 UTC drop: ${v.label} is open across ${v.curveCount} curves.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} is open. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `Canary check: real-world encryption still holds. ${v.label} is live with ${v.curveCount} fresh public keys.\n\n${v.u6}\n\n${v.origin}`,
    `Canary check: real-world encryption still holds. ${v.label} is live.\n\n${v.u4}\n\n${v.origin}`,
    `Canary check passed for ${v.label}. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `Today's public randomness beacon just dealt a new hand of ${v.curveCount} elliptic curve puzzles. Welcome to ${v.label}.\n\n${v.u6}\n\n${v.origin}`,
    `A fresh hand of ${v.curveCount} puzzles is live for ${v.label}.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} is live. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `Another turn around the UTC clock, another ${v.curveCount} elliptic curve puzzles. ${v.label} is open.\n\n${v.u6}\n\n${v.origin}`,
    `${v.label} is open with ${v.curveCount} fresh curves.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} is open. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `Today's public drand beacon just arrived, and ${v.label} is live. Pick a curve and see how fast you can crack it.\n\n${v.u6}\n\n${v.origin}`,
    `${v.label} is live. Pick a curve and start solving.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} is live. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `${v.label} is ready: ${v.primeCount} standard elliptic curves and ${v.pairingCount} pairing curves, all freshly generated with no known private keys.\n\n${v.u6}\n\n${v.origin}`,
    `${v.label} is ready with ${v.curveCount} fresh curves.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} ready. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `Need an excuse to test your laptop or GPU cluster? ${v.label} just opened with ${v.curveCount} fresh encryption puzzles.\n\n${v.u6}\n\n${v.origin}`,
    `Time to test your hardware: ${v.label} just opened.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} opened. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `Fresh keys on the wire. ${v.label} is now accepting verified proofs across ${v.curveCount} curves.\n\n${v.u6}\n\n${v.origin}`,
    `Fresh keys on the wire for ${v.label}.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} is accepting proofs. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `A fresh batch of math puzzles just went live. ${v.label} has ${v.curveCount} newly generated public keys ready to crack.\n\n${v.u6}\n\n${v.origin}`,
    `A fresh batch of puzzles is live for ${v.label}.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} is live. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `${v.label} just opened. Easy curves can be cracked in your browser in seconds; the hardest ones guard Bitcoin and HTTPS.\n\n${v.u6}\n\n${v.origin}`,
    `${v.label} just opened, from browser warm-ups to real-world standards.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} is open. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `${v.curveCount} fresh public keys, one quiet canary watching real-world encryption. ${v.label} is live.\n\n${v.u6}\n\n${v.origin}`,
    `One quiet canary on watch: ${v.label} is live.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} is live. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `Clean slate at 00:00 UTC. ${v.label} is live, from 36-bit browser warm-ups up to ${v.hardestPrimeName} and BLS12-381.\n\n${v.u6}\n\n${v.origin}`,
    `Clean slate at 00:00 UTC. ${v.label} is live.\n\n${v.u4}\n\n${v.origin}`,
    `Clean slate: ${v.label}. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `Today's randomness beacon landed, and ${v.label} is open. Bring your fastest laptop, GPU rig, or cluster.\n\n${v.u6}\n\n${v.origin}`,
    `Today's beacon landed and ${v.label} is open.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} is open. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `The daily ledger turns a fresh page. ${v.label} is live across all ${v.curveCount} elliptic curve targets.\n\n${v.u6}\n\n${v.origin}`,
    `Fresh page in the ledger: ${v.label} is live.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} is live. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `Your daily cryptography benchmark has arrived. ${v.label} is live with ${v.curveCount} freshly derived public keys.\n\n${v.u6}\n\n${v.origin}`,
    `${v.label} has arrived with ${v.curveCount} fresh targets.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label}: ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `No hidden secrets, just ${v.curveCount} fresh public keys derived from today's public randomness beacon. ${v.label} is open.\n\n${v.u6}\n\n${v.origin}`,
    `Fresh public keys from today's beacon: ${v.label} is open.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} is open. ${v.uShort}\n\n${v.origin}`,
  ],
];

/**
 * 8 milestone daily drop templates (Challenge #10, #25, #50, #100, #200, #365...).
 */
export const DAILY_DROP_MILESTONE_TEMPLATES: readonly TweetCandidateBuilder<DailyDropTemplateVars>[] = [
  (v) => [
    `Milestone day: ${v.label} is live. ${v.curveCount} fresh curves, and real-world encryption still holds.\n\n${v.u6}\n\n${v.origin}`,
    `Milestone day: ${v.label} is live.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} milestone live. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `${v.label} is on the clock: ${v.challengeNum} daily beacons verified, ${v.curveCount} fresh public keys waiting.\n\n${v.u6}\n\n${v.origin}`,
    `${v.label} is on the clock.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} live. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `Round number on the board: ${v.label} just opened with ${v.curveCount} new encryption puzzles.\n\n${v.u6}\n\n${v.origin}`,
    `Round number on the board: ${v.label} is live.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} is live. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `We made it to ${v.label}, and the canary still hasn't flinched. ${v.curveCount} fresh curves are live.\n\n${v.u6}\n\n${v.origin}`,
    `${v.label} is live, and the canary hasn't flinched.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} live. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `A neat milestone: ${v.label} is open. Pick a curve and see how far modern hardware goes.\n\n${v.u6}\n\n${v.origin}`,
    `${v.label} milestone is open.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} open. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `${v.label} is here. Another ${v.curveCount} elliptic curve puzzles with no known private keys.\n\n${v.u6}\n\n${v.origin}`,
    `${v.label} is here.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label}: ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `Ledger mark: ${v.label} just opened. All ${v.curveCount} standard and pairing curve puzzles are fresh.\n\n${v.u6}\n\n${v.origin}`,
    `Ledger mark: ${v.label} is live.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} live. ${v.uShort}\n\n${v.origin}`,
  ],
  (v) => [
    `Welcome to ${v.label}. Still verifiable, no known private keys, still ${v.curveCount} curves a day.\n\n${v.u6}\n\n${v.origin}`,
    `Welcome to ${v.label}.\n\n${v.u4}\n\n${v.origin}`,
    `${v.label} live. ${v.uShort}\n\n${v.origin}`,
  ],
];

/**
 * 12 plain-English first-ever crack templates for curves with clear real-world context.
 */
export const FIRST_EVER_BENCHMARK_TEMPLATES: readonly TweetCandidateBuilder<SubmissionTemplateVars>[] = [
  (v) => [
    `First verified crack of ${v.curveName}: ${v.handle} solved it${v.prevPhrase} in ${v.solveStr}. ${v.benchmark!.benchmarkNote}\n\nDetails: ${v.proofUrl}`,
    `First crack of ${v.curveName}: ${v.handle} solved it${v.prevPhrase} in ${v.solveStr} (${v.benchmark!.shortBenchmark}).\n\nDetails: ${v.proofUrl}`,
    `First verified crack of ${v.curveName}${v.prevPhrase}: ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `${v.curveName} just got cracked for the first time by ${v.handle}${v.prevPhrase} in ${v.solveStr}. ${v.benchmark!.benchmarkNote}\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} (${v.benchmark!.shortBenchmark}) just fell to ${v.handle}${v.prevPhrase} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} fell to ${v.handle}${v.prevPhrase} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Scratch ${v.curveName} off the unbroken list: ${v.handle} cracked it${v.prevPhrase} in ${v.solveStr}. ${v.benchmark!.benchmarkNote}\n\nDetails: ${v.proofUrl}`,
    `Scratch ${v.curveName} off the unbroken list: ${v.handle} cracked it${v.prevPhrase} in ${v.solveStr} (${v.benchmark!.shortBenchmark}).\n\nDetails: ${v.proofUrl}`,
    `Scratch ${v.curveName} off the unbroken list${v.prevPhrase}: ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `A new frontier rung just fell. ${v.handle} cracked ${v.curveName} for the first time${v.prevPhrase} in ${v.solveStr}. ${v.benchmark!.benchmarkNote}\n\nDetails: ${v.proofUrl}`,
    `Frontier rung down: ${v.handle} cracked ${v.curveName}${v.prevPhrase} in ${v.solveStr} (${v.benchmark!.shortBenchmark}).\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} cracked for the first time${v.prevPhrase} by ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `First solve on ${v.curveName}: ${v.handle} found the secret key${v.prevPhrase} in ${v.solveStr}. ${v.benchmark!.benchmarkNote}\n\nDetails: ${v.proofUrl}`,
    `First solve on ${v.curveName} (${v.benchmark!.shortBenchmark}): ${v.handle} in ${v.solveStr}${v.prevPhrase}.\n\nDetails: ${v.proofUrl}`,
    `First solve on ${v.curveName}${v.prevPhrase}: ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `One fewer unbroken curve on the board: ${v.handle} cracked ${v.curveName}${v.prevPhrase} in ${v.solveStr}. ${v.benchmark!.benchmarkNote}\n\nDetails: ${v.proofUrl}`,
    `One fewer unbroken curve: ${v.handle} cracked ${v.curveName}${v.prevPhrase} in ${v.solveStr} (${v.benchmark!.shortBenchmark}).\n\nDetails: ${v.proofUrl}`,
    `First crack on ${v.curveName}${v.prevPhrase}: ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `${v.curveName} is no longer unbroken. ${v.handle} cracked it${v.prevPhrase} in ${v.solveStr}. ${v.benchmark!.benchmarkNote}\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} is no longer unbroken${v.prevPhrase}: ${v.handle} in ${v.solveStr} (${v.benchmark!.shortBenchmark}).\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} fell to ${v.handle}${v.prevPhrase} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Big milestone on ecdlp.live: ${v.handle} just cracked ${v.curveName} for the first time${v.prevPhrase} in ${v.solveStr}. ${v.benchmark!.benchmarkNote}\n\nDetails: ${v.proofUrl}`,
    `Big milestone: ${v.handle} cracked ${v.curveName}${v.prevPhrase} in ${v.solveStr} (${v.benchmark!.shortBenchmark}).\n\nDetails: ${v.proofUrl}`,
    `Milestone crack on ${v.curveName}${v.prevPhrase}: ${v.solveStr} by ${v.handle}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Someone just solved ${v.curveName} for the first time: ${v.handle} finished${v.prevPhrase} in ${v.solveStr}. ${v.benchmark!.benchmarkNote}\n\nDetails: ${v.proofUrl}`,
    `First crack on ${v.curveName}${v.prevPhrase}: ${v.handle} in ${v.solveStr} (${v.benchmark!.shortBenchmark}).\n\nDetails: ${v.proofUrl}`,
    `First crack on ${v.curveName}${v.prevPhrase} by ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Another tough curve just gave way. ${v.handle} cracked ${v.curveName}${v.prevPhrase} in ${v.solveStr}. ${v.benchmark!.benchmarkNote}\n\nDetails: ${v.proofUrl}`,
    `First solve on ${v.curveName}${v.prevPhrase}: ${v.handle} in ${v.solveStr} (${v.benchmark!.shortBenchmark}).\n\nDetails: ${v.proofUrl}`,
    `First crack on ${v.curveName}${v.prevPhrase} claimed by ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Verified first break on ${v.curveName}: ${v.handle} recovered today's secret key${v.prevPhrase} in ${v.solveStr}. ${v.benchmark!.benchmarkNote}\n\nDetails: ${v.proofUrl}`,
    `Verified first break on ${v.curveName}${v.prevPhrase}: ${v.handle} in ${v.solveStr} (${v.benchmark!.shortBenchmark}).\n\nDetails: ${v.proofUrl}`,
    `Verified first break on ${v.curveName}${v.prevPhrase}: ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Hardware and math keep advancing. ${v.handle} just cracked ${v.curveName} for the first time${v.prevPhrase} in ${v.solveStr}. ${v.benchmark!.benchmarkNote}\n\nDetails: ${v.proofUrl}`,
    `Hardware marches on: ${v.handle} cracked ${v.curveName}${v.prevPhrase} in ${v.solveStr} (${v.benchmark!.shortBenchmark}).\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} cracked for the first time${v.prevPhrase} by ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
];

/**
 * 10 plain-English first-ever crack templates for curves without dedicated context notes.
 */
export const FIRST_EVER_GENERAL_TEMPLATES: readonly TweetCandidateBuilder<SubmissionTemplateVars>[] = [
  (v) => [
    `Scratch ${v.curveName} off the unbroken list: ${v.handle} just posted the first verified crack${v.prevPhrase} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
    `Scratch ${v.curveName} off the unbroken list. ${v.handle} cracked it in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Another rung down: ${v.curveName} was cracked for the first time${v.prevPhrase} by ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} fell for the first time, solved by ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `First verified crack of ${v.curveName}: ${v.handle} found the secret key${v.prevPhrase} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
    `First verified crack of ${v.curveName}: ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `${v.curveName} is no longer unbroken. ${v.handle} solved the puzzle${v.prevPhrase} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} is no longer unbroken. Solved by ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `First solve on ${v.curveName}: ${v.handle} put it on the board${v.prevPhrase} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
    `First solve on ${v.curveName}: ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `One fewer unbroken curve on the ladder: ${v.handle} just cracked ${v.curveName}${v.prevPhrase} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
    `First crack on ${v.curveName} claimed by ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `${v.curveName} held out until now. ${v.handle} cracked it${v.prevPhrase} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} finally fell to ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `New milestone on the ladder: ${v.handle} cracked ${v.curveName} for the first time${v.prevPhrase} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
    `First crack on ${v.curveName} by ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `The unbroken tally just shrank by one. ${v.handle} solved ${v.curveName}${v.prevPhrase} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} cracked by ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `First verified proof on the books for ${v.curveName}: ${v.handle} got there${v.prevPhrase} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
    `First proof for ${v.curveName}: ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
];

/**
 * 12 plain-English all-time record templates for major speed leaps (>= 5x faster).
 */
export const RECORD_BIG_LEAP_TEMPLATES: readonly TweetCandidateBuilder<SubmissionTemplateVars>[] = [
  (v) => [
    `${v.speedupLabel} faster on ${v.curveName}${v.prevPhrase}: ${v.handle} cut the record from ${v.prevStr} down to ${v.solveStr}${v.benchmark ? ` (${v.benchmark.shortBenchmark})` : ""}.\n\nDetails: ${v.proofUrl}`,
    `${v.speedupLabel} faster on ${v.curveName}: ${v.handle} cut ${v.prevStr} down to ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Big jump in speed on ${v.curveName}${v.prevPhrase}: ${v.handle} turned a ${v.prevStr} record into ${v.solveStr} (${v.speedupLabel} faster)${v.benchmark ? ` on a ${v.benchmark.shortBenchmark}` : ""}.\n\nDetails: ${v.proofUrl}`,
    `New ${v.curveName} record: ${v.handle} cut ${v.prevStr} to ${v.solveStr} (${v.speedupLabel} faster).\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Huge leap on ${v.curveName}${v.prevPhrase}: ${v.solveStr} by ${v.handle}, beating the old ${v.prevStr} record by ${v.speedupLabel}${v.benchmark ? ` (${v.benchmark.shortBenchmark})` : ""}.\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} record beaten by ${v.speedupLabel}: ${v.solveStr} by ${v.handle} (was ${v.prevStr}).\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Previous ${v.curveName} record: ${v.prevStr}. New record: ${v.solveStr} (${v.speedupLabel} faster), by ${v.handle}${v.prevPhrase}${v.benchmark ? ` (${v.benchmark.shortBenchmark})` : ""}.\n\nDetails: ${v.proofUrl}`,
    `${v.curveName}: ${v.prevStr} down to ${v.solveStr} (${v.speedupLabel} faster) by ${v.handle}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Someone brought a faster setup to ${v.curveName}${v.prevPhrase}: ${v.handle} cut the record ${v.speedupLabel} from ${v.prevStr} to ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
    `New ${v.curveName} record: ${v.handle} cut it ${v.speedupLabel} to ${v.solveStr} (was ${v.prevStr}).\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Real-world cracking speeds move fast: ${v.handle} just took ${v.curveName}${v.prevPhrase} from ${v.prevStr} down to ${v.solveStr}, a ${v.speedupLabel} speedup.\n\nDetails: ${v.proofUrl}`,
    `Record drop on ${v.curveName}: ${v.handle} cut ${v.prevStr} to ${v.solveStr} (${v.speedupLabel} faster).\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Massive speedup on ${v.curveName}${v.prevPhrase}: ${v.handle} shaved ${v.savedStr} off the record to hit ${v.solveStr} (${v.speedupLabel} faster).\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} record: ${v.handle} shaved ${v.savedStr} to hit ${v.solveStr} (${v.speedupLabel} faster).\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `${v.curveName} just got ${v.speedupLabel} quicker${v.prevPhrase}: ${v.handle} solved it in ${v.solveStr}, well ahead of the old ${v.prevStr} record.\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} is ${v.speedupLabel} faster: ${v.solveStr} by ${v.handle} (was ${v.prevStr}).\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `From ${v.prevStr} to ${v.solveStr}: ${v.handle} just cut the ${v.curveName} record by ${v.speedupLabel}${v.prevPhrase}.\n\nDetails: ${v.proofUrl}`,
    `From ${v.prevStr} to ${v.solveStr} on ${v.curveName} (${v.speedupLabel} faster) by ${v.handle}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Remember when ${v.curveName} took ${v.prevStr}? ${v.handle} just cracked it${v.prevPhrase} in ${v.solveStr} (${v.speedupLabel} faster).\n\nDetails: ${v.proofUrl}`,
    `Remember when ${v.curveName} took ${v.prevStr}? ${v.handle} just did it in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Big jump on ${v.curveName}${v.prevPhrase}: ${v.handle} cut the record ${v.speedupLabel} to ${v.solveStr} vs the old ${v.prevStr}.\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} record cut ${v.speedupLabel} by ${v.handle}: ${v.solveStr} (was ${v.prevStr}).\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Major speedup on ${v.curveName}${v.prevPhrase}: ${v.handle} solved it in ${v.solveStr}, ${v.speedupLabel} faster than ${v.prevStr}.\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} record: ${v.solveStr} by ${v.handle} (${v.speedupLabel} faster than ${v.prevStr}).\n\nDetails: ${v.proofUrl}`,
  ],
];

/**
 * 10 plain-English record templates for milestone curves, pairing the new time
 * with a simple explanation of why the curve matters.
 */
export const RECORD_BENCHMARK_CURVE_TEMPLATES: readonly TweetCandidateBuilder<SubmissionTemplateVars>[] = [
  (v) => [
    `New ${v.curveName} speed record${v.prevPhrase}: ${v.handle} solved it in ${v.solveStr}, beating ${v.prevStr}. ${v.benchmark!.benchmarkNote}\n\nDetails: ${v.proofUrl}`,
    `New ${v.curveName} record${v.prevPhrase}: ${v.solveStr} by ${v.handle} (was ${v.prevStr}; ${v.benchmark!.shortBenchmark}).\n\nDetails: ${v.proofUrl}`,
    `New ${v.curveName} record${v.prevPhrase}: ${v.solveStr} by ${v.handle}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `New fastest crack on ${v.curveName}${v.prevPhrase}: ${v.handle} pushed it down to ${v.solveStr} (was ${v.prevStr}). ${v.benchmark!.benchmarkNote}\n\nDetails: ${v.proofUrl}`,
    `New ${v.curveName} record${v.prevPhrase}: ${v.handle} pushed it to ${v.solveStr} (${v.benchmark!.shortBenchmark}).\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} pushed down to ${v.solveStr}${v.prevPhrase} by ${v.handle}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Lowered again: ${v.handle} pushed the ${v.curveName} record${v.prevPhrase} down to ${v.solveStr}, beating ${v.prevStr} (${v.benchmark!.shortBenchmark}).\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} record lowered${v.prevPhrase} to ${v.solveStr} by ${v.handle} (${v.benchmark!.shortBenchmark}).\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} record${v.prevPhrase}: ${v.solveStr} by ${v.handle}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Frontier pace keeps quickening on ${v.curveName}${v.prevPhrase}: ${v.solveStr} by ${v.handle}, beating ${v.prevStr} (${v.benchmark!.shortBenchmark}).\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} record${v.prevPhrase}: ${v.solveStr} by ${v.handle}, beating ${v.prevStr} (${v.benchmark!.shortBenchmark}).\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} record${v.prevPhrase}: ${v.solveStr} by ${v.handle}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Old encryption benchmarks keep shrinking. ${v.handle} cracked ${v.curveName}${v.prevPhrase} in ${v.solveStr}, beating ${v.prevStr} (${v.benchmark!.shortBenchmark}).\n\nDetails: ${v.proofUrl}`,
    `${v.curveName}${v.prevPhrase} cracked by ${v.handle} in ${v.solveStr} (${v.benchmark!.shortBenchmark}).\n\nDetails: ${v.proofUrl}`,
    `${v.curveName}${v.prevPhrase} cracked by ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Another chunk off ${v.curveName}${v.prevPhrase}: ${v.handle} solved it in ${v.solveStr} (previous best ${v.prevStr}; ${v.benchmark!.shortBenchmark}).\n\nDetails: ${v.proofUrl}`,
    `New ${v.curveName} mark${v.prevPhrase}: ${v.handle} clocked ${v.solveStr} (was ${v.prevStr}).\n\nDetails: ${v.proofUrl}`,
    `New ${v.curveName} mark${v.prevPhrase}: ${v.handle} clocked ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `${v.curveName} just got faster again${v.prevPhrase}: ${v.handle} hit ${v.solveStr}, down from ${v.prevStr} (${v.benchmark!.shortBenchmark}).\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} record${v.prevPhrase}: ${v.solveStr} by ${v.handle} (was ${v.prevStr}).\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} record${v.prevPhrase}: ${v.solveStr} by ${v.handle}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Speed check on ${v.curveName}${v.prevPhrase}: ${v.solveStr} by ${v.handle}, beating ${v.prevStr}. ${v.benchmark!.benchmarkNote}\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} down to ${v.solveStr}${v.prevPhrase} by ${v.handle} (${v.benchmark!.shortBenchmark}).\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} down to ${v.solveStr}${v.prevPhrase} by ${v.handle}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `New crown on ${v.curveName}${v.prevPhrase}: ${v.handle} hit ${v.solveStr}, trimming ${v.savedStr} off ${v.prevStr} (${v.benchmark!.shortBenchmark}).\n\nDetails: ${v.proofUrl}`,
    `New ${v.curveName} crown${v.prevPhrase}: ${v.handle} at ${v.solveStr} (${v.benchmark!.shortBenchmark}).\n\nDetails: ${v.proofUrl}`,
    `New ${v.curveName} crown${v.prevPhrase}: ${v.handle} at ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Still shrinking ${v.curveName}${v.prevPhrase}: ${v.handle} solved it in ${v.solveStr} vs ${v.prevStr} (${v.benchmark!.shortBenchmark}).\n\nDetails: ${v.proofUrl}`,
    `New ${v.curveName} best${v.prevPhrase}: ${v.solveStr} by ${v.handle} (was ${v.prevStr}).\n\nDetails: ${v.proofUrl}`,
    `New ${v.curveName} best${v.prevPhrase}: ${v.solveStr} by ${v.handle}.\n\nDetails: ${v.proofUrl}`,
  ],
];

/**
 * 10 plain-English record templates for solid improvements (1.5x to <5x faster).
 */
export const RECORD_SOLID_TEMPLATES: readonly TweetCandidateBuilder<SubmissionTemplateVars>[] = [
  (v) => [
    `New record on ${v.curveName}${v.prevPhrase}: ${v.handle} cracked it in ${v.solveStr}, ${v.speedupLabel} faster than ${v.prevStr}.\n\nDetails: ${v.proofUrl}`,
    `New record on ${v.curveName}: ${v.handle} in ${v.solveStr} (${v.speedupLabel} faster than ${v.prevStr}).\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Faster still on ${v.curveName}${v.prevPhrase}: ${v.handle} just solved it in ${v.solveStr}, down from ${v.prevStr}.\n\nDetails: ${v.proofUrl}`,
    `Faster still on ${v.curveName}: ${v.handle} in ${v.solveStr} (was ${v.prevStr}).\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `The bar on ${v.curveName} just dropped again${v.prevPhrase}. ${v.handle} cracked it in ${v.solveStr} (previous best: ${v.prevStr}).\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} bar dropped to ${v.solveStr} by ${v.handle} (was ${v.prevStr}).\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `New pace on ${v.curveName}${v.prevPhrase}: ${v.handle} hit ${v.solveStr}, shaving ${v.savedStr} off ${v.prevStr}.\n\nDetails: ${v.proofUrl}`,
    `New pace on ${v.curveName}: ${v.solveStr} by ${v.handle} (was ${v.prevStr}).\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Clean speedup on ${v.curveName}${v.prevPhrase}: ${v.handle} hit ${v.solveStr}, ${v.speedupLabel} quicker than the old ${v.prevStr} record.\n\nDetails: ${v.proofUrl}`,
    `New ${v.curveName} record: ${v.handle} hit ${v.solveStr} (${v.speedupLabel} quicker than ${v.prevStr}).\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `New ${v.curveName} crown${v.prevPhrase}: ${v.handle} solved it in ${v.solveStr}, beating ${v.prevStr}.\n\nDetails: ${v.proofUrl}`,
    `New ${v.curveName} crown: ${v.handle} in ${v.solveStr} (was ${v.prevStr}).\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Time shaved off ${v.curveName}${v.prevPhrase}: ${v.handle} finished in ${v.solveStr}, down from ${v.prevStr}.\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} record: ${v.solveStr} by ${v.handle}, down from ${v.prevStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `A faster crack on ${v.curveName}${v.prevPhrase}: ${v.handle} landed a verified proof in ${v.solveStr} (previous mark: ${v.prevStr}).\n\nDetails: ${v.proofUrl}`,
    `New ${v.curveName} best: ${v.handle} in ${v.solveStr} (was ${v.prevStr}).\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `${v.curveName} speedrun update${v.prevPhrase}: ${v.handle} just pulled the record down to ${v.solveStr} from ${v.prevStr}.\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} update: ${v.solveStr} by ${v.handle} (was ${v.prevStr}).\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `New fastest crack on ${v.curveName}${v.prevPhrase}: ${v.solveStr} by ${v.handle}, ${v.speedupLabel} ahead of ${v.prevStr}.\n\nDetails: ${v.proofUrl}`,
    `Fastest crack on ${v.curveName}: ${v.solveStr} by ${v.handle} (was ${v.prevStr}).\n\nDetails: ${v.proofUrl}`,
  ],
];

/**
 * 10 plain-English record templates for tight margins (< 1.5x speedup).
 */
export const RECORD_PHOTO_FINISH_TEMPLATES: readonly TweetCandidateBuilder<SubmissionTemplateVars>[] = [
  (v) => [
    `Photo finish on ${v.curveName}${v.prevPhrase}: ${v.handle} edged out ${v.prevStr} by ${v.savedStr} for a new record of ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
    `Photo finish on ${v.curveName}: ${v.handle} in ${v.solveStr} (edged ${v.prevStr} by ${v.savedStr}).\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `By a whisker on ${v.curveName}${v.prevPhrase}: ${v.handle} trimmed ${v.savedStr} off the record to post ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
    `By a whisker on ${v.curveName}: ${v.handle} trimmed ${v.savedStr} for a ${v.solveStr} record.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Every second counts on ${v.curveName}${v.prevPhrase}: ${v.handle} clocked ${v.solveStr}, sneaking past ${v.prevStr} by ${v.savedStr}.\n\nDetails: ${v.proofUrl}`,
    `New ${v.curveName} record: ${v.handle} clocked ${v.solveStr}, beating ${v.prevStr} by ${v.savedStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Tight margins on ${v.curveName}${v.prevPhrase}: ${v.handle} shaved ${v.savedStr} off ${v.prevStr} to claim ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
    `Tight margins on ${v.curveName}: ${v.solveStr} by ${v.handle} (was ${v.prevStr}).\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Squeezed a little more speed out of ${v.curveName}${v.prevPhrase}: ${v.handle} just hit ${v.solveStr} (old record ${v.prevStr}).\n\nDetails: ${v.proofUrl}`,
    `Faster ${v.curveName}: ${v.handle} squeezed it to ${v.solveStr} (was ${v.prevStr}).\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `A thin slice off ${v.curveName}${v.prevPhrase}: ${v.handle} beat ${v.prevStr} by ${v.savedStr} for a new record of ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} record edged out by ${v.handle}: ${v.solveStr} (${v.savedStr} ahead of ${v.prevStr}).\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Splitting hairs on ${v.curveName}${v.prevPhrase}: ${v.solveStr} by ${v.handle}, ${v.savedStr} quicker than ${v.prevStr}.\n\nDetails: ${v.proofUrl}`,
    `New ${v.curveName} record: ${v.solveStr} by ${v.handle} (${v.savedStr} quicker than ${v.prevStr}).\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `A slim new record on ${v.curveName}${v.prevPhrase}: ${v.handle} crossed the line in ${v.solveStr} vs ${v.prevStr}.\n\nDetails: ${v.proofUrl}`,
    `New record on ${v.curveName}: ${v.solveStr} by ${v.handle} (was ${v.prevStr}).\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Right near the hardware floor on ${v.curveName}${v.prevPhrase}: ${v.handle} still found ${v.savedStr} to reach ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
    `Near the floor on ${v.curveName}: ${v.handle} found ${v.savedStr} to reach ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Nudged the needle on ${v.curveName}${v.prevPhrase}: ${v.handle} posted ${v.solveStr}, ${v.savedStr} ahead of ${v.prevStr}.\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} nudged to ${v.solveStr} by ${v.handle} (was ${v.prevStr}).\n\nDetails: ${v.proofUrl}`,
  ],
];

/**
 * 8 plain-English record templates for fast solves.
 */
export const RECORD_SPRINT_TEMPLATES: readonly TweetCandidateBuilder<SubmissionTemplateVars>[] = [
  (v) => [
    `Blink and you missed it: ${v.handle} just cracked ${v.curveName}${v.prevPhrase} in ${v.solveStr}${v.prevStr ? ` (was ${v.prevStr})` : ""}.\n\nDetails: ${v.proofUrl}`,
    `Blink and you missed it: ${v.handle} cracked ${v.curveName} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Quick crack on ${v.curveName}${v.prevPhrase}: ${v.handle} set a new record at ${v.solveStr}${v.prevStr ? `, beating ${v.prevStr}` : ""}.\n\nDetails: ${v.proofUrl}`,
    `New ${v.curveName} record: ${v.handle} hit ${v.solveStr}${v.prevStr ? ` (was ${v.prevStr})` : ""}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Barely time to sip coffee: ${v.handle} set a new ${v.curveName} record${v.prevPhrase} in ${v.solveStr}${v.prevStr ? ` (previous best ${v.prevStr})` : ""}.\n\nDetails: ${v.proofUrl}`,
    `New ${v.curveName} speed record: ${v.solveStr} by ${v.handle}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Fast pace on ${v.curveName}${v.prevPhrase}: ${v.solveStr} by ${v.handle}${v.prevStr ? `, down from ${v.prevStr}` : ""}.\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} record: ${v.solveStr} by ${v.handle}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `An elliptic curve key cracked in ${v.solveStr}: ${v.handle} just took the ${v.curveName} record${v.prevPhrase}${v.prevStr ? ` from ${v.prevStr}` : ""}.\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} cracked in ${v.solveStr} by ${v.handle}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `New fast mark on ${v.curveName}${v.prevPhrase}: ${v.handle} solved it in ${v.solveStr}${v.prevStr ? ` (old record ${v.prevStr})` : ""}.\n\nDetails: ${v.proofUrl}`,
    `Fast crack on ${v.curveName}: ${v.handle} posted ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Quicker than ever on ${v.curveName}${v.prevPhrase}: ${v.handle} cracked it in ${v.solveStr}${v.prevStr ? `, beating ${v.prevStr}` : ""}.\n\nDetails: ${v.proofUrl}`,
    `Quick crack on ${v.curveName}: ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `New speed mark on ${v.curveName}${v.prevPhrase}: ${v.handle} in ${v.solveStr}${v.prevStr ? ` (down from ${v.prevStr})` : ""}.\n\nDetails: ${v.proofUrl}`,
    `New speed mark on ${v.curveName}: ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
];

/**
 * 12 plain-English daily first-solve templates (strictly for hard curves with >= 10m record).
 * First 6 for 10m to 2h solves; last 6 for >=2h marathon grinds.
 */
export const DAILY_FIRST_MODERATE_TEMPLATES: readonly TweetCandidateBuilder<SubmissionTemplateVars>[] = [
  (v) => [
    `First solve on ${v.curveName} for ${v.challengeLabel}: ${v.handle} cracked it in ${v.solveStr}${v.benchmark ? ` (${v.benchmark.shortBenchmark})` : ""}.\n\nDetails: ${v.proofUrl}`,
    `First solve on ${v.curveName} (${v.challengeLabel}): ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Opening crack on ${v.curveName}: ${v.handle} solved ${v.challengeLabel} in ${v.solveStr}${v.benchmark ? ` (${v.benchmark.shortBenchmark})` : ""}.\n\nDetails: ${v.proofUrl}`,
    `Opening crack on ${v.curveName} (${v.challengeLabel}): ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `${v.curveName} is on the board for ${v.challengeLabel}: ${v.handle} cracked it first in ${v.solveStr}${v.benchmark ? ` (${v.benchmark.shortBenchmark})` : ""}.\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} (${v.challengeLabel}) solved first by ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `${v.challengeLabel}'s first verified crack on ${v.curveName} goes to ${v.handle} in ${v.solveStr}${v.benchmark ? ` (${v.benchmark.shortBenchmark})` : ""}.\n\nDetails: ${v.proofUrl}`,
    `First crack on ${v.curveName} (${v.challengeLabel}): ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Opening solve on ${v.curveName} for ${v.challengeLabel}: ${v.handle} finished in ${v.solveStr}${v.benchmark ? ` (${v.benchmark.shortBenchmark})` : ""}.\n\nDetails: ${v.proofUrl}`,
    `Opening solve on ${v.curveName} (${v.challengeLabel}): ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `First verified key recovered on ${v.curveName} for ${v.challengeLabel}: ${v.handle} finished in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} (${v.challengeLabel}) first solve: ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
];

export const DAILY_FIRST_MARATHON_TEMPLATES: readonly TweetCandidateBuilder<SubmissionTemplateVars>[] = [
  (v) => [
    `Hours of compute paid off on ${v.curveName}: ${v.handle} posted ${v.challengeLabel}'s first verified crack in ${v.solveStr}${v.benchmark ? ` (${v.benchmark.shortBenchmark})` : ""}.\n\nDetails: ${v.proofUrl}`,
    `First ${v.curveName} crack for ${v.challengeLabel}: ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `A serious grind on ${v.curveName}: ${v.handle} brought home ${v.challengeLabel}'s opening crack in ${v.solveStr}${v.benchmark ? ` (${v.benchmark.shortBenchmark})` : ""}.\n\nDetails: ${v.proofUrl}`,
    `${v.curveName} opening crack for ${v.challengeLabel}: ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Patience wins on ${v.curveName}: ${v.handle} landed the first verified proof for ${v.challengeLabel} after ${v.solveStr}${v.benchmark ? ` (${v.benchmark.shortBenchmark})` : ""}.\n\nDetails: ${v.proofUrl}`,
    `First ${v.curveName} proof for ${v.challengeLabel}: ${v.handle} after ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `The fans finally spin down on ${v.curveName}: ${v.handle} claimed ${v.challengeLabel}'s first solve in ${v.solveStr}${v.benchmark ? ` (${v.benchmark.shortBenchmark})` : ""}.\n\nDetails: ${v.proofUrl}`,
    `First ${v.curveName} solve for ${v.challengeLabel} claimed by ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Long-haul crack on ${v.curveName} for ${v.challengeLabel}: ${v.handle} finished in ${v.solveStr}${v.benchmark ? ` (${v.benchmark.shortBenchmark})` : ""}.\n\nDetails: ${v.proofUrl}`,
    `Long-haul crack on ${v.curveName} (${v.challengeLabel}): ${v.handle} in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
  (v) => [
    `Marathon effort on ${v.curveName}: ${v.handle} delivered ${v.challengeLabel}'s first verified crack at ${v.solveStr}${v.benchmark ? ` (${v.benchmark.shortBenchmark})` : ""}.\n\nDetails: ${v.proofUrl}`,
    `First ${v.curveName} crack for ${v.challengeLabel} delivered by ${v.handle} at ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
];

/**
 * 8 plain-English upcoming-drop reminder templates (1h reminder & `/admin` teaser).
 */
export const UPCOMING_DROP_TEMPLATES: readonly TweetCandidateBuilder<UpcomingTemplateVars>[] = [
  (v) => [
    `${v.label} drops in ${v.countdown} at 00:00 UTC: ${v.curveCount} fresh elliptic curve puzzles${v.debutNote}, with no known private keys.\n\n${v.u5}\n\n${v.origin}`,
    `${v.label} drops in ${v.countdown} at 00:00 UTC${v.debutNote}.\n\n${v.u3}\n\n${v.origin}`,
    `${v.label} drops in ${v.countdown} at 00:00 UTC.\n\n${v.origin}`,
  ],
  (v) => [
    `${v.countdown} until ${v.label} opens at 00:00 UTC (${v.curveCount} fresh curves${v.debutNote}).\n\n${v.u5}\n\n${v.origin}`,
    `${v.countdown} until ${v.label} (00:00 UTC${v.debutNote}).\n\n${v.u3}\n\n${v.origin}`,
    `${v.countdown} until ${v.label} at 00:00 UTC.\n\n${v.origin}`,
  ],
  (v) => [
    `Fresh encryption puzzles arrive in ${v.countdown} for ${v.label} at 00:00 UTC (${v.curveCount} curves${v.debutNote}).\n\n${v.u5}\n\n${v.origin}`,
    `${v.label} goes live in ${v.countdown} at 00:00 UTC${v.debutNote}.\n\n${v.u3}\n\n${v.origin}`,
    `${v.label} goes live in ${v.countdown} at 00:00 UTC.\n\n${v.origin}`,
  ],
  (v) => [
    `Warm up your solvers: ${v.label} opens in ${v.countdown} at 00:00 UTC with ${v.curveCount} fresh curves${v.debutNote}.\n\n${v.u5}\n\n${v.origin}`,
    `${v.label} opens in ${v.countdown} at 00:00 UTC${v.debutNote}.\n\n${v.u3}\n\n${v.origin}`,
    `${v.label} opens in ${v.countdown} at 00:00 UTC.\n\n${v.origin}`,
  ],
  (v) => [
    `Today's next public randomness beacon lands in ${v.countdown} at 00:00 UTC, creating ${v.curveCount} fresh targets${v.debutNote} for ${v.label}.\n\n${v.u5}\n\n${v.origin}`,
    `${v.label} mints ${v.curveCount} fresh keys in ${v.countdown} at 00:00 UTC${v.debutNote}.\n\n${v.u3}\n\n${v.origin}`,
    `${v.label} opens in ${v.countdown} at 00:00 UTC.\n\n${v.origin}`,
  ],
  (v) => [
    `Countdown to ${v.label}: ${v.countdown} until 00:00 UTC (${v.curveCount} fresh curves${v.debutNote}).\n\n${v.u5}\n\n${v.origin}`,
    `${v.countdown} to ${v.label} at 00:00 UTC${v.debutNote}.\n\n${v.u3}\n\n${v.origin}`,
    `${v.countdown} to ${v.label} at 00:00 UTC.\n\n${v.origin}`,
  ],
  (v) => [
    `In ${v.countdown} at 00:00 UTC, ${v.curveCount} new secret keys${v.debutNote} go live for ${v.label}.\n\n${v.u5}\n\n${v.origin}`,
    `${v.curveCount} new puzzles in ${v.countdown} for ${v.label} (00:00 UTC${v.debutNote}).\n\n${v.u3}\n\n${v.origin}`,
    `${v.curveCount} new puzzles in ${v.countdown} for ${v.label} at 00:00 UTC.\n\n${v.origin}`,
  ],
  (v) => [
    `Almost midnight UTC. ${v.label} arrives in ${v.countdown} at 00:00 UTC with ${v.curveCount} fresh curves${v.debutNote}.\n\n${v.u5}\n\n${v.origin}`,
    `${v.label} arrives in ${v.countdown} at 00:00 UTC${v.debutNote}.\n\n${v.u3}\n\n${v.origin}`,
    `${v.label} arrives in ${v.countdown} at 00:00 UTC.\n\n${v.origin}`,
  ],
];

/**
 * 8 concise 10-minute final-call reminder templates (distinct from the 1h templates).
 */
export const UPCOMING_10M_TEMPLATES: readonly TweetCandidateBuilder<UpcomingTemplateVars>[] = [
  (v) => [
    `10-minute warning: ${v.label} opens at 00:00 UTC with ${v.curveCount} fresh curves${v.debutNote}.\n\n${v.u3}\n\n${v.origin}`,
    `10-minute warning: ${v.label} opens at 00:00 UTC (${v.curveCount} curves${v.debutNote}).\n\n${v.origin}`,
  ],
  (v) => [
    `Ten minutes to midnight UTC. Ready for ${v.label}? ${v.curveCount} fresh elliptic curve keys drop at 00:00 UTC${v.debutNote}.\n\n${v.u3}\n\n${v.origin}`,
    `Ten minutes to midnight UTC. ${v.label} drops at 00:00 UTC (${v.curveCount} curves${v.debutNote}).\n\n${v.origin}`,
  ],
  (v) => [
    `Final call before 00:00 UTC: ${v.label} drops in ${v.countdown} with ${v.curveCount} fresh puzzles${v.debutNote}.\n\n${v.u3}\n\n${v.origin}`,
    `Final call: ${v.label} drops in ${v.countdown} at 00:00 UTC${v.debutNote}.\n\n${v.origin}`,
  ],
  (v) => [
    `T-minus ${v.countdown} to ${v.label} at 00:00 UTC (${v.curveCount} fresh curves${v.debutNote}).\n\n${v.u3}\n\n${v.origin}`,
    `T-minus ${v.countdown} to ${v.label} at 00:00 UTC${v.debutNote}.\n\n${v.origin}`,
  ],
  (v) => [
    `Spin up your solvers: ${v.label} starts in ${v.countdown} at 00:00 UTC with ${v.curveCount} curves${v.debutNote}.\n\n${v.u3}\n\n${v.origin}`,
    `Spin up your solvers: ${v.label} starts in ${v.countdown} at 00:00 UTC${v.debutNote}.\n\n${v.origin}`,
  ],
  (v) => [
    `Ten minutes out from ${v.label} at 00:00 UTC (${v.curveCount} fresh targets${v.debutNote}).\n\n${v.u3}\n\n${v.origin}`,
    `Ten minutes out from ${v.label} at 00:00 UTC${v.debutNote}.\n\n${v.origin}`,
  ],
  (v) => [
    `Last 10 minutes before ${v.label} unlocks at 00:00 UTC (${v.curveCount} fresh curves${v.debutNote}).\n\n${v.u3}\n\n${v.origin}`,
    `Last 10 minutes before ${v.label} unlocks at 00:00 UTC${v.debutNote}.\n\n${v.origin}`,
  ],
  (v) => [
    `Midnight UTC is ${v.countdown} away. ${v.label} opens at 00:00 UTC with ${v.curveCount} fresh curves${v.debutNote}.\n\n${v.u3}\n\n${v.origin}`,
    `Midnight UTC is ${v.countdown} away. ${v.label} opens at 00:00 UTC${v.debutNote}.\n\n${v.origin}`,
  ],
];

/**
 * Sober, plain-English production canary breach templates (never humorous).
 */
export const CANARY_BREACH_TEMPLATES: readonly TweetCandidateBuilder<SubmissionTemplateVars>[] = [
  (v) => [
    `CANARY BREACH: ${v.curveName} has been broken.${v.benchmark?.productionScope ? ` Real-world impact: ${v.benchmark.productionScope}.` : ""}\n\n${v.handle} submitted an independently verified proof for ${v.challengeLabel} in ${v.solveStr}.\n\nVerify offline: ${v.proofUrl}`,
    `CANARY BREACH: ${v.curveName} broken by ${v.handle} in ${v.solveStr} (${v.challengeLabel}).${v.benchmark?.shortBenchmark ? ` Scope: ${v.benchmark.shortBenchmark}.` : ""}\n\nVerify: ${v.proofUrl}`,
    `CANARY BREACH: ${v.curveName} broken by ${v.handle} in ${v.solveStr} (${v.challengeLabel}).\n\nVerify: ${v.proofUrl}`,
  ],
];

/**
 * Dedicated plain-English templates for deliberate backdoor-demo curves so they are never
 * confused with the verifiable main ladder curves (e.g., SS-512).
 */
export const TRAPDOOR_DEMO_TEMPLATES: readonly TweetCandidateBuilder<SubmissionTemplateVars>[] = [
  (v) => [
    `Backdoor demo solved: ${v.handle} cracked ${v.curveName} in ${v.solveStr}. This curve uses an opaque prime to show how hidden parameters weaken encryption; our verifiable SS-512 curve remains separate.\n\nDetails: ${v.proofUrl}`,
    `Backdoor demo solved: ${v.handle} cracked ${v.curveName} in ${v.solveStr}. Separate from verifiable SS-512.\n\nDetails: ${v.proofUrl}`,
    `Trapdoor demo (${v.curveName}): ${v.handle} solved it in ${v.solveStr}.\n\nDetails: ${v.proofUrl}`,
  ],
];

/**
 * Selects the exact situational template pool for a submission event.
 * Keeps big breaks grounded in historical benchmarks and compares speed records
 * against previous expectations and speedup multiples.
 */
export function selectSubmissionTemplatePool(
  kind: "canary_breach" | "first_ever" | "all_time_record" | "daily_first_blood",
  v: SubmissionTemplateVars
): readonly TweetCandidateBuilder<SubmissionTemplateVars>[] {
  if (kind === "canary_breach") {
    return CANARY_BREACH_TEMPLATES;
  }

  if (getCurveMeta(v.curveId).nonNumsTrapdoor) {
    return TRAPDOOR_DEMO_TEMPLATES;
  }

  if (kind === "first_ever") {
    return v.benchmark ? FIRST_EVER_BENCHMARK_TEMPLATES : FIRST_EVER_GENERAL_TEMPLATES;
  }

  if (kind === "all_time_record") {
    const ratio = v.prevMs && v.solveMs > 0 ? v.prevMs / v.solveMs : 1;
    const isMajorBenchmarkCurve =
      v.benchmark !== null &&
      v.curveId !== "ecdlp-96" &&
      v.curveId !== "ss-192";

    if (ratio >= 5 && v.prevStr && v.speedupLabel) {
      return RECORD_BIG_LEAP_TEMPLATES;
    }
    if (isMajorBenchmarkCurve && v.prevStr) {
      return RECORD_BENCHMARK_CURVE_TEMPLATES;
    }
    if (v.prevMs !== null && ratio < 1.5 && v.savedStr) {
      return RECORD_PHOTO_FINISH_TEMPLATES;
    }
    if (v.solveMs < 10_000) {
      return RECORD_SPRINT_TEMPLATES;
    }
    if (v.prevStr && v.speedupLabel) {
      return RECORD_SOLID_TEMPLATES;
    }
    return RECORD_SPRINT_TEMPLATES;
  }

  // daily_first_blood (hard >=10m curves)
  return v.solveMs >= 2 * 60 * 60 * 1000
    ? DAILY_FIRST_MARATHON_TEMPLATES
    : DAILY_FIRST_MODERATE_TEMPLATES;
}

/**
 * Returns total number of distinct templates across all situational pools (for telemetry/testing).
 */
export function countSocialTemplates(): number {
  return (
    DAILY_DROP_STANDARD_TEMPLATES.length +
    DAILY_DROP_MILESTONE_TEMPLATES.length +
    FIRST_EVER_BENCHMARK_TEMPLATES.length +
    FIRST_EVER_GENERAL_TEMPLATES.length +
    RECORD_BIG_LEAP_TEMPLATES.length +
    RECORD_BENCHMARK_CURVE_TEMPLATES.length +
    RECORD_SOLID_TEMPLATES.length +
    RECORD_PHOTO_FINISH_TEMPLATES.length +
    RECORD_SPRINT_TEMPLATES.length +
    DAILY_FIRST_MODERATE_TEMPLATES.length +
    DAILY_FIRST_MARATHON_TEMPLATES.length +
    UPCOMING_DROP_TEMPLATES.length +
    UPCOMING_10M_TEMPLATES.length +
    CANARY_BREACH_TEMPLATES.length
  );
}

/** Convenience helper used by social.ts to format curve work concisely. */
export function formatWorkAsciiForCurve(curveId: CurveId): string {
  return formatWorkAscii(getCurveMeta(curveId));
}

export function buildSubmissionTemplateVars(opts: {
  curveId: CurveId;
  handle: string;
  solveMs: number;
  computeMs: number | null;
  previousRecordSolveMs: number | null;
  utcDate: string;
  currentUtcDate: string;
  challengeLabel: string;
  round: number;
  proofUrl: string;
  solverLinks?: SolverLinkRegistry;
}): SubmissionTemplateVars {
  const meta = getCurveMeta(opts.curveId);
  const isPrevious = opts.utcDate !== opts.currentUtcDate;
  const prevMs = opts.previousRecordSolveMs;
  const prevStr = prevMs !== null ? formatNotifyDurationMs(prevMs) : null;
  const speedupLabel = prevMs !== null ? formatSpeedupMultiple(prevMs, opts.solveMs) : null;
  const savedMs = prevMs !== null && prevMs > opts.solveMs ? prevMs - opts.solveMs : null;
  const savedStr = savedMs !== null ? formatNotifyDurationMs(savedMs) : null;

  return {
    curveId: opts.curveId,
    curveName: meta.displayName,
    bits: meta.bits,
    work: formatWorkAsciiForCurve(opts.curveId),
    handle: formatXHandleMention(opts.handle, opts.solverLinks),
    solveStr: formatNotifyDurationMs(opts.solveMs),
    solveMs: opts.solveMs,
    computeNote: "",
    prevStr,
    prevMs,
    speedupLabel,
    savedStr,
    challengeLabel: opts.challengeLabel,
    prevPhrase: isPrevious ? ` on ${opts.challengeLabel}` : "",
    isPrevious,
    round: opts.round,
    proofUrl: opts.proofUrl,
    benchmark: CURVE_HISTORICAL_BENCHMARKS[opts.curveId] ?? null,
  };
}

export function getTotalCurveCount(): number {
  return ALL_CURVES.length;
}
