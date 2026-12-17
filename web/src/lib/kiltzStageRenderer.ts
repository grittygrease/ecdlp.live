/**
 * Pure Canvas 2D animated rendering engine for Eike Kiltz's December 16, 2026
 * 2nd-iteration subexponential ECDLP upgrade (L_ell[1/2, 2], hexagon:2612.03048v1),
 * powering Parts I (4D zero hyperplanes & CRT root) and IV (two nested Gram-halving
 * sums & Y^6 -> Y^2 budget collapse) inside the top Four-part conceptual walkthrough.
 *
 * Strictly honors ecdlp.live's archival monograph palette (Day rag-paper / Night charcoal-folio),
 * locked 11px/12px Archivo + Newsreader + IBM Plex Mono typography, zero raw Unicode math digits,
 * and zero-overlap desktop + 390px mobile responsive geometry.
 */
import {
  buildKiltzTraceForSecret,
  formatVec4,
  KILTZ_SLICE_Z3,
  KILTZ_SLICE_Z4,
  KILTZ_TOY_ELL,
  KILTZ_TOY_R,
} from "@/lib/kiltzTrace";
import type { CanvasThemePalette } from "@/lib/solarTheme";
import { clamp01, easeInOut, type StageRenderResult } from "@/lib/subexpStageRenderer";
import { LIVE_8CHILD_GRAM, TOY_SECRET_D } from "@/lib/subexpTrace";

export type WalkthroughIteration = "zhang" | "kiltz";

