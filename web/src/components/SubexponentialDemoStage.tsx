import { useEffect, useRef, useState } from "react";
import { Play, RotateCcw, Square, StepForward } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Sub } from "@/components/MathText";
import { cn } from "@/lib/format";
import { getCanvasThemePalette, subscribeThemeChange } from "@/lib/solarTheme";
import {
  LIVE_8CHILD_GRAM,
  NODAL_TEACHING_EXAMPLES,
  TOY_BINARY_SEARCH_TRACE,
  TOY_SECRET_D,
  computeNodalPhasorSlice,
} from "@/lib/subexpTrace";

type ActIndex = 0 | 1 | 2 | 3;

interface ActMeta {
  index: ActIndex;
  numeral: string;
  shortTitle: string;
  headline: string;
  plainSummary: string;
  takeaway: string;
}

const ACTS: readonly ActMeta[] = [
  {
    index: 0,
    numeral: "I.",
    shortTitle: "Halve the range",
    headline: "Play 20 Questions instead of walking randomly",
    plainSummary:
      "Pollard’s rho wanders across the curve hoping two random paths collide. Instead, this algorithm cuts the key range in half over and over: ask whether the secret key sits in the left half or the right half, discard the empty side, and repeat until only one number survives.",
    takeaway: "5 halving cuts isolate d = 13 out of 19 possibilities (and ~256 cuts cover a 256-bit key).",
  },
  {
    index: 1,
    numeral: "II.",
    shortTitle: "Pinch the curve",
    headline: "Deform the smooth curve into a crossing loop",
    plainSummary:
      "Testing half a key range at once is hard on a smooth elliptic curve because point addition is nonlinear geometry. Zhang smoothly pinches the curve into a figure-8 node where adding points turns into ordinary multiplication, then recovers the original smooth answer algebraically at S = 1.",
    takeaway: "On the pinched node, doubling a point (T + T = 2T) becomes plain multiplication (8 × 8 ≡ 13 mod 17).",
  },
  {
    index: 2,
    numeral: "III.",
    shortTitle: "Spin the arrows",
    headline: "Turn millions of candidates into spinning phase arrows",
    plainSummary:
      "Once point addition looks like multiplication, the yes-or-no key check turns into a giant sum of spinning complex arrows weighted by a bell curve. Wrong keys point every which way and cancel out; combining frequencies modulo small primes recovers the exact integer count.",
    takeaway: "Every arrow’s angle comes directly from the nodal multiplication table; tip-to-tail chaining shows cancellation live.",
  },
  {
    index: 3,
    numeral: "IV.",
    shortTitle: "Collapse the tree",
    headline: "Shrink the bell curve without an exponential branch explosion",
    plainSummary:
      "Splitting a bell-curve sum into smaller half-width pieces normally branches exponentially into a useless tree. Pairing the 8 parity pieces into a Gram matrix lets the algorithm measure all 8 magnitudes at once, recurse down just the single tallest branch (011), and reconstruct the other 7 instantly.",
    takeaway: "One straight line of halving steps replaces an exponential tree, closing the loop to confirm [13]G = Q.",
  },
];

const ACT_DURATION_MS = 5600;

