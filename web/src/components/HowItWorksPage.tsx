import { Fragment, useEffect, useState, type CSSProperties } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { ArrowLeft, ArrowRight, Check, Copy, ExternalLink } from "lucide-react";
import { CurveGlyph } from "@/components/CurveGlyph";
import { OfflineBundleVerifier } from "@/components/OfflineBundleVerifier";
import { isStagingEnvironment } from "@/components/StagingBanner";
import { Pow2, Sub } from "@/components/MathText";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/format";
import { CURVE_PRESENTATION } from "@/lib/humanCopy";
import { buildPlainTextProtocolSpec } from "@/lib/protocolSpec";
import { useCopyFeedback } from "@/lib/useCopyFeedback";
import {
  BINDING_MAX_LEN,
  CLIENT_META_MAX_LEN,
  DRAND_QUICKNET,
  getActiveAuxiliaryCurves,
  getActiveCurves,
  getActivePairingCurves,
  getActivePairingLadderCurves,
  getActivePrimeCurves,
  getActivePrimeLadderCurves,
  getCurveMeta,
  H2C_DERIVATION_VERSION,
  isBelowProductionLine,
  isCurveActiveOnDate,
  OFFLINE_VALIDATION_MIN_SECURITY_BITS,
  RFC9380_SPECS,
  SMALL_AND_112_PARAMS,
  todayUtcDate,
  type BigIntWeierstrassCurveId,
} from "@worker/curves";
import { FOURQ_COFACTOR, FOURQ_D, FOURQ_G, FOURQ_N, FOURQ_P } from "@worker/fourq";
import { SPECIAL_KEYS } from "@worker/specialKeys";

export type HowItWorksTab = "explanation" | "protocol" | "api";

interface HowItWorksPageProps {
  initialTab?: HowItWorksTab;
}

interface ApiEndpointDoc {
  method: "GET" | "POST";
  path: string;
  body?: string;
  summary: string;
}