export interface KiltzHyperplaneHitbox {
  row: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface KiltzStageRenderResult extends StageRenderResult {
  hyperplaneRows?: KiltzHyperplaneHitbox[];
}

export interface KiltzStageRenderOptions {
  progress: number;
  cssW: number;
  cssH: number;
  pal: CanvasThemePalette;
  secretD?: number;
  focusRow?: number | null;
}

type MathRun = string | { sup: string } | { sub: string };

/**
 * Draws crisp baseline-aligned text with native Canvas superscripts/subscripts
 * (avoiding raw ASCII carets and avoiding system-font Unicode superscript fallbacks).
 */
function drawMathRuns(
  ctx: CanvasRenderingContext2D,
  runs: readonly MathRun[],
  x: number,
  y: number,
  baseFont: string,
  baseSizePx: number,
  align: CanvasTextAlign = "left"
): void {
  const family = baseFont.replace(/^\s*(?:italic\s+)?(?:\d+\s+)?\d+(?:\.\d+)?px\s+/, "");
  const scriptSize = Math.max(8, Math.round(baseSizePx * 0.74));
  const scriptFont = `600 ${scriptSize}px ${family}`;

  let totalW = 0;
  const widths: number[] = [];
  for (const run of runs) {
    if (typeof run === "string") {
      ctx.font = baseFont;
      const w = ctx.measureText(run).width;
      widths.push(w);
      totalW += w;
    } else {
      ctx.font = scriptFont;
      const text = "sup" in run ? run.sup : run.sub;
      const w = ctx.measureText(text).width + 0.5;
      widths.push(w);
      totalW += w;
    }
  }

  let cursorX = align === "center" ? x - totalW / 2 : align === "right" ? x - totalW : x;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = "left";
  for (let i = 0; i < runs.length; i++) {
    const run = runs[i];
    if (typeof run === "string") {
      ctx.font = baseFont;
      ctx.fillText(run, cursorX, y);
    } else if ("sup" in run) {
      ctx.font = scriptFont;
      ctx.fillText(run.sup, cursorX, y - Math.round(baseSizePx * 0.36));
    } else {
      ctx.font = scriptFont;
      ctx.fillText(run.sub, cursorX, y + Math.round(baseSizePx * 0.25));
    }
    cursorX += widths[i];
  }
  ctx.textAlign = prevAlign;
}

function rowColors(pal: CanvasThemePalette): readonly [string, string, string, string] {
  return [pal.moss, pal.ochre, pal.oxblood, pal.inkPrimary];
}

function withAlpha(hex: string, alpha: number): string {
  const clean = hex.trim();
  if (!clean.startsWith("#") || (clean.length !== 7 && clean.length !== 4)) {
    return clean;
  }
  let r = 0;
  let g = 0;
  let b = 0;
  if (clean.length === 7) {
    r = parseInt(clean.slice(1, 3), 16);
    g = parseInt(clean.slice(3, 5), 16);
    b = parseInt(clean.slice(5, 7), 16);
  } else {
    r = parseInt(clean[1] + clean[1], 16);
    g = parseInt(clean[2] + clean[2], 16);
    b = parseInt(clean[3] + clean[3], 16);
  }
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

/**
 * Part I (2nd iteration: Kiltz, Dec 16):
 * Replaces Zhang's 5-round binary search with an isotropic plane V_d = <u(d), v(d)>
 * on E^4, four orthogonal zero hyperplanes m_i . z == 0 (mod 7) on the 7x7 torsion slice,
 * and a unique CRT polynomial root F(W, u(X)) == W^4 (mod 19) at X = d.
 */
export function renderKiltzStage1Hyperplanes(
  ctx: CanvasRenderingContext2D,
  opts: KiltzStageRenderOptions
): KiltzStageRenderResult {
  const { progress, cssW, cssH, pal, secretD = TOY_SECRET_D, focusRow = null } = opts;
  const trace = buildKiltzTraceForSecret(secretD);
  const colors = rowColors(pal);
  const compact = cssW < 540;

  // At rest (progress === 0) show all 4 hyperplanes and CRT root cleanly so the resting frame is immediately readable.
  // During animation (progress > 0.005), reveal m1 -> m2 -> m3 -> m4 sequentially, then lock the CRT root.
  const atRest = progress <= 0.005;
  const revealedRows = atRest
    ? 4
    : Math.max(1, Math.min(4, Math.ceil((progress / 0.68) * 4)));
  const crtReveal = atRest ? 1 : easeInOut(clamp01((progress - 0.62) / 0.28));

  const secretSlots: Array<{ d: number; x: number; y: number; w: number; h: number }> = [];
  const hyperplaneRows: KiltzHyperplaneHitbox[] = [];

  if (!compact) {
    // =========================================================================
    // DESKTOP PANORAMIC LAYOUT (cssW ~ 860, cssH = 384)
    // =========================================================================
    const splitX = Math.round(cssW * 0.45);

    // Subtle vertical divider
    ctx.strokeStyle = pal.frameBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(splitX, 18);
    ctx.lineTo(splitX, cssH - 18);
    ctx.stroke();

    // --- LEFT PANE: 7x7 torsion slice mod 7 ---
    ctx.fillStyle = pal.inkPrimary;
    drawMathRuns(
      ctx,
      ["Isotropic plane on E", { sup: "4" }, " · 7×7 torsion slice"],
      18,
      26,
      "600 12px Archivo, sans-serif",
      12
    );
    ctx.fillStyle = pal.inkFaint;
    drawMathRuns(
      ctx,
      [
        "z = (z",
        { sub: "1" },
        ", z",
        { sub: "2" },
        `, ${KILTZ_SLICE_Z3}, ${KILTZ_SLICE_Z4}) mod ${KILTZ_TOY_R} · shaded: S(zT`,
        { sub: "7" },
        ") = 0",
      ],
      18,
      44,
      "400 11px Archivo, sans-serif",
      11
    );

    const cell = Math.min(34, Math.floor((splitX - 90) / KILTZ_TOY_R));
    const gridW = cell * KILTZ_TOY_R;
    const gridX = Math.round((splitX - gridW) / 2) + 8;
    const gridY = 66;

    // Draw 7x7 torsion cells
    for (const c of trace.sliceCells) {
      const cx = gridX + c.z1 * cell;
      const cy = gridY + (KILTZ_TOY_R - 1 - c.z2) * cell;
      const activeHits = c.hitRows.filter((r) => r < revealedRows);
      const isZero = activeHits.length > 0;
      const isFocused =
        focusRow === null ? isZero : activeHits.includes(focusRow);
      const multi = activeHits.length >= 2;

      ctx.fillStyle = !isZero
        ? "transparent"
        : focusRow !== null
          ? isFocused
            ? withAlpha(colors[focusRow], 0.78)
            : withAlpha(pal.moss, 0.1)
          : withAlpha(pal.moss, multi ? 0.82 : 0.36);

      if (isZero) {
        ctx.fillRect(cx + 0.5, cy + 0.5, cell - 2, cell - 2);
      }

      ctx.strokeStyle = pal.frameBorder;
      ctx.lineWidth = 0.8;
      ctx.strokeRect(cx + 0.5, cy + 0.5, cell - 2, cell - 2);

      if (isFocused) {
        ctx.beginPath();
        ctx.arc(
          cx + (cell - 1) / 2,
          cy + (cell - 1) / 2,
          multi && focusRow === null ? 3.8 : 2.5,
          0,
          Math.PI * 2
        );
        ctx.fillStyle = pal.paperBg;
        ctx.fill();
      }
    }

    // Axis ticks (0, 3, 6)
    ctx.font = "400 11px 'IBM Plex Mono', monospace";
    ctx.fillStyle = pal.inkFaint;
    for (const tk of [0, 3, 6]) {
      ctx.textAlign = "center";
      ctx.fillText(String(tk), gridX + tk * cell + cell / 2, gridY + gridW + 15);
      ctx.textAlign = "right";
      ctx.fillText(String(tk), gridX - 8, gridY + (KILTZ_TOY_R - 1 - tk) * cell + cell / 2 + 4);
    }
    ctx.textAlign = "center";
    drawMathRuns(
      ctx,
      ["z", { sub: "1" }, " mod 7"],
      gridX + gridW / 2,
      gridY + gridW + 31,
      "400 11px Archivo, sans-serif",
      11,
      "center"
    );
    drawMathRuns(
      ctx,
      ["z", { sub: "2" }],
      gridX - 28,
      gridY + gridW / 2 + 4,
      "400 11px Archivo, sans-serif",
      11,
      "center"
    );

    // Bottom left summary line
    ctx.textAlign = "left";
    ctx.fillStyle = pal.moss;
    ctx.font = "600 11px Archivo, sans-serif";
    ctx.fillText(
      `Zeros: ${trace.zeroCellCount}/49 cells (${revealedRows}/4 hyperplanes) · no binary search`,
      18,
      cssH - 18
    );

    // --- RIGHT PANE: Lattice M + CRT Root Ruler ---
    const rx = splitX + 20;
    const rw = cssW - rx - 18;

    ctx.fillStyle = pal.inkPrimary;
    drawMathRuns(
      ctx,
      ["Orthogonal lattice M (MM", { sup: "T" }, " = 19 I", { sub: "4" }, ")"],
      rx,
      26,
      "600 12px Archivo, sans-serif",
      12
    );

    // Live isotropic plane generators u(d), v(d)
    ctx.fillStyle = pal.inkFaint;
    ctx.font = "400 11px 'IBM Plex Mono', monospace";
    ctx.textAlign = "left";
    ctx.fillText(
      `u(${trace.secretD}) = ${formatVec4(trace.u)}   v(${trace.secretD}) = ${formatVec4(trace.v)}`,
      rx,
      45
    );

    // Four clickable hyperplane rows m_1 .. m_4
    const rowTop = 60;
    const rowStep = 28;
    for (let i = 0; i < 4; i++) {
      const ry = rowTop + i * rowStep;
      const revealed = i < revealedRows;
      const active = focusRow === null || focusRow === i;
      const focused = focusRow === i;

      hyperplaneRows.push({ row: i, x: rx, y: ry, w: rw, h: 24 });

      if (focused) {
        ctx.fillStyle = withAlpha(colors[i], 0.12);
        ctx.fillRect(rx, ry, rw, 24);
        ctx.strokeStyle = withAlpha(colors[i], 0.6);
        ctx.lineWidth = 1;
        ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, 23);
      } else {
        ctx.fillStyle = withAlpha(pal.inkPrimary, revealed ? 0.03 : 0.01);
        ctx.fillRect(rx, ry, rw, 24);
      }

      ctx.save();
      ctx.globalAlpha = !revealed ? 0.3 : active ? 1 : 0.42;

      ctx.beginPath();
      ctx.arc(rx + 12, ry + 12, 4, 0, Math.PI * 2);
      ctx.fillStyle = colors[i];
      ctx.fill();

      ctx.fillStyle = pal.inkPrimary;
      drawMathRuns(
        ctx,
        ["m", { sub: String(i + 1) }, ` = ${formatVec4(trace.M[i])}`],
        rx + 24,
        ry + 16,
        "500 11px 'IBM Plex Mono', monospace",
        11
      );

      ctx.textAlign = "right";
      ctx.font = "400 11px Archivo, sans-serif";
      ctx.fillStyle = focused ? colors[i] : pal.inkFaint;
      ctx.fillText(
        revealed ? `${trace.rowCellCounts[i]}/49 slice zeros` : "pending",
        rx + rw - 8,
        ry + 16
      );
      ctx.restore();
    }

    // Horizontal divider before CRT test
    const divY = 186;
    ctx.strokeStyle = pal.frameBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rx, divY);
    ctx.lineTo(rx + rw, divY);
    ctx.stroke();

    // CRT Root Test section
    ctx.fillStyle = pal.inkPrimary;
    drawMathRuns(
      ctx,
      ["CRT polynomial test · F(W, u(X)) ≡ W", { sup: "4" }, " (mod 19)"],
      rx,
      208,
      "600 12px Archivo, sans-serif",
      12
    );
    ctx.fillStyle = pal.inkFaint;
    ctx.font = "400 11px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Bars count orthogonal rows m per candidate X · click 0..18 to move d", rx, 226);