function easeInOut(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

export function SubexponentialDemoStage() {
  const [act, setAct] = useState<ActIndex>(0);
  const [progress, setProgress] = useState<number>(0.72);
  const [playing, setPlaying] = useState<boolean>(false);
  const [freqH, setFreqH] = useState<number>(1);
  const [themeRev, setThemeRev] = useState<number>(0);
  const [canvasWidth, setCanvasWidth] = useState<number>(856);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const playStartRef = useRef<number>(0);
  const startProgressRef = useRef<number>(0);

  useEffect(() => subscribeThemeChange(() => setThemeRev((n) => n + 1)), []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w && w > 120) setCanvasWidth(Math.round(w));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Smooth requestAnimationFrame driver across all 4 acts when playing
  useEffect(() => {
    if (!playing) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (reduced) {
      const id = window.setInterval(() => {
        setAct((cur) => {
          if (cur >= 3) {
            setPlaying(false);
            setProgress(1);
            return 3;
          }
          setProgress(1);
          return (cur + 1) as ActIndex;
        });
      }, 2200);
      return () => window.clearInterval(id);
    }

    playStartRef.current = performance.now();
    startProgressRef.current = progress >= 0.99 ? 0 : progress;
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - playStartRef.current;
      const p = startProgressRef.current + elapsed / ACT_DURATION_MS;
      if (p >= 1) {
        if (act < 3) {
          setAct((prev) => (prev < 3 ? ((prev + 1) as ActIndex) : prev));
          setProgress(0);
          playStartRef.current = now;
          startProgressRef.current = 0;
          return;
        }
        setProgress(1);
        setPlaying(false);
        return;
      }
      setProgress(p);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [playing, act]);

  // Render active visual stage at crisp native DPR
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const pal = getCanvasThemePalette();
    const compact = canvasWidth < 540;
    const cssW = Math.max(300, canvasWidth);
    const cssH = compact ? 340 : 368;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.fillStyle = pal.paperBg;
    ctx.fillRect(0, 0, cssW, cssH);

    const padX = compact ? 14 : 24;
    const padY = 18;
    const monoFont = (sz: number, weight = "400") => `${weight} ${sz}px "IBM Plex Mono", monospace`;
    const sansFont = (sz: number, weight = "500") => `${weight} ${sz}px "Archivo", sans-serif`;

    // =========================================================================
    // ACT 1: 20 QUESTIONS BINARY SEARCH OVER 0..18 ON E/F_17
    // =========================================================================
    if (act === 0) {
      const stepFloat = progress * TOY_BINARY_SEARCH_TRACE.length;
      const doneAll = progress >= 0.96;
      const stepIdx = Math.min(TOY_BINARY_SEARCH_TRACE.length - 1, Math.floor(stepFloat));
      const subT = stepFloat - Math.floor(stepFloat);
      const row = TOY_BINARY_SEARCH_TRACE[stepIdx];
      const activeRange: readonly [number, number] = doneAll ? [13, 14] : row.current;
      const testedRange: readonly [number, number] = row.testedHalf;
      const showCount = doneAll || subT > 0.42;

      // Top status bar
      ctx.font = sansFont(compact ? 12 : 13, "600");
      ctx.fillStyle = pal.inkPrimary;
      ctx.textAlign = "left";
      ctx.fillText(
        doneAll
          ? "Found exact key: d = 13  ([13]G = (16, 4) = Q)"
          : `Round ${stepIdx + 1} of 5 · testing half [${testedRange[0]}, ${testedRange[1]}) inside [${activeRange[0]}, ${activeRange[1]})`,
        padX,
        padY + 12
      );

      ctx.font = monoFont(11);
      ctx.fillStyle = pal.inkFaint;
      ctx.textAlign = "right";
      if (!compact) {
        ctx.fillText("E/F_17: G = (5, 1) -> Q = (16, 4), N = 19", cssW - padX, padY + 12);
      }

      // Draw 19 candidate tiles cleanly in 1 row on desktop or 2 rows on mobile
      const totalTiles = 19;
      const cols = compact ? 10 : 19;
      const rows = compact ? 2 : 1;
      const gap = compact ? 4 : 5;
      const tileW = (cssW - padX * 2 - gap * (cols - 1)) / cols;
      const tileH = compact ? 44 : 56;
      const gridTop = compact ? 52 : 66;

      for (let d = 0; d < totalTiles; d++) {
        const r = Math.floor(d / cols);
        const c = d % cols;
        const x = padX + c * (tileW + gap);
        const y = gridTop + r * (tileH + gap);

        const inActive = d >= activeRange[0] && d < activeRange[1];
        const inTested = !doneAll && d >= testedRange[0] && d < testedRange[1];
        const isWinner = doneAll && d === TOY_SECRET_D;

        let fill = "transparent";
        let stroke = pal.gridHairline;
        let textCol = pal.inkFaint;

        if (isWinner) {
          fill = pal.moss + "26";
          stroke = pal.moss;
          textCol = pal.moss;
        } else if (inTested) {
          const hitTest = row.count === 1 && showCount;
          fill = hitTest ? pal.moss + "22" : pal.oxblood + "1c";
          stroke = hitTest ? pal.moss : pal.oxblood;
          textCol = hitTest ? pal.moss : pal.oxblood;
        } else if (inActive) {
          fill = pal.labelBg;
          stroke = pal.axisHairline;
          textCol = pal.inkPrimary;
        }

        ctx.fillStyle = fill;
        ctx.fillRect(x, y, tileW, tileH);
        ctx.strokeStyle = stroke;
        ctx.lineWidth = isWinner || inTested ? 1.8 : 1;
        ctx.strokeRect(x, y, tileW, tileH);

        // Sweeping scan beam during first 42% of step
        if (inTested && !showCount) {
          const localFrac = (d - testedRange[0]) / Math.max(1, testedRange[1] - testedRange[0]);
          const scanPos = subT / 0.42;
          if (Math.abs(localFrac - scanPos) < 0.22) {
            ctx.fillStyle = pal.oxblood + "24";
            ctx.fillRect(x, y, tileW, tileH);
          }
        }

        ctx.font = monoFont(compact ? 12 : 13, isWinner || inTested ? "600" : "400");
        ctx.fillStyle = textCol;
        ctx.textAlign = "center";
        ctx.fillText(String(d), x + tileW / 2, y + tileH / 2 + 4);
      }

      // Visual halving funnel below the tiles (shows all 5 cuts visually shrinking!)
      const funnelTop = gridTop + rows * (tileH + gap) + (compact ? 18 : 26);
      const barMaxW = cssW - padX * 2;
      const laneH = compact ? 22 : 26;

      ctx.font = monoFont(11);
      ctx.fillStyle = pal.inkFaint;
      ctx.textAlign = "left";
      ctx.fillText("Halving trace (each round cuts remaining candidates in half):", padX, funnelTop - 6);

      TOY_BINARY_SEARCH_TRACE.forEach((tr, idx) => {
        const y = funnelTop + 6 + idx * (laneH + 6);
        const reached = doneAll || idx <= stepIdx;
        const isCur = !doneAll && idx === stepIdx;

        // Background full 0..19 track
        ctx.fillStyle = pal.gridHairline;
        ctx.fillRect(padX, y, barMaxW, laneH);

        if (reached) {
          // Current active span
          const curX = padX + (tr.current[0] / 19) * barMaxW;
          const curW = ((tr.current[1] - tr.current[0]) / 19) * barMaxW;
          ctx.fillStyle = pal.axisHairline;
          ctx.fillRect(curX, y, curW, laneH);

          // Tested half span
          const tX = padX + (tr.testedHalf[0] / 19) * barMaxW;
          const tW = ((tr.testedHalf[1] - tr.testedHalf[0]) / 19) * barMaxW;
          const reveal = doneAll || idx < stepIdx || showCount;
          ctx.fillStyle = reveal && tr.count === 1 ? pal.moss + "42" : pal.oxblood + "36";
          ctx.fillRect(tX, y, tW, laneH);
          ctx.strokeStyle = reveal && tr.count === 1 ? pal.moss : pal.oxblood;
          ctx.lineWidth = isCur ? 1.5 : 1;
          ctx.strokeRect(tX, y, tW, laneH);

          // Label inside or beside bar
          ctx.font = monoFont(11, isCur ? "600" : "400");
          ctx.fillStyle = reveal && tr.count === 1 ? pal.moss : pal.inkPrimary;
          ctx.textAlign = "left";
          const summaryTxt = reveal
            ? `test [${tr.testedHalf[0]},${tr.testedHalf[1]}) -> count ${tr.count} -> keep [${tr.retained[0]},${tr.retained[1]})`
            : `scanning [${tr.testedHalf[0]},${tr.testedHalf[1]})...`;
          ctx.fillText(summaryTxt, padX + 8, y + laneH / 2 + 4);
        } else {
          ctx.font = monoFont(11);
          ctx.fillStyle = pal.inkFaint;
          ctx.textAlign = "left";
          ctx.fillText(`round ${idx + 1} · waiting`, padX + 8, y + laneH / 2 + 4);
        }
      });
    }

    // =========================================================================
    // ACT 2: SMOOTH CURVE PINCHING INTO A SPLIT NODE -> MULTIPLICATION CLOCK
    // =========================================================================
    if (act === 1) {
      // Smoothly deform S from 1.0 -> 0.0 during first 68% of act, hold at 0.0 to spotlight multiplication
      const morphT = easeInOut(Math.min(1, progress / 0.68));
      const sVal = Math.max(0, 1 - morphT);
      const isPinched = sVal < 0.05;

      const splitX = compact ? cssW : Math.round(cssW * 0.54);
      const leftW = compact ? cssW - padX * 2 : splitX - padX - 18;
      const curveTop = 44;
      const curveH = compact ? 156 : 264;

      // Top title
      ctx.font = sansFont(compact ? 12 : 13, "600");
      ctx.fillStyle = pal.inkPrimary;
      ctx.textAlign = "left";
      ctx.fillText(
        isPinched
          ? "S = 0.00 · Pinched node: curve addition becomes multiplication"
          : `S = ${sVal.toFixed(2)} · Pinching the smooth curve toward a self-crossing node`,
        padX,
        padY + 12
      );

      // Left pane: real-plane cubic y^2 = (x - 0.15)^2 (x + 1.45) + 0.55 * sVal
      const xMin = -1.78;
      const xMax = 1.78;
      const yMin = -2.05;
      const yMax = 2.05;
      const mapX = (x: number) => padX + ((x - xMin) / (xMax - xMin)) * leftW;
      const mapY = (y: number) => curveTop + curveH - ((y - yMin) / (yMax - yMin)) * curveH;
      const rhs = (x: number, s: number) => (x - 0.15) * (x - 0.15) * (x + 1.45) + 0.55 * s;

      // Axes
      ctx.strokeStyle = pal.gridHairline;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padX, mapY(0));
      ctx.lineTo(padX + leftW, mapY(0));
      ctx.moveTo(mapX(0), curveTop);
      ctx.lineTo(mapX(0), curveTop + curveH);
      ctx.stroke();

      const drawCubic = (s: number, stroke: string, width: number, dashed = false) => {
        const N = 360;
        const up: Array<[number, number]> = [];
        const lo: Array<[number, number]> = [];
        let pX = xMin;
        let pV = rhs(pX, s);
        for (let i = 0; i <= N; i++) {
          const x = xMin + ((xMax - xMin) * i) / N;
          const v = rhs(x, s);
          if (i > 0 && pV < 0 && v >= 0) {
            let a = pX;
            let b = x;
            for (let k = 0; k < 14; k++) {
              const mid = 0.5 * (a + b);
              if (rhs(mid, s) < 0) a = mid;
              else b = mid;
            }
            const rx = mapX(b);
            const ry = mapY(0);
            up.push([rx, ry]);
            lo.push([rx, ry]);
          }
          if (v >= 0) {
            const y = Math.sqrt(v);
            if (y <= yMax) {
              up.push([mapX(x), mapY(y)]);
              lo.push([mapX(x), mapY(-y)]);
            }
          }
          pX = x;
          pV = v;
        }
        ctx.save();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        if (dashed) ctx.setLineDash([4, 3]);
        for (const pts of [up, lo]) {
          if (pts.length < 2) continue;
          ctx.beginPath();
          ctx.moveTo(pts[0][0], pts[0][1]);
          for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
          ctx.stroke();
        }
        ctx.restore();
      };

      // Faint ghost of smooth curve S = 1
      if (sVal < 0.92) drawCubic(1, pal.subtlePoint, 1.1, true);
      drawCubic(sVal, isPinched ? pal.oxblood : pal.inkPrimary, 2.2, false);

      // Moving points T and 2T riding smoothly along the upper/lower arcs
      const tx = -0.68;
      const ty = Math.sqrt(Math.max(0, rhs(tx, sVal)));
      const t2x = 0.96;
      const t2y = Math.sqrt(Math.max(0, rhs(t2x, sVal)));

      // Draw chord/guide between T and 2T
      ctx.save();
      ctx.strokeStyle = pal.ochre;
      ctx.lineWidth = 1.25;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(mapX(tx), mapY(ty));
      ctx.lineTo(mapX(t2x), mapY(t2y));
      ctx.stroke();
      ctx.restore();

      const drawDot = (x: number, y: number, col: string, label: string, dy = -10) => {
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = pal.paperBg;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.font = monoFont(11, "600");
        ctx.fillStyle = col;
        ctx.textAlign = "center";
        ctx.fillText(label, x, y + dy);
      };
      drawDot(mapX(tx), mapY(ty), pal.moss, "T", -10);
      drawDot(mapX(t2x), mapY(t2y), pal.oxblood, "2T", -10);

      // Node crossing highlight
      if (sVal < 0.45) {
        const nx = mapX(0.15);
        const ny = mapY(0);
        ctx.beginPath();
        ctx.arc(nx, ny, isPinched ? 5.5 : 4, 0, Math.PI * 2);
        ctx.fillStyle = isPinched ? pal.oxblood : pal.ochre;
        ctx.fill();
        ctx.font = monoFont(11, "600");
        ctx.fillStyle = isPinched ? pal.oxblood : pal.ochre;
        ctx.textAlign = "left";
        ctx.fillText(isPinched ? "node (S = 0)" : "pinching...", nx + 9, ny + 4);
      }

      // Right pane (or bottom band on mobile): Multiplicative clock mod 17 showing 8 * 8 = 13, 8 * 13 = 2
      const rx = compact ? padX : splitX + 12;
      const rw = compact ? cssW - padX * 2 : cssW - rx - padX;
      const ry = compact ? curveTop + curveH + 18 : 54;
      const rh = compact ? cssH - ry - 16 : 262;

      if (!compact) {
        ctx.strokeStyle = pal.gridHairline;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(splitX - 2, 46);
        ctx.lineTo(splitX - 2, cssH - 36);
        ctx.stroke();
      }

      const revealAlpha = 0.25 + 0.75 * morphT;
      ctx.save();
      ctx.globalAlpha = revealAlpha;

      ctx.font = sansFont(12, "600");
      ctx.fillStyle = pal.inkPrimary;
      ctx.textAlign = "left";
      ctx.fillText("On the pinched loop: addition = multiplication", rx, ry + 10);

      if (compact) {
        ctx.font = monoFont(12, "600");
        ctx.fillStyle = pal.moss;
        ctx.fillText("T = (12, 9)  ->  u = 8", rx, ry + 36);
        ctx.fillStyle = pal.oxblood;
        ctx.fillText("2T = (2, 12) ->  u = 13   (8 × 8 ≡ 13 mod 17)", rx, ry + 58);
        ctx.fillStyle = pal.ochre;
        ctx.fillText("3T = (7, 15) ->  u = 2    (8 × 13 ≡ 2 mod 17)", rx, ry + 80);
      } else {
        // Draw a clean multiplicative clock for F_17^* (1..16 around a circle)
        const cx = rx + rw / 2;
        const cy = ry + 118;
        const rad = Math.min(82, rw * 0.34);

        ctx.strokeStyle = pal.axisHairline;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.stroke();

        // Plot 1..16 around circle using generator 3 (3^k mod 17) so multiplication by u=8 is a clean rotation!
        // 3^10 ≡ 8 mod 17, 3^4 ≡ 13 mod 17, 3^14 ≡ 2 mod 17
        const pow3: number[] = [];
        let cur = 1;
        for (let k = 0; k < 16; k++) {
          pow3.push(cur);
          cur = (cur * 3) % 17;
        }
        const posOf = (u: number): [number, number] => {
          const idx = pow3.indexOf(u);
          const ang = -Math.PI / 2 + (idx / 16) * Math.PI * 2;
          return [cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad];
        };

        // Tick dots for all 16 units
        for (let k = 0; k < 16; k++) {
          const val = pow3[k];
          const [px, py] = posOf(val);
          ctx.beginPath();
          ctx.arc(px, py, 2.5, 0, Math.PI * 2);
          ctx.fillStyle = pal.subtlePoint;
          ctx.fill();
        }

        // Animated chords showing 1 -> 8 -> 13 -> 2
        const hops = [
          { from: 1, to: 8, col: pal.moss, lbl: "T -> u=8" },
          { from: 8, to: 13, col: pal.oxblood, lbl: "2T -> u=13" },
          { from: 13, to: 2, col: pal.ochre, lbl: "3T -> u=2" },
        ];
        hops.forEach((h, i) => {
          const hopStart = 0.18 + i * 0.19;
          const hopFrac = Math.max(0, Math.min(1, (progress - hopStart) / 0.19));
          if (hopFrac <= 0) return;
          const [x1, y1] = posOf(h.from);
          const [x2, y2] = posOf(h.to);
          const mx = x1 + (x2 - x1) * hopFrac;
          const my = y1 + (y2 - y1) * hopFrac;
          ctx.strokeStyle = h.col;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(mx, my);
          ctx.stroke();

          if (hopFrac > 0.85) {
            ctx.beginPath();
            ctx.arc(x2, y2, 5, 0, Math.PI * 2);
            ctx.fillStyle = h.col;
            ctx.fill();
            const dx = x2 >= cx ? 10 : -10;
            ctx.font = monoFont(11, "600");
            ctx.fillStyle = h.col;
            ctx.textAlign = x2 >= cx ? "left" : "right";
            ctx.fillText(h.lbl, x2 + dx, y2 + 4);
          }
        });

        // Exact check line under the clock
        ctx.font = monoFont(11, "600");
        ctx.fillStyle = pal.moss;
        ctx.textAlign = "center";
        ctx.fillText(
          `${NODAL_TEACHING_EXAMPLES[0].u} × ${NODAL_TEACHING_EXAMPLES[0].u} ≡ ${NODAL_TEACHING_EXAMPLES[1].u}  and  ${NODAL_TEACHING_EXAMPLES[0].u} × ${NODAL_TEACHING_EXAMPLES[1].u} ≡ ${NODAL_TEACHING_EXAMPLES[2].u} (mod 17)`,
          cx,
          ry + rh - 18
        );
      }

      ctx.restore();

      // Bottom grounding strip
      ctx.font = monoFont(11);
      ctx.fillStyle = pal.inkFaint;
      ctx.textAlign = "left";
      ctx.fillText(
        compact
          ? "Real-plane schematic; algebra recovers S = 1"
          : "Schematic curve morph; Zhang clears denominators in k[[S]] and evaluates back at S = 1.",
        padX,
        cssH - 12
      );
    }

    // =========================================================================
    // ACT 3: SPINNING GAUSSIAN-WEIGHTED ARROWS & TIP-TO-TAIL CANCELLATION
    // =========================================================================
    if (act === 2) {
      // While playing, gently cycle h through 1, 2, 5, 7 so the reader sees arrows spin!
      const freqCycle = [1, 2, 5, 7] as const;
      const activeH = playing
        ? freqCycle[Math.min(3, Math.floor(progress * 4))]
        : freqH;
      const phasor = computeNodalPhasorSlice(3, 0, activeH, 2.4);
      const localChainT = playing ? (progress * 4) % 1 : Math.max(0.2, progress);
      const visibleTerms = Math.max(1, Math.min(phasor.terms.length, Math.ceil(localChainT * phasor.terms.length + 0.35)));

      ctx.font = sansFont(compact ? 12 : 13, "600");
      ctx.fillStyle = pal.inkPrimary;
      ctx.textAlign = "left";
      ctx.fillText(
        `Frequency h = ${activeH} · Gaussian-weighted arrows spin and add tip-to-tail`,
        padX,
        padY + 12
      );

      ctx.font = monoFont(11);
      ctx.fillStyle = pal.inkFaint;
      ctx.textAlign = "right";
      if (!compact) {
        ctx.fillText("Angles from exact nodal phase matrix M mod 28 (aux prime 29)", cssW - padX, padY + 12);
      }

      const splitX = compact ? Math.round(cssW * 0.48) : Math.round(cssW * 0.46);
      const leftCx = padX + (splitX - padX) / 2;
      const cy = compact ? 168 : 186;
      const r = compact ? 64 : 104;

      // Left: Spinning Gaussian-weighted arrows inside unit circle
      ctx.save();
      ctx.strokeStyle = pal.axisHairline;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(leftCx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.strokeStyle = pal.gridHairline;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(leftCx - r - 12, cy);
      ctx.lineTo(leftCx + r + 12, cy);
      ctx.moveTo(leftCx, cy - r - 12);
      ctx.lineTo(leftCx, cy + r + 12);
      ctx.stroke();

      phasor.terms.slice(0, visibleTerms).forEach((t) => {
        const x2 = leftCx + t.re * r;
        const y2 = cy - t.im * r;
        const col = t.z === 0 ? pal.oxblood : t.z === 1 ? pal.moss : pal.ochre;
        ctx.strokeStyle = col;
        ctx.lineWidth = t.z === 0 || t.z === 1 ? 2.4 : 1.5;
        ctx.globalAlpha = Math.max(0.35, t.weight);
        ctx.beginPath();
        ctx.moveTo(leftCx, cy);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(x2, y2, t.z === 0 || t.z === 1 ? 4 : 2.5, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      ctx.font = monoFont(11);
      ctx.fillStyle = pal.inkFaint;
      ctx.textAlign = "center";
      ctx.fillText("Individual arrows (bell-weighted)", leftCx, cssH - 28);

      // Right: Tip-to-tail complex partial sum
      const rightL = splitX + (compact ? 10 : 28);
      const rightW = cssW - rightL - padX;
      const rightOx = rightL + rightW * 0.45;
      const rightOy = cy;

      ctx.strokeStyle = pal.gridHairline;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(rightL, rightOy);
      ctx.lineTo(rightL + rightW, rightOy);
      ctx.moveTo(rightOx, 54);
      ctx.lineTo(rightOx, cssH - 48);
      ctx.stroke();

      const maxExt = Math.max(
        1.5,
        ...phasor.terms.map((t) => Math.max(Math.abs(t.cumRe), Math.abs(t.cumIm)))
      );
      const sc = Math.min(compact ? 46 : 74, (rightW * 0.44) / maxExt);

      let prevRe = 0;
      let prevIm = 0;
      let curRe = 0;
      let curIm = 0;
      phasor.terms.slice(0, visibleTerms).forEach((t) => {
        const x1 = rightOx + prevRe * sc;
        const y1 = rightOy - prevIm * sc;
        const x2 = rightOx + t.cumRe * sc;
        const y2 = rightOy - t.cumIm * sc;
        ctx.strokeStyle = pal.ochre;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(x2, y2, 2.8, 0, Math.PI * 2);
        ctx.fillStyle = pal.ochre;
        ctx.fill();

        prevRe = t.cumRe;
        prevIm = t.cumIm;
        curRe = t.cumRe;
        curIm = t.cumIm;
      });

      // Resultant oxblood vector
      const rx2 = rightOx + curRe * sc;
      const ry2 = rightOy - curIm * sc;
      ctx.strokeStyle = pal.oxblood;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(rightOx, rightOy);
      ctx.lineTo(rx2, ry2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(rx2, ry2, 5, 0, Math.PI * 2);
      ctx.fillStyle = pal.oxblood;
      ctx.fill();

      ctx.font = monoFont(11, "600");
      ctx.fillStyle = pal.oxblood;
      ctx.textAlign = "center";
      ctx.fillText(
        `Resultant |S| = ${Math.hypot(curRe, curIm).toFixed(2)}  (${visibleTerms}/${phasor.terms.length} arrows)`,
        rightL + rightW / 2,
        cssH - 28
      );
    }

    // =========================================================================
    // ACT 4: EXPONENTIAL BRANCH EXPLOSION vs. SINGLE-CHILD GRAM COLLAPSE
    // =========================================================================
    if (act === 3) {
      ctx.font = sansFont(compact ? 12 : 13, "600");
      ctx.fillStyle = pal.inkPrimary;
      ctx.textAlign = "left";
      ctx.fillText(
        compact
          ? progress > 0.86
            ? "1 line replaces tree -> d = 13 ([13]G = Q)"
            : "Naive tree explodes vs. Gram follows 1 child"
          : progress > 0.86
            ? "Collapsed to 1 line: all 8 children recovered -> d = 13 verified ([13]G = Q)"
            : "Naive splitting explodes into 8^k branches; Gram pairing follows only 1 branch",
        padX,
        padY + 12
      );

      const children = LIVE_8CHILD_GRAM.children;
      const maxMag = Math.max(...children.map((c) => c.mag));
      const lvl1T = Math.min(1, progress / 0.35);
      const lvl2T = Math.max(0, Math.min(1, (progress - 0.25) / 0.4));
      const scanT = Math.min(1, progress / 0.32);
      const diveT = Math.max(0, Math.min(1, (progress - 0.3) / 0.38));
      const recT = Math.max(0, Math.min(1, (progress - 0.68) / 0.28));

      if (compact) {
        // Mobile stacked layout: compact naive tree (top) + full-width 8-child Gram collapse (bottom)
        const leftCx = cssW / 2;
        const leftSpan = cssW - padX * 2 - 20;
        const y0 = 56;
        const y1 = 88;
        const y2 = 122;

        ctx.font = monoFont(11, "600");
        ctx.fillStyle = pal.inkFaint;
        ctx.textAlign = "left";
        ctx.fillText("Naive: 1 -> 8 -> 64 (explodes)", padX, 46);

        for (let i = 0; i < 8; i++) {
          const x1 = leftCx - leftSpan / 2 + (i / 7) * leftSpan;
          ctx.strokeStyle = pal.oxblood + "55";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(leftCx, y0);
          ctx.lineTo(leftCx + (x1 - leftCx) * lvl1T, y0 + (y1 - y0) * lvl1T);
          ctx.stroke();
          if (lvl2T > 0) {
            for (let j = 0; j < 4; j++) {
              const x2 = x1 + (j - 1.5) * 9;
              ctx.strokeStyle = pal.oxblood + "33";
              ctx.beginPath();
              ctx.moveTo(x1, y1);
              ctx.lineTo(x1 + (x2 - x1) * lvl2T, y1 + (y2 - y1) * lvl2T);
              ctx.stroke();
            }
          }
        }
        ctx.beginPath();
        ctx.arc(leftCx, y0, 4, 0, Math.PI * 2);
        ctx.fillStyle = pal.inkPrimary;
        ctx.fill();

        // Divider
        ctx.strokeStyle = pal.gridHairline;
        ctx.beginPath();
        ctx.moveTo(padX, 138);
        ctx.lineTo(cssW - padX, 138);
        ctx.stroke();

        // Bottom: Full-width 8-child Gram bars + single recursion line
        ctx.font = monoFont(11, "600");
        ctx.fillStyle = pal.moss;
        ctx.textAlign = "left";
        ctx.fillText("Gram: measure 8, recurse on 1 (011)", padX, 156);

        const rw = cssW - padX * 2;
        const barGap = 5;
        const barW = (rw - barGap * 7) / 8;
        const barBaseY = 224;
        const barMaxH = 54;
        let domCx = padX;
        children.forEach((ch, idx) => {
          const bx = padX + idx * (barW + barGap);
          const h = Math.max(5, (ch.mag / maxMag) * barMaxH * scanT);
          const isDom = ch.isDominant;
          if (isDom) domCx = bx + barW / 2;
          ctx.fillStyle = isDom ? pal.oxblood : recT > 0.2 ? pal.moss : pal.subtlePoint;
          ctx.fillRect(bx, barBaseY - h, barW, h);
          ctx.font = monoFont(11, isDom ? "600" : "400");
          ctx.fillStyle = isDom ? pal.oxblood : pal.inkFaint;
          ctx.textAlign = "center";
          ctx.fillText(ch.bits, bx + barW / 2, barBaseY + 14);
        });

        const levels = [
          { y: barBaseY + 26, lbl: "σ" },
          { y: barBaseY + 54, lbl: "σ/2" },
          { y: barBaseY + 82, lbl: "base (σ≈1)" },
        ];
        if (diveT > 0) {
          const endY = levels[0].y + (levels[2].y - levels[0].y) * diveT;
          ctx.strokeStyle = pal.oxblood;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(domCx, levels[0].y);
          ctx.lineTo(domCx, endY);
          ctx.stroke();
          levels.forEach((lv, i) => {
            if (endY + 2 >= lv.y) {
              ctx.beginPath();
              ctx.arc(domCx, lv.y, i === 2 ? 4.5 : 3.5, 0, Math.PI * 2);
              ctx.fillStyle = i === 2 ? pal.moss : pal.oxblood;
              ctx.fill();
              ctx.font = monoFont(11, i === 2 ? "600" : "400");
              ctx.fillStyle = i === 2 ? pal.moss : pal.inkPrimary;
              ctx.textAlign = "left";
              ctx.fillText(lv.lbl, domCx + 10, lv.y + 4);
            }
          });
        }
        if (recT > 0) {
          ctx.font = monoFont(11, "600");
          ctx.fillStyle = pal.moss;
          ctx.textAlign = "right";
          ctx.fillText("all 8 recovered · [13]G = Q ✓", cssW - padX, cssH - 12);
        }
      } else {
        const splitX = Math.round(cssW * 0.44);
        ctx.strokeStyle = pal.gridHairline;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(splitX, 46);
        ctx.lineTo(splitX, cssH - 22);
        ctx.stroke();

        // LEFT: Naive branching tree (1 -> 8 -> 64 chaos)
        const leftCx = padX + (splitX - padX - 10) / 2;
        const leftSpan = splitX - padX - 24;
        const y0 = 72;
        const y1 = 152;
        const y2 = 248;

        ctx.font = monoFont(11, "600");
        ctx.fillStyle = pal.inkFaint;
        ctx.textAlign = "center";
        ctx.fillText("Naive halving: 8 children / step", leftCx, 54);

        for (let i = 0; i < 8; i++) {
          const x1 = leftCx - leftSpan / 2 + (i / 7) * leftSpan;
          ctx.strokeStyle = pal.oxblood + "55";
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(leftCx, y0);
          ctx.lineTo(leftCx + (x1 - leftCx) * lvl1T, y0 + (y1 - y0) * lvl1T);
          ctx.stroke();

          if (lvl1T > 0.85) {
            ctx.beginPath();
            ctx.arc(x1, y1, 3, 0, Math.PI * 2);
            ctx.fillStyle = pal.oxblood + "88";
            ctx.fill();
          }

          if (lvl2T > 0) {
            for (let j = 0; j < 5; j++) {
              const dx = (j - 2) * (leftSpan / 36);
              const x2 = x1 + dx;
              ctx.strokeStyle = pal.oxblood + "33";
              ctx.lineWidth = 0.85;
              ctx.beginPath();
              ctx.moveTo(x1, y1);
              ctx.lineTo(x1 + (x2 - x1) * lvl2T, y1 + (y2 - y1) * lvl2T);
              ctx.stroke();
            }
          }
        }

        ctx.beginPath();
        ctx.arc(leftCx, y0, 5, 0, Math.PI * 2);
        ctx.fillStyle = pal.inkPrimary;
        ctx.fill();

        ctx.font = monoFont(11);
        ctx.fillStyle = pal.oxblood;
        ctx.textAlign = "center";
        ctx.fillText("1 -> 8 -> 64 -> ... O(N) work", leftCx, cssH - 30);

        // RIGHT: Real 8-child Gram bars -> pick tallest (011) -> 1 clean line down -> moss recovery
        const rx = splitX + 24;
        const rw = cssW - rx - padX;

        ctx.font = monoFont(11, "600");
        ctx.fillStyle = pal.moss;
        ctx.textAlign = "left";
        ctx.fillText("Gram halving: measure 8, recurse on 1 (011)", rx, 54);

        const barGap = 6;
        const barW = (rw - barGap * 7) / 8;
        const barBaseY = 148;
        const barMaxH = 68;

        let domCx = rx;
        children.forEach((ch, idx) => {
          const bx = rx + idx * (barW + barGap);
          const h = Math.max(6, (ch.mag / maxMag) * barMaxH * scanT);
          const isDom = ch.isDominant;
          if (isDom) domCx = bx + barW / 2;

          ctx.fillStyle = isDom
            ? pal.oxblood
            : recT > 0.2
              ? pal.moss
              : pal.subtlePoint;
          ctx.fillRect(bx, barBaseY - h, barW, h);

          ctx.font = monoFont(11, isDom ? "600" : "400");
          ctx.fillStyle = isDom ? pal.oxblood : pal.inkFaint;
          ctx.textAlign = "center";
          ctx.fillText(ch.bits, bx + barW / 2, barBaseY + 14);
        });

        const levels = [
          { y: barBaseY + 42, lbl: "σ" },
          { y: barBaseY + 78, lbl: "σ / 2" },
          { y: barBaseY + 114, lbl: "σ / 4" },
          { y: barBaseY + 150, lbl: "base (σ ≈ 1)" },
        ];
        if (diveT > 0) {
          const endY = levels[0].y + (levels[3].y - levels[0].y) * diveT;
          ctx.strokeStyle = pal.oxblood;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(domCx, barBaseY + 22);
          ctx.lineTo(domCx, endY);
          ctx.stroke();

          levels.forEach((lv, i) => {
            if (endY + 2 >= lv.y) {
              ctx.beginPath();
              ctx.arc(domCx, lv.y, i === 3 ? 5.5 : 4, 0, Math.PI * 2);
              ctx.fillStyle = i === 3 ? pal.moss : pal.oxblood;
              ctx.fill();

              ctx.font = monoFont(11, i === 3 ? "600" : "400");
              ctx.fillStyle = i === 3 ? pal.moss : pal.inkPrimary;
              ctx.textAlign = "left";
              ctx.fillText(lv.lbl, domCx + 12, lv.y + 4);
            }
          });
        }

        if (recT > 0) {
          ctx.save();
          ctx.strokeStyle = pal.moss;
          ctx.lineWidth = 1.4;
          ctx.globalAlpha = recT * 0.85;
          children.forEach((ch, idx) => {
            if (ch.isDominant) return;
            const bx = rx + idx * (barW + barGap) + barW / 2;
            ctx.beginPath();
            ctx.moveTo(domCx, barBaseY + 22);
            ctx.quadraticCurveTo((domCx + bx) / 2, barBaseY + 33, bx, barBaseY + 18);
            ctx.stroke();
          });
          ctx.restore();

          ctx.font = monoFont(11, "600");
          ctx.fillStyle = pal.moss;
          ctx.textAlign = "right";
          ctx.fillText("7 siblings recovered · [13]G = Q ✓", rx + rw, cssH - 20);
        }
      }
    }

    ctx.restore();
  }, [act, progress, playing, freqH, themeRev, canvasWidth]);

  const activeMeta = ACTS[act];

  const handleTogglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (act === 3 && progress >= 0.98) {
      setAct(0);
      setProgress(0);
    } else if (progress >= 0.98) {
      setProgress(0);
    }
    setPlaying(true);
  };

  const handleStep = () => {
    setPlaying(false);
    const next = ((act + 1) % 4) as ActIndex;
    setAct(next);
    setProgress(0.85);
  };

  const handleReset = () => {
    setPlaying(false);
    setAct(0);
    setProgress(0);
  };

  return (
    <section aria-label="Interactive 4-act visual demo" className="space-y-4">
      {/* Top control strip: single-row act tabs + prominent Play demo button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Subexponential visual demo acts"
          className="flex flex-nowrap items-center gap-x-4 sm:gap-x-5 overflow-x-auto max-w-full border-b border-ink/12 text-xs sm:text-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {ACTS.map((item) => (
            <button
              key={item.index}
              role="tab"
              type="button"
              aria-selected={act === item.index}
              onClick={() => {
                setPlaying(false);
                setAct(item.index);
                setProgress(0.85);
              }}
              className={cn(
                "inline-flex items-baseline gap-1.5 pb-2 -mb-px border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0",
                act === item.index
                  ? "border-oxblood text-ink font-medium"
                  : "border-transparent text-ink-secondary hover:text-ink"
              )}
            >
              <span className="font-editorial italic text-oxblood/90">{item.numeral}</span>
              <span>{item.shortTitle}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            variant={playing ? "danger" : "primary"}
            size="sm"
            onClick={handleTogglePlay}
          >
            {playing ? (
              <>
                <Square className="h-3 w-3" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="h-3 w-3 fill-current" />
                <span>Play demo</span>
              </>
            )}
          </Button>
          <Button variant="outline" size="sm" onClick={handleStep}>
            <StepForward className="h-3.5 w-3.5" />
            <span>Next act</span>
          </Button>
          <Button variant="outline" size="sm" onClick={handleReset} aria-label="Reset demo">
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Big, open-paper interactive animation stage */}
      <div ref={wrapRef} className="w-full border-t border-t-ink/24 border-b border-b-ink/12 bg-paper-lift">
        <canvas
          ref={canvasRef}
          aria-label={`Animated visual stage for Act ${act + 1}: ${activeMeta.headline}`}
          className="block w-full h-auto"
        />
      </div>

      {/* Scrub bar + frequency knob on Act 3 */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
        <div className="flex items-center gap-2.5 flex-1 min-w-[200px]">
          <label htmlFor="subexp-demo-scrub" className="font-mono text-[11px] text-ink-muted shrink-0 tabular">
            Act {act + 1}/4
          </label>
          <input
            id="subexp-demo-scrub"
            type="range"
            min={0}
            max={100}
            value={Math.round(progress * 100)}
            onChange={(e) => {
              setPlaying(false);
              setProgress(Number(e.target.value) / 100);
            }}
            className="archival-range flex-1 cursor-pointer accent-oxblood"
          />
        </div>

        {act === 2 && !playing && (
          <div className="flex items-center gap-1.5 font-mono text-[11px]">
            <span className="text-ink-muted">Spin freq h:</span>
            {[1, 2, 5, 7].map((hVal) => (
              <button
                key={hVal}
                type="button"
                onClick={() => setFreqH(hVal)}
                className={cn(
                  "px-2 py-0.5 border cursor-pointer transition-colors",
                  freqH === hVal
                    ? "border-oxblood bg-oxblood/10 text-oxblood font-medium"
                    : "border-ink/18 text-ink-muted hover:text-ink"
                )}
              >
                {hVal}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Calm, plain-English 2-sentence explanation beside the active act */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-1 items-start">
        <div className="md:col-span-8 space-y-1.5">
          <h2 className="font-editorial text-[22px] font-medium tracking-[-0.015em] text-ink leading-tight">
            <span className="italic text-oxblood mr-1.5">{activeMeta.numeral}</span>
            {activeMeta.headline}
          </h2>
          <p className="text-sm leading-relaxed text-ink-body">{activeMeta.plainSummary}</p>
        </div>
        <div className="md:col-span-4 border-l-2 border-oxblood/50 pl-3.5 py-0.5 space-y-1">
          <div className="font-editorial italic text-xs text-ink">What you are seeing</div>
          <p className="text-xs leading-relaxed text-ink-body">{activeMeta.takeaway}</p>
          <div className="font-mono text-[11px] text-ink-muted pt-0.5">
            Toy curve: E/𝔽<Sub>17</Sub>, order N = 19, target Q = (16, 4)
          </div>
        </div>
      </div>
    </section>
  );
}
