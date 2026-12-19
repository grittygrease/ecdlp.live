import { useState } from "react";
import { AlertCircle, CheckCircle2, ChevronDown, ChevronUp, ShieldCheck } from "@/components/icons";
import { CopyButton } from "@/components/CopyButton";
import { Sub, Sup } from "@/components/MathText";
import { formatDurationMs, formatReadableUtcDate } from "@/lib/format";
import { CURVE_PRESENTATION } from "@/lib/humanCopy";
import { useCopyFeedback } from "@/lib/useCopyFeedback";
import {
  getPublicKeyEncodingSpec,
  H2C_DERIVATION_VERSION,
  RFC9380_SPECS,
  type CurveId,
} from "@worker/curves";
import type { DerivedPublicKey } from "@worker/crypto";

interface DailyPubKeyCardProps {
  pk: DerivedPublicKey<CurveId>;
  round: number;
  utcDate: string;
  isHistorical: boolean;
  isScheduledPreview?: boolean;
  startDate?: string;
  beaconTimeSec: number;
  randomnessHex: string;
  keyMatchVerified: boolean | null;
}

export function DailyPubKeyCard({
  pk,
  round,
  utcDate,
  isHistorical,
  isScheduledPreview = false,
  startDate,
  beaconTimeSec,
  randomnessHex,
  keyMatchVerified,
}: DailyPubKeyCardProps) {
  const [derivationOpen, setDerivationOpen] = useState(false);
  const { copiedKey, copy } = useCopyFeedback();

  const estElapsedMs = Math.max(0, Date.now() - beaconTimeSec * 1000);
  const pres = CURVE_PRESENTATION[pk.curveId];
  const h2c = RFC9380_SPECS[pk.curveId];
  const encoding = getPublicKeyEncodingSpec(pk.curveId);
  const mapVersion = pk.derivationVersion ?? H2C_DERIVATION_VERSION;

  const isEdwardsNative =
    pk.curveId === "ed25519" || pk.curveId === "ed448" || pk.curveId === "fourq";
  const isChar3Curve = pk.curveId === "char3-97" || pk.curveId === "char3-163";
  const isOddY = !isEdwardsNative && pk.compressedHex.startsWith("03");

  function decodeFourQCoordHex(le32Hex: string): { c0: string; c1: string } | null {
    const clean = le32Hex.trim().toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(clean)) return null;
    const rev16 = (h: string) => {
      const pairs = h.match(/../g);
      if (!pairs) return "0";
      return pairs.reverse().join("").replace(/^0+/, "") || "0";
    };
    return {
      c0: rev16(clean.slice(0, 32)),
      c1: rev16(clean.slice(32, 64)),
    };
  }

  const fourQX = pk.curveId === "fourq" && pk.xHex ? decodeFourQCoordHex(pk.xHex) : null;
  const fourQY = pk.curveId === "fourq" && pk.yHex ? decodeFourQCoordHex(pk.yHex) : null;

  return (
    <section
      aria-labelledby="daily-pubkey-heading"
      style={{
        backgroundImage: pres.rowWash,
        borderLeftColor: pres.accent,
      }}
      className="border-y border-ink/12 border-l-[3px] px-4 py-4 sm:px-5 sm:py-4.5 space-y-2.5"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2
          id="daily-pubkey-heading"
          className="font-editorial italic text-base font-medium text-ink"
        >
          {isScheduledPreview && startDate
            ? `Staging preview key Q (launches ${formatReadableUtcDate(startDate)} UTC)`
            : isHistorical
              ? `Public key Q (${formatReadableUtcDate(utcDate)})`
              : "Today's public key Q"}
        </h2>

        <CopyButton
          copied={copiedKey === "pk"}
          onClick={() => copy("pk", pk.compressedHex)}
          label="Copy Q"
          copiedLabel="Copied Q"
        />
      </div>

      {/* Full untruncated compressed public key */}
      <div
        data-testid="daily-public-key"
        className="py-0.5 font-mono text-sm sm:text-base leading-[1.55] font-medium text-ink [overflow-wrap:anywhere] select-all"
      >
        {pk.compressedHex}
      </div>

      {isScheduledPreview && startDate && (
        <p className="text-xs text-ochre leading-relaxed">
          Scheduled curve preview on staging. Production activates on{" "}
          <span className="font-medium text-ink">{formatReadableUtcDate(startDate)} 00:00 UTC</span>{" "}
          and rejects earlier rounds with HTTP 400.
        </p>
      )}

      {!isScheduledPreview && isHistorical && (
        <p className="text-xs text-oxblood">
          Past challenge ({utcDate} UTC), still open for submissions (elapsed{" "}
          <span className="tabular font-medium">{formatDurationMs(estElapsedMs)}</span>).
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs text-ink-secondary">
        <div>
          {keyMatchVerified === true ? (
            <span
              title="Your browser independently re-derived this exact public key Q from the verified drand randomness via RFC 9380"
              className="inline-flex items-center gap-1 font-medium text-moss"
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>Verified locally</span>
            </span>
          ) : keyMatchVerified === false ? (
            <span className="inline-flex items-center gap-1 font-medium text-crimson">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>Local check failed</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-ink-muted">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>Verifying locally…</span>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setDerivationOpen((v) => !v)}
          aria-expanded={derivationOpen}
          className="inline-flex items-center gap-1 py-1.5 -my-1 text-ink-secondary hover:text-oxblood transition-colors cursor-pointer whitespace-nowrap"
        >
          <span className="editorial-link">Derivation &amp; encoding</span>
          {derivationOpen ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {derivationOpen && (
        <div className="animate-reveal pt-3 border-t border-ink/12 space-y-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span
              className="font-mono text-xs font-medium text-ink"
              title={encoding.explanation}
            >
              {encoding.standard} · {encoding.formatFormula}
            </span>
            <span className="font-mono text-xs text-ink-secondary">
              {h2c.rfcSection} · {h2c.suiteId}
            </span>
          </div>

          <p className="text-ink-secondary leading-relaxed">
            Derived from the {utcDate} 00:00 UTC drand beacon; no private key was generated or is known.{" "}
            {encoding.explanation}
            {!isEdwardsNative && (
              <>
                {" "}Prefix <code className="font-mono text-ink">{isOddY ? "03" : "02"}</code>{" "}
                indicates{" "}
                <span className="font-medium text-ink">
                  {isChar3Curve
                    ? isOddY
                      ? "sgn0(y) = 1"
                      : "sgn0(y) = 0"
                    : isOddY
                      ? "odd y"
                      : "even y"}
                </span>.
              </>
            )}
          </p>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 border-l-2 border-ink/18 pl-3.5 text-xs">
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-ink-muted">Map version</dt>
              <dd className="font-mono text-xs text-ink font-medium">{mapVersion}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-ink-muted">RFC 9380 params</dt>
              <dd className="font-mono text-xs text-ink tabular">
                {h2c.map} · L={h2c.L}B · Z={h2c.zSigned}
              </dd>
            </div>
          </dl>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span>RFC 9380 DST (§3.1)</span>
              <CopyButton
                copied={copiedKey === "dst"}
                onClick={() => copy("dst", h2c.dst)}
              />
            </div>
            <div className="font-mono text-xs text-ink [overflow-wrap:anywhere] select-all">
              {h2c.dst}
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span className="tabular">
                drand quicknet randomness (round #{round.toLocaleString("en-US")} · 32B)
              </span>
              <CopyButton
                copied={copiedKey === "rand"}
                onClick={() => copy("rand", randomnessHex)}
              />
            </div>
            <div className="font-mono text-xs text-ink-body [overflow-wrap:anywhere] select-all">
              {randomnessHex}
            </div>
          </div>

          {pk.x25519UHex && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs text-ink-muted">
                <span>
                  {pk.curveId === "ed448"
                    ? "X448 Montgomery u (RFC 7748 §4.2 4-isogeny · 56B LE)"
                    : pk.curveId === "curve125"
                      ? (
                          <>
                            Montgomery u = X - A/3 (v<Sup>2</Sup> = u<Sup>3</Sup> + 163634u
                            <Sup>2</Sup> + u · 16B BE)
                          </>
                        )
                      : "X25519 Montgomery u (RFC 7748 §4.1 · 32B LE)"}
                </span>
                <CopyButton
                  copied={copiedKey === "x25519"}
                  onClick={() => copy("x25519", pk.x25519UHex!)}
                />
              </div>
              <div className="font-mono text-xs text-ink-body [overflow-wrap:anywhere] select-all">
                {pk.x25519UHex}
              </div>
            </div>
          )}

          {fourQX && fourQY && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 border-l-2 border-ink/18 pl-3.5 text-xs">
              <div className="space-y-0.5">
                <div className="text-ink-muted">
                  x = x<Sub>0</Sub> + x<Sub>1</Sub>·i in GF((2<Sup>127</Sup> − 1)<Sup>2</Sup>)
                </div>
                <div className="font-mono text-xs text-ink [overflow-wrap:anywhere] select-all">
                  x<Sub>0</Sub> = 0x{fourQX.c0}
                </div>
                <div className="font-mono text-xs text-ink [overflow-wrap:anywhere] select-all">
                  x<Sub>1</Sub> = 0x{fourQX.c1}
                </div>
              </div>
              <div className="space-y-0.5">
                <div className="text-ink-muted">
                  y = y<Sub>0</Sub> + y<Sub>1</Sub>·i in GF((2<Sup>127</Sup> − 1)<Sup>2</Sup>)
                </div>
                <div className="font-mono text-xs text-ink [overflow-wrap:anywhere] select-all">
                  y<Sub>0</Sub> = 0x{fourQY.c0}
                </div>
                <div className="font-mono text-xs text-ink [overflow-wrap:anywhere] select-all">
                  y<Sub>1</Sub> = 0x{fourQY.c1}
                </div>
              </div>
            </div>
          )}

          {pk.uncompressedHex && (
            <>
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs text-ink-muted">
                  <span>Uncompressed SEC 1 v2.0 §2.3.3 (04 || X || Y · {encoding.uncompressedBytes}B)</span>
                  <CopyButton
                    copied={copiedKey === "sec1"}
                    onClick={() => copy("sec1", pk.uncompressedHex!)}
                  />
                </div>
                <div className="font-mono text-xs text-ink-body [overflow-wrap:anywhere] select-all">
                  {pk.uncompressedHex}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 border-l-2 border-ink/18 pl-3.5 text-xs">
                <div className="space-y-0.5">
                  <div className="text-ink-muted">X coordinate (big-endian)</div>
                  <div className="font-mono text-xs text-ink [overflow-wrap:anywhere] select-all">0x{pk.xHex}</div>
                </div>
                {pk.yHex && (
                  <div className="space-y-0.5">
                    <div className="text-ink-muted">Y coordinate (big-endian)</div>
                    <div className="font-mono text-xs text-ink [overflow-wrap:anywhere] select-all">0x{pk.yHex}</div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