    const gap = 3;
    const slotW = Math.floor((rw - gap * (KILTZ_TOY_ELL - 1)) / KILTZ_TOY_ELL);
    const barMaxH = 40;
    const barBaseY = 286;
    const tileY = 292;
    const tileH = 24;

    for (const cand of trace.candidates) {
      const bx = rx + cand.x * (slotW + gap);
      secretSlots.push({ d: cand.x, x: bx, y: barBaseY - barMaxH, w: slotW, h: barMaxH + tileH + 8 });

      const effFactors = cand.isMatch
        ? Math.round(cand.zeroFactors * Math.max(0.25, crtReveal))
        : cand.zeroFactors;
      const bh = Math.max(3, (effFactors / 4) * barMaxH);

      // Bar above tile
      ctx.fillStyle = cand.isMatch
        ? withAlpha(pal.moss, 0.25 + 0.7 * crtReveal)
        : withAlpha(pal.inkPrimary, cand.zeroFactors > 0 ? 0.18 : 0.06);
      ctx.fillRect(bx + 2, barBaseY - bh, Math.max(4, slotW - 4), bh);

      // Candidate number tile
      const lit = cand.isMatch && crtReveal > 0.25;
      ctx.fillStyle = lit ? pal.moss : "transparent";
      ctx.fillRect(bx, tileY, slotW, tileH);
      ctx.strokeStyle = lit ? pal.moss : pal.frameBorder;
      ctx.lineWidth = lit ? 1.4 : 0.8;
      ctx.strokeRect(bx + 0.5, tileY + 0.5, slotW - 1, tileH - 1);

      ctx.font = `${lit ? 700 : 400} 11px 'IBM Plex Mono', monospace`;
      ctx.fillStyle = lit ? pal.paperBg : pal.inkFaint;
      ctx.textAlign = "center";
      ctx.fillText(String(cand.x), bx + slotW / 2, tileY + 16);
    }

