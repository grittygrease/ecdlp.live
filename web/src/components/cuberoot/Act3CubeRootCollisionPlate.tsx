import { useMemo } from "react";
import { Sup } from "@/components/MathText";
import { SvgSub, SvgSup } from "@/components/cuberoot/svgMath";
import { invModR, modR, type CubeRootTrace } from "@/lib/cubeRootTrace";
import { cn } from "@/lib/format";

interface Act3CubeRootCollisionPlateProps {
  trace: CubeRootTrace;
  progress: number;
}

/**
 * Act 3 (also captured for 1200x630 og-cube-root.png):
 *   1. Top 3-Step Reduction Bar explains WHY the exponent drops from 1/2 to 1/3:
 *      Unfolded r keys (Pollard rho = r^(1/2)) -> fold by d = r^(1/3) -> r^(2/3) buckets -> birthday sqrt(r^(2/3)) = r^(1/3).
 *   2. Spatial 12-Bucket Arena: Stream A (from known g) and Stream B (from secret target z = g^a) drop chips into
 *      the 4x3 grid of 12 coset buckets until the EXACT moment BOTH land in the SAME bucket, stopping immediately
 *      and handing the 8 implied candidate secrets for `a` to Act 4.
 */
export function Act3CubeRootCollisionPlate({
  trace,
  progress,
}: Act3CubeRootCollisionPlateProps) {
  const { streamA, streamB, collision, cosets, params } = trace;

  // Exact causal stopping step: real birthday search halts the instant the first collision occurs.
  const stopStep = Math.max(collision.j, collision.k);
  const stopCount = stopStep + 1;

  // Compute exact visible counts for Stream A and Stream B so it is mathematically impossible
  // for BOTH colliding dots to land inside the colliding bucket before `showCollision` fires.
  const showCollision = progress >= 0.72;
  const showSuspects = progress >= 0.88;

  let visibleA: number;
  let visibleB: number;
  if (showCollision) {
    visibleA = stopCount;
    visibleB = stopCount;
  } else if (stopStep === 0) {
    visibleA = 1;
    visibleB = 0;
  } else {
    const preDrops = Math.max(1, Math.min(stopStep, Math.ceil((progress / 0.72) * stopStep + 0.02)));
    visibleA = preDrops;
    visibleB = preDrops;
  }

  // Exact 8 surviving candidate secrets for `a`: a = eA * eB^-1 * h (mod r) for h in H
  const suspectSecrets = useMemo(() => {
    const scale = modR(collision.eA * invModR(collision.eB));
    return params.H.map((h) => modR(h * scale)).sort((x, y) => x - y);
  }, [params.H, collision.eA, collision.eB]);

  const visitedA = new Set(streamA.slice(0, visibleA).map((e) => e.cosetId));
  const visitedB = new Set(streamB.slice(0, visibleB).map((e) => e.cosetId));

  // Highlight active step in the 3-step reduction rail (all full-readable at progress = 1)
  const railPhase = progress < 0.25 ? 0 : progress < 0.72 ? 1 : 2;

  // Desktop 4x3 bucket grid coordinates inside 840x324 SVG (centered at x = 420: width 4*96 + 3*10 = 414)
  const gridX0 = 213;
  const gridY0 = 88;
  const bW = 96;
  const bH = 52;
  const bGap = 10;
  const bucketRect = (cid: number) => {
    const col = cid % 4;
    const row = Math.floor(cid / 4);
    const x = gridX0 + col * (bW + bGap);
    const y = gridY0 + row * (bH + bGap);
    return { x, y, cx: x + bW / 2, cy: y + bH / 2, col, row };
  };

  const streamRowY = (idx: number) => 94 + idx * 30;
  const collBox = bucketRect(collision.cosetId);
  const hitAy = streamRowY(collision.j) + 12;
  const hitBy = streamRowY(collision.k) + 12;

  // Route foreground collision arcs cleanly through the 10px inter-row channel whenever
  // the collided bucket is not on the facing outer column, so lines never cross another bucket.
  const collLaneY = collBox.row < 2 ? collBox.y + bH + bGap / 2 : collBox.y + bH + 7;
  const bothBottom = collBox.col > 0 && collBox.col < 3;
  const leftEndX = collBox.col === 0 ? collBox.x : bothBottom ? collBox.cx - 10 : collBox.cx;
  const leftEndY = collBox.col === 0 ? collBox.cy : collBox.y + bH;
  const leftCollisionPath =
    collBox.col === 0
      ? `M 172 ${hitAy} C 196 ${hitAy}, 196 ${collBox.cy}, ${collBox.x} ${collBox.cy}`
      : `M 172 ${hitAy} C 194 ${hitAy}, 194 ${collLaneY}, 206 ${collLaneY} L ${leftEndX - 6} ${collLaneY} Q ${leftEndX} ${collLaneY}, ${leftEndX} ${leftEndY}`;

  const rightEndX = collBox.col === 3 ? collBox.x + bW : bothBottom ? collBox.cx + 10 : collBox.cx;
  const rightEndY = collBox.col === 3 ? collBox.cy : collBox.y + bH;
  const rightCollisionPath =
    collBox.col === 3
      ? `M 668 ${hitBy} C 644 ${hitBy}, 644 ${collBox.cy}, ${collBox.x + bW} ${collBox.cy}`
      : `M 668 ${hitBy} C 646 ${hitBy}, 646 ${collLaneY}, 634 ${collLaneY} L ${rightEndX + 6} ${collLaneY} Q ${rightEndX} ${collLaneY}, ${rightEndX} ${rightEndY}`;

  // Mobile 4x3 bucket grid coordinates inside 326x172 SVG
  const mGridX0 = 4;
  const mGridY0 = 18;
  const mbW = 76;
  const mbH = 46;
  const mbGap = 5;
  const mBucketRect = (cid: number) => {
    const col = cid % 4;
    const row = Math.floor(cid / 4);
    const x = mGridX0 + col * (mbW + mbGap);
    const y = mGridY0 + row * (mbH + mbGap);
    return { x, y, cx: x + mbW / 2, cy: y + mbH / 2 };
  };

  return (
    <div className="space-y-3">
      {/* DESKTOP (>= md): 840x324 SVG (also captured cleanly by scripts/generate-og-previews.mjs) */}
      <div className="hidden md:block">
        <svg
          viewBox="0 0 840 324"
          role="img"
          aria-label="Act 3: Folding r keys by d = r^(1/3) leaves r^(2/3) coset buckets, so two r^(1/3) streams collide inside one bucket and narrow secret a to 8 suspects"
          className="w-full h-auto block select-none"
        >
          {/* Top 3-Step Cube-Root Balance Rail (y = 4..58) */}
          <g opacity={railPhase === 0 || showCollision ? 1 : 0.72}>
            <rect
              x="12"
              y="4"
              width="222"
              height="54"
              fill="var(--bg-paper)"
              stroke="var(--ink-primary)"
              strokeOpacity={railPhase === 0 ? 0.45 : 0.16}
              strokeWidth={railPhase === 0 ? 1.5 : 1}
            />
            <text x="24" y="23" fill="var(--ink-muted)" fontSize="11" className="font-sans">
              1. Unfolded keys: r (96 here)
            </text>
            <text x="24" y="44" fill="var(--ink-primary)" fontSize="12" fontWeight="600" className="font-mono">
              Pollard rho: r<SvgSup exp="1/2" />
            </text>
          </g>

          <line x1="238" y1="31" x2="292" y2="31" stroke="var(--ink-primary)" strokeOpacity="0.28" strokeWidth="1.2" />
          <polygon points="296,31 289,27 289,35" fill="var(--ink-primary)" fillOpacity="0.4" />
          <text x="266" y="22" textAnchor="middle" fill="var(--accent-oxblood)" fontSize="11" fontWeight="600" className="font-mono">
            ÷ d (r<SvgSup exp="1/3" after=")" />
          </text>

          <g opacity={railPhase >= 1 || showCollision ? 1 : 0.55}>
            <rect
              x="300"
              y="4"
              width="228"
              height="54"
              fill="var(--bg-paper)"
              stroke="var(--accent-oxblood)"
              strokeOpacity={railPhase === 1 ? 0.85 : 0.35}
              strokeWidth={railPhase === 1 ? 1.6 : 1}
            />
            <text x="312" y="23" fill="var(--ink-secondary)" fontSize="11" className="font-sans">
              2. Coset buckets: r/d (12 here)
            </text>
            <text x="312" y="44" fill="var(--accent-oxblood)" fontSize="12" fontWeight="600" className="font-mono">
              Only r<SvgSup exp="2/3" after=" buckets" />
            </text>
          </g>

          <line x1="532" y1="31" x2="586" y2="31" stroke="var(--accent-oxblood)" strokeOpacity="0.45" strokeWidth="1.2" />
          <polygon points="590,31 583,27 583,35" fill="var(--accent-oxblood)" fillOpacity="0.65" />
          <text x="560" y="22" textAnchor="middle" fill="var(--accent-oxblood)" fontSize="11" fontWeight="600" className="font-mono">
            √(r<SvgSup exp="2/3" after=")" />
          </text>

          <g opacity={showCollision ? 1 : 0.55}>
            <rect
              x="594"
              y="4"
              width="234"
              height="54"
              fill="var(--bg-paper-lift)"
              stroke="var(--accent-oxblood)"
              strokeWidth={showCollision ? 1.8 : 1.1}
            />
            <text x="606" y="23" fill="var(--accent-oxblood)" fontSize="11" fontWeight="600" className="font-sans">
              3. Balanced birthday cost
            </text>
            <text x="606" y="44" fill="var(--accent-oxblood)" fontSize="12" fontWeight="600" className="font-mono">
              Build d + Stream M = Õ(r<SvgSup exp="1/3" after=")" />
            </text>
          </g>

          {/* Left column: Stream A (known base g) */}
          <text x="12" y="83" fill="var(--tone-teal-accent)" fontSize="12" fontWeight="600" className="font-sans">
            Stream A · N<SvgSub sub="A" after="/D" /><SvgSub sub="A" after=" from g" />
          </text>
          {streamA.map((entry, idx) => {
            const revealed = idx < visibleA;
            const afterStop = showCollision && idx >= stopCount;
            const isHit = showCollision && idx === collision.j;
            const y = streamRowY(idx);
            return (
              <g key={`sa-${idx}`} opacity={revealed ? 1 : afterStop ? 0.2 : 0.28}>
                <rect
                  x="12"
                  y={y}
                  width="160"
                  height="24"
                  fill={isHit ? "var(--bg-paper-lift)" : "var(--tone-teal-bg)"}
                  stroke={isHit ? "var(--accent-crimson)" : "var(--tone-teal-accent)"}
                  strokeOpacity={isHit ? 0.95 : 0.45}
                  strokeWidth={isHit ? 2 : 1}
                />
                <text x="22" y={y + 16} fill="var(--ink-secondary)" fontSize="11" className="font-mono">
                  g<SvgSup exp={entry.multiplier} />
                </text>
                <text
                  x="162"
                  y={y + 16}
                  textAnchor="end"
                  fill={isHit ? "var(--accent-crimson)" : "var(--ink-primary)"}
                  fontSize="11"
                  fontWeight="600"
                  className="font-mono"
                >
                  {afterStop ? "stopped" : `T = ${entry.fingerprint}`}
                </text>
              </g>
            );
          })}

          {/* Right column: Stream B (secret target z = g^a) */}
          <text x="828" y="83" textAnchor="end" fill="var(--accent-oxblood)" fontSize="12" fontWeight="600" className="font-sans">
            Stream B · N<SvgSub sub="B" after="/D" /><SvgSub sub="B" after=" from z = g" /><SvgSup exp="a" />
          </text>
          {streamB.map((entry, idx) => {
            const revealed = idx < visibleB;
            const afterStop = showCollision && idx >= stopCount;
            const isHit = showCollision && idx === collision.k;
            const y = streamRowY(idx);
            return (
              <g key={`sb-${idx}`} opacity={revealed ? 1 : afterStop ? 0.2 : 0.28}>
                <rect
                  x="668"
                  y={y}
                  width="160"
                  height="24"
                  fill="var(--bg-paper-lift)"
                  stroke={isHit ? "var(--accent-crimson)" : "var(--accent-oxblood)"}
                  strokeOpacity={isHit ? 0.95 : 0.4}
                  strokeWidth={isHit ? 2 : 1}
                />
                <text
                  x="678"
                  y={y + 16}
                  fill={isHit ? "var(--accent-crimson)" : "var(--ink-primary)"}
                  fontSize="11"
                  fontWeight="600"
                  className="font-mono"
                >
                  {afterStop ? "stopped" : `T = ${entry.fingerprint}`}
                </text>
                <text x="818" y={y + 16} textAnchor="end" fill="var(--ink-secondary)" fontSize="11" className="font-mono">
                  z<SvgSup exp={entry.multiplier} />
                </text>
              </g>
            );
          })}

          {/* Center 4x3 Spatial Coset Bucket Arena */}
          <text x="420" y="81" textAnchor="middle" fill="var(--ink-secondary)" fontSize="11" fontWeight="600" className="font-sans">
            12 coset buckets (each holds 8 keys in 𝔽<SvgSub sub="1163" after=")" />
          </text>

          {/* Subtle non-colliding trajectories drawn behind bucket boxes */}
          {streamA.slice(0, visibleA).map((entry, idx) => {
            if (showCollision && idx === collision.j) return null;
            const b = bucketRect(entry.cosetId);
            const sy = streamRowY(idx) + 12;
            return (
              <path
                key={`la-${idx}`}
                d={`M 172 ${sy} C 194 ${sy}, 196 ${b.cy}, ${b.x} ${b.cy}`}
                fill="none"
                stroke="var(--tone-teal-accent)"
                strokeOpacity="0.22"
                strokeWidth="1"
              />
            );
          })}
          {streamB.slice(0, visibleB).map((entry, idx) => {
            if (showCollision && idx === collision.k) return null;
            const b = bucketRect(entry.cosetId);
            const sy = streamRowY(idx) + 12;
            return (
              <path
                key={`lb-${idx}`}
                d={`M 668 ${sy} C 646 ${sy}, 644 ${b.cy}, ${b.x + bW} ${b.cy}`}
                fill="none"
                stroke="var(--accent-oxblood)"
                strokeOpacity="0.22"
                strokeWidth="1"
              />
            );
          })}

          {/* 12 Bucket Cells */}
          {cosets.map((c) => {
            const { x, y } = bucketRect(c.id);
            const hitA = visitedA.has(c.id);
            const hitB = visitedB.has(c.id);
            const isColl = showCollision && c.id === collision.cosetId;
            return (
              <g key={`bk-${c.id}`}>
                <rect
                  x={x}
                  y={y}
                  width={bW}
                  height={bH}
                  fill={isColl ? "var(--bg-paper-lift)" : "var(--bg-paper)"}
                  stroke={isColl ? "var(--accent-crimson)" : "var(--ink-primary)"}
                  strokeOpacity={isColl ? 1 : hitA || hitB ? 0.34 : 0.14}
                  strokeWidth={isColl ? 2.2 : 1}
                />
                {isColl ? (
                  <>
                    <text
                      x={x + bW / 2}
                      y={y + 15}
                      textAnchor="middle"
                      fill="var(--accent-crimson)"
                      fontSize="11"
                      fontWeight="700"
                      className="font-mono"
                    >
                      {c.fingerprint} · HIT
                    </text>
                    <text
                      x={x + bW / 2}
                      y={y + 30}
                      textAnchor="middle"
                      fill="var(--ink-primary)"
                      fontSize="10.5"
                      className="font-mono"
                    >
                      {suspectSecrets.slice(0, 4).join(",")}
                    </text>
                    <text
                      x={x + bW / 2}
                      y={y + 44}
                      textAnchor="middle"
                      fill="var(--ink-primary)"
                      fontSize="10.5"
                      className="font-mono"
                    >
                      {suspectSecrets.slice(4).join(",")}
                    </text>
                  </>
                ) : (
                  <>
                    <text
                      x={x + bW / 2}
                      y={y + 23}
                      textAnchor="middle"
                      fill={hitA || hitB ? "var(--ink-primary)" : "var(--ink-muted)"}
                      fontSize="12"
                      fontWeight={hitA || hitB ? "600" : "400"}
                      className="font-mono"
                    >
                      {c.fingerprint}
                    </text>
                    <text
                      x={x + bW / 2}
                      y={y + 40}
                      textAnchor="middle"
                      fill="var(--ink-muted)"
                      fontSize="11"
                      className="font-sans"
                    >
                      8 keys
                    </text>
                  </>
                )}
                {hitA && <circle cx={x + 8} cy={y + 8} r="3" fill="var(--tone-teal-accent)" />}
                {hitB && <circle cx={x + bW - 8} cy={y + 8} r="3" fill="var(--accent-oxblood)" />}
              </g>
            );
          })}

          {/* Bold crimson collision arcs routed cleanly around non-colliding buckets */}
          {showCollision && (
            <g>
              <path
                d={leftCollisionPath}
                fill="none"
                stroke="var(--accent-crimson)"
                strokeWidth="2.4"
              />
              <circle cx="172" cy={hitAy} r="3.5" fill="var(--accent-crimson)" />
              <circle cx={leftEndX} cy={leftEndY} r="3.5" fill="var(--accent-crimson)" />

              <path
                d={rightCollisionPath}
                fill="none"
                stroke="var(--accent-crimson)"
                strokeWidth="2.4"
              />
              <circle cx="668" cy={hitBy} r="3.5" fill="var(--accent-crimson)" />
              <circle cx={rightEndX} cy={rightEndY} r="3.5" fill="var(--accent-crimson)" />
            </g>
          )}

          {/* Bottom verdict explaining what the collision actually yields */}
          <text
            x="420"
            y="297"
            textAnchor="middle"
            fill={showCollision ? "var(--accent-crimson)" : "var(--ink-muted)"}
            fontSize="12"
            fontWeight={showCollision ? "600" : "400"}
            className="font-sans"
          >
            {showCollision ? (
              <>
                Hit in bucket T = {collision.fingerprint}: g<SvgSup exp={collision.eA} after=" and z" />
                <SvgSup exp={collision.eB} after=" share an H-coset → a·" />
                {collision.eB} ≡ {collision.eA}·h (mod 97) for one h ∈ H
              </>
            ) : (
              `Step ${visibleA} of ${stopCount}: dropping Stream A and Stream B into the 12 coset buckets (no collision yet)...`
            )}
          </text>
          {showCollision && (
            <text
              x="420"
              y="316"
              textAnchor="middle"
              fill={showSuspects ? "var(--ink-primary)" : "var(--ink-muted)"}
              fontSize="11"
              className="font-mono"
            >
              8 surviving suspects for secret a: {`{${suspectSecrets.join(", ")}}`}
            </text>
          )}
        </svg>
      </div>

      {/* MOBILE (< md): Cube-Root Balance Pills + 1:1 326px 12-Bucket Arena + Expanded Collided Bucket + Dual Streams */}
      <div className="block md:hidden space-y-3">
        {/* 3-step balance strip */}
        <div className="grid grid-cols-3 gap-1.5 text-center font-mono text-[11px]">
          <div className="border border-ink/16 bg-paper px-1.5 py-2">
            <div className="text-ink-muted font-sans">Unfolded</div>
            <div className="font-semibold text-ink">
              r → ρ: r<Sup>1/2</Sup>
            </div>
          </div>
          <div className="border border-oxblood/35 bg-paper px-1.5 py-2">
            <div className="text-ink-muted font-sans">÷ d buckets</div>
            <div className="font-semibold text-oxblood">
              r/d = r<Sup>2/3</Sup>
            </div>
          </div>
          <div className="border border-oxblood bg-oxblood/[0.08] px-1.5 py-2">
            <div className="text-oxblood font-sans font-medium">Birthday</div>
            <div className="font-semibold text-oxblood">
              M = r<Sup>1/3</Sup>
            </div>
          </div>
        </div>

        {/* 1:1 326px 4x3 12-bucket arena */}
        <svg
          viewBox="0 0 326 172"
          role="img"
          aria-label="Act 3: Twelve coset buckets showing where Stream A and Stream B collide"
          className="w-full h-auto block select-none"
        >
          <text x="4" y="11" fill="var(--ink-secondary)" fontSize="11" fontWeight="600" className="font-sans">
            12 coset buckets (teal: g stream · oxblood: z stream)
          </text>
          {cosets.map((c) => {
            const { x, y } = mBucketRect(c.id);
            const hitA = visitedA.has(c.id);
            const hitB = visitedB.has(c.id);
            const isColl = showCollision && c.id === collision.cosetId;
            return (
              <g key={`mbk-${c.id}`}>
                <rect
                  x={x}
                  y={y}
                  width={mbW}
                  height={mbH}
                  fill={isColl ? "var(--bg-paper-lift)" : "var(--bg-paper)"}
                  stroke={isColl ? "var(--accent-crimson)" : "var(--ink-primary)"}
                  strokeOpacity={isColl ? 1 : hitA || hitB ? 0.34 : 0.14}
                  strokeWidth={isColl ? 2.2 : 1}
                />
                <text
                  x={x + mbW / 2}
                  y={y + 22}
                  textAnchor="middle"
                  fill={isColl ? "var(--accent-crimson)" : hitA || hitB ? "var(--ink-primary)" : "var(--ink-muted)"}
                  fontSize="12"
                  fontWeight={isColl || hitA || hitB ? "600" : "400"}
                  className="font-mono"
                >
                  {c.fingerprint}
                </text>
                <text
                  x={x + mbW / 2}
                  y={y + 37}
                  textAnchor="middle"
                  fill={isColl ? "var(--accent-crimson)" : "var(--ink-muted)"}
                  fontSize="11"
                  fontWeight={isColl ? "600" : "400"}
                  className="font-sans"
                >
                  {isColl ? "MATCH" : "8 keys"}
                </text>
                {hitA && <circle cx={x + 8} cy={y + 8} r="3" fill="var(--tone-teal-accent)" />}
                {hitB && <circle cx={x + mbW - 8} cy={y + 8} r="3" fill="var(--accent-oxblood)" />}
              </g>
            );
          })}
        </svg>

        {/* Expanded collided bucket verdict revealing the 8 surviving suspects for a */}
        <div
          className={cn(
            "ledger-status text-xs space-y-1.5",
            showCollision ? "border-crimson text-ink" : "border-ink/24 text-ink-secondary"
          )}
        >
          {showCollision ? (
            <>
              <div>
                <span className="font-semibold text-crimson">Bucket T = {collision.fingerprint} collision:</span>{" "}
                <span className="font-mono">
                  g<Sup>{collision.eA}</Sup>
                </span>{" "}
                and{" "}
                <span className="font-mono">
                  z<Sup>{collision.eB}</Sup>
                </span>{" "}
                share a bucket →{" "}
                <span className="font-mono">
                  a·{collision.eB} ≡ {collision.eA}·h (mod 97)
                </span>
              </div>
              <div className="font-mono text-[11px] text-ink-secondary">
                8 suspects for a: {`{${suspectSecrets.join(", ")}}`}
              </div>
            </>
          ) : (
            `Step ${visibleA} of ${stopCount}: dropping both streams into the 12 coset buckets...`
          )}
        </div>

        {/* Compact dual stream list */}
        <div className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular">
          <div className="space-y-1">
            <div className="font-sans text-xs font-medium text-[var(--tone-teal-accent)]">
              Stream A (g)
            </div>
            <div className="grid grid-cols-2 gap-1">
              {streamA.map((e, idx) => {
                const isHit = showCollision && idx === collision.j;
                const afterStop = showCollision && idx >= stopCount;
                return (
                  <div
                    key={`msa-${idx}`}
                    className={cn(
                      "px-1.5 py-1 border flex justify-between",
                      (idx >= visibleA || afterStop) && "opacity-30",
                      isHit
                        ? "border-crimson bg-paper-lift text-crimson font-semibold"
                        : "border-[var(--tone-teal-border)] bg-[var(--tone-teal-bg)] text-ink"
                    )}
                  >
                    <span>
                      g<Sup>{e.multiplier}</Sup>
                    </span>
                    <span>{afterStop ? "·" : e.fingerprint}</span>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="space-y-1">
            <div className="font-sans text-xs font-medium text-oxblood text-right">
              Stream B (z = g<Sup>a</Sup>)
            </div>
            <div className="grid grid-cols-2 gap-1">
              {streamB.map((e, idx) => {
                const isHit = showCollision && idx === collision.k;
                const afterStop = showCollision && idx >= stopCount;
                return (
                  <div
                    key={`msb-${idx}`}
                    className={cn(
                      "px-1.5 py-1 border flex justify-between",
                      (idx >= visibleB || afterStop) && "opacity-30",
                      isHit
                        ? "border-crimson bg-paper-lift text-crimson font-semibold"
                        : "border-oxblood/35 bg-paper-lift text-ink"
                    )}
                  >
                    <span>
                      z<Sup>{e.multiplier}</Sup>
                    </span>
                    <span>{afterStop ? "·" : e.fingerprint}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
