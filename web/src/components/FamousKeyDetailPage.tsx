import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useParams } from "react-router";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  ExternalLink,
  RefreshCw,
  Send,
  ShieldCheck,
} from "@/components/icons";
import { CopyButton } from "@/components/CopyButton";
import { CurveGlyph } from "@/components/CurveGlyph";
import { Pow2, renderVaultKeyName, Sup } from "@/components/MathText";
import { Button } from "@/components/ui/button";
import {
  ApiError,
  fetchAnonHandle,
  fetchPendingStatus,
  fetchSpecialKeyDetail,
  getCachedAnonHandle,
  getSavedCustomHandle,
  saveCustomHandle,
  specialProofBundleUrl,
  submitSpecialProof,
  type BreachedCanaryAlert,
  type BreachedSpecialKeyAlert,
  type PendingStatusResponse,
  type SpecialKeyDetailResponse,
  type SpecialSubmitResponse,
} from "@/lib/api";
import { isStagingEnvironment } from "@/components/StagingBanner";
import { checkSpecialSignatureInBrowser, type BrowserCheckResult } from "@/lib/crypto";
import { cn, formatReadableUtcDate, middleTruncate } from "@/lib/format";
import { getCurvePresentation } from "@/lib/humanCopy";
import { useCopyFeedback } from "@/lib/useCopyFeedback";
import {
  BINDING_MAX_LEN,
  getPublicKeyEncodingSpec,
  isCurveId,
  todayUtcDate,
  validateBinding,
  validateHandle,
} from "@worker/curves";
import { parsePublicKeyHex } from "@worker/crypto";
import {
  isSpecialKeyActiveOnDate,
  isSpecialKeySlug,
  specialCanonicalMessage,
  type SpecialKeySlug,
} from "@worker/specialKeys";

interface FamousKeyDetailPageProps {
  onBreachedCanaries?: (breaches: BreachedCanaryAlert[]) => void;
  onBreachedSpecialKeys?: (breaches: BreachedSpecialKeyAlert[]) => void;
}