    // Verdict punchline
    ctx.textAlign = "left";
    ctx.fillStyle = pal.moss;
    drawMathRuns(
      ctx,
      [
        `Unique root X = ${trace.uniqueRoot} (4/4 rows) · drops spike Ω & cuts Y`,
        { sup: "6" },
        " → Y",
        { sup: "2" },
      ],
      rx,
      cssH - 18,
      "600 12px Archivo, sans-serif",
      12
    );
  } else {
    // =========================================================================
    // MOBILE COMPACT LAYOUT (cssW ~ 340, cssH = 440)
    // =========================================================================
    ctx.fillStyle = pal.inkPrimary;
    drawMathRuns(
      ctx,
      ["E", { sup: "4" }, " torsion slice mod 7 · 4 zero hyperplanes"],
      12,
      22,
      "600 11px Archivo, sans-serif",
      11
    );

    const cell = 20;
    const gridW = cell * KILTZ_TOY_R; // 140
    const gridX = 24;
    const gridY = 34;

    for (const c of trace.sliceCells) {
      const cx = gridX + c.z1 * cell;
      const cy = gridY + (KILTZ_TOY_R - 1 - c.z2) * cell;
      const activeHits = c.hitRows.filter((r) => r < revealedRows);
      const isZero = activeHits.length > 0;
      const isFocused = focusRow === null ? isZero : activeHits.includes(focusRow);
      const multi = activeHits.length >= 2;

      if (isZero) {
        ctx.fillStyle =
          focusRow !== null
            ? isFocused
              ? withAlpha(colors[focusRow], 0.78)
              : withAlpha(pal.moss, 0.1)
            : withAlpha(pal.moss, multi ? 0.82 : 0.36);
        ctx.fillRect(cx + 0.5, cy + 0.5, cell - 1.5, cell - 1.5);
      }
      ctx.strokeStyle = pal.frameBorder;
      ctx.lineWidth = 0.7;
      ctx.strokeRect(cx + 0.5, cy + 0.5, cell - 1.5, cell - 1.5);

      if (isFocused) {
        ctx.beginPath();
        ctx.arc(cx + cell / 2, cy + cell / 2, multi && focusRow === null ? 2.6 : 1.8, 0, Math.PI * 2);
        ctx.fillStyle = pal.paperBg;
        ctx.fill();
      }
    }

    ctx.font = "400 11px 'IBM Plex Mono', monospace";
    ctx.fillStyle = pal.inkFaint;
    for (const tk of [0, 3, 6]) {
      ctx.textAlign = "center";
      ctx.fillText(String(tk), gridX + tk * cell + cell / 2, gridY + gridW + 13);
      ctx.textAlign = "right";
      ctx.fillText(String(tk), gridX - 5, gridY + (KILTZ_TOY_R - 1 - tk) * cell + 14);
    }

    // Right side of top band: Lattice M rows
    const mx = gridX + gridW + 14;
    const mw = cssW - mx - 10;
    ctx.fillStyle = pal.inkPrimary;
    drawMathRuns(
      ctx,
      ["M (MM", { sup: "T" }, " = 19 I", { sub: "4" }, ")"],
      mx,
      46,
      "600 11px Archivo, sans-serif",
      11
    );

    for (let i = 0; i < 4; i++) {
      const ry = 56 + i * 27;
      const revealed = i < revealedRows;
      const active = focusRow === null || focusRow === i;
      hyperplaneRows.push({ row: i, x: mx, y: ry, w: mw, h: 24 });

      ctx.save();
      ctx.globalAlpha = !revealed ? 0.3 : active ? 1 : 0.4;
      if (focusRow === i) {
        ctx.fillStyle = withAlpha(colors[i], 0.14);
        ctx.fillRect(mx - 2, ry, mw + 2, 22);
      }
      ctx.beginPath();
      ctx.arc(mx + 4, ry + 11, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = colors[i];
      ctx.fill();

      ctx.fillStyle = pal.inkPrimary;
      drawMathRuns(
        ctx,
        ["m", { sub: String(i + 1) }, `=${formatVec4(trace.M[i]).replace(/, /g, ",")}`],
        mx + 12,
        ry + 15,
        "500 11px 'IBM Plex Mono', monospace",
        11
      );
      ctx.restore();
    }

    ctx.fillStyle = pal.inkFaint;
    ctx.font = "400 11px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`Zeros: ${trace.zeroCellCount}/49 (${revealedRows}/4 lines)`, mx, 184);

    // Compact generator strip
    ctx.fillStyle = pal.inkFaint;
    ctx.font = "400 11px 'IBM Plex Mono', monospace";
    ctx.fillText(
      `u(${trace.secretD})=${formatVec4(trace.u).replace(/, /g, ",")}  v=${formatVec4(trace.v).replace(/, /g, ",")}`,
      12,
      210
    );

    // Divider
    ctx.strokeStyle = pal.frameBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(12, 224);
    ctx.lineTo(cssW - 12, 224);
    ctx.stroke();

    // Bottom band: 2-row touch-friendly 19-candidate CRT ruler
    ctx.fillStyle = pal.inkPrimary;
    drawMathRuns(
      ctx,
      ["CRT root F(W, u(X)) ≡ W", { sup: "4" }, " mod 19 (tap 0..18)"],
      12,
      244,
      "600 11px Archivo, sans-serif",
      11
    );

    const tileW = Math.min(29, Math.floor((cssW - 24 - 9 * 3) / 10));
    const tileH = 32;
    const gap = 3;

    for (const cand of trace.candidates) {
      const row = cand.x < 10 ? 0 : 1;
      const col = row === 0 ? cand.x : cand.x - 10;
      const bx = 12 + col * (tileW + gap);
      const by = 260 + row * (tileH + 14);
      secretSlots.push({ d: cand.x, x: bx, y: by, w: tileW, h: tileH });

      const lit = cand.isMatch && crtReveal > 0.25;
      ctx.fillStyle = lit ? pal.moss : withAlpha(pal.inkPrimary, cand.zeroFactors > 0 ? 0.05 : 0.01);
      ctx.fillRect(bx, by, tileW, tileH);
      ctx.strokeStyle = lit ? pal.moss : pal.frameBorder;
      ctx.lineWidth = lit ? 1.5 : 0.8;
      ctx.strokeRect(bx + 0.5, by + 0.5, tileW - 1, tileH - 1);

      ctx.font = `${lit ? 700 : 400} 11px 'IBM Plex Mono', monospace`;
      ctx.fillStyle = lit ? pal.paperBg : pal.inkPrimary;
      ctx.textAlign = "center";
      ctx.fillText(String(cand.x), bx + tileW / 2, by + 16);

      // Tiny orthogonal factor progress bar along tile floor
      const ratio = cand.zeroFactors / 4;
      if (ratio > 0) {
        ctx.fillStyle = lit ? withAlpha(pal.paperBg, 0.85) : withAlpha(pal.moss, 0.55);
        ctx.fillRect(bx + 3, by + tileH - 6, Math.round((tileW - 6) * ratio), 3);
      }
    }

    // Bottom verdict
    ctx.textAlign = "left";
    ctx.fillStyle = pal.moss;
    drawMathRuns(
      ctx,
      [`Unique root X = ${trace.uniqueRoot} (4/4 rows) · no binary search`],
      12,
      cssH - 22,
      "600 11px Archivo, sans-serif",
      11
    );
  }

  return { secretSlots, hyperplaneRows };
}