function resolveTab(
  pathname: string,
  search: string,
  hash: string,
  initialTab?: HowItWorksTab
): HowItWorksTab {
  const normPath = pathname.replace(/\/+$/, "").toLowerCase();
  const params = new URLSearchParams(search);
  const tabParam = params.get("tab")?.trim().toLowerCase();
  if (tabParam === "protocol" || tabParam === "spec") return "protocol";
  if (tabParam === "api") return "api";
  if (tabParam === "explanation" || tabParam === "overview") return "explanation";

  const cleanHash = hash.replace(/^#/, "").toLowerCase();
  if (
    cleanHash === "protocol" ||
    cleanHash === "spec" ||
    cleanHash.startsWith("spec-") ||
    cleanHash === "verify-bundle"
  ) {
    return "protocol";
  }
  if (cleanHash === "api" || cleanHash.startsWith("api-")) {
    return "api";
  }

  if (normPath === "/protocol" || normPath === "/spec") return "protocol";
  return initialTab ?? "explanation";
}

function CopyTextButton({
  copyKey,
  copiedKey,
  onCopy,
  label = "Copy",
  className,
}: {
  copyKey: string;
  copiedKey: string | null;
  onCopy: () => void;
  label?: string;
  className?: string;
}) {
  const isCopied = copiedKey === copyKey;
  return (
    <button
      type="button"
      onClick={onCopy}
      className={cn(
        "inline-flex items-center gap-1 py-1 px-2 -my-1 text-xs text-ink-secondary hover:text-oxblood transition-colors cursor-pointer",
        className
      )}
    >
      {isCopied ? (
        <>
          <Check className="h-3 w-3 text-moss shrink-0" />
          <span className="text-moss">Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3 shrink-0" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}

function EndpointList({ endpoints }: { endpoints: readonly ApiEndpointDoc[] }) {
  return (
    <ul className="divide-y divide-ink/12 border-t border-ink/24 border-b border-ink/12 bg-paper-lift/65">
      {endpoints.map((ep) => (
        <li key={`${ep.method}:${ep.path}`} className="px-3.5 sm:px-4 py-3 space-y-1">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 font-mono text-xs">
            <span
              className={
                ep.method === "POST"
                  ? "font-semibold text-oxblood shrink-0"
                  : "font-semibold text-moss shrink-0"
              }
            >
              {ep.method}
            </span>
            <span className="text-ink [overflow-wrap:anywhere]">{ep.path}</span>
            {ep.body && (
              <span className="text-ink-subtle text-xs [overflow-wrap:anywhere]">
                {ep.body}
              </span>
            )}
          </div>
          <p className="text-xs text-ink-subtle leading-relaxed">{ep.summary}</p>
        </li>
      ))}
    </ul>
  );
}

export function HowItWorksPage({ initialTab }: HowItWorksPageProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { copiedKey, copy } = useCopyFeedback(1600);
  const [suitesOpen, setSuitesOpen] = useState(false);
  const [customParamsOpen, setCustomParamsOpen] = useState(false);
  const allTablesOpen = suitesOpen && customParamsOpen;

  const activeTab = resolveTab(location.pathname, location.search, location.hash, initialTab);

  // Scroll to deep spec/API anchor if provided in hash (e.g. /protocol#spec-6)
  useEffect(() => {
    const cleanHash = location.hash.replace(/^#/, "");
    if (!cleanHash || cleanHash === "protocol" || cleanHash === "api") return;
    const timer = window.setTimeout(() => {
      document.getElementById(cleanHash)?.scrollIntoView({ behavior: "smooth" });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [location.hash, activeTab]);

  const today = todayUtcDate();
  const includeScheduled = isStagingEnvironment();
  const activeCurves = getActiveCurves(today, includeScheduled);
  const activePrimeCurves = getActivePrimeCurves(today, includeScheduled);
  const activePairingCurves = getActivePairingCurves(today, includeScheduled);
  const activePrimeLadder = getActivePrimeLadderCurves(today, includeScheduled);
  const activePairingLadder = getActivePairingLadderCurves(today, includeScheduled);
  const activeAuxiliary = getActiveAuxiliaryCurves(today, includeScheduled);

  const hasFourQ = isCurveActiveOnDate("fourq", today, includeScheduled);
  const hasCurve125 = isCurveActiveOnDate("curve125", today, includeScheduled);
  const hasEd448 = isCurveActiveOnDate("ed448", today, includeScheduled);
  const hasP521 = isCurveActiveOnDate("p521", today, includeScheduled);
  const hasBp256 = isCurveActiveOnDate("brainpoolp256r1", today, includeScheduled);
  const hasCp3 = isCurveActiveOnDate("cp3-240", today, includeScheduled);
  const hasMnt6 = isCurveActiveOnDate("mnt6-159", today, includeScheduled);
  const hasMnt6124 = isCurveActiveOnDate("mnt6-124", today, includeScheduled);
  const hasMnt4298 = isCurveActiveOnDate("mnt4-298", today, includeScheduled);
  const hasBls24509 = isCurveActiveOnDate("bls24-509", today, includeScheduled);
  const hasSs512 = isCurveActiveOnDate("ss-512", today, includeScheduled);
  const sha512EcdsaList = [
    ...(hasP521 ? ["P-521"] : []),
    ...(hasBls24509 ? ["BLS24-509"] : []),
    ...(hasSs512 ? ["SS-512"] : []),
  ];
  const hasSecp144k1 = isCurveActiveOnDate("secp144k1", today, includeScheduled);

  const hardestPrimeName =
    activePrimeLadder[activePrimeLadder.length - 1]?.displayName ?? "P-384";
  const weierstrassCount = activeCurves.filter(
    (c) => c.id !== "ed25519" && c.id !== "ed448" && c.id !== "fourq"
  ).length;
  const activeCustomParamIds = (
    Object.keys(SMALL_AND_112_PARAMS) as BigIntWeierstrassCurveId[]
  ).filter((id) => isCurveActiveOnDate(id, today, includeScheduled));
  const activeCustomPrimeIds = activeCustomParamIds.filter(
    (id) => getCurveMeta(id).track === "prime"
  );
  const activeCustomPairingIds = activeCustomParamIds.filter(
    (id) => getCurveMeta(id).track === "pairing"
  );

  const auxListText = activeAuxiliary
    .map((c) => (c.id === "fourq" ? "FourQ over GF((2¹²⁷ − 1)²)" : c.displayName))
    .join(", ");

  const sswuExtras = [
    hasBp256 ? "BrainpoolP256r1" : null,
    "MNT4-126",
    hasMnt6124 ? "MNT6-124" : null,
    hasCp3 ? "CP3-240" : null,
    hasMnt6 ? "MNT6-159" : null,
    hasMnt4298 ? "MNT4-298" : null,
  ].filter((x): x is string => Boolean(x));
  const sswuListText =
    sswuExtras.length <= 1
      ? `other prime curves and ${sswuExtras[0]}`
      : `other prime curves, ${sswuExtras.slice(0, -1).join(", ")}, and ${sswuExtras[sswuExtras.length - 1]}`;

  const beaconAnchorFormula = `midnight_utc_sec = floor(Date.UTC(YYYY, MM - 1, DD) / 1000)
round            = ceil((midnight_utc_sec - ${DRAND_QUICKNET.genesisTimeSec}) / ${DRAND_QUICKNET.periodSec}) + 1
beacon_time_sec  = ${DRAND_QUICKNET.genesisTimeSec} + (round - 1) * ${DRAND_QUICKNET.periodSec}

randomness_32B   == SHA-256(sig_48B)
msg_32B          =  SHA-256(u64_be(round))
e(sig_G1, G2)    == e(H_G1(msg_32B), group_public_key_G2)
drand_dst        =  "BLS_SIG_BLS12381G1_XMD:SHA-256_SSWU_RO_NUL_"`;

  const derivationFormula = `map_ver  = ${H2C_DERIVATION_VERSION}
h2c_msg  = ASCII("ecdlp.live:v1:round:") || ASCII(decimal(round)) || ASCII(":") || randomness_32B
DST      = ASCII("ECDLP.LIVE-V1-with-") || SUITE_ID
u0, u1   = hash_to_field(h2c_msg, DST, count = 2, L = suite.L)
P        = map_to_curve(u0) + map_to_curve(u1)
Q        = clear_cofactor(P)            # [h]P where h > 1; no-op when h = 1
assert     Q != O and Q != G            # counter is always 0
pubkey   = SEC1_v2_compressed(Q) | RFC8032_compressed(Q)${hasFourQ ? " | FourQ_32B_compressed(Q)" : ""}`;

  const wireFormatRows: ReadonlyArray<{ label: string; spec: string }> = [
    {
      label: `Weierstrass public keys (${weierstrassCount} curves)`,
      spec: `SEC 1 v2.0 compressed 02/03 || X (1 + coordBytes, BE); uncompressed 04 || X || Y accepted on input.${hasCurve125 ? " Curve125 also exposes Montgomery u." : ""}`,
    },
    {
      label: hasFourQ
        ? "Edwards & Q-curve public keys"
        : "Edwards public keys",
      spec: hasFourQ
        ? "32B Ed25519 or 57B Ed448 LE compressed y + sign bit (RFC 8032; RFC 7748 X25519/X448 u shown); FourQ 32B FourQlib y0 || y1 (y0, y1 < 2^127 - 1, bit 127 clear, bit 255 = sign)."
        : hasEd448
          ? "32B Ed25519 or 57B Ed448 LE compressed y + sign bit (RFC 8032; RFC 7748 X25519/X448 u shown)."
          : "32B Ed25519 LE compressed y + sign bit (RFC 8032; RFC 7748 X25519 u shown).",
    },
    {
      label: `ECDSA signatures (${weierstrassCount} curves)`,
      spec: "IEEE P1363 r || s (2 * scalarBytes, BE). ASN.1 DER MUST be rejected. Low-s 1 <= s <= floor(n / 2). Random or RFC 6979 nonces accepted.",
    },
    {
      label: hasFourQ ? "EdDSA & SchnorrQ signatures" : "EdDSA signatures",
      spec: hasFourQ
        ? "64B Ed25519 or 114B Ed448 strict RFC 8032 (R || S, LE); 64B FourQ SchnorrQ (32B canonical R || 32B LE S)."
        : hasEd448
          ? "64B Ed25519 or 114B Ed448 strict RFC 8032 (R || S, LE)."
          : "64B Ed25519 strict RFC 8032 (R || S, LE).",
    },
    {
      label: "Hex encoding",
      spec: "Even-length ASCII hex ^(?:0x)?[0-9a-fA-F\\s:]+$, max 512 chars. Strips whitespace, colons, and 0x; stored lowercase.",
    },
  ];

  const digestRows: ReadonlyArray<{ scope: string; digest: string }> = [
    {
      scope: "Daily challenge message",
      digest:
        "ecdlp.live|v1|<curve_id>|<round>|<handle> (or ecdlp.live|v1|<curve_id>|<round>|<handle>|<binding> when optional binding is supplied; UTF-8)",
    },
    {
      scope: "The Vault message",
      digest:
        "ecdlp.live|v1|special|<slug>|<handle> (or ecdlp.live|v1|special|<slug>|<handle>|<binding> when optional binding is supplied; UTF-8)",
    },
    {
      scope: "ECDSA hash",
      digest: `SHA-256 (P-384: SHA-384${sha512EcdsaList.length > 0 ? `; ${sha512EcdsaList.join(", ")}: SHA-512` : ""}). Per FIPS 186-4 bits2int, truncate leftmost bitlen(n) bits when digest_bits > bitlen(n); when digest_bits <= bitlen(n) (e.g. SHA-512 on 521-bit P-521), use the full digest integer OS2IP(H(msg)) mod n without truncation.`,
    },
    {
      scope: hasFourQ ? "EdDSA & SchnorrQ hash" : "EdDSA hash",
      digest: `Ed25519: SHA-512 (RFC 8032 §5.1.7)${hasEd448 ? "; Ed448: SHAKE256 114B + dom4(0, \"\") (§5.2.7)" : ""}${hasFourQ ? "; FourQ: LE(SHA-512(R || Q || msg)[0..32]) mod N" : ""}.`,
    },
  ];

  const bundleCliSnippet = `# Verify with the open-source Rust CLI
ecdlp-solver verify --bundle ecdlp-proof-2407.json

# Or verify independently with zero shared code (Python stdlib only)
python3 scripts/independent-verify-bundle.py https://ecdlp.live/api/proof/2407/bundle`;

  const bilateralBundleSnippet = `{
  "schema": "ecdlp.live/offline-verification-bundle/v1",
  "drand": {
    "round": 34685812,
    "randomnessHex": "<64-hex-char SHA-256(sig)>",
    "signatureHex": "<96-hex-char BLS12-381 G1 beacon signature>"
  },
  "curve": {
    "id": "bn254"
  },
  "proof": {
    "handle": "example_solver",
    "signatureHex": "<canonical low-s IEEE P1363 / RFC 8032 / SchnorrQ hex>"
  }
}`;

  const readEndpoints: readonly ApiEndpointDoc[] = [
    {
      method: "GET",
      path: "/api/overview?date=YYYY-MM-DD",
      summary: `${activeCurves.length} active curves, drand beacon, records, pending counts, and breach state.`,
    },
    {
      method: "GET",
      path: "/api/leaderboard?scope=daily|alltime&curve=all|<curve_id>&track=prime|pairing&date=YYYY-MM-DD",
      summary:
        "Tiered proof ledger (daily fastest for <=32-bit work: ECDLP-36/52/64, SS-36/52; all proofs above).",
    },
    {
      method: "GET",
      path: "/api/curve/<curve_id>?date=YYYY-MM-DD",
      summary: "Daily public key Q, domain parameters (parametersHex), rfc9380 suite, encodings, proofs, and history.",
    },
    {
      method: "GET",
      path: "/api/history?end=YYYY-MM-DD&days=N",
      summary: "Past UTC challenge days with drand quicknet beacons and derived keys.",
    },
    {
      method: "GET",
      path: "/api/hall-of-fame",
      summary: "Fastest verified breaks per curve across all tracks by elapsed time since 00:00 UTC.",
    },
    {
      method: "GET",
      path: "/api/solver/<handle>?curve=all|<curve_id>&limit=100&offset=0",
      summary: "Per-handle personal bests and chronological verified proof ledger.",
    },
    {
      method: "GET",
      path: "/api/proof/<id>/bundle",
      summary: "Standalone ecdlp.live/offline-verification-bundle/v1 JSON bundle for a daily proof.",
    },
    {
      method: "GET",
      path: "/api/beacon/daily?date=YYYY-MM-DD",
      summary: "Verified drand quicknet anchor beacon for a UTC date.",
    },
    {
      method: "GET",
      path: "/api/beacon/<round>",
      summary: "Verified drand quicknet anchor beacon by round number.",
    },
    {
      method: "GET",
      path: "/api/health",
      summary: "Version, environment, active curve count, UTC date, and current drand round.",
    },
  ];

  const writeEndpoints: readonly ApiEndpointDoc[] = [
    {
      method: "POST",
      path: "/api/verify",
      body: "{ curve_id, round, handle, signature_hex, binding?, public_key_hex? }",
      summary: `Stateless ${activeCurves.length}-curve dry-run verifier against daily or custom public keys.`,
    },
    {
      method: "POST",
      path: "/api/submissions",
      body: "{ curve_id, round, handle, signature_hex, binding?, public_key_hex?, compute_ms?, client_meta? }",
      summary: `Submit a break: publishes immediately (201) below 2^${OFFLINE_VALIDATION_MIN_SECURITY_BITS}; server-timestamps and quarantines (202) at or above 2^${OFFLINE_VALIDATION_MIN_SECURITY_BITS} or below Production Use Line.`,
    },
    {
      method: "GET",
      path: "/api/pending-status/<receipt_token>",
      summary: "Poll quarantine status (pending, approved, rejected) with the HTTP 202 receipt token.",
    },
  ];

  const vaultEndpoints: readonly ApiEndpointDoc[] = [
    {
      method: "GET",
      path: "/api/special",
      summary: `All ${SPECIAL_KEYS.length} Vault public keys with breach and pending-validation counts.`,
    },
    {
      method: "GET",
      path: "/api/special/<slug>",
      summary: "Vault target public key, provenance, encodings, and verified breaks.",
    },
    {
      method: "POST",
      path: "/api/special/<slug>/verify",
      body: "{ handle, signature_hex, binding?, public_key_hex? }",
      summary: "Stateless dry-run verifier for any Vault key or custom test key.",
    },
    {
      method: "POST",
      path: "/api/special/<slug>/submissions",
      body: "{ handle, signature_hex, binding?, public_key_hex?, client_meta? }",
      summary: "Submit a Vault break. Always server-timestamps and quarantines (202) pending offline audit.",
    },
    {
      method: "GET",
      path: "/api/special/proof/<id>/bundle",
      summary: "Standalone offline verification JSON bundle for a published Vault proof.",
    },
  ];

  const feedEndpoints: readonly ApiEndpointDoc[] = [
    {
      method: "GET",
      path: "/feed.xml",
      summary: "Atom feed of records, daily first solves, >=64-bit breaks, and canary alerts.",
    },
    {
      method: "GET",
      path: "/llms.txt",
      summary: "Concise Markdown index of active curves, The Vault, and API endpoints.",
    },
    {
      method: "GET",
      path: "/llms-full.txt",
      summary: "Complete self-contained Markdown specification synced to active curves.",
    },
  ];

  const statusRows: ReadonlyArray<{ code: string; meaning: string }> = [
    { code: "200 OK", meaning: "Read or stateless /api/verify completed (inspect valid: true|false)." },
    { code: "201 Created", meaning: "Verified and published immediately (<2^60 above Production Use Line)." },
    { code: "202 Accepted", meaning: "Verified and server-timestamped in private quarantine (>=2^60, Production, or Vault). Save receipt.receiptToken." },
    { code: "400 Bad Request", meaning: "Malformed JSON, invalid handle/binding/hex/curve_id, non-anchor/future round, or pre-startDate round." },
    { code: "409 Conflict", meaning: "Duplicate handle, duplicate signature, or reused r/R nonce (code: reused_nonce)." },
    { code: "413 Too Large", meaning: "POST body exceeds 4,096 bytes." },
    { code: "422 Unprocessable", meaning: "Invalid public_key_hex, key mismatch against Q, or failed cryptographic/low-s/canonical check." },
    { code: "429 Rate Limited", meaning: "Exceeded 20 req / 60s on write/verify endpoints (Retry-After: 60)." },
  ];

  const curlExample = `# 1. Dry-run a signature against a daily challenge key (zero DB writes; replace round with today's anchor from /api/curve/ecdlp-36)
curl -sS -X POST https://ecdlp.live/api/verify \\
  -H 'content-type: application/json' \\
  -d '{
    "curve_id": "ecdlp-36",
    "round": 34657012,
    "handle": "example_solver",
    "signature_hex": "<20-hex-char IEEE P1363 low-s r||s>"
  }'

# 2. Submit a verified break (returns 201 Published or 202 pending_validation)
curl -sS -X POST https://ecdlp.live/api/submissions \\
  -H 'content-type: application/json' \\
  -d '{
    "curve_id": "ecdlp-36",
    "round": 34657012,
    "handle": "example_solver",
    "signature_hex": "<20-hex-char IEEE P1363 low-s r||s>",
    "compute_ms": 42,
    "client_meta": "my-rho-solver/1.0"
  }'`;

  const tabs: ReadonlyArray<{ id: HowItWorksTab; label: string; to: string }> = [
    { id: "explanation", label: "Explanation", to: "/how-it-works" },
    { id: "protocol", label: "Protocol", to: "/protocol" },
    { id: "api", label: "API", to: "/how-it-works?tab=api" },
  ];

  return (
    <main className="mx-auto w-full max-w-[920px] flex-1 px-5 pt-8 sm:px-8 space-y-10">
      {/* Page header & tasteful 3-tab archival switcher */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 py-1.5 text-ink-secondary hover:text-oxblood transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to leaderboard</span>
          </Link>
        </div>

        <div className="space-y-1.5">
          <h1 className="font-editorial text-[28px] sm:text-[34px] font-medium tracking-[-0.02em] text-ink leading-[1.12]">
            How it works
          </h1>
          <p className="text-sm text-ink-secondary max-w-[66ch]">
            Daily drand challenges, the{" "}
            <code className="font-mono text-xs text-ink">ecdlp.live-v1</code> specification, and the
            public REST API.
          </p>
        </div>

        {/* Single-row underline tab bar matching HomePage & HallOfFamePage */}
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-ink/12 pt-1">
          <nav
            role="tablist"
            aria-label="How it works sections"
            className="flex items-center gap-6 sm:gap-7"
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <Link
                  key={tab.id}
                  to={tab.to}
                  role="tab"
                  aria-selected={isActive}
                  className={cn(
                    "pb-2.5 -mb-px text-sm transition-colors border-b-2 whitespace-nowrap",
                    isActive
                      ? "border-oxblood text-ink font-semibold"
                      : "border-transparent text-ink-secondary hover:text-ink"
                  )}
                >
                  {tab.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden sm:flex items-center gap-4 pb-2.5 text-xs text-ink-muted">
            {activeTab === "protocol" && (
              <>
                <CopyTextButton
                  copyKey="full-spec"
                  copiedKey={copiedKey}
                  onCopy={() => copy("full-spec", buildPlainTextProtocolSpec(today, includeScheduled))}
                  label="Copy spec (Markdown)"
                  className="px-0"
                />
                <a
                  href="/llms-full.txt"
                  target="_blank"
                  rel="noreferrer"
                  className="editorial-link inline-flex items-center gap-1 hover:text-ink"
                >
                  <span>llms-full.txt</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </>
            )}
            {activeTab === "api" && (
              <>
                <a
                  href="/api/overview"
                  target="_blank"
                  rel="noreferrer"
                  className="editorial-link inline-flex items-center gap-1 text-oxblood"
                >
                  <span>Live /api/overview</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href="/llms-full.txt"
                  target="_blank"
                  rel="noreferrer"
                  className="editorial-link inline-flex items-center gap-1 hover:text-ink"
                >
                  <span>llms-full.txt</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </>
            )}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* TAB 1: EXPLANATION                                                    */}
      {/* ===================================================================== */}
      {activeTab === "explanation" && (
        <div role="tabpanel" className="space-y-12">
          {/* Overview & purpose, with the watchful canary filling the right column */}
          <section
            id="overview"
            className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_224px] gap-8 md:gap-10 items-start scroll-mt-20"
          >
            <div className="order-2 md:order-1 space-y-4 max-w-[66ch] text-sm leading-[1.7] text-ink-body">
              <h2 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink leading-tight">
                The daily challenge
              </h2>

              <p>
                At 00:00 UTC daily, <span className="font-medium text-ink">ecdlp.live</span>{" "}
                publishes {activeCurves.length} fresh public keys Q: {activePrimeLadder.length}{" "}
                prime-field curves (ECDLP-36 to {hardestPrimeName}), {activePairingLadder.length}{" "}
                <Link to="/pairings" className="editorial-link text-oxblood">
                  pairing-friendly curves
                </Link>{" "}
                (SS-36 to BLS12-381)
                {activeAuxiliary.length > 0 && (
                  <>
                    , and {activeAuxiliary.length} auxiliary{" "}
                    {activeAuxiliary.length === 1 ? "challenge" : "challenges"} ({auxListText})
                  </>
                )}
                . In total, {activePrimeCurves.length} test{" "}
                {hasFourQ ? "prime/extension" : "prime-field"} ECDLP and{" "}
                {activePairingCurves.length} test two-front pairing security.
              </p>

              <p>
                Given generator G and target Q = [d]G, recovering d is the Elliptic Curve Discrete
                Logarithm Problem (ECDLP). Prove knowledge of d without revealing it by signing{" "}
                <code className="bg-paper-lift/80 px-1.5 py-0.5 font-mono text-xs text-oxblood [overflow-wrap:anywhere]">
                  ecdlp.live|v1|&lt;curve_id&gt;|&lt;round&gt;|&lt;handle&gt;
                </code>
                ; binding your handle prevents front-running in transit.
              </p>

              <p>
                Verified breaks establish empirical wall-clock upper bounds, never lower bounds or
                asymptotic complexity. An unsolved curve only means no solution has been submitted,
                not that no fast attack exists.
              </p>

              <p>
                Alongside the daily ladders,{" "}
                <Link to="/vault" className="editorial-link text-oxblood">
                  The Vault
                </Link>{" "}
                monitors {SPECIAL_KEYS.length} famous real-world public keys, from Satoshi&apos;s
                Genesis Block #0 and Dual_EC_DRBG Q to root CAs, DNSSEC, SSH, and Ethereum KZG
                ceremony keys.
              </p>
            </div>

            <figure className="order-1 md:order-2 md:sticky md:top-24 flex flex-col items-center md:pt-4">
              <div className="relative w-[184px] h-[184px] md:w-[216px] md:h-[216px] select-none">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-[4px] top-[80.2%] -translate-y-1/2 h-[1.65px] rounded-full"
                  style={{
                    background:
                      "linear-gradient(90deg, transparent 0%, var(--accent-prod-line) 16%, var(--accent-prod-line) 84%, transparent 100%)",
                  }}
                />
                <span className="finch-perched relative block mx-auto w-[92%] h-[92%]">
                  <img
                    src="/canary-finch.png"
                    width={196}
                    height={193}
                    alt="Watchful crimson finch perched on the tapered Production Use Line"
                    className="finch-day-img w-full h-full object-contain pointer-events-none"
                  />
                  <img
                    src="/canary-finch-night.png"
                    width={196}
                    height={193}
                    alt="Watchful crimson finch perched on the tapered Production Use Line"
                    className="finch-night-img w-full h-full object-contain pointer-events-none"
                  />
                </span>
              </div>
            </figure>
          </section>

          {/* Fairness & independent verification */}
          <section id="fairness" className="space-y-4 scroll-mt-20">
            <div aria-hidden="true" className="h-px w-12 bg-ink/24" />
            <h2 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink leading-tight">
              Fairness and independent verification
            </h2>

            <div className="max-w-[66ch] space-y-4 text-sm leading-[1.7] text-ink-body">
              <p>
                Daily targets derive from the League of Entropy&apos;s 00:00 UTC drand quicknet
                beacon via IETF RFC 9380{" "}
                <code className="font-mono text-xs text-ink">hash_to_curve</code>. Because beacon
                output is unpredictable before midnight and Q is hashed directly onto each
                prime-order subgroup, nobody (including the operator) can precompute solutions.
              </p>

              <p>
                Your browser checks the drand{" "}
                <Link to="/pairings" className="editorial-link text-oxblood">
                  BLS12-381
                </Link>{" "}
                signature and re-derives every Q locally. Published breaks expose standalone JSON
                bundles verifiable offline via the Rust CLI or zero-dependency Python script.
              </p>

              <p>
                Proofs below <Pow2 exp={OFFLINE_VALIDATION_MIN_SECURITY_BITS} /> publish on receipt.
                Submissions at or above <Pow2 exp={OFFLINE_VALIDATION_MIN_SECURITY_BITS} />, below
                the Production Use Line, or targeting{" "}
                <Link to="/vault" className="editorial-link text-oxblood">
                  The Vault
                </Link>{" "}
                are server-timestamped (HTTP 202) and quarantined privately until offline audit
                approves publication or flips the canary. For sensitive breakthroughs, researchers
                can bypass the server with an air-gapped{" "}
                <Link to="/protocol#spec-9" className="editorial-link text-oxblood">
                  private bilateral proof
                </Link>
                .
              </p>

              <p>
                Companion scholarly monograph, frontier tables, and solver archive:{" "}
                <a
                  href="https://ecdlp.dev"
                  target="_blank"
                  rel="noreferrer"
                  className="editorial-link inline-flex items-center gap-1 text-ink hover:text-oxblood"
                >
                  <span>ecdlp.dev</span>
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
                .
              </p>
            </div>
          </section>

          {/* Calm bridge into formal Protocol & API tabs */}
          <section className="border-t border-ink/12 pt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <Link
                to="/protocol"
                className="editorial-link inline-flex items-center gap-1.5 text-oxblood font-medium"
              >
                <span>Read the formal ecdlp.live-v1 Protocol Specification</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                to="/protocol#verify-bundle"
                className="editorial-link inline-flex items-center gap-1.5 text-ink-secondary hover:text-oxblood"
              >
                <span>Verify an offline bundle</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                to="/how-it-works?tab=api"
                className="editorial-link inline-flex items-center gap-1.5 text-ink-secondary hover:text-oxblood"
              >
                <span>REST API reference</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </section>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: FORMAL PROTOCOL SPECIFICATION (ecdlp.live-v1)                  */}
      {/* ===================================================================== */}
      {activeTab === "protocol" && (
        <article role="tabpanel" id="protocol" className="space-y-10 scroll-mt-20">
          {/* Formal specification masthead & metadata strip */}
          <header className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink leading-tight">
                ecdlp.live Protocol Specification{" "}
                <span className="italic font-normal text-oxblood">v1</span>
              </h2>
              <div className="sm:hidden">
                <CopyTextButton
                  copyKey="full-spec-mobile"
                  copiedKey={copiedKey}
                  onCopy={() => copy("full-spec-mobile", buildPlainTextProtocolSpec(today, includeScheduled))}
                  label="Copy Markdown"
                  className="px-0"
                />
              </div>
            </div>

            <p className="max-w-[66ch] text-sm leading-[1.68] text-ink-body">
              Normative specification for{" "}
              <span className="font-medium text-ink">ecdlp.live</span>: drand anchoring, NUMS key
              derivation, signing payloads, strict verification, quarantine, and offline bundles.
              Sufficient to implement an independent solver or verifier.
            </p>

            {/* Open-paper archival spec metadata strip */}
            <dl className="border-y border-ink/12 py-3 grid grid-cols-2 sm:grid-cols-4 gap-x-5 gap-y-2.5 text-xs">
              <div className="min-w-0">
                <dt className="text-[11px] text-ink-muted">Specification ID</dt>
                <dd className="font-mono text-ink mt-0.5">ecdlp.live-v1</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[11px] text-ink-muted">Derivation version</dt>
                <dd className="font-mono text-ink mt-0.5">{H2C_DERIVATION_VERSION}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[11px] text-ink-muted">Entropy beacon</dt>
                <dd className="font-mono text-ink mt-0.5">drand quicknet</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[11px] text-ink-muted">Active registry</dt>
                <dd className="font-mono text-ink mt-0.5 tabular">
                  {activeCurves.length} curves · {SPECIAL_KEYS.length} Vault
                </dd>
              </div>
            </dl>

            {/* Compact in-page clause directory */}
            <nav
              aria-label="Specification clauses"
              className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink-secondary"
            >
              <a href="#spec-1" className="editorial-link hover:text-oxblood">
                1. Conventions
              </a>
              <a href="#spec-2" className="editorial-link hover:text-oxblood">
                2. Beacon
              </a>
              <a href="#spec-3" className="editorial-link hover:text-oxblood">
                3. Key derivation
              </a>
              <a href="#spec-4" className="editorial-link hover:text-oxblood">
                4. Messages
              </a>
              <a href="#spec-5" className="editorial-link hover:text-oxblood">
                5. Wire formats
              </a>
              <a href="#spec-6" className="editorial-link hover:text-oxblood">
                6. Verification
              </a>
              <a href="#spec-7" className="editorial-link hover:text-oxblood">
                7. Lifecycle
              </a>
              <a href="#spec-8" className="editorial-link hover:text-oxblood">
                8. Proof bundle
              </a>
              <a href="#spec-9" className="editorial-link hover:text-oxblood">
                9. Private bilateral proofs
              </a>
            </nav>
          </header>

          {/* Clause 1: Scope, Notation, and Identifiers */}
          <section id="spec-1" className="space-y-3 scroll-mt-20">
            <h3 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink">
              1. Scope, notation, and identifiers
            </h3>
            <div className="max-w-[66ch] space-y-2.5 text-sm leading-[1.65] text-ink-body">
              <p>
                Key words <span className="font-medium text-ink">MUST</span>,{" "}
                <span className="font-medium text-ink">MUST NOT</span>,{" "}
                <span className="font-medium text-ink">SHOULD</span>, and{" "}
                <span className="font-medium text-ink">MAY</span> follow RFC 2119. Byte
                concatenation is written <code className="font-mono text-xs text-ink">||</code>.
              </p>
              <ul className="space-y-1.5 list-disc pl-5">
                <li>
                  <span className="font-medium text-ink">Byte order:</span> Big-endian (I2OSP) for
                  SEC 1 Weierstrass points, IEEE P1363{" "}
                  <code className="font-mono text-xs text-ink">r || s</code>, and{" "}
                  <code className="font-mono text-xs text-ink">u64_be(round)</code>; little-endian
                  for RFC 8032 Ed25519
                  {hasEd448 ? "/Ed448" : ""}
                  {hasFourQ ? " and FourQlib" : ""} encodings and scalars.
                </li>
                <li>
                  <span className="font-medium text-ink">Solver handles:</span> MUST match{" "}
                  <code className="font-mono text-xs text-ink">^[A-Za-z0-9_]{"{1,15}"}$</code>{" "}
                  after ASCII trim; case-preserving with exact-match deduplication.
                </li>
                <li>
                  <span className="font-medium text-ink">Optional identity binding:</span>{" "}
                  <code className="font-mono text-xs text-ink">binding</code> MAY carry a
                  case-preserving commitment matching{" "}
                  <code className="font-mono text-xs text-ink">
                    ^[A-Za-z0-9_-]{"{"}1,{BINDING_MAX_LEN}{"}"}$
                  </code>{" "}
                  (up to 1,024 bits in hex or 1,536 bits in base64url). When omitted or empty,
                  canonical messages stay 5-field and 100% backwards-compatible.
                </li>
                <li>
                  <span className="font-medium text-ink">Client metadata:</span>{" "}
                  <code className="font-mono text-xs text-ink">client_meta</code> MAY carry up to{" "}
                  {CLIENT_META_MAX_LEN} printable ASCII chars; control, BiDi, and HTML/shell
                  metacharacters MUST be stripped.
                </li>
                <li>
                  <span className="font-medium text-ink">Activation gate:</span> Curves with an
                  inclusive UTC <code className="font-mono text-xs text-ink">startDate</code> MUST
                  reject rounds whose UTC anchor precedes{" "}
                  <code className="font-mono text-xs text-ink">startDate</code>.
                </li>
              </ul>
            </div>
          </section>

          {/* Clause 2: Daily drand Beacon Schedule & Verification */}
          <section id="spec-2" className="space-y-3.5 scroll-mt-20">
            <h3 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink">
              2. Daily drand beacon schedule and verification
            </h3>
            <p className="max-w-[66ch] text-sm leading-[1.65] text-ink-body">
              Each UTC day <code className="font-mono text-xs text-ink">YYYY-MM-DD</code> (from{" "}
              <code className="font-mono text-xs text-ink">{DRAND_QUICKNET.minContestDate}</code>;
              Challenge #1 launched{" "}
              <code className="font-mono text-xs text-ink">{DRAND_QUICKNET.announcementDate}</code>)
              anchors to the first League of Entropy{" "}
              <code className="font-mono text-xs text-ink">drand quicknet</code> (
              <code className="font-mono text-xs text-ink">bls-unchained-g1-rfc9380</code>) beacon
              at or after <code className="font-mono text-xs text-ink">00:00:00 UTC</code>.
              Non-anchor or future rounds MUST be rejected.
            </p>

            <div className="sm:overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs border-t border-ink/24 border-b border-ink/12">
                <tbody className="divide-y divide-ink/12">
                  <tr className="block sm:table-row align-top py-2 sm:py-0">
                    <th scope="row" className="block sm:table-cell sm:py-2 sm:pr-4 font-medium text-ink sm:w-[210px]">
                      Chain hash
                    </th>
                    <td className="block sm:table-cell pt-0.5 sm:py-2 font-mono text-xs text-ink-body [overflow-wrap:anywhere] select-all">
                      {DRAND_QUICKNET.chainHash}
                    </td>
                  </tr>
                  <tr className="block sm:table-row align-top py-2 sm:py-0">
                    <th scope="row" className="block sm:table-cell sm:py-2 sm:pr-4 font-medium text-ink">
                      Genesis &amp; period
                    </th>
                    <td className="block sm:table-cell pt-0.5 sm:py-2 font-mono text-xs text-ink-body tabular">
                      genesis = {DRAND_QUICKNET.genesisTimeSec} (2023-08-23T15:09:27Z), period = {DRAND_QUICKNET.periodSec}s
                    </td>
                  </tr>
                  <tr className="block sm:table-row align-top py-2 sm:py-0">
                    <th scope="row" className="block sm:table-cell sm:py-2 sm:pr-4 font-medium text-ink">
                      Group public key (G<Sub>2</Sub>, 96B)
                    </th>
                    <td className="block sm:table-cell pt-0.5 sm:py-2 font-mono text-[11px] text-ink-body [overflow-wrap:anywhere] select-all">
                      <div className="flex items-start justify-between gap-2">
                        <span>{DRAND_QUICKNET.publicKeyHex}</span>
                        <CopyTextButton
                          copyKey="drand-pk"
                          copiedKey={copiedKey}
                          onCopy={() => copy("drand-pk", DRAND_QUICKNET.publicKeyHex)}
                          className="shrink-0"
                        />
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-editorial italic text-sm text-ink-secondary">
                  Round schedule and BLS12-381 verification equations
                </span>
                <CopyTextButton
                  copyKey="beacon-formula"
                  copiedKey={copiedKey}
                  onCopy={() => copy("beacon-formula", beaconAnchorFormula)}
                />
              </div>
              <div className="overflow-x-auto border-y border-ink/12 bg-paper-lift/65">
                <pre className="px-3.5 py-3 font-mono text-xs leading-[1.65] text-ink whitespace-pre">
                  {beaconAnchorFormula}
                </pre>
              </div>
            </div>
          </section>

          {/* Clause 3: Deterministic NUMS Public Key Derivation */}
          <section id="spec-3" className="space-y-4 scroll-mt-20">
            <h3 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink">
              3. Deterministic NUMS public key derivation ({H2C_DERIVATION_VERSION})
            </h3>
            <p className="max-w-[66ch] text-sm leading-[1.65] text-ink-body">
              From verified 32-byte{" "}
              <code className="font-mono text-xs text-ink">randomness_32B</code> for anchor{" "}
              <code className="font-mono text-xs text-ink">round</code>, derive each curve&apos;s{" "}
              <code className="font-mono text-xs text-ink">Q</code> via IETF RFC 9380 random-oracle{" "}
              <code className="font-mono text-xs text-ink">hash_to_curve</code> with{" "}
              <code className="font-mono text-xs text-ink">counter = 0</code> (no
              try-and-increment). Reject if <code className="font-mono text-xs text-ink">Q == O</code>{" "}
              (point at infinity) or <code className="font-mono text-xs text-ink">Q == G</code>.
              Note that <code className="font-mono text-xs text-ink">DST</code> carries the custom{" "}
              <code className="font-mono text-xs text-ink">ECDLP.LIVE-V1-with-</code> prefix
              (library default RFC 9380 DSTs derive a different point), and on cofactor curves (
              <code className="font-mono text-xs text-ink">h &gt; 1</code>, including BLS12-381) do
              not multiply by <code className="font-mono text-xs text-ink">[h]</code> a second time
              if your library routine already clears the cofactor. Every curve&apos;s exact{" "}
              <code className="font-mono text-xs text-ink">parametersHex</code> and{" "}
              <code className="font-mono text-xs text-ink">rfc9380</code> suite are also returned by{" "}
              <code className="font-mono text-xs text-ink">GET /api/curve/&lt;id&gt;</code>.
            </p>

            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-editorial italic text-sm text-ink-secondary">
                  RFC 9380 derivation procedure
                </span>
                <CopyTextButton
                  copyKey="derivation"
                  copiedKey={copiedKey}
                  onCopy={() => copy("derivation", derivationFormula)}
                />
              </div>
              <div className="overflow-x-auto border-y border-ink/12 bg-paper-lift/65">
                <pre className="px-3.5 py-3 font-mono text-xs leading-[1.65] text-ink whitespace-pre">
                  {derivationFormula}
                </pre>
              </div>
            </div>

            {/* Expandable normative curve registries */}
            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-editorial italic text-sm text-ink-secondary">
                  Normative curve suite &amp; domain parameter tables
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const next = !allTablesOpen;
                    setSuitesOpen(next);
                    setCustomParamsOpen(next);
                  }}
                  className="text-xs text-ink-secondary hover:text-oxblood transition-colors cursor-pointer py-1"
                >
                  {allTablesOpen ? "Collapse tables" : "Expand all tables"}
                </button>
              </div>

              <div className="divide-y divide-ink/12 border-y border-ink/12">
                <details
                  open={suitesOpen}
                  onToggle={(e) => setSuitesOpen(e.currentTarget.open)}
                  className="py-3 text-xs"
                >
                  <summary className="cursor-pointer font-medium text-ink select-none">
                    RFC 9380 hash-to-curve suites, DSTs &amp; Z constants (all {activeCurves.length} active curves)
                  </summary>
                  <div className="mt-3 space-y-5">
                    {(
                      [
                        {
                          key: "prime",
                          heading: hasFourQ
                            ? `Prime & extension curves (${activePrimeCurves.length})`
                            : `Prime curves (${activePrimeCurves.length})`,
                          list: activePrimeCurves,
                        },
                        {
                          key: "pairing",
                          heading: `Pairing-friendly curves (${activePairingCurves.length})`,
                          list: activePairingCurves,
                        },
                      ] as const
                    ).map((group) => (
                      <div key={group.key} className="space-y-1.5">
                        <div className="font-editorial italic text-sm text-ink-secondary">
                          {group.heading}
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left font-mono text-[11px] border-separate border-spacing-y-[2px]">
                            <thead>
                              <tr className="text-ink-muted">
                                <th className="py-1 pr-3 pl-2 font-normal">Curve</th>
                                <th className="py-1 px-3 font-normal">Suite ID</th>
                                <th className="py-1 px-3 font-normal">Spec</th>
                                <th className="py-1 px-2 font-normal text-right">L</th>
                                <th className="py-1 pl-2 pr-2 font-normal text-right">Z</th>
                              </tr>
                            </thead>
                            <tbody className="text-ink">
                              {group.list.map((c, idx) => {
                                const s = RFC9380_SPECS[c.id];
                                const pres = CURVE_PRESENTATION[c.id];
                                const isFirstProd =
                                  isBelowProductionLine(c.id) &&
                                  (idx === 0 || !isBelowProductionLine(group.list[idx - 1].id));
                                const washStyle = {
                                  "--row-wash": pres.rowWash,
                                  "--row-wash-hover": pres.rowWashHover,
                                } as CSSProperties;
                                return (
                                  <Fragment key={c.id}>
                                    {isFirstProd && (
                                      <tr>
                                        <td colSpan={5} className="py-1.5 px-1">
                                          <div className="flex items-center gap-2.5">
                                            <span className="font-editorial italic text-xs font-medium text-prod-line shrink-0">
                                              Production use line
                                            </span>
                                            <span
                                              aria-hidden="true"
                                              className="flex-1 h-[1.25px]"
                                              style={{
                                                background:
                                                  "linear-gradient(90deg, var(--accent-prod-line) 0%, var(--accent-prod-line) 74%, transparent 100%)",
                                              }}
                                            />
                                          </div>
                                        </td>
                                      </tr>
                                    )}
                                    <tr style={washStyle} className="ledger-specimen-row">
                                      <td className="py-1.5 pr-3 pl-2 font-sans font-medium whitespace-nowrap">
                                        <Link
                                          to={`/curve/${c.id}`}
                                          className="inline-flex items-center gap-1.5 text-ink hover:text-oxblood transition-colors"
                                        >
                                          <CurveGlyph curveId={c.id} color={pres.accent} size={13} />
                                          <span>{pres.curveName}</span>
                                          <span className="font-mono text-[11px] text-ink-muted">
                                            ({c.id})
                                          </span>
                                        </Link>
                                      </td>
                                      <td className="py-1.5 px-3 whitespace-nowrap" title={`DST: ${s.dst}`}>
                                        {s.suiteId}
                                      </td>
                                      <td className="py-1.5 px-3 text-ink-subtle whitespace-nowrap">
                                        {s.rfcSection}
                                      </td>
                                      <td className="py-1.5 px-2 text-right tabular whitespace-nowrap">
                                        {s.L}B
                                      </td>
                                      <td className="py-1.5 pl-2 pr-2 text-right tabular whitespace-nowrap">
                                        {s.zSigned}
                                      </td>
                                    </tr>
                                  </Fragment>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ))}
                    <p className="font-sans text-[11px] text-ink-muted leading-relaxed">
                      DST per RFC 9380 §3.1:{" "}
                      <code className="font-mono text-ink">
                        ECDLP.LIVE-V1-with-&lt;SUITE_ID&gt;
                      </code>
                      . Standard curves (Ed25519, secp256k1, P-256, P-384
                      {hasEd448 ? ", Ed448" : ""}
                      {hasP521 ? ", P-521" : ""}, BLS12-381 G<Sub>1</Sub>) use §8 suites;{" "}
                      {sswuListText} use §6.6.2 SSWU (cofactor clearing{" "}
                      <code className="font-mono">[h]P</code> when <code className="font-mono">h &gt; 1</code>),
                      {hasFourQ && (
                        <>
                          {" "}
                          <code className="font-mono">FourQ</code> uses §6.7.1 Elligator 2 over{" "}
                          <code className="font-mono">GF(p²)</code> (<code className="font-mono">Z = 2+i</code>,{" "}
                          <code className="font-mono">[392]P</code>),
                        </>
                      )}{" "}
                      and{" "}
                      {hasSecp144k1 ? (
                        <>
                          <code className="font-mono">secp144k1</code> (
                          <code className="font-mono">a = 0, b = 7</code>), supersingular, BN
                          {hasBls24509 ? ", and BLS12-256 / BLS24-509" : ""} curves
                        </>
                      ) : (
                        <>supersingular and BN curves</>
                      )}{" "}
                      use §6.6.1 SVDW with <code className="font-mono">[h]P</code>.
                    </p>
                  </div>
                </details>

                <details
                  open={customParamsOpen}
                  onToggle={(e) => setCustomParamsOpen(e.currentTarget.open)}
                  className="py-3 text-xs"
                >
                  <summary className="cursor-pointer font-medium text-ink select-none">
                    Custom &amp; non-NIST curve domain parameters (prime, pairing
                    {hasFourQ ? " & extension" : ""})
                  </summary>
                  <div className="mt-3 space-y-5">
                    {(
                      [
                        {
                          key: "prime",
                          heading: `Prime curves (${activeCustomPrimeIds.length})`,
                          ids: activeCustomPrimeIds,
                        },
                        {
                          key: "pairing",
                          heading: `Pairing-friendly curves (${activeCustomPairingIds.length})`,
                          ids: activeCustomPairingIds,
                        },
                      ] as const
                    )
                      .filter((g) => g.ids.length > 0)
                      .map((group) => (
                        <div key={group.key} className="space-y-1.5">
                          <div className="font-editorial italic text-sm text-ink-secondary">
                            {group.heading}
                          </div>
                          <div className="overflow-x-auto">
                            <table className="w-full text-left font-mono text-[11px] border-separate border-spacing-y-[2px]">
                              <thead>
                                <tr className="text-ink-muted">
                                  <th className="py-1 pr-3 pl-2 font-normal">Curve</th>
                                  <th className="py-1 px-3 font-normal">Prime p</th>
                                  <th className="py-1 px-3 font-normal">a, b</th>
                                  <th className="py-1 pl-3 pr-2 font-normal">Order n (h)</th>
                                </tr>
                              </thead>
                              <tbody className="text-ink">
                                {group.ids.map((id, idx) => {
                                  const c = SMALL_AND_112_PARAMS[id];
                                  const pres = CURVE_PRESENTATION[id];
                                  const aLabel =
                                    c.a === c.p - 3n ? "p−3" : `0x${c.a.toString(16)}`;
                                  const isFirstProd =
                                    isBelowProductionLine(id) &&
                                    (idx === 0 || !isBelowProductionLine(group.ids[idx - 1]));
                                  const washStyle = {
                                    "--row-wash": pres.rowWash,
                                    "--row-wash-hover": pres.rowWashHover,
                                  } as CSSProperties;
                                  return (
                                    <Fragment key={id}>
                                      {isFirstProd && (
                                        <tr>
                                          <td colSpan={4} className="py-1.5 px-1">
                                            <div className="flex items-center gap-2.5">
                                              <span className="font-editorial italic text-xs font-medium text-prod-line shrink-0">
                                                Production use line
                                              </span>
                                              <span
                                                aria-hidden="true"
                                                className="flex-1 h-[1.25px]"
                                                style={{
                                                  background:
                                                    "linear-gradient(90deg, var(--accent-prod-line) 0%, var(--accent-prod-line) 74%, transparent 100%)",
                                                }}
                                              />
                                            </div>
                                          </td>
                                        </tr>
                                      )}
                                      <tr style={washStyle} className="ledger-specimen-row">
                                        <td className="py-1.5 pr-3 pl-2 font-sans font-medium whitespace-nowrap">
                                          <Link
                                            to={`/curve/${id}`}
                                            className="inline-flex items-center gap-1.5 text-ink hover:text-oxblood transition-colors"
                                          >
                                            <CurveGlyph curveId={id} color={pres.accent} size={13} />
                                            <span>{pres.curveName}</span>
                                          </Link>
                                        </td>
                                        <td className="py-1.5 px-3 whitespace-nowrap">
                                          0x{c.p.toString(16)}
                                        </td>
                                        <td className="py-1.5 px-3 whitespace-nowrap">
                                          a={aLabel}, b=0x{c.b.toString(16)}
                                        </td>
                                        <td className="py-1.5 pl-3 pr-2 whitespace-nowrap">
                                          0x{c.n.toString(16)}
                                          {c.h > 1n ? ` (h=0x${c.h.toString(16)})` : ""}
                                        </td>
                                      </tr>
                                    </Fragment>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      ))}

                    {hasFourQ && (
                      <div className="space-y-1.5">
                        <div className="font-editorial italic text-sm text-ink-secondary">
                          Extension-field twisted Edwards curve (FourQ over GF(p²))
                        </div>
                        <div className="overflow-x-auto border-y border-ink/12 bg-paper-lift/65 px-3 py-2.5 font-mono text-[11px] leading-[1.65] text-ink-body space-y-0.5">
                          <div>
                            equation: -x² + y² = 1 + d·x²·y² over GF(p²), i² = -1, p = 0x{FOURQ_P.toString(16)} (2¹²⁷ - 1)
                          </div>
                          <div>
                            d = (0x{FOURQ_D[0].toString(16)}, 0x{FOURQ_D[1].toString(16)}) · N = 0x{FOURQ_N.toString(16)} (h = {FOURQ_COFACTOR.toString(10)})
                          </div>
                          <div>
                            G = ((0x{FOURQ_G.x[0].toString(16)}, 0x{FOURQ_G.x[1].toString(16)}), (0x{FOURQ_G.y[0].toString(16)}, 0x{FOURQ_G.y[1].toString(16)}))
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </details>
              </div>
            </div>
          </section>

          {/* Clause 4: Canonical Signing Messages */}
          <section id="spec-4" className="space-y-3 scroll-mt-20">
            <h3 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink">
              4. Canonical signing messages
            </h3>
            <p className="max-w-[66ch] text-sm leading-[1.65] text-ink-body">
              Solvers prove knowledge of <code className="font-mono text-xs text-ink">d</code> by
              signing a handle-bound ASCII string with{" "}
              <code className="font-mono text-xs text-ink">|</code> delimiters and decimal round,
              preventing front-running. Because neither{" "}
              <code className="font-mono text-xs text-ink">handle</code> nor{" "}
              <code className="font-mono text-xs text-ink">binding</code> may contain{" "}
              <code className="font-mono text-xs text-ink">|</code>, the optional trailing{" "}
              <code className="font-mono text-xs text-ink">|&lt;binding&gt;</code> field is strictly
              injective and lets anonymous solvers bind a 512-bit digest (such as SHA-512) or wider
              commitment (up to 1,024 bits hex / 1,536 bits base64url) for later reveal.
            </p>
            <div className="sm:overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs border-t border-ink/24 border-b border-ink/12">
                <tbody className="divide-y divide-ink/12">
                  {digestRows.map((row) => (
                    <tr key={row.scope} className="block sm:table-row align-top py-2.5 sm:py-0">
                      <th
                        scope="row"
                        className="block sm:table-cell sm:py-2.5 sm:pr-4 font-medium text-ink sm:w-[230px]"
                      >
                        {row.scope}
                      </th>
                      <td className="block sm:table-cell pt-0.5 sm:py-2.5 text-ink-body text-xs leading-relaxed">
                        {row.digest}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Clause 5: Public Key & Signature Wire Encodings */}
          <section id="spec-5" className="space-y-3 scroll-mt-20">
            <h3 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink">
              5. Public key and signature wire encodings
            </h3>
            <div className="sm:overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs border-t border-ink/24 border-b border-ink/12">
                <tbody className="divide-y divide-ink/12">
                  {wireFormatRows.map((row) => (
                    <tr key={row.label} className="block sm:table-row align-top py-2.5 sm:py-0">
                      <th
                        scope="row"
                        className="block sm:table-cell sm:py-2.5 sm:pr-4 font-medium text-ink sm:w-[230px]"
                      >
                        {row.label}
                      </th>
                      <td className="block sm:table-cell pt-0.5 sm:py-2.5 text-ink-body text-xs leading-relaxed">
                        {row.spec}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Clause 6: Verification, Anti-Malleability, and Nonce-Reuse Rules */}
          <section id="spec-6" className="space-y-3 scroll-mt-20">
            <h3 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink">
              6. Verification, anti-malleability, and nonce-reuse rules
            </h3>
            <div className="max-w-[66ch] space-y-2.5 text-sm leading-[1.65] text-ink-body">
              <ul className="space-y-2 list-disc pl-5">
                <li>
                  <span className="font-medium text-ink">ECDSA:</span> Confirm{" "}
                  <code className="font-mono text-xs text-ink">Q</code> is on-curve and{" "}
                  <code className="font-mono text-xs text-ink">[n]Q == O</code> when{" "}
                  <code className="font-mono text-xs text-ink">h &gt; 1</code>; enforce{" "}
                  <code className="font-mono text-xs text-ink">1 &lt;= r &lt; n</code> and strict
                  low-s <code className="font-mono text-xs text-ink">1 &lt;= s &lt;= floor(n / 2)</code>{" "}
                  (reject high-s <code className="font-mono text-xs text-ink">n - s</code>); check{" "}
                  <code className="font-mono text-xs text-ink">z = bits2int(H(msg), bitlen(n)) mod n</code>,{" "}
                  <code className="font-mono text-xs text-ink">u1 = z·s⁻¹ mod n</code>,{" "}
                  <code className="font-mono text-xs text-ink">u2 = r·s⁻¹ mod n</code>,{" "}
                  <code className="font-mono text-xs text-ink">R = [u1]G + [u2]Q != O</code>,{" "}
                  <code className="font-mono text-xs text-ink">R.x mod n == r</code>.
                </li>
                <li>
                  <span className="font-medium text-ink">
                    Ed25519{hasEd448 ? " / Ed448" : ""} (RFC 8032 §5.1.7):
                  </span>{" "}
                  Reject <code className="font-mono text-xs text-ink">S &gt;= L</code>,
                  non-canonical <code className="font-mono text-xs text-ink">R</code> or{" "}
                  <code className="font-mono text-xs text-ink">A</code>, and small/mixed-order
                  points (<code className="font-mono text-xs text-ink">isTorsionFree &amp;&amp; !isSmallOrder</code>);
                  verify cofactorless{" "}
                  <code className="font-mono text-xs text-ink">[S]B == R + [k]A</code>.
                </li>
                {hasFourQ && (
                  <li>
                    <span className="font-medium text-ink">FourQ (SchnorrQ):</span> Reject{" "}
                    <code className="font-mono text-xs text-ink">S &gt;= N</code>; enforce
                    canonical 32-byte FourQlib encodings and subgroup membership for{" "}
                    <code className="font-mono text-xs text-ink">R</code> and{" "}
                    <code className="font-mono text-xs text-ink">Q</code>; verify{" "}
                    <code className="font-mono text-xs text-ink">
                      h = LE(SHA-512(R || Q || msg)[0..32]) mod N
                    </code>{" "}
                    and cofactorless{" "}
                    <code className="font-mono text-xs text-ink">[S]G + [h]Q == R</code>.
                  </li>
                )}
                <li>
                  <span className="font-medium text-ink">Nonce-reuse guard (HTTP 409):</span>{" "}
                  <code className="font-mono text-xs text-ink">nonce_r_hex</code> (first half of
                  normalized hex: <code className="font-mono text-xs text-ink">r</code> for ECDSA,{" "}
                  <code className="font-mono text-xs text-ink">R</code> for EdDSA
                  {hasFourQ ? "/SchnorrQ" : ""}) MUST be unique per{" "}
                  <code className="font-mono text-xs text-ink">(curve_id, round)</code> or Vault{" "}
                  <code className="font-mono text-xs text-ink">slug</code> across published and
                  pending proofs (else <code className="font-mono text-xs text-ink">code: &quot;reused_nonce&quot;</code>),
                  preventing private-key recovery from repeated nonces.
                </li>
              </ul>
            </div>
          </section>

          {/* Clause 7: Scoring, Deduplication, Quarantine & Breach Alerting */}
          <section id="spec-7" className="space-y-3 scroll-mt-20">
            <h3 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink">
              7. Scoring, deduplication, quarantine, and breach alerting
            </h3>
            <div className="max-w-[66ch] space-y-2.5 text-sm leading-[1.65] text-ink-body">
              <ul className="space-y-2 list-disc pl-5">
                <li>
                  <span className="font-medium text-ink">Authoritative clock:</span>{" "}
                  <code className="font-mono text-xs text-ink">
                    solve_ms = received_at_ms - beacon_time_sec * 1000
                  </code>
                  , where{" "}
                  <code className="font-mono text-xs text-ink">received_at_ms</code> is stamped as
                  soon as the full request body (including{" "}
                  <code className="font-mono text-xs text-ink">signature_hex</code>) arrives, prior
                  to D1 lookups, parallel hedged drand beacon fetch, and signature verification.
                  Stamping at body completion prevents open-early streaming backdating; arrivals
                  before <code className="font-mono text-xs text-ink">beacon_time_sec * 1000</code>{" "}
                  are rejected with HTTP 422 (
                  <code className="font-mono text-xs text-ink">pre_beacon_arrival</code>), never
                  clamped to 0. Ranked ascending, with ties broken by earliest truthful{" "}
                  <code className="font-mono text-xs text-ink">verified_at_ms</code>. Optional{" "}
                  <code className="font-mono text-xs text-ink">compute_ms</code> (
                  <code className="font-mono text-xs text-ink">0 &lt;= compute_ms &lt;= 31,536,000,000</code>)
                  is self-reported and never overrides rank.
                </li>
                <li>
                  <span className="font-medium text-ink">Deduplication:</span> At most one proof
                  per <code className="font-mono text-xs text-ink">(curve_id, round, handle)</code>,{" "}
                  <code className="font-mono text-xs text-ink">(curve_id, round, signature_hex)</code>,
                  and <code className="font-mono text-xs text-ink">(curve_id, round, nonce_r_hex)</code>{" "}
                  (plus matching <code className="font-mono text-xs text-ink">slug</code> tuples in
                  The Vault).
                </li>
                <li>
                  <span className="font-medium text-ink">Ledger retention:</span> Curves at{" "}
                  <code className="font-mono text-xs text-ink">&lt;=</code> <Pow2 exp={32} /> work
                  (ECDLP-36, ECDLP-52, ECDLP-64, SS-36, SS-52) surface only the daily fastest in
                  default views; larger curves retain all proofs.
                </li>
                <li>
                  <span className="font-medium text-ink">Quarantine (HTTP 202):</span> Mandatory for{" "}
                  <code className="font-mono text-xs text-ink">
                    effectiveSecurityBits &gt;= {OFFLINE_VALIDATION_MIN_SECURITY_BITS}
                  </code>
                  , curves below the Production Use Line, and all {SPECIAL_KEYS.length} Vault keys.
                  Locks <code className="font-mono text-xs text-ink">verifiedAtMs</code> and{" "}
                  <code className="font-mono text-xs text-ink">solveMs</code>, issues an opaque{" "}
                  <code className="font-mono text-xs text-ink">receiptToken</code>, withholds
                  handle/signature/bundle, and keeps the canary upright until offline audit.
                </li>
              </ul>
            </div>
          </section>

          {/* Clause 8: Offline Proof Bundle Format */}
          <section id="spec-8" className="space-y-3 scroll-mt-20">
            <h3 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink">
              8. Offline verification bundle
            </h3>
            <p className="max-w-[66ch] text-sm leading-[1.65] text-ink-body">
              Published proofs serve JSON schema{" "}
              <code className="font-mono text-xs text-ink">
                ecdlp.live/offline-verification-bundle/v1
              </code>{" "}
              with top-level <code className="font-mono text-xs text-ink">derivation</code>,{" "}
              <code className="font-mono text-xs text-ink">publicKeyEncoding</code>,{" "}
              <code className="font-mono text-xs text-ink">drand</code>,{" "}
              <code className="font-mono text-xs text-ink">curve</code> (including custom hex
              parameters), and <code className="font-mono text-xs text-ink">proof</code> for
              offline audit. Zero-network verification pins the drand quicknet G<Sub>2</Sub> group
              key in verifier code and assumes it has not been compromised; optional live relay
              cross-checking in the verifier below additionally witnesses the round against drand
              relays:
            </p>
            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-editorial italic text-sm text-ink-secondary">
                  Independent offline audit commands
                </span>
                <CopyTextButton
                  copyKey="bundle-cli"
                  copiedKey={copiedKey}
                  onCopy={() => copy("bundle-cli", bundleCliSnippet)}
                />
              </div>
              <div className="overflow-x-auto border-y border-ink/12 bg-paper-lift/65">
                <pre className="px-3.5 py-3 font-mono text-xs leading-[1.65] text-ink whitespace-pre">
                  {bundleCliSnippet}
                </pre>
              </div>
            </div>

            <OfflineBundleVerifier defaultOpen={location.hash === "#verify-bundle"} />
          </section>

          {/* Clause 9: Private Bilateral Proofs & Coordinated Disclosure */}
          <section id="spec-9" className="space-y-3.5 scroll-mt-20">
            <h3 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink">
              9. Private bilateral proofs and coordinated disclosure
            </h3>
            <p className="max-w-[66ch] text-sm leading-[1.65] text-ink-body">
              Because every daily <code className="font-mono text-xs text-ink">Q</code> derives
              solely from public <code className="font-mono text-xs text-ink">drand quicknet</code>{" "}
              randomness and RFC 9380,{" "}
              <code className="font-mono text-xs text-ink">ecdlp.live-v1</code> supports three
              method-private disclosure modes that prove capability and freshness without exposing{" "}
              <code className="font-mono text-xs text-ink">d</code>, algorithm, or hardware:
            </p>

            <div className="max-w-[66ch] space-y-2.5 text-sm leading-[1.65] text-ink-body">
              <ul className="space-y-2 list-disc pl-5">
                <li>
                  <span className="font-medium text-ink">Method-private scaling ladders:</span>{" "}
                  Submitting handle-bound signatures across stepping-stone curves establishes
                  empirical wall-clock upper bounds while keeping implementation and technique
                  private. Curves below <Pow2 exp={OFFLINE_VALIDATION_MIN_SECURITY_BITS} />{" "}
                  effective work (ECDLP-96, ECCp-109, secp112r1, MNT4-126, MNT6-124, CP3-240,
                  MNT6-159) publish immediately; curves at or above{" "}
                  <Pow2 exp={OFFLINE_VALIDATION_MIN_SECURITY_BITS} /> (such as Curve125 through
                  P-192, MNT4-298, BLS12-256) and production curves enter Clause 7 quarantine before
                  publication.
                </li>
                <li>
                  <span className="font-medium text-ink">
                    Server-timestamped quarantine (HTTP 202 receipt):
                  </span>{" "}
                  Submissions at or above <Pow2 exp={OFFLINE_VALIDATION_MIN_SECURITY_BITS} />{" "}
                  effective work, below the Production Use Line, or targeting The Vault record a
                  server-side receipt timestamp (
                  <code className="font-mono text-xs text-ink">verifiedAtMs</code>,{" "}
                  <code className="font-mono text-xs text-ink">solveMs</code>), surface an anonymous
                  pending indicator, and return an opaque{" "}
                  <code className="font-mono text-xs text-ink">receiptToken</code>. Handle,
                  signature, and bundle stay private until offline audit and coordinated publication.
                </li>
                <li>
                  <span className="font-medium text-ink">
                    Zero-server Private Bilateral Proof (under NDA):
                  </span>{" "}
                  A researcher breaking a stepping-stone or production curve (P-160, MNT4-298,
                  BN254, P-256, BLS12-381) need not contact{" "}
                  <span className="font-medium text-ink">ecdlp.live</span>. Signing{" "}
                  <code className="font-mono text-xs text-ink">
                    ecdlp.live|v1|&lt;curve_id&gt;|&lt;round&gt;|&lt;handle&gt;
                  </code>{" "}
                  (with optional{" "}
                  <code className="font-mono text-xs text-ink">|&lt;binding&gt;</code> for an
                  anonymous identity commitment) offline against a fresh{" "}
                  <code className="font-mono text-xs text-ink">drand</code> round yields a minimal
                  JSON bundle deliverable under NDA to a standards body (NIST, IETF CFRG, Ethereum
                  Foundation) or journal referee for air-gapped audit via the{" "}
                  <a href="#verify-bundle" className="editorial-link text-oxblood">
                    in-browser offline verifier
                  </a>
                  , Rust CLI, or zero-dependency Python script.
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-editorial italic text-sm text-ink-secondary">
                  Minimal bilateral offline proof bundle (zero server metadata)
                </span>
                <CopyTextButton
                  copyKey="bilateral-bundle"
                  copiedKey={copiedKey}
                  onCopy={() => copy("bilateral-bundle", bilateralBundleSnippet)}
                />
              </div>
              <div className="overflow-x-auto border-y border-ink/12 bg-paper-lift/65">
                <pre className="px-3.5 py-3 font-mono text-xs leading-[1.65] text-ink whitespace-pre">
                  {bilateralBundleSnippet}
                </pre>
              </div>
            </div>

            <details className="border-y border-ink/12 py-3 text-xs">
              <summary className="cursor-pointer font-medium text-ink select-none">
                Anonymous authorship commitments (optional{" "}
                <code className="font-mono text-xs text-ink">binding</code> &amp; post-quantum key
                reveal)
              </summary>
              <div className="mt-3 max-w-[66ch] space-y-2.5 text-xs leading-[1.65] text-ink-body">
                <p>
                  Solvers who want to stay anonymous at submission time and prove authorship later
                  can submit under a short pseudonym (e.g.{" "}
                  <code className="font-mono text-ink">anon_7f3a</code>) with the optional{" "}
                  <code className="font-mono text-ink">binding</code> field (1 to{" "}
                  {BINDING_MAX_LEN} URL-safe ASCII chars; up to 1,024 bits hex or 1,536 bits
                  base64url):
                </p>
                <ul className="space-y-1.5 list-disc pl-5">
                  <li>
                    <span className="font-medium text-ink">
                      Post-quantum public-key commitment (recommended for reusable or selective
                      disclosure):
                    </span>{" "}
                    Generate a fresh PQ keypair (e.g. ML-DSA or SLH-DSA) and set{" "}
                    <code className="font-mono text-ink">
                      binding = SHA-512(&quot;ecdlp.live:binding:v1:&quot; || u32_be(len(pq_pk)) || pq_pk || salt)
                    </code>{" "}
                    (128 hex chars = 512-bit digest; length-prefixing ensures unique openings, and a
                    512-bit random salt targets 256-bit quantum preimage resistance under
                    Grover&apos;s algorithm). Later, reveal{" "}
                    <code className="font-mono text-ink">(pq_pk, salt)</code> and sign a claim
                    statement or a referee&apos;s interactive challenge nonce with{" "}
                    <code className="font-mono text-ink">pq_sk</code> elsewhere. Signing a published
                    bundle with an uncommitted PQ key proves nothing; committing{" "}
                    <code className="font-mono text-ink">pq_pk</code> in{" "}
                    <code className="font-mono text-ink">binding</code> ties authorship to the
                    original ECC proof.
                  </li>
                  <li>
                    <span className="font-medium text-ink">
                      Hash-only commit-and-reveal (one-time public reveal):
                    </span>{" "}
                    Set{" "}
                    <code className="font-mono text-ink">
                      binding = SHA-512(&quot;ecdlp.live:binding:v1:&quot; || u32_be(len(identity)) || identity || salt)
                    </code>{" "}
                    with a high-entropy random salt (512 bits for 256-bit quantum preimage security
                    when <code className="font-mono text-ink">identity</code> is guessable; 256 bits
                    gives ~2<sup className="text-[0.72em]">128</sup> quantum Grover queries) and
                    publish the preimage when ready to claim credit. No PQ signature is needed for a
                    single public reveal.
                  </li>
                  <li>
                    <span className="font-medium text-ink">Pre-computed PQ signature hash:</span>{" "}
                    Putting{" "}
                    <code className="font-mono text-ink">
                      SHA-512(&quot;ecdlp.live:binding:v1:&quot; || u32_be(len(pq_sig)) || pq_sig || salt)
                    </code>{" "}
                    over a pre-fixed claim also works, but locks the claim text before submission
                    and still requires a random salt for deterministic PQ schemes.
                  </li>
                </ul>
              </div>
            </details>
          </section>
        </article>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: REST API REFERENCE                                             */}
      {/* ===================================================================== */}
      {activeTab === "api" && (
        <article role="tabpanel" id="api" className="space-y-10 scroll-mt-20">
          <header className="space-y-4">
            <h2 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink leading-tight">
              Public REST API
            </h2>
            <p className="max-w-[66ch] text-sm leading-[1.68] text-ink-body">
              Public endpoints return UTF-8 JSON with no authentication. Write and dry-run endpoints
              (<code className="font-mono text-xs text-ink">/api/verify</code>,{" "}
              <code className="font-mono text-xs text-ink">/api/submissions</code>, and Vault
              equivalents) send <code className="font-mono text-xs text-ink">Cache-Control: no-store</code>.
            </p>

            {/* Open-paper transport & rate-limit summary */}
            <dl className="border-y border-ink/12 py-3 grid grid-cols-2 sm:grid-cols-4 gap-x-5 gap-y-2.5 text-xs">
              <div className="min-w-0">
                <dt className="text-[11px] text-ink-muted">Base URL</dt>
                <dd className="font-mono text-ink mt-0.5">https://ecdlp.live</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[11px] text-ink-muted">Max POST body</dt>
                <dd className="font-mono text-ink mt-0.5 tabular">4,096 bytes (413)</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[11px] text-ink-muted">Rate limit</dt>
                <dd className="font-mono text-ink mt-0.5 tabular">20 req / 60s (429)</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[11px] text-ink-muted">JSON keys</dt>
                <dd className="font-mono text-ink mt-0.5">snake_case (camelCase ok)</dd>
              </div>
            </dl>
          </header>

          {/* Group 1: Challenge, Beacon & Leaderboard Reads */}
          <section className="space-y-2.5">
            <h3 className="font-editorial italic text-base font-medium text-ink-secondary">
              Challenge, beacon, and leaderboard reads
            </h3>
            <EndpointList endpoints={readEndpoints} />
          </section>

          {/* Group 2: Verification & Submissions */}
          <section className="space-y-2.5">
            <h3 className="font-editorial italic text-base font-medium text-ink-secondary">
              Verification and proof submissions
            </h3>
            <EndpointList endpoints={writeEndpoints} />
          </section>

          {/* Group 3: The Vault */}
          <section className="space-y-2.5">
            <h3 className="font-editorial italic text-base font-medium text-ink-secondary">
              The Vault (famous public keys)
            </h3>
            <EndpointList endpoints={vaultEndpoints} />
          </section>

          {/* Group 4: Feeds & Machine-Readable Docs */}
          <section className="space-y-2.5">
            <h3 className="font-editorial italic text-base font-medium text-ink-secondary">
              Feeds and machine-readable indexes
            </h3>
            <EndpointList endpoints={feedEndpoints} />
          </section>

          {/* HTTP status codes */}
          <section className="space-y-2.5">
            <h3 className="font-editorial italic text-base font-medium text-ink-secondary">
              HTTP status codes
            </h3>
            <div className="sm:overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs border-t border-ink/24 border-b border-ink/12">
                <tbody className="divide-y divide-ink/12">
                  {statusRows.map((row) => (
                    <tr key={row.code} className="block sm:table-row align-top py-2 sm:py-0">
                      <th
                        scope="row"
                        className="block sm:table-cell sm:py-2 sm:pr-4 font-mono font-medium text-ink sm:w-[160px] whitespace-nowrap"
                      >
                        {row.code}
                      </th>
                      <td className="block sm:table-cell pt-0.5 sm:py-2 text-ink-body text-xs leading-relaxed">
                        {row.meaning}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Copyable curl quickstart */}
          <section className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-editorial italic text-base font-medium text-ink-secondary">
                Quickstart with curl
              </h3>
              <CopyTextButton
                copyKey="curl-example"
                copiedKey={copiedKey}
                onCopy={() => copy("curl-example", curlExample)}
              />
            </div>
            <div className="overflow-x-auto border-y border-ink/12 bg-paper-lift/65">
              <pre className="px-3.5 py-3.5 font-mono text-xs leading-[1.65] text-ink whitespace-pre">
                {curlExample}
              </pre>
            </div>
          </section>
        </article>
      )}

      {/* Next Steps */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-t border-ink/12 pt-5">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <Link
            to="/algorithms"
            className="editorial-link inline-flex items-center gap-1.5 text-oxblood font-medium"
          >
            <span>ECDLP algorithms &amp; Pollard&apos;s rho</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link to="/pairings" className="editorial-link text-ink-subtle">
            Pairing ladder
          </Link>
          <Link to="/hall-of-fame" className="editorial-link text-ink-subtle">
            Hall of Fame
          </Link>
        </div>

        <Button variant="primary" size="md" onClick={() => navigate("/curve/ecdlp-36")}>
          <span>Solve today&apos;s 36-bit challenge</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </section>
    </main>
  );
}