export function FamousKeyDetailPage({
  onBreachedCanaries,
  onBreachedSpecialKeys,
}: FamousKeyDetailPageProps) {
  const { slug: rawSlug } = useParams<{ slug: string }>();
  const normalizedSlug = rawSlug ? rawSlug.toLowerCase() : "";
  const validSlug: SpecialKeySlug | null =
    normalizedSlug &&
    isSpecialKeySlug(normalizedSlug) &&
    isSpecialKeyActiveOnDate(normalizedSlug, todayUtcDate(), isStagingEnvironment())
      ? normalizedSlug
      : null;

  const [detail, setDetail] = useState<SpecialKeyDetailResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [provenanceOpen, setProvenanceOpen] = useState<boolean>(false);
  const [submitDrawerOpen, setSubmitDrawerOpen] = useState<boolean>(false);
  const { copiedKey, copy } = useCopyFeedback();

  // Manual signature verification & submission form state
  const [handle, setHandle] = useState<string>(
    () => getSavedCustomHandle() ?? getCachedAnonHandle() ?? ""
  );
  const userEditedHandleRef = useRef<boolean>(Boolean(getSavedCustomHandle()));
  const [binding, setBinding] = useState<string>("");
  const [bindingOpen, setBindingOpen] = useState<boolean>(false);
  const [signatureHex, setSignatureHex] = useState<string>("");
  const [useCustomTestKey, setUseCustomTestKey] = useState<boolean>(false);
  const [customPubKeyHex, setCustomPubKeyHex] = useState<string>("");
  const [checking, setChecking] = useState<boolean>(false);
  const [checkResult, setCheckResult] = useState<BrowserCheckResult | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<SpecialSubmitResponse | null>(null);
  const [receiptPoll, setReceiptPoll] = useState<PendingStatusResponse | null>(null);
  const [pollingReceipt, setPollingReceipt] = useState<boolean>(false);

  // Per-proof inline local verification state
  const [proofChecks, setProofChecks] = useState<
    Record<number, { status: "checking" | "valid" | "invalid"; label?: string }>
  >({});

  useEffect(() => {
    if (!submitDrawerOpen || userEditedHandleRef.current || handle.trim().length > 0) return;
    let active = true;
    void fetchAnonHandle().then((anon) => {
      if (active && !userEditedHandleRef.current) {
        setHandle((cur) => (cur.trim().length > 0 ? cur : anon));
      }
    });
    return () => {
      active = false;
    };
  }, [submitDrawerOpen, handle]);

  const loadDetail = useCallback(
    async (signal?: AbortSignal) => {
      if (!validSlug) return;
      setLoading(true);
      setError(null);
      try {
        const res = await fetchSpecialKeyDetail(validSlug, signal);
        if (signal?.aborted) return;
        setDetail(res);
        onBreachedCanaries?.(res.breachedCanaries ?? []);
        onBreachedSpecialKeys?.(res.breachedSpecialKeys ?? []);
      } catch (err) {
        if (signal?.aborted) return;
        setError(err instanceof Error ? err.message : "Failed to load famous key details");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [validSlug, onBreachedCanaries, onBreachedSpecialKeys]
  );

  useEffect(() => {
    setProvenanceOpen(false);
    setSubmitDrawerOpen(false);
    setBinding("");
    setBindingOpen(false);
    setSignatureHex("");
    setUseCustomTestKey(false);
    setCustomPubKeyHex("");
    setCheckResult(null);
    setSubmitError(null);
    setSubmitSuccess(null);
    setReceiptPoll(null);
    setProofChecks({});
  }, [validSlug]);

  useEffect(() => {
    const controller = new AbortController();
    void loadDetail(controller.signal);
    return () => controller.abort();
  }, [loadDetail]);

  // Independently validate on-curve + prime-order subgroup membership right in the browser
  const localKeyValid = useMemo(() => {
    if (!detail) return null;
    try {
      const parsed = parsePublicKeyHex(
        detail.specialKey.curveId,
        detail.specialKey.publicKey.compressedHex,
        0
      );
      return parsed.compressedHex === detail.specialKey.publicKey.compressedHex;
    } catch {
      return false;
    }
  }, [detail]);

  if (!validSlug) {
    return <Navigate to="/vault" replace />;
  }

  const safeHandle = handle.trim();
  const handleValid = validateHandle(safeHandle);
  const safeBinding = binding.trim();
  const bindingValid = safeBinding.length === 0 || validateBinding(safeBinding);
  const cleanedSig = signatureHex
    .trim()
    .replace(/^0x/i, "")
    .replace(/\s+/g, "")
    .toLowerCase();
  const sigHexCharsValid = cleanedSig.length === 0 || /^[0-9a-f]+$/.test(cleanedSig);
  const cleanedSigLenBytes =
    cleanedSig.length === 0
      ? 0
      : !sigHexCharsValid
        ? -2
        : cleanedSig.length % 2 !== 0
          ? -1
          : cleanedSig.length / 2;

  const cleanedCustomPk = customPubKeyHex
    .trim()
    .replace(/^0x/i, "")
    .replace(/\s+/g, "")
    .toLowerCase();
  const customPkInvalid =
    useCustomTestKey &&
    cleanedCustomPk.length > 0 &&
    (!/^[0-9a-f]+$/.test(cleanedCustomPk) || cleanedCustomPk.length % 2 !== 0);

  const messagePreview = specialCanonicalMessage(
    validSlug,
    handleValid ? safeHandle : "<handle>",
    bindingValid && safeBinding.length > 0 ? safeBinding : null
  );

  function updateUserHandle(next: string) {
    userEditedHandleRef.current = true;
    const cleaned = next.slice(0, 15);
    setHandle(cleaned);
    if (validateHandle(cleaned.trim())) {
      saveCustomHandle(cleaned.trim());
    }
    setCheckResult(null);
    setSubmitError(null);
  }

  async function handleLocalCheck() {
    if (!detail || !handleValid || !bindingValid || cleanedSigLenBytes <= 0) return;
    setChecking(true);
    setCheckResult(null);
    setSubmitError(null);
    try {
      const pkHex =
        useCustomTestKey && customPubKeyHex.trim()
          ? customPubKeyHex.trim()
          : detail.specialKey.publicKey.compressedHex;
      const res = await checkSpecialSignatureInBrowser(
        detail.specialKey.slug,
        detail.specialKey.curveId,
        pkHex,
        safeHandle,
        signatureHex,
        safeBinding || null
      );
      setCheckResult(res);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Local verification failed");
    } finally {
      setChecking(false);
    }
  }

  async function handleSubmit() {
    if (!detail || !handleValid || !bindingValid || cleanedSigLenBytes <= 0 || useCustomTestKey) return;
    setSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(null);
    setReceiptPoll(null);
    try {
      const res = await submitSpecialProof({
        slug: detail.specialKey.slug,
        handle: safeHandle,
        binding: safeBinding || null,
        signatureHex,
        publicKeyHex: detail.specialKey.publicKey.compressedHex,
        clientMeta: "web-manual-special",
      });
      setSubmitSuccess(res);
      await loadDetail();
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitError(err.message);
      } else {
        setSubmitError(err instanceof Error ? err.message : "Submission failed");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePollReceipt(token: string) {
    setPollingReceipt(true);
    try {
      const status = await fetchPendingStatus(token);
      setReceiptPoll(status);
      if (status.status !== "pending_validation") {
        await loadDetail();
      }
    } catch {
      // Keep previous receipt view if polling transiently fails
    } finally {
      setPollingReceipt(false);
    }
  }

  async function auditProofEntry(
    entryId: number,
    entryHandle: string,
    entrySig: string,
    entryBinding?: string | null
  ) {
    if (!detail) return;
    setProofChecks((prev) => ({ ...prev, [entryId]: { status: "checking" } }));
    try {
      const res = await checkSpecialSignatureInBrowser(
        detail.specialKey.slug,
        detail.specialKey.curveId,
        detail.specialKey.publicKey.compressedHex,
        entryHandle,
        entrySig,
        entryBinding ?? null
      );
      setProofChecks((prev) => ({
        ...prev,
        [entryId]: {
          status: res.valid ? "valid" : "invalid",
          label: res.valid ? `Valid (${res.engineLabel})` : res.error ?? "Invalid",
        },
      }));
    } catch (err) {
      setProofChecks((prev) => ({
        ...prev,
        [entryId]: {
          status: "invalid",
          label: err instanceof Error ? err.message : "Verification error",
        },
      }));
    }
  }

  const special = detail?.specialKey ?? null;
  const pres = special ? getCurvePresentation(special.curveId) : null;
  const hasDailyCurvePage = special ? isCurveId(special.curveId) : false;
  const isTrapdoorDemo = Boolean(special?.nonNumsTrapdoor);
  const encoding = special ? getPublicKeyEncodingSpec(special.curveId) : null;
  const isOddY =
    special !== null &&
    special.curveId !== "ed25519" &&
    special.publicKey.compressedHex.startsWith("03");
  const workUnit = special
    ? special.curve.expectedRhoOps.split(" ").slice(1).join(" ") || "ops"
    : "ops";

  return (
    <main className="mx-auto w-full max-w-[920px] flex-1 px-5 pt-7 sm:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <Link
          to="/vault"
          className="inline-flex items-center gap-1.5 py-1.5 text-ink-secondary hover:text-oxblood transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to The Vault</span>
        </Link>

        {special && hasDailyCurvePage && (
          <Link
            to={`/curve/${special.curveId}`}
            className="editorial-link text-ink-secondary hover:text-oxblood"
          >
            Daily {special.curve.displayName} challenge →
          </Link>
        )}
      </div>

      {error && (
        <div className="border-y border-crimson/30 py-4 flex items-center justify-between gap-4 text-sm text-crimson">
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={() => void loadDetail()}>
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry</span>
          </Button>
        </div>
      )}

      {loading && !special ? (
        <div className="space-y-4">
          <div className="h-8 w-72 bg-linen/50 animate-pulse rounded-[2px]" />
          <div className="h-28 w-full bg-linen/35 animate-pulse rounded-[2px]" />
        </div>
      ) : special && pres && encoding ? (
        <>
          <section className="space-y-2.5">
            <div className="flex items-center gap-2.5">
              <CurveGlyph curveId={special.curveId} color={pres.accent} size={20} />
              <h1 className="font-editorial text-[28px] sm:text-[34px] font-medium tracking-[-0.02em] leading-[1.08] text-ink">
                {renderVaultKeyName(special.name)}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-ink-secondary">
              {hasDailyCurvePage ? (
                <Link
                  to={`/curve/${special.curveId}`}
                  style={{ color: pres.accent }}
                  className="font-medium hover:underline underline-offset-2"
                >
                  {pres.curveName}
                </Link>
              ) : (
                <span style={{ color: pres.accent }} className="font-medium">
                  {pres.curveName}
                </span>
              )}
              {isTrapdoorDemo && (
                <>
                  <span className="text-ink-faint">·</span>
                  <span style={{ color: pres.accent }} className="font-medium">
                    Non-NUMS trapdoor demo
                  </span>
                </>
              )}
              <span className="text-ink-faint">·</span>
              <span className="tabular">{special.year}</span>
              <span className="text-ink-faint">·</span>
              <span
                className="tabular"
                title={
                  isTrapdoorDemo
                    ? `Nominal NUMS 1,024-bit GF(p^2) scale: 2^${pres.noPrecompLog2} (opaque non-NUMS prime)`
                    : `Single-key cold-start work: 2^${pres.noPrecompLog2}`
                }
              >
                {isTrapdoorDemo ? "Nominal " : ""}
                <Pow2 exp={pres.noPrecompLog2} suffix={workUnit} />
              </span>
              <span aria-hidden="true" className="hidden sm:inline text-ink-faint">
                ·
              </span>
              <a
                href={special.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 editorial-link text-ink-secondary hover:text-oxblood"
              >
                <span>{special.sourceLabel}</span>
                <ExternalLink className="h-3 w-3 shrink-0" />
              </a>
            </div>

            <p className="text-sm leading-relaxed text-ink-body max-w-[70ch]">
              {special.provenanceSummary}
            </p>
          </section>

          {/* Signature curve-tinted Public Key Q specimen band */}
          <section
            aria-labelledby="special-pubkey-heading"
            style={{
              backgroundImage: pres.rowWash,
            }}
            className="px-4 py-3.5 sm:px-5 sm:py-4 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 id="special-pubkey-heading" className="text-sm font-semibold text-ink">
                Public key Q
              </h2>

              <CopyButton
                copied={copiedKey === "pk"}
                onClick={() => copy("pk", special.publicKey.compressedHex)}
                label="Copy Q"
                copiedLabel="Copied Q"
              />
            </div>

            <div
              data-testid="special-public-key"
              className="font-mono text-sm sm:text-base leading-[1.45] sm:leading-[1.5] font-medium text-ink [overflow-wrap:anywhere] select-all"
            >
              {special.publicKey.compressedHex}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs text-ink-secondary">
              <div>
                {localKeyValid === true ? (
                  <span
                    title="Your browser parsed Q and verified it lies on the curve in the prime-order subgroup"
                    className="inline-flex items-center gap-1 font-medium text-moss"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>On-curve · prime-order subgroup</span>
                  </span>
                ) : localKeyValid === false ? (
                  <span className="inline-flex items-center gap-1 font-medium text-crimson">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>Local point validation failed</span>
                  </span>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => setProvenanceOpen((v) => !v)}
                aria-expanded={provenanceOpen}
                className="inline-flex items-center gap-1 py-0.5 text-ink-secondary hover:text-oxblood transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className="editorial-link">Encoding &amp; provenance</span>
                {provenanceOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            {provenanceOpen && (
              <div className="animate-reveal pt-3 border-t border-ink/12 space-y-3 text-xs">
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                  <span className="font-mono text-xs font-medium text-ink">
                    {encoding.standard} · {encoding.formatFormula}
                  </span>
                  <span className="text-ink-secondary">
                    {special.curve.sigScheme}
                    {special.curveId !== "ed25519"
                      ? ` · prefix ${isOddY ? "03 (odd y)" : "02 (even y)"}`
                      : ""}
                  </span>
                </div>

                {special.nativeEncodingLabel && special.nativeEncodingValue && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs text-ink-muted">
                      <span>{special.nativeEncodingLabel}</span>
                      <CopyButton
                        copied={copiedKey === "native"}
                        onClick={() => copy("native", special.nativeEncodingValue!)}
                      />
                    </div>
                    <div className="font-mono text-xs text-ink [overflow-wrap:anywhere] select-all">
                      {special.nativeEncodingValue}
                    </div>
                  </div>
                )}

                {special.publicKey.uncompressedHex && (
                  <>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs text-ink-muted">
                        <span>
                          Uncompressed SEC 1 (04 || X || Y · {encoding.uncompressedBytes}B)
                        </span>
                        <CopyButton
                          copied={copiedKey === "uncomp"}
                          onClick={() => copy("uncomp", special.publicKey.uncompressedHex!)}
                        />
                      </div>
                      <div className="font-mono text-xs text-ink-body [overflow-wrap:anywhere] select-all">
                        {special.publicKey.uncompressedHex}
                      </div>
                    </div>

                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2">
                      <div className="border-l-2 border-ink/18 pl-3 py-0.5 space-y-0.5">
                        <dt className="text-ink-muted">X coordinate</dt>
                        <dd className="font-mono text-xs text-ink [overflow-wrap:anywhere] select-all">
                          0x{special.publicKey.xHex}
                        </dd>
                      </div>
                      {special.publicKey.yHex && (
                        <div className="border-l-2 border-ink/18 pl-3 py-0.5 space-y-0.5">
                          <dt className="text-ink-muted">Y coordinate</dt>
                          <dd className="font-mono text-xs text-ink [overflow-wrap:anywhere] select-all">
                            0x{special.publicKey.yHex}
                          </dd>
                        </div>
                      )}
                    </dl>
                  </>
                )}

                {special.publicKey.x25519UHex && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs text-ink-muted">
                      <span>X25519 Montgomery u (RFC 7748 §4.1 · 32B LE)</span>
                      <CopyButton
                        copied={copiedKey === "x25519"}
                        onClick={() => copy("x25519", special.publicKey.x25519UHex!)}
                      />
                    </div>
                    <div className="font-mono text-xs text-ink-body [overflow-wrap:anywhere] select-all">
                      {special.publicKey.x25519UHex}
                    </div>
                  </div>
                )}

                {special.curve.parametersHex && (
                  <div className="space-y-1.5">
                    <div className="text-xs text-ink-muted">
                      Curve domain parameters (y<Sup>2</Sup> = x<Sup>3</Sup> +{" "}
                      {special.curve.parametersHex.a === "0x0"
                        ? ""
                        : `${special.curve.parametersHex.a}x + `}
                      {special.curve.parametersHex.b} mod p)
                    </div>
                    <dl className="grid grid-cols-1 gap-y-1.5 font-mono text-[11px]">
                      {(
                        [
                          ["p", special.curve.parametersHex.p],
                          ["n", special.curve.parametersHex.n],
                          ...(special.curve.parametersHex.h
                            ? ([["h", special.curve.parametersHex.h]] as const)
                            : []),
                          ["Gx", special.curve.parametersHex.gx],
                          ["Gy", special.curve.parametersHex.gy],
                        ] as const
                      ).map(([label, val]) => (
                        <div key={label} className="border-l-2 border-ink/18 pl-3 py-0.5 space-y-0.5">
                          <dt className="font-sans text-[11px] text-ink-muted">{label}</dt>
                          <dd className="text-ink [overflow-wrap:anywhere] select-all">{val}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                )}

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-ink-muted">
                    <span>Independent source check</span>
                    <CopyButton
                      copied={copiedKey === "cmd"}
                      onClick={() => copy("cmd", special.verifyCommand)}
                      label="Copy command"
                    />
                  </div>
                  <pre className="font-mono text-[11px] leading-relaxed text-ink border-y border-ink/12 bg-paper-lift/65 px-3 py-2 whitespace-pre-wrap [overflow-wrap:anywhere] select-all">
                    {special.verifyCommand}
                  </pre>
                </div>
              </div>
            )}
          </section>

          {/* Verified Proofs Section */}
          <section aria-label="Verified proofs" className="space-y-3">
            {(special.pendingValidationCount ?? 0) > 0 && (
              <div
                data-testid="pending-validation-callout"
                className="ledger-status border-l-2 border-ochre/70 bg-ochre/[0.06] px-3.5 py-2.5 text-xs space-y-1"
              >
                <div className="font-medium text-ochre inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {special.pendingValidationCount === 1
                      ? "1 submission pending offline validation"
                      : `${special.pendingValidationCount} submissions pending offline validation`}
                  </span>
                </div>
                <p className="text-ink-body leading-relaxed">
                  Server-verified with timestamp locked; held for independent offline verification
                  before publishing or raising a canary alert.
                </p>
              </div>
            )}

            {detail && detail.entries.length === 0 ? (
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                <h2 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink">
                  Verified proofs
                </h2>
                <span className="text-ink-muted italic font-editorial">
                  No published solution yet.
                </span>
              </div>
            ) : detail ? (
              <>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2
                    className={
                      isTrapdoorDemo
                        ? "font-editorial text-[22px] font-medium tracking-[-0.015em] text-ochre"
                        : "font-editorial text-[22px] font-medium tracking-[-0.015em] text-crimson"
                    }
                  >
                    Verified proofs ({detail.entries.length})
                  </h2>
                  <span className="text-xs text-ink-secondary">
                    {special.breachInterpretation}
                  </span>
                </div>

                <div
                  className={
                    isTrapdoorDemo
                      ? "border-y border-ochre/30 divide-y divide-ink/12"
                      : "border-y border-crimson/25 divide-y divide-ink/12"
                  }
                >
                  {detail.entries.map((entry) => {
                    const check = proofChecks[entry.id];
                    const utcDate = new Date(entry.verifiedAtMs).toISOString().slice(0, 10);
                    return (
                      <div
                        key={entry.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="font-semibold text-ink">{entry.handle}</span>
                            <span className="text-ink-muted tabular">
                              Proof #{entry.id} · {formatReadableUtcDate(utcDate)} UTC
                            </span>
                            {entry.verifiedBy && (
                              <span className="text-ink-muted font-mono text-[11px]">
                                ({entry.verifiedBy})
                              </span>
                            )}
                          </div>
                          <div className="font-mono text-xs text-ink-secondary">
                            {middleTruncate(entry.signatureHex, 18, 14)}
                          </div>
                          {entry.binding && (
                            <div className="font-mono text-[11px] text-ink-muted [overflow-wrap:anywhere]">
                              Binding: {middleTruncate(entry.binding, 20, 12)}
                            </div>
                          )}
                          {check?.label && (
                            <div
                              className={cn(
                                "text-xs font-medium",
                                check.status === "valid" ? "text-moss" : "text-crimson"
                              )}
                            >
                              {check.label}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={check?.status === "checking"}
                            onClick={() =>
                              void auditProofEntry(
                                entry.id,
                                entry.handle,
                                entry.signatureHex,
                                entry.binding ?? null
                              )
                            }
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            <span>
                              {check?.status === "checking"
                                ? "Checking…"
                                : check?.status === "valid"
                                  ? "Verified"
                                  : "Verify locally"}
                            </span>
                          </Button>
                          <a
                            href={specialProofBundleUrl(entry.id)}
                            download
                            className="inline-flex h-8 items-center gap-1.5 rounded-[2px] border border-ink/18 px-2.5 text-xs text-ink-secondary hover:text-oxblood hover:border-oxblood/40 transition-colors"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Bundle</span>
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : null}
          </section>

          {/* Shelved Manual Submission Drawer: exact structural parity with /curve/:id */}
          <section
            aria-label="Manual signature verification and submission"
            className="border-y border-ink/12"
          >
            <button
              type="button"
              aria-expanded={submitDrawerOpen}
              onClick={() => setSubmitDrawerOpen((v) => !v)}
              className="w-full flex items-center justify-between gap-3 py-3.5 text-left hover:text-oxblood transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <ShieldCheck className="h-3.5 w-3.5 text-oxblood shrink-0" />
                <span className="text-sm font-medium text-ink">
                  Submit a signature manually
                </span>
              </div>
              {submitDrawerOpen ? (
                <ChevronUp className="h-4 w-4 text-ink-faint shrink-0" />
              ) : (
                <ChevronDown className="h-4 w-4 text-ink-faint shrink-0" />
              )}
            </button>

            {submitDrawerOpen && (
              <div className="animate-reveal pb-5 pt-1">
                <div className="border-l-2 border-ink/18 pl-4 space-y-4">
                  <div className="ledger-status border-l-2 border-ochre/65 bg-ochre/[0.05] px-3.5 py-2 text-xs text-ink-body leading-relaxed">
                    {isTrapdoorDemo ? (
                      <>
                        <span className="font-medium text-ink">Immediate publish:</span> this
                        non-NUMS trapdoor demonstration publishes directly on verification (HTTP
                        201) without flipping the production canary.
                      </>
                    ) : (
                      <>
                        <span className="font-medium text-ink">Offline audit applies:</span> every
                        Vault submission locks your receipt timestamp (HTTP 202) and stays private
                        until independent offline verification completes.
                      </>
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between px-2.5 text-xs">
                      <label htmlFor="special-handle" className="text-ink-muted">
                        Handle (no @)
                      </label>
                      <span className="text-xs text-ink-muted tabular">
                        {safeHandle.length}/15
                      </span>
                    </div>
                    <input
                      id="special-handle"
                      type="text"
                      maxLength={15}
                      pattern="[A-Za-z0-9_]{1,15}"
                      value={handle}
                      onChange={(e) => updateUserHandle(e.target.value)}
                      placeholder="example_solver"
                      autoComplete="off"
                      spellCheck={false}
                      className="ledger-input w-full border-0 border-b border-ink/24 bg-paper-lift/55 px-2.5 py-2 text-sm text-ink placeholder:text-ink-muted/75 focus:border-oxblood focus:bg-paper-lift/95 focus:outline-none transition-colors"
                    />
                    {!handleValid && handle.length > 0 && (
                      <p className="px-2.5 text-xs text-crimson">
                        1 to 15 ASCII letters, digits, or underscores only.
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <button
                      type="button"
                      aria-expanded={bindingOpen}
                      data-testid="toggle-special-binding-input"
                      onClick={() => setBindingOpen((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-2.5 text-xs text-ink-muted hover:text-oxblood transition-colors cursor-pointer"
                    >
                      <span className="editorial-link">
                        {bindingOpen
                          ? "Hide identity binding"
                          : safeBinding.length > 0
                            ? `Identity binding (${safeBinding.length} chars)`
                            : "Add identity binding (optional)"}
                      </span>
                      {bindingOpen ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>

                    {bindingOpen && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between px-2.5 text-xs">
                          <label htmlFor="special-binding" className="text-ink-muted">
                            Identity binding (optional commitment)
                          </label>
                          <span className="text-xs text-ink-muted tabular">
                            {safeBinding.length}/{BINDING_MAX_LEN}
                          </span>
                        </div>
                        <input
                          id="special-binding"
                          data-testid="special-binding-input"
                          type="text"
                          maxLength={BINDING_MAX_LEN}
                          pattern="[A-Za-z0-9_\-]{1,256}"
                          value={binding}
                          onChange={(e) => {
                            setBinding(e.target.value.slice(0, BINDING_MAX_LEN));
                            setCheckResult(null);
                            setSubmitError(null);
                          }}
                          placeholder="SHA-512 hex or base64url commitment (1 to 256 chars)"
                          autoComplete="off"
                          spellCheck={false}
                          className="ledger-input w-full border-0 border-b border-ink/24 bg-paper-lift/55 px-2.5 py-2 font-mono text-xs text-ink placeholder:text-ink-muted/75 focus:border-oxblood focus:bg-paper-lift/95 focus:outline-none transition-colors"
                        />
                        {!bindingValid ? (
                          <p className="px-2.5 text-xs text-crimson">
                            1 to {BINDING_MAX_LEN} URL-safe ASCII characters only ([A-Za-z0-9_-], no spaces or |).
                          </p>
                        ) : (
                          <p className="px-2.5 text-[11px] text-ink-muted leading-relaxed">
                            Case-preserving. Appends <code className="font-mono text-ink">|&lt;binding&gt;</code> to
                            the signed Vault payload for anonymous identity commitments.
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="ledger-status flex flex-wrap items-center justify-between gap-2 border-l-2 border-oxblood/45 bg-paper-lift/55 px-3.5 py-2 text-xs">
                    <div className="min-w-0 flex-1">
                      <span className="text-ink-muted mr-2">Sign UTF-8 message</span>
                      <span className="font-mono text-oxblood [overflow-wrap:anywhere] select-all">
                        {messagePreview}
                      </span>
                    </div>
                    <CopyButton
                      copied={copiedKey === "msg"}
                      onClick={() => copy("msg", messagePreview)}
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between px-2.5 text-xs">
                      <label htmlFor="special-sig" className="text-ink-muted">
                        Signature hex (
                        {special.curveId === "ed25519"
                          ? "64B canonical RFC 8032 R||S"
                          : `${special.curve.sigBytes}B IEEE P1363 r||s, low-s`}
                        )
                      </label>
                      <span
                        className={cn(
                          "text-xs tabular",
                          cleanedSigLenBytes === -2 ? "text-crimson font-medium" : "text-ink-muted"
                        )}
                      >
                        {cleanedSigLenBytes > 0
                          ? `${cleanedSigLenBytes}B`
                          : cleanedSigLenBytes === -2
                            ? "invalid hex"
                            : cleanedSigLenBytes === -1
                              ? "odd hex"
                              : `expect ${special.curve.sigBytes}B`}
                      </span>
                    </div>
                    <textarea
                      id="special-sig"
                      rows={2}
                      maxLength={512}
                      value={signatureHex}
                      onChange={(e) => {
                        setSignatureHex(e.target.value.slice(0, 512));
                        setCheckResult(null);
                        setSubmitError(null);
                      }}
                      placeholder={`Paste ${special.curve.sigBytes * 2}-char hex signature…`}
                      autoComplete="off"
                      spellCheck={false}
                      className="ledger-textarea w-full border-0 border-y border-ink/18 bg-paper-lift/55 px-3 py-2.5 font-mono text-xs leading-relaxed text-ink placeholder:text-ink-muted/75 focus:border-oxblood focus:bg-paper-lift/95 focus:outline-none transition-colors resize-y [overflow-wrap:anywhere]"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="inline-flex items-center gap-2 px-2.5 text-xs text-ink-muted cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={useCustomTestKey}
                        onChange={(e) => {
                          setUseCustomTestKey(e.target.checked);
                          setCheckResult(null);
                          setSubmitError(null);
                        }}
                        className="accent-oxblood cursor-pointer"
                      />
                      <span>Dry-run against a custom test public key Q</span>
                    </label>

                    {useCustomTestKey && (
                      <div className="space-y-1">
                        <label htmlFor="vault-test-pk" className="sr-only">
                          Custom test public key hex
                        </label>
                        <input
                          id="vault-test-pk"
                          type="text"
                          maxLength={512}
                          value={customPubKeyHex}
                          onChange={(e) => {
                            setCustomPubKeyHex(e.target.value.slice(0, 512));
                            setCheckResult(null);
                            setSubmitError(null);
                          }}
                          placeholder="Paste test public key hex…"
                          autoComplete="off"
                          spellCheck={false}
                          className="ledger-input w-full border-0 border-b border-ink/24 bg-paper-lift/55 px-2.5 py-2 font-mono text-xs text-ink placeholder:text-ink-muted/75 focus:border-oxblood focus:bg-paper-lift/95 focus:outline-none transition-colors"
                        />
                        {customPkInvalid && (
                          <p className="px-2.5 text-xs text-crimson">
                            Public key must be even-length hexadecimal.
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={
                        checking ||
                        !handleValid ||
                        !bindingValid ||
                        cleanedSigLenBytes <= 0 ||
                        (useCustomTestKey && (cleanedCustomPk.length === 0 || customPkInvalid))
                      }
                      onClick={() => void handleLocalCheck()}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>{checking ? "Checking…" : "Check locally"}</span>
                    </Button>

                    {!useCustomTestKey && (
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        disabled={submitting || !handleValid || !bindingValid || cleanedSigLenBytes <= 0}
                        onClick={() => void handleSubmit()}
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>{submitting ? "Submitting…" : "Submit proof"}</span>
                      </Button>
                    )}
                  </div>

                  {checkResult && (
                    <div
                      className={cn(
                        "ledger-status animate-reveal border-l-2 px-3.5 py-2.5 text-xs flex items-start gap-2",
                        checkResult.valid
                          ? "border-moss/75 bg-moss/[0.06] text-moss"
                          : "border-crimson/75 bg-crimson/[0.06] text-crimson"
                      )}
                    >
                      {checkResult.valid ? (
                        <CheckCircle2 className="h-4 w-4 text-moss shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle className="h-4 w-4 text-crimson shrink-0 mt-0.5" />
                      )}
                      {checkResult.valid ? (
                        <span>
                          Valid signature ({checkResult.engineLabel})
                          {useCustomTestKey ? " (dry run against custom key)." : "."}
                        </span>
                      ) : (
                        <span>{checkResult.error ?? "Signature verification failed."}</span>
                      )}
                    </div>
                  )}

                  {submitSuccess && submitSuccess.status === "pending_validation" && (
                    <div
                      data-testid="pending-receipt"
                      className="ledger-status animate-reveal border-l-2 border-ochre/75 bg-ochre/[0.07] px-3.5 py-2.5 text-xs space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-medium text-ochre inline-flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            Receipt #{submitSuccess.receipt.id} · Pending offline validation
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              copy(
                                "receipt",
                                [
                                  `ecdlp.live Vault Receipt #${submitSuccess.receipt.id}`,
                                  `Target: ${special.name} (${special.slug})`,
                                  `Handle: ${submitSuccess.receipt.handle}`,
                                  ...(submitSuccess.receipt.binding
                                    ? [`Binding: ${submitSuccess.receipt.binding}`]
                                    : []),
                                  `Locked UTC: ${new Date(submitSuccess.receipt.verifiedAtMs).toISOString()}`,
                                  `Signature SHA-256: ${submitSuccess.receipt.signatureSha256}`,
                                  `Status token: ${submitSuccess.receipt.receiptToken}`,
                                ].join("\n")
                              )
                            }
                            className="editorial-link text-ink-secondary hover:text-oxblood cursor-pointer"
                          >
                            {copiedKey === "receipt" ? "Copied receipt" : "Copy receipt"}
                          </button>
                          <button
                            type="button"
                            disabled={pollingReceipt}
                            onClick={() =>
                              void handlePollReceipt(submitSuccess.receipt.receiptToken)
                            }
                            className="editorial-link text-ochre cursor-pointer"
                          >
                            {pollingReceipt ? "Checking…" : "Check status"}
                          </button>
                        </div>
                      </div>
                      <p className="text-ink-body leading-relaxed">
                        Signature verified by server for {special.name}. Timestamp (
                        <span className="font-mono text-ink">
                          {new Date(submitSuccess.receipt.verifiedAtMs)
                            .toISOString()
                            .replace("T", " ")
                            .slice(0, 19)}{" "}
                          UTC
                        </span>
                        ) is locked; held for independent offline verification before publishing or
                        flipping the global canary.
                      </p>
                      <div className="font-mono text-[11px] text-ink-muted">
                        Fingerprint: {submitSuccess.receipt.signatureSha256.slice(0, 16)}
                      </div>
                      {receiptPoll && (
                        <div className="pt-1 border-t border-ochre/20 text-xs text-ink-secondary">
                          Current status:{" "}
                          <strong className="text-ink">{receiptPoll.status}</strong>
                          {receiptPoll.status === "approved" && receiptPoll.acceptedSubmissionId && (
                            <span className="ml-1.5 text-moss">
                              Published as proof #{receiptPoll.acceptedSubmissionId}.
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {submitSuccess && submitSuccess.status !== "pending_validation" && (
                    <div
                      className={
                        isTrapdoorDemo
                          ? "ledger-status border-l-2 border-ochre/70 bg-ochre/[0.06] px-3.5 py-2.5 text-xs text-ink space-y-1"
                          : "ledger-status border-l-2 border-crimson/70 bg-crimson/[0.06] px-3.5 py-2.5 text-xs text-crimson space-y-1"
                      }
                    >
                      <div
                        className={isTrapdoorDemo ? "font-semibold text-ochre" : "font-semibold"}
                      >
                        {isTrapdoorDemo
                          ? `Proof #${submitSuccess.submission.id} recorded for ${special.name}. Production canary unchanged.`
                          : `Proof #${submitSuccess.submission.id} recorded for ${special.name}. Global canary flipped.`}
                      </div>
                      <a
                        href={specialProofBundleUrl(submitSuccess.submission.id)}
                        download
                        className="inline-flex items-center gap-1 underline underline-offset-2"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Download offline verification bundle</span>
                      </a>
                    </div>
                  )}

                  {submitError && (
                    <div
                      role="alert"
                      className="ledger-status border-l-2 border-crimson/70 bg-crimson/[0.05] px-3.5 py-2.5 text-xs text-crimson"
                    >
                      {submitError}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </>
      ) : null}
    </main>
  );
}