/**
 * Part IV (2nd iteration: Kiltz, Dec 16):
 * Contrasts Zhang's single Y^6 * n^(d/2) sum against Kiltz's two nested complete sums
 * along u(x)P and v(x)P, animating the budget collapse from Y^6 -> Y^2 and c = sqrt(12) -> 2.
 */
export function renderKiltzStage4NestedSums(
  ctx: CanvasRenderingContext2D,
  opts: KiltzStageRenderOptions
): KiltzStageRenderResult {
  const { progress, cssW, cssH, pal } = opts;
  const compact = cssW < 540;
  const atRest = progress <= 0.005;

  // At rest (progress === 0) show the completed contrast cleanly; when animating, sweep outer ring and shrink bars live.
  const morph = atRest ? 1 : easeInOut(clamp01((progress - 0.22) / 0.52));
  const outerPhase = atRest ? 0.65 : progress;
  const activeOuterIdx = Math.floor(outerPhase * 6) % 6;

  // Helper drawing the nested u(x)P outer ring + inner v(x)P Gram-halving star
  const drawNestedDiagram = (cx: number, cy: number, outerR: number, innerR: number) => {
    // Outer ring (u(x)P complete sum)
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = withAlpha(pal.moss, 0.55);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 6 outer u(x)P call nodes feeding inner v(x)P Gram stars
    for (let i = 0; i < 6; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / 6;
      const nx = cx + Math.cos(ang) * outerR;
      const ny = cy + Math.sin(ang) * outerR;
      const isActive = i === activeOuterIdx;

      // Chord into inner v(x)P Gram ring
      ctx.strokeStyle = isActive ? pal.moss : withAlpha(pal.moss, 0.22);
      ctx.lineWidth = isActive ? 1.8 : 1;
      ctx.beginPath();
      ctx.moveTo(nx, ny);
      ctx.lineTo(cx + Math.cos(ang) * innerR, cy + Math.sin(ang) * innerR);
      ctx.stroke();

      // Node dot
      ctx.beginPath();
      ctx.arc(nx, ny, isActive ? 6 : 4, 0, Math.PI * 2);
      ctx.fillStyle = isActive ? pal.moss : pal.paperBg;
      ctx.fill();
      ctx.strokeStyle = pal.moss;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // Inner v(x)P Gram-collapsed ring
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.fillStyle = withAlpha(pal.moss, 0.08);
    ctx.fill();
    ctx.strokeStyle = pal.moss;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // 8-child Gram star inside inner ring (reusing LIVE_8CHILD_GRAM angles)
    const maxMag = Math.max(...LIVE_8CHILD_GRAM.children.map((c) => c.mag), 1);
    const spin = atRest ? 0 : (progress - 0.1) * 1.4;
    for (let i = 0; i < LIVE_8CHILD_GRAM.children.length; i++) {
      const ch = LIVE_8CHILD_GRAM.children[i];
      const ang = Math.atan2(ch.im, ch.re) + spin;
      const len = (ch.mag / maxMag) * (innerR - 8);
      const isPivot = ch.bits === LIVE_8CHILD_GRAM.dominantBits;
      ctx.strokeStyle = isPivot ? pal.moss : withAlpha(pal.ochre, 0.78);
      ctx.lineWidth = isPivot ? 2.2 : 1.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len, isPivot ? 3.2 : 2, 0, Math.PI * 2);
      ctx.fillStyle = isPivot ? pal.moss : pal.ochre;
      ctx.fill();
    }

    // Center hub
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fillStyle = pal.inkPrimary;
    ctx.fill();
    ctx.restore();
  };

  // Helper drawing the Zhang Y^6 vs animated Kiltz Y^2 proportional budget bars
  const drawBudgetBars = (bx: number, by: number, bw: number, compactBars: boolean) => {
    const gap = 4;
    const barH = compactBars ? 24 : 28;
    const usable = bw - gap * 2;
    const zInterpW = Math.round(usable * 0.25);
    const zFreqW = Math.round(usable * 0.5);
    const rowW = usable - zInterpW - zFreqW;

    // Row 1: Zhang baseline
    ctx.fillStyle = pal.oxblood;
    drawMathRuns(
      ctx,
      ["1st · Zhang: Y", { sup: "6" }, " · n", { sup: "d/2" }],
      bx,
      by,
      "600 11px Archivo, sans-serif",
      11
    );
    ctx.fillStyle = pal.inkFaint;
    ctx.font = "500 11px 'IBM Plex Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText("c = √12 ≈ 3.464", bx + bw, by);

    const y1 = by + 8;
    // Zhang interp
    ctx.fillStyle = withAlpha(pal.oxblood, 0.16);
    ctx.fillRect(bx, y1, zInterpW, barH);
    ctx.strokeStyle = pal.oxblood;
    ctx.lineWidth = 1.1;
    ctx.strokeRect(bx + 0.5, y1 + 0.5, zInterpW - 1, barH - 1);
    ctx.fillStyle = pal.oxblood;
    drawMathRuns(
      ctx,
      ["Y", { sup: "2" }, compactBars ? "" : " interp"],
      bx + zInterpW / 2,
      y1 + barH / 2 + 4,
      "600 11px 'IBM Plex Mono', monospace",
      11,
      "center"
    );

    // Zhang freq
    const zfX = bx + zInterpW + gap;
    ctx.fillStyle = withAlpha(pal.oxblood, 0.28);
    ctx.fillRect(zfX, y1, zFreqW, barH);
    ctx.strokeStyle = pal.oxblood;
    ctx.strokeRect(zfX + 0.5, y1 + 0.5, zFreqW - 1, barH - 1);
    ctx.fillStyle = pal.oxblood;
    drawMathRuns(
      ctx,
      ["Y", { sup: "4" }, compactBars ? " (2g)" : " freq (2g lvl)"],
      zfX + zFreqW / 2,
      y1 + barH / 2 + 4,
      "600 11px 'IBM Plex Mono', monospace",
      11,
      "center"
    );

    // Zhang rows
    const zrX = zfX + zFreqW + gap;
    ctx.fillStyle = withAlpha(pal.inkPrimary, 0.08);
    ctx.fillRect(zrX, y1, rowW, barH);
    ctx.strokeStyle = pal.inkFaint;
    ctx.strokeRect(zrX + 0.5, y1 + 0.5, rowW - 1, barH - 1);
    ctx.fillStyle = pal.inkPrimary;
    drawMathRuns(
      ctx,
      ["n", { sup: "d/2" }],
      zrX + rowW / 2,
      y1 + barH / 2 + 4,
      "600 11px 'IBM Plex Mono', monospace",
      11,
      "center"
    );

    // Row 2: Kiltz animated collapse
    const labelY2 = y1 + barH + (compactBars ? 24 : 34);
    ctx.fillStyle = pal.moss;
    drawMathRuns(
      ctx,
      ["2nd · Kiltz: Y", { sup: "2" }, " · n", { sup: "d/2" }],
      bx,
      labelY2,
      "600 11px Archivo, sans-serif",
      11
    );
    ctx.fillStyle = pal.moss;
    ctx.font = "700 11px 'IBM Plex Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText("c = 2.000 (all curves)", bx + bw, labelY2);

    const y2 = labelY2 + 8;
    const kInterpTarget = Math.max(26, Math.round(usable * 0.09));
    const kFreqTarget = Math.round(usable * 0.26);
    const kInterpW = Math.round(zInterpW + (kInterpTarget - zInterpW) * morph);
    const kFreqW = Math.round(zFreqW + (kFreqTarget - zFreqW) * morph);
    const savedX = bx + kInterpW + gap + kFreqW + gap;
    const savedW = Math.max(0, zrX - gap - savedX);

    // Kiltz 1 trace sliver
    ctx.fillStyle = withAlpha(pal.moss, 0.16);
    ctx.fillRect(bx, y2, kInterpW, barH);
    ctx.strokeStyle = pal.moss;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(bx + 0.5, y2 + 0.5, kInterpW - 1, barH - 1);
    ctx.fillStyle = pal.moss;
    if (morph > 0.5) {
      ctx.font = "700 11px 'IBM Plex Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillText("1", bx + kInterpW / 2, y2 + barH / 2 + 4);
    } else {
      drawMathRuns(
        ctx,
        ["Y", { sup: "2" }, "→1"],
        bx + kInterpW / 2,
        y2 + barH / 2 + 4,
        "700 11px 'IBM Plex Mono', monospace",
        11,
        "center"
      );
    }

    // Kiltz Y^2 freq
    const kfX = bx + kInterpW + gap;
    ctx.fillStyle = withAlpha(pal.moss, 0.28);
    ctx.fillRect(kfX, y2, kFreqW, barH);
    ctx.strokeStyle = pal.moss;
    ctx.strokeRect(kfX + 0.5, y2 + 0.5, kFreqW - 1, barH - 1);
    ctx.fillStyle = pal.moss;
    drawMathRuns(
      ctx,
      ["Y", { sup: "2" }, compactBars ? " (g)" : " (g lvl)"],
      kfX + kFreqW / 2,
      y2 + barH / 2 + 4,
      "600 11px 'IBM Plex Mono', monospace",
      11,
      "center"
    );

    // Dashed eliminated Y^4 gap
    if (savedW > 40) {
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = withAlpha(pal.moss, 0.55);
      ctx.lineWidth = 1;
      ctx.strokeRect(savedX + 0.5, y2 + 0.5, savedW - 1, barH - 1);
      ctx.setLineDash([]);
      ctx.fillStyle = pal.moss;
      drawMathRuns(
        ctx,
        ["Y", { sup: "4" }, compactBars ? " cut" : " eliminated"],
        savedX + savedW / 2,
        y2 + barH / 2 + 4,
        "italic 400 11px Newsreader, Georgia, serif",
        11,
        "center"
      );
      ctx.restore();
    }

    // Shared n^(d/2) block
    ctx.fillStyle = withAlpha(pal.inkPrimary, 0.08);
    ctx.fillRect(zrX, y2, rowW, barH);
    ctx.strokeStyle = pal.inkFaint;
    ctx.strokeRect(zrX + 0.5, y2 + 0.5, rowW - 1, barH - 1);
    ctx.fillStyle = pal.inkPrimary;
    drawMathRuns(
      ctx,
      ["n", { sup: "d/2" }],
      zrX + rowW / 2,
      y2 + barH / 2 + 4,
      "600 11px 'IBM Plex Mono', monospace",
      11,
      "center"
    );

    if (!compactBars) {
      ctx.fillStyle = pal.inkFaint;
      ctx.font = "400 11px Archivo, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("trace", bx + kInterpW / 2, y2 + barH + 15);
      ctx.fillText("no denom.", kfX + kFreqW / 2, y2 + barH + 15);
      if (savedW > 60) {
        ctx.fillStyle = pal.moss;
        ctx.fillText("u(x)P → v(x)P nested", savedX + savedW / 2, y2 + barH + 15);
      }
      ctx.fillStyle = pal.inkFaint;
      ctx.fillText("d blocks", zrX + rowW / 2, y2 + barH + 15);
    }

    return y2 + barH + (compactBars ? 18 : 30);
  };

  if (!compact) {
    // =========================================================================
    // DESKTOP PANORAMIC LAYOUT (cssW ~ 860, cssH = 384)
    // =========================================================================
    const splitX = Math.round(cssW * 0.48);

    ctx.strokeStyle = pal.frameBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(splitX, 18);
    ctx.lineTo(splitX, cssH - 18);
    ctx.stroke();

    // Left pane: Two nested sums
    ctx.fillStyle = pal.inkPrimary;
    ctx.font = "600 12px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Two nested Gram-halving sums", 18, 26);

    ctx.fillStyle = pal.inkFaint;
    drawMathRuns(
      ctx,
      ["Outer u(x)P sum invokes 2", { sup: "O(√log ℓ)" }, " inner v(x)P Gram stars"],
      18,
      44,
      "400 11px Archivo, sans-serif",
      11
    );

    const cx = Math.round(splitX / 2);
    const cy = 196;
    drawNestedDiagram(cx, cy, 98, 48);

    ctx.fillStyle = pal.moss;
    ctx.font = "600 11px Archivo, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Outer sum: u(x)P (g levels)", cx, 82);
    ctx.fillStyle = pal.inkFaint;
    ctx.font = "400 11px Archivo, sans-serif";
    ctx.fillText("Inner Gram ring: v(x)P (8-child star)", cx, 316);

    ctx.textAlign = "left";
    ctx.fillStyle = pal.moss;
    ctx.font = "600 11px Archivo, sans-serif";
    ctx.fillText(
      "Compatible normalization keeps phase cancellation alive across both sums",
      18,
      cssH - 18
    );

    // Right pane: Budget collapse
    const rx = splitX + 20;
    const rw = cssW - rx - 18;
    ctx.fillStyle = pal.inkPrimary;
    ctx.font = "600 12px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Why the constant drops from √12 to 2", rx, 26);

    ctx.fillStyle = pal.inkFaint;
    drawMathRuns(
      ctx,
      ["Three upgrades shrink the Y exponent from 6 to 2 (omitting 2", { sup: "O(√n)" }, ")"],
      rx,
      44,
      "400 11px Archivo, sans-serif",
      11
    );

    const afterBarsY = drawBudgetBars(rx, 76, rw, false);

    // Balance equation block
    ctx.strokeStyle = pal.frameBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rx, afterBarsY + 6);
    ctx.lineTo(rx + rw, afterBarsY + 6);
    ctx.stroke();

    ctx.fillStyle = pal.inkFaint;
    drawMathRuns(
      ctx,
      ["Zhang:  6n/d + (d/2) log", { sub: "2" }, " n   →  √(2·6) = √12 ≈ 3.464"],
      rx,
      afterBarsY + 30,
      "400 11px 'IBM Plex Mono', monospace",
      11
    );
    ctx.fillStyle = pal.moss;
    drawMathRuns(
      ctx,
      ["Kiltz:  2n/d + (d/2) log", { sub: "2" }, " n   →  √(2·2) = 2.000"],
      rx,
      afterBarsY + 54,
      "600 11px 'IBM Plex Mono', monospace",
      11
    );

    ctx.fillStyle = pal.inkPrimary;
    drawMathRuns(
      ctx,
      ["Subgroup-order bound L", { sub: "ℓ" }, "[1/2, 2] on all E / 𝔽", { sub: "q" }, " (no CM needed)"],
      rx,
      cssH - 18,
      "600 11px Archivo, sans-serif",
      11
    );
  } else {
    // =========================================================================
    // MOBILE COMPACT LAYOUT (cssW ~ 340, cssH = 440)
    // =========================================================================
    ctx.fillStyle = pal.inkPrimary;
    ctx.font = "600 11px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Two nested Gram sums (u(x)P → v(x)P)", 12, 22);

    drawNestedDiagram(Math.round(cssW / 2), 108, 60, 30);

    ctx.fillStyle = pal.inkFaint;
    ctx.textAlign = "center";
    drawMathRuns(
      ctx,
      ["Outer u(x)P invokes 2", { sup: "O(√log ℓ)" }, " inner v(x)P Gram stars"],
      cssW / 2,
      188,
      "400 11px Archivo, sans-serif",
      11,
      "center"
    );

    ctx.strokeStyle = pal.frameBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(12, 202);
    ctx.lineTo(cssW - 12, 202);
    ctx.stroke();

    const afterBarsY = drawBudgetBars(12, 224, cssW - 24, true);

    ctx.fillStyle = pal.inkFaint;
    drawMathRuns(
      ctx,
      ["Zhang: 6n/d + (d/2) log", { sub: "2" }, " n → √12 ≈ 3.464"],
      12,
      afterBarsY + 18,
      "400 11px 'IBM Plex Mono', monospace",
      11
    );
    ctx.fillStyle = pal.moss;
    drawMathRuns(
      ctx,
      ["Kiltz: 2n/d + (d/2) log", { sub: "2" }, " n → 2.000"],
      12,
      afterBarsY + 38,
      "600 11px 'IBM Plex Mono', monospace",
      11
    );
    ctx.fillStyle = pal.inkPrimary;
    drawMathRuns(
      ctx,
      ["Subgroup-order L", { sub: "ℓ" }, "[1/2, 2] on all E / 𝔽", { sub: "q" }, " (no CM)"],
      12,
      cssH - 18,
      "600 11px Archivo, sans-serif",
      11
    );
  }

  return {};
}
