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
  buildKiltz3DCubePoints,
  buildKiltzTraceForSecret,
  clipWallPlanesToCube,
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
  orbitYaw?: number;
  orbitPitch?: number;
  secretD?: number;
  focusRow?: number | null;
}

type MathRun = string | { sup: string } | { sub: string };

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface ProjPt {
  x: number;
  y: number;
  depth: number;
  scale: number;
}

function project3D(
  v: Vec3,
  yaw: number,
  pitch: number,
  cx: number,
  cy: number,
  scale: number,
  fov = 4.6
): ProjPt {
  const cyaw = Math.cos(yaw);
  const syaw = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);

  const x1 = v.x * cyaw - v.z * syaw;
  const z1 = v.x * syaw + v.z * cyaw;
  const y2 = v.y * cp - z1 * sp;
  const z2 = v.y * sp + z1 * cp;

  const persp = fov / (fov + z2);
  return {
    x: cx + x1 * scale * persp,
    y: cy - y2 * scale * persp,
    depth: z2,
    scale: persp,
  };
}

function cubeCoordToVec3(z1: number, z2: number, z3: number): Vec3 {
  const half = (KILTZ_TOY_R - 1) / 2;
  return {
    x: (z1 - half) / half,
    y: (z3 - half) / half,
    z: (z2 - half) / half,
  };
}

const UNIT_CUBE_EDGES: readonly (readonly [Vec3, Vec3])[] = [
  [{ x: -1, y: -1, z: -1 }, { x: 1, y: -1, z: -1 }],
  [{ x: -1, y: 1, z: -1 }, { x: 1, y: 1, z: -1 }],
  [{ x: -1, y: -1, z: 1 }, { x: 1, y: -1, z: 1 }],
  [{ x: -1, y: 1, z: 1 }, { x: 1, y: 1, z: 1 }],
  [{ x: -1, y: -1, z: -1 }, { x: -1, y: 1, z: -1 }],
  [{ x: 1, y: -1, z: -1 }, { x: 1, y: 1, z: -1 }],
  [{ x: -1, y: -1, z: 1 }, { x: -1, y: 1, z: 1 }],
  [{ x: 1, y: -1, z: 1 }, { x: 1, y: 1, z: 1 }],
  [{ x: -1, y: -1, z: -1 }, { x: -1, y: -1, z: 1 }],
  [{ x: 1, y: -1, z: -1 }, { x: 1, y: -1, z: 1 }],
  [{ x: -1, y: 1, z: -1 }, { x: -1, y: 1, z: 1 }],
  [{ x: 1, y: 1, z: -1 }, { x: 1, y: 1, z: 1 }],
];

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
 *   Left:  Draggable 3D copperplate 7x7x7 torsion cube (z4 = 2) with true-perspective
 *          z3 = 1 glass cross-section, depth-sorted 2-wall & 3-wall lattice beacons, and
 *          exact clipped parallel sheets when focusing a single wall m1..m4.
 *   Right: Four perpendicular walls M + one-shot 4-of-4 Key Lock across 0..18.
 */
export function renderKiltzStage1Hyperplanes(
  ctx: CanvasRenderingContext2D,
  opts: KiltzStageRenderOptions
): KiltzStageRenderResult {
  const {
    progress,
    cssW,
    cssH,
    pal,
    orbitYaw = 0,
    orbitPitch = 0,
    secretD = TOY_SECRET_D,
    focusRow = null,
  } = opts;
  const trace = buildKiltzTraceForSecret(secretD);
  const cubePts = buildKiltz3DCubePoints(trace.M, KILTZ_TOY_R, KILTZ_SLICE_Z4);
  const colors = rowColors(pal);
  const compact = cssW < 540;

  const atRest = progress <= 0.005;
  const animSingleRow =
    !atRest && focusRow === null && progress < 0.58
      ? Math.min(3, Math.floor((progress / 0.58) * 4))
      : null;
  const activeWallFocus = focusRow !== null ? focusRow : animSingleRow;
  const revealedWalls = atRest
    ? 4
    : Math.max(1, Math.min(4, Math.ceil((progress / 0.58) * 4)));
  const lockReveal = atRest ? 1 : easeInOut(clamp01((progress - 0.56) / 0.3));

  const yaw = 0.62 + orbitYaw + (atRest ? 0 : progress * 0.42);
  const pitch = 0.34 + orbitPitch;

  const secretSlots: Array<{ d: number; x: number; y: number; w: number; h: number }> = [];
  const hyperplaneRows: KiltzHyperplaneHitbox[] = [];

  const draw3DTorsionCube = (cx: number, cy: number, scale: number) => {
    const edges = UNIT_CUBE_EDGES.map(([a, b]) => {
      const pa = project3D(a, yaw, pitch, cx, cy, scale);
      const pb = project3D(b, yaw, pitch, cx, cy, scale);
      return { pa, pb, depth: (pa.depth + pb.depth) / 2 };
    }).sort((e1, e2) => e2.depth - e1.depth);

    for (const e of edges) {
      ctx.strokeStyle = e.depth > 0 ? pal.gridHairline : pal.frameBorder;
      ctx.lineWidth = e.depth > 0 ? 0.8 : 1;
      ctx.beginPath();
      ctx.moveTo(e.pa.x, e.pa.y);
      ctx.lineTo(e.pb.x, e.pb.y);
      ctx.stroke();
    }

    if (activeWallFocus !== null) {
      const wallColor = colors[activeWallFocus];
      const sheets = clipWallPlanesToCube(trace.M[activeWallFocus], KILTZ_TOY_R, KILTZ_SLICE_Z4);
      const projectedSheets = sheets.map((poly) => {
        const pts = poly.map((p) => project3D(cubeCoordToVec3(p.x, p.y, p.z), yaw, pitch, cx, cy, scale));
        const avgD = pts.reduce((s, q) => s + q.depth, 0) / pts.length;
        return { pts, avgD };
      });
      projectedSheets.sort((a, b) => b.avgD - a.avgD);

      for (const sh of projectedSheets) {
        ctx.beginPath();
        for (let i = 0; i < sh.pts.length; i++) {
          if (i === 0) ctx.moveTo(sh.pts[i].x, sh.pts[i].y);
          else ctx.lineTo(sh.pts[i].x, sh.pts[i].y);
        }
        ctx.closePath();
        ctx.fillStyle = withAlpha(wallColor, 0.13);
        ctx.fill();
        ctx.strokeStyle = withAlpha(wallColor, 0.45);
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
    } else {
      const sliceY = (KILTZ_SLICE_Z3 - 3) / 3;
      const corners = [
        project3D({ x: -1, y: sliceY, z: -1 }, yaw, pitch, cx, cy, scale),
        project3D({ x: 1, y: sliceY, z: -1 }, yaw, pitch, cx, cy, scale),
        project3D({ x: 1, y: sliceY, z: 1 }, yaw, pitch, cx, cy, scale),
        project3D({ x: -1, y: sliceY, z: 1 }, yaw, pitch, cx, cy, scale),
      ];
      ctx.beginPath();
      ctx.moveTo(corners[0].x, corners[0].y);
      for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
      ctx.closePath();
      ctx.fillStyle = withAlpha(pal.moss, 0.06);
      ctx.fill();
      ctx.strokeStyle = withAlpha(pal.moss, 0.38);
      ctx.lineWidth = 1;
      ctx.stroke();

      const step = 2 / KILTZ_TOY_R;
      for (const cell of trace.sliceCells) {
        if (cell.hitRows.length === 0) continue;
        const x0 = -1 + cell.z1 * step;
        const z0 = -1 + cell.z2 * step;
        const q = [
          project3D({ x: x0, y: sliceY, z: z0 }, yaw, pitch, cx, cy, scale),
          project3D({ x: x0 + step, y: sliceY, z: z0 }, yaw, pitch, cx, cy, scale),
          project3D({ x: x0 + step, y: sliceY, z: z0 + step }, yaw, pitch, cx, cy, scale),
          project3D({ x: x0, y: sliceY, z: z0 + step }, yaw, pitch, cx, cy, scale),
        ];
        ctx.beginPath();
        ctx.moveTo(q[0].x, q[0].y);
        ctx.lineTo(q[1].x, q[1].y);
        ctx.lineTo(q[2].x, q[2].y);
        ctx.lineTo(q[3].x, q[3].y);
        ctx.closePath();
        ctx.fillStyle = withAlpha(pal.moss, cell.hitRows.length >= 2 ? 0.34 : 0.16);
        ctx.fill();
      }
    }

    const beads: Array<{ pt: ProjPt; hitCount: number; onSlice: boolean }> = [];
    for (const p of cubePts) {
      if (p.hitRows.length === 0) continue;
      if (activeWallFocus !== null) {
        if (!p.hitRows.includes(activeWallFocus)) continue;
        beads.push({
          pt: project3D(cubeCoordToVec3(p.z1, p.z2, p.z3), yaw, pitch, cx, cy, scale),
          hitCount: p.hitRows.length,
          onSlice: p.z3 === KILTZ_SLICE_Z3,
        });
      } else {
        const activeHits = p.hitRows.filter((r) => r < revealedWalls);
        if (activeHits.length === 0) continue;
        beads.push({
          pt: project3D(cubeCoordToVec3(p.z1, p.z2, p.z3), yaw, pitch, cx, cy, scale),
          hitCount: activeHits.length,
          onSlice: p.z3 === KILTZ_SLICE_Z3,
        });
      }
    }
    beads.sort((a, b) => b.pt.depth - a.pt.depth);

    for (const b of beads) {
      const s = b.pt.scale;
      if (activeWallFocus !== null) {
        const wallColor = colors[activeWallFocus];
        const r = (b.hitCount >= 2 ? 3.2 : 2.3) * s;
        ctx.beginPath();
        ctx.arc(b.pt.x, b.pt.y, r, 0, Math.PI * 2);
        ctx.fillStyle = withAlpha(wallColor, b.pt.depth > 0 ? 0.65 : 0.92);
        ctx.fill();
      } else if (b.hitCount >= 3) {
        const r = 3.8 * s;
        ctx.beginPath();
        ctx.arc(b.pt.x, b.pt.y, r + 2.4, 0, Math.PI * 2);
        ctx.strokeStyle = withAlpha(pal.moss, 0.55);
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(b.pt.x, b.pt.y, r, 0, Math.PI * 2);
        ctx.fillStyle = pal.moss;
        ctx.fill();
      } else if (b.hitCount === 2) {
        const r = 2.6 * s;
        ctx.beginPath();
        ctx.arc(b.pt.x, b.pt.y, r, 0, Math.PI * 2);
        ctx.fillStyle = b.onSlice ? pal.moss : withAlpha(pal.ochre, 0.85);
        ctx.fill();
      } else {
        const r = (b.onSlice ? 1.8 : 1.25) * s;
        ctx.beginPath();
        ctx.arc(b.pt.x, b.pt.y, r, 0, Math.PI * 2);
        ctx.fillStyle = withAlpha(pal.moss, b.onSlice ? 0.48 : 0.16);
        ctx.fill();
      }
    }

    const ax1 = project3D({ x: 1.2, y: -1, z: -1 }, yaw, pitch, cx, cy, scale);
    const ax2 = project3D({ x: -1, y: -1, z: 1.22 }, yaw, pitch, cx, cy, scale);
    const ax3 = project3D({ x: -1, y: 1.14, z: -1 }, yaw, pitch, cx, cy, scale);
    ctx.fillStyle = pal.inkFaint;
    drawMathRuns(ctx, ["z", { sub: "1" }], ax1.x, ax1.y, "500 11px Archivo, sans-serif", 11, "center");
    drawMathRuns(ctx, ["z", { sub: "2" }], ax2.x, ax2.y, "500 11px Archivo, sans-serif", 11, "center");
    drawMathRuns(ctx, ["z", { sub: "3" }], ax3.x, ax3.y, "500 11px Archivo, sans-serif", 11, "center");
  };

  if (!compact) {
    const splitX = Math.round(cssW * 0.45);

    ctx.strokeStyle = pal.frameBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(splitX, 18);
    ctx.lineTo(splitX, cssH - 18);
    ctx.stroke();

    ctx.fillStyle = pal.inkPrimary;
    drawMathRuns(
      ctx,
      ["3D slice of 4D space (mod 7, z", { sub: "4" }, " = 2)"],
      18,
      26,
      "600 12px Archivo, sans-serif",
      12
    );
    ctx.fillStyle = pal.inkFaint;
    if (activeWallFocus !== null) {
      drawMathRuns(
        ctx,
        ["Wall m", { sub: String(activeWallFocus + 1) }, " parallel zero sheets (49 zeros) · drag to orbit"],
        18,
        44,
        "400 11px Archivo, sans-serif",
        11
      );
    } else {
      drawMathRuns(
        ctx,
        ["z", { sub: "3" }, " = 1 plane + 2- & 3-wall crossings · drag to orbit"],
        18,
        44,
        "400 11px Archivo, sans-serif",
        11
      );
    }

    const cubeScale = Math.min(82, Math.floor((splitX - 96) * 0.31));
    draw3DTorsionCube(Math.round(splitX / 2), 224, cubeScale);

    ctx.fillStyle = pal.moss;
    if (activeWallFocus !== null) {
      drawMathRuns(
        ctx,
        ["Wall m", { sub: String(activeWallFocus + 1) }, ": 49 of 343 cube points drop to 0"],
        18,
        cssH - 18,
        "600 11px Archivo, sans-serif",
        11
      );
    } else {
      drawMathRuns(
        ctx,
        ["343 cube points · 49 zeros per wall · click m", { sub: "1" }, "..m", { sub: "4" }, " to isolate"],
        18,
        cssH - 18,
        "600 11px Archivo, sans-serif",
        11
      );
    }

    const rx = splitX + 20;
    const rw = cssW - rx - 18;

    ctx.fillStyle = pal.inkPrimary;
    drawMathRuns(
      ctx,
      ["Four perpendicular walls M (norm", { sup: "2" }, " = 19)"],
      rx,
      26,
      "600 12px Archivo, sans-serif",
      12
    );
    ctx.fillStyle = pal.inkFaint;
    ctx.font = "400 11px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(
      `Key d = ${trace.secretD} sets frame M: click any wall to inspect its parallel sheets`,
      rx,
      44
    );

    const rowTop = 58;
    const rowStep = 28;
    for (let i = 0; i < 4; i++) {
      const ry = rowTop + i * rowStep;
      const revealed = i < revealedWalls;
      const isFocused = activeWallFocus === i;
      const dimmed = activeWallFocus !== null && !isFocused;

      hyperplaneRows.push({ row: i, x: rx, y: ry, w: rw, h: 24 });

      if (isFocused) {
        ctx.fillStyle = withAlpha(colors[i], 0.12);
        ctx.fillRect(rx, ry, rw, 24);
        ctx.strokeStyle = withAlpha(colors[i], 0.65);
        ctx.lineWidth = 1;
        ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, 23);
      } else {
        ctx.fillStyle = withAlpha(pal.inkPrimary, revealed ? 0.03 : 0.01);
        ctx.fillRect(rx, ry, rw, 24);
      }

      ctx.save();
      ctx.globalAlpha = !revealed ? 0.28 : dimmed ? 0.42 : 1;

      ctx.fillStyle = colors[i];
      ctx.fillRect(rx + 8, ry + 8, 8, 8);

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
      ctx.fillStyle = isFocused ? colors[i] : pal.inkFaint;
      ctx.fillText(
        revealed ? `${KILTZ_TOY_R * KILTZ_TOY_R} zeros in cube` : "pending",
        rx + rw - 8,
        ry + 16
      );
      ctx.restore();
    }

    const divY = 182;
    ctx.strokeStyle = pal.frameBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rx, divY);
    ctx.lineTo(rx + rw, divY);
    ctx.stroke();

    ctx.fillStyle = pal.inkPrimary;
    drawMathRuns(
      ctx,
      ["One-shot 4-of-4 key lock · F(W, u(X)) ≡ W", { sup: "4" }, " (mod 19)"],
      rx,
      204,
      "600 12px Archivo, sans-serif",
      12
    );
    ctx.fillStyle = pal.inkFaint;
    ctx.font = "400 11px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Each key X tests all 4 colored walls at once · click 0..18 to move d", rx, 222);

    const gap = 3;
    const slotW = Math.floor((rw - gap * (KILTZ_TOY_ELL - 1)) / KILTZ_TOY_ELL);
    const pipH = 8;
    const pipGap = 3;
    const pipBottomY = 282;
    const tileY = 292;
    const tileH = 24;

    for (const cand of trace.candidates) {
      const bx = rx + cand.x * (slotW + gap);
      secretSlots.push({
        d: cand.x,
        x: bx,
        y: pipBottomY - 4 * (pipH + pipGap),
        w: slotW,
        h: 4 * (pipH + pipGap) + tileH + 14,
      });

      for (let r = 0; r < 4; r++) {
        const py = pipBottomY - (r + 1) * pipH - r * pipGap;
        const matched = cand.matchedRows.includes(r);
        const lit = matched && (cand.isMatch ? lockReveal > r * 0.2 : true);
        ctx.fillStyle = lit ? colors[r] : withAlpha(pal.inkPrimary, 0.05);
        ctx.fillRect(bx + 2, py, Math.max(6, slotW - 4), pipH);
        ctx.strokeStyle = lit ? colors[r] : pal.frameBorder;
        ctx.lineWidth = 0.7;
        ctx.strokeRect(bx + 2.5, py + 0.5, Math.max(5, slotW - 5), pipH - 1);
      }

      const solved = cand.isMatch && lockReveal > 0.35;
      ctx.fillStyle = solved ? pal.moss : "transparent";
      ctx.fillRect(bx, tileY, slotW, tileH);
      ctx.strokeStyle = solved ? pal.moss : pal.frameBorder;
      ctx.lineWidth = solved ? 1.5 : 0.8;
      ctx.strokeRect(bx + 0.5, tileY + 0.5, slotW - 1, tileH - 1);

      ctx.font = `${solved ? 700 : 400} 11px 'IBM Plex Mono', monospace`;
      ctx.fillStyle = solved ? pal.paperBg : pal.inkFaint;
      ctx.textAlign = "center";
      ctx.fillText(String(cand.x), bx + slotW / 2, tileY + 16);
    }

    ctx.textAlign = "left";
    ctx.fillStyle = pal.moss;
    ctx.font = "600 12px Archivo, sans-serif";
    ctx.fillText(
      `One-shot match at X = ${trace.uniqueRoot} (4/4 walls) · no 20 Questions`,
      rx,
      cssH - 18
    );
  } else {
    ctx.fillStyle = pal.inkPrimary;
    drawMathRuns(
      ctx,
      ["3D slice of 4D space (z", { sub: "4" }, " = 2) · drag to orbit"],
      12,
      20,
      "600 11px Archivo, sans-serif",
      11
    );

    draw3DTorsionCube(Math.round(cssW / 2), 128, 48);

    ctx.fillStyle = pal.inkFaint;
    if (activeWallFocus !== null) {
      drawMathRuns(
        ctx,
        ["Wall m", { sub: String(activeWallFocus + 1) }, " parallel sheets (49 of 343 cube zeros)"],
        cssW / 2,
        206,
        "400 11px Archivo, sans-serif",
        11,
        "center"
      );
    } else {
      drawMathRuns(
        ctx,
        ["z", { sub: "3" }, " = 1 plane + 2- & 3-wall crossings (49 zeros/wall)"],
        cssW / 2,
        206,
        "400 11px Archivo, sans-serif",
        11,
        "center"
      );
    }

    ctx.strokeStyle = pal.frameBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(12, 218);
    ctx.lineTo(cssW - 12, 218);
    ctx.stroke();

    const chipW = Math.floor((cssW - 24 - 6) / 2);
    for (let i = 0; i < 4; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const cx0 = 12 + col * (chipW + 6);
      const cy0 = 228 + row * 24;
      const isFocused = activeWallFocus === i;
      hyperplaneRows.push({ row: i, x: cx0, y: cy0, w: chipW, h: 20 });

      ctx.fillStyle = isFocused
        ? withAlpha(colors[i], 0.14)
        : withAlpha(pal.inkPrimary, 0.03);
      ctx.fillRect(cx0, cy0, chipW, 20);
      if (isFocused) {
        ctx.strokeStyle = withAlpha(colors[i], 0.65);
        ctx.lineWidth = 1;
        ctx.strokeRect(cx0 + 0.5, cy0 + 0.5, chipW - 1, 19);
      }

      ctx.fillStyle = colors[i];
      ctx.fillRect(cx0 + 6, cy0 + 6, 7, 7);
      ctx.fillStyle = pal.inkPrimary;
      drawMathRuns(
        ctx,
        ["m", { sub: String(i + 1) }, `=${formatVec4(trace.M[i]).replace(/, /g, ",")}`],
        cx0 + 18,
        cy0 + 14,
        "500 11px 'IBM Plex Mono', monospace",
        11
      );
    }

    ctx.fillStyle = pal.inkPrimary;
    ctx.font = "600 11px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("4-of-4 key lock · tap 0..18 to move secret d", 12, 294);

    const tileW = Math.min(44, Math.floor((cssW - 24 - 9 * 3) / 10));
    const tileH = 38;
    const gap = 3;

    for (const cand of trace.candidates) {
      const rIdx = cand.x < 10 ? 0 : 1;
      const cIdx = rIdx === 0 ? cand.x : cand.x - 10;
      const bx = 12 + cIdx * (tileW + gap);
      const by = 304 + rIdx * (tileH + 8);
      secretSlots.push({ d: cand.x, x: bx, y: by, w: tileW, h: tileH });

      const solved = cand.isMatch && lockReveal > 0.35;
      ctx.fillStyle = solved ? pal.moss : withAlpha(pal.inkPrimary, 0.02);
      ctx.fillRect(bx, by, tileW, tileH);
      ctx.strokeStyle = solved ? pal.moss : pal.frameBorder;
      ctx.lineWidth = solved ? 1.5 : 0.8;
      ctx.strokeRect(bx + 0.5, by + 0.5, tileW - 1, tileH - 1);

      ctx.font = `${solved ? 700 : 400} 11px 'IBM Plex Mono', monospace`;
      ctx.fillStyle = solved ? pal.paperBg : pal.inkPrimary;
      ctx.textAlign = "center";
      ctx.fillText(String(cand.x), bx + tileW / 2, by + 17);

      const pipW = Math.max(3, Math.min(7, Math.floor((tileW - 10) / 4)));
      const startPipX = bx + Math.round((tileW - (4 * pipW + 3)) / 2);
      for (let wIdx = 0; wIdx < 4; wIdx++) {
        const matched = cand.matchedRows.includes(wIdx);
        ctx.fillStyle = matched
          ? solved
            ? pal.paperBg
            : colors[wIdx]
          : withAlpha(solved ? pal.paperBg : pal.inkPrimary, 0.16);
        ctx.fillRect(startPipX + wIdx * (pipW + 1), by + tileH - 9, pipW, 4);
      }
    }

    ctx.textAlign = "left";
    ctx.fillStyle = pal.moss;
    ctx.font = "600 11px Archivo, sans-serif";
    ctx.fillText(
      `One-shot match at X = ${trace.uniqueRoot} (4/4 walls) · no 20 Questions`,
      12,
      cssH - 16
    );
  }

  return { secretSlots, hyperplaneRows };
}

/**
 * Part IV (2nd iteration: Kiltz, Dec 16):
 *   Left:  Draggable 3D Nested Copperplate Gimbal (outer u(x)P ring driving
 *          concentric tilted inner v(x)P 8-spoke Gram star with parallel plumb needle).
 *   Right: Tufte 6-vs-2 Exponent Unit Blocks (Y^6 -> Y^2) + Balance Sparkline
 *          (c(u) = kappa/u + u/2 dropping from sqrt(12) ~ 3.46 to 2.00).
 */
export function renderKiltzStage4NestedSums(
  ctx: CanvasRenderingContext2D,
  opts: KiltzStageRenderOptions
): KiltzStageRenderResult {
  const { progress, cssW, cssH, pal, orbitYaw = 0, orbitPitch = 0 } = opts;
  const compact = cssW < 540;
  const atRest = progress <= 0.005;

  const morph = atRest ? 1 : easeInOut(clamp01((progress - 0.18) / 0.52));
  const yaw = 0.48 + orbitYaw + (atRest ? 0 : progress * 0.9);
  const pitch = 0.36 + orbitPitch;
  const activeOuterIdx = atRest ? 0 : Math.floor(progress * 6) % 6;

  const draw3DNestedGimbal = (cx: number, cy: number, scale: number) => {
    const outerTilt = 0.32;
    const innerTilt = 1.05;
    const outerSpin = atRest ? 0.25 : progress * Math.PI * 1.4;
    const innerSpin = atRest ? 0 : progress * Math.PI * 0.9;

    const ringPt = (r: number, theta: number, tiltX: number, tiltZ: number): Vec3 => {
      const x0 = r * Math.cos(theta);
      const y0 = 0;
      const z0 = r * Math.sin(theta);
      const y1 = y0 * Math.cos(tiltX) - z0 * Math.sin(tiltX);
      const z1 = y0 * Math.sin(tiltX) + z0 * Math.cos(tiltX);
      const x2 = x0 * Math.cos(tiltZ) - y1 * Math.sin(tiltZ);
      const y2 = x0 * Math.sin(tiltZ) + y1 * Math.cos(tiltZ);
      return { x: x2, y: y2, z: z1 };
    };

    const drawRing3D = (
      r: number,
      tiltX: number,
      tiltZ: number,
      stroke: string,
      width: number,
      dashed: boolean
    ) => {
      const steps = 64;
      ctx.save();
      if (dashed) ctx.setLineDash([4, 4]);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const th = (i / steps) * Math.PI * 2;
        const p = project3D(ringPt(r, th, tiltX, tiltZ), yaw, pitch, cx, cy, scale);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
      ctx.restore();
    };

    drawRing3D(1.02, outerTilt, 0.14, withAlpha(pal.moss, 0.55), 1.4, true);
    drawRing3D(0.56, innerTilt, -0.22, pal.moss, 1.5, false);

    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const th = (i / 48) * Math.PI * 2;
      const p = project3D(ringPt(0.56, th, innerTilt, -0.22), yaw, pitch, cx, cy, scale);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.fillStyle = withAlpha(pal.moss, 0.08);
    ctx.fill();

    const plumbTop = project3D({ x: 0, y: 0.92, z: 0 }, yaw, pitch, cx, cy, scale);
    const plumbBot = project3D({ x: 0, y: -0.92, z: 0 }, yaw, pitch, cx, cy, scale);
    ctx.save();
    ctx.setLineDash([2.5, 2.5]);
    ctx.strokeStyle = withAlpha(pal.ochre, 0.72);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(plumbTop.x, plumbTop.y);
    ctx.lineTo(plumbBot.x, plumbBot.y);
    ctx.stroke();
    ctx.restore();

    const centerP = project3D({ x: 0, y: 0, z: 0 }, yaw, pitch, cx, cy, scale);
    for (let i = 0; i < 6; i++) {
      const th = outerSpin + (i * Math.PI * 2) / 6;
      const v3 = ringPt(1.02, th, outerTilt, 0.14);
      const p = project3D(v3, yaw, pitch, cx, cy, scale);
      const isAct = i === activeOuterIdx;

      ctx.strokeStyle = isAct ? pal.moss : withAlpha(pal.moss, 0.18);
      ctx.lineWidth = isAct ? 1.8 : 0.9;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(centerP.x, centerP.y);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(p.x, p.y, (isAct ? 5.6 : 3.6) * p.scale, 0, Math.PI * 2);
      ctx.fillStyle = isAct ? pal.moss : pal.paperBg;
      ctx.fill();
      ctx.strokeStyle = pal.moss;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }

    const maxMag = Math.max(...LIVE_8CHILD_GRAM.children.map((c) => c.mag), 1);
    for (const ch of LIVE_8CHILD_GRAM.children) {
      const ang = Math.atan2(ch.im, ch.re) + innerSpin;
      const frac = (ch.mag / maxMag) * 0.5;
      const tip3 = ringPt(frac, ang, innerTilt, -0.22);
      const tip = project3D(tip3, yaw, pitch, cx, cy, scale);
      const isPivot = ch.bits === LIVE_8CHILD_GRAM.dominantBits;

      ctx.strokeStyle = isPivot ? pal.moss : withAlpha(pal.ochre, 0.82);
      ctx.lineWidth = isPivot ? 2.2 : 1.15;
      ctx.beginPath();
      ctx.moveTo(centerP.x, centerP.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(tip.x, tip.y, (isPivot ? 3.2 : 2) * tip.scale, 0, Math.PI * 2);
      ctx.fillStyle = isPivot ? pal.moss : pal.ochre;
      ctx.fill();
    }

    ctx.beginPath();
    ctx.arc(centerP.x, centerP.y, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = pal.inkPrimary;
    ctx.fill();
  };

  const drawWorkDropProof = (bx: number, by: number, bw: number, compactView: boolean) => {
    const unitGap = 4;
    const blockH = compactView ? 22 : 26;
    const unitW = Math.floor((bw - unitGap * 5) / 6);

    ctx.fillStyle = pal.oxblood;
    ctx.font = "600 11px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("1st · Zhang: 6 powers of Y", bx, by);
    ctx.fillStyle = pal.inkFaint;
    ctx.font = "500 11px 'IBM Plex Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText("c = √12 ≈ 3.46", bx + bw, by);

    const y1 = by + 8;
    for (let i = 0; i < 6; i++) {
      const ux = bx + i * (unitW + unitGap);
      const isLift = i < 2;
      ctx.fillStyle = withAlpha(pal.oxblood, isLift ? 0.16 : 0.3);
      ctx.fillRect(ux, y1, unitW, blockH);
      ctx.strokeStyle = pal.oxblood;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(ux + 0.5, y1 + 0.5, unitW - 1, blockH - 1);
      ctx.fillStyle = pal.oxblood;
      ctx.font = "600 11px 'IBM Plex Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillText("Y", ux + unitW / 2, y1 + blockH / 2 + 4);
    }
    ctx.fillStyle = pal.inkFaint;
    ctx.font = "400 11px Archivo, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("curve lift (2)", bx + unitW + unitGap / 2, y1 + blockH + 14);
    ctx.fillText("2g digit levels (4)", bx + 4 * unitW + 3.5 * unitGap, y1 + blockH + 14);

    const yLabel2 = y1 + blockH + (compactView ? 28 : 34);
    ctx.fillStyle = pal.moss;
    ctx.font = "600 11px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("2nd · Kiltz: 2 powers of Y", bx, yLabel2);
    ctx.fillStyle = pal.moss;
    ctx.font = "700 11px 'IBM Plex Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText("c = 2.00 (all curves)", bx + bw, yLabel2);

    const y2 = yLabel2 + 8;
    for (let i = 0; i < 6; i++) {
      const ux = bx + i * (unitW + unitGap);
      const isKept = i < 2;
      if (isKept) {
        ctx.fillStyle = withAlpha(pal.moss, 0.28);
        ctx.fillRect(ux, y2, unitW, blockH);
        ctx.strokeStyle = pal.moss;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(ux + 0.5, y2 + 0.5, unitW - 1, blockH - 1);
        ctx.fillStyle = pal.moss;
        ctx.font = "600 11px 'IBM Plex Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillText("Y", ux + unitW / 2, y2 + blockH / 2 + 4);
      } else {
        const stay = 1 - morph;
        if (stay > 0.04) {
          ctx.fillStyle = withAlpha(pal.oxblood, 0.22 * stay);
          ctx.fillRect(ux, y2, unitW, blockH);
        }
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = withAlpha(pal.moss, 0.45);
        ctx.lineWidth = 1;
        ctx.strokeRect(ux + 0.5, y2 + 0.5, unitW - 1, blockH - 1);
        ctx.restore();
      }
    }
    ctx.fillStyle = pal.moss;
    ctx.font = "400 11px Archivo, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("g levels (2)", bx + unitW + unitGap / 2, y2 + blockH + 14);
    ctx.font = "italic 400 11px Newsreader, Georgia, serif";
    ctx.fillText("4 powers saved (no lift, no denom.)", bx + 4 * unitW + 3.5 * unitGap, y2 + blockH + 14);

    const spTitleY = y2 + blockH + (compactView ? 32 : 38);
    const spTop = spTitleY + 10;
    const spH = compactView ? 54 : 74;
    const spL = bx + 2;
    const spR = bx + bw - 2;
    const spW = spR - spL;
    const uMin = 1.1;
    const uMax = 6.2;
    const cMin = 1.0;
    const cMax = 5.2;

    const mapX = (u: number) => spL + ((u - uMin) / (uMax - uMin)) * spW;
    const mapY = (cVal: number) => spTop + spH - ((Math.min(cMax, cVal) - cMin) / (cMax - cMin)) * spH;

    ctx.strokeStyle = pal.frameBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(spL, spTop + spH);
    ctx.lineTo(spR, spTop + spH);
    ctx.stroke();

    ctx.fillStyle = pal.inkFaint;
    ctx.font = "400 11px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Optimal block trade-off: κ/u + u/2", spL, spTitleY);

    const drawCurve = (kappa: number, color: string, width: number, dashed: boolean) => {
      ctx.save();
      if (dashed) ctx.setLineDash([4, 3]);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      let started = false;
      for (let s = 0; s <= 60; s++) {
        const u = uMin + (s / 60) * (uMax - uMin);
        const val = kappa / u + u / 2;
        if (val > cMax) continue;
        const px = mapX(u);
        const py = mapY(val);
        if (!started) {
          ctx.moveTo(px, py);
          started = true;
        } else {
          ctx.lineTo(px, py);
        }
      }
      ctx.stroke();
      ctx.restore();
    };

    drawCurve(6, withAlpha(pal.oxblood, 0.78), 1.6, true);
    const zMinU = Math.sqrt(12);
    const zMinX = mapX(zMinU);
    const zMinY = mapY(Math.sqrt(12));
    ctx.beginPath();
    ctx.arc(zMinX, zMinY, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = pal.oxblood;
    ctx.fill();
    ctx.font = "600 11px 'IBM Plex Mono', monospace";
    ctx.fillStyle = pal.oxblood;
    ctx.textAlign = "center";
    ctx.fillText("√12 ≈ 3.46", zMinX, zMinY - 9);

    const curKappa = 6 - 4 * morph;
    drawCurve(curKappa, pal.moss, 2.2, false);
    const kMinU = Math.sqrt(2 * curKappa);
    const kMinC = Math.sqrt(2 * curKappa);
    const kMinX = mapX(kMinU);
    const kMinY = mapY(kMinC);
    ctx.beginPath();
    ctx.arc(kMinX, kMinY, 4, 0, Math.PI * 2);
    ctx.fillStyle = pal.moss;
    ctx.fill();
    ctx.font = "700 11px 'IBM Plex Mono', monospace";
    ctx.fillStyle = pal.moss;
    ctx.textAlign = "center";
    ctx.fillText(morph > 0.85 ? "2.00" : kMinC.toFixed(2), kMinX + 4, kMinY + 13);
  };

  if (!compact) {
    const splitX = Math.round(cssW * 0.47);

    ctx.strokeStyle = pal.frameBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(splitX, 18);
    ctx.lineTo(splitX, cssH - 18);
    ctx.stroke();

    ctx.fillStyle = pal.inkPrimary;
    ctx.font = "600 12px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Sum inside a sum (outer u → inner v)", 18, 26);

    ctx.fillStyle = pal.inkFaint;
    drawMathRuns(
      ctx,
      ["Outer ring runs 2", { sup: "O(√log ℓ)" }, " aligned inner Gram stars · drag to orbit"],
      18,
      44,
      "400 11px Archivo, sans-serif",
      11
    );

    const cx = Math.round(splitX / 2);
    draw3DNestedGimbal(cx, 198, Math.min(96, Math.floor((splitX - 70) * 0.34)));

    ctx.fillStyle = pal.moss;
    ctx.font = "600 11px Archivo, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Outer sum u(x)P  ·  Inner star v(x)P", cx, 326);

    ctx.textAlign = "left";
    ctx.fillStyle = pal.moss;
    ctx.font = "600 11px Archivo, sans-serif";
    ctx.fillText("Matching scale keeps arrow cancellation alive across both rings", 18, cssH - 18);

    const rx = splitX + 20;
    const rw = cssW - rx - 18;
    ctx.fillStyle = pal.inkPrimary;
    ctx.font = "600 12px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Why total work drops from √12 to 2", rx, 26);

    ctx.fillStyle = pal.inkFaint;
    ctx.font = "400 11px Archivo, sans-serif";
    ctx.fillText("Powers of block size Y drop 3× (from 6 down to 2)", rx, 44);

    drawWorkDropProof(rx, 74, rw, false);

    ctx.fillStyle = pal.inkPrimary;
    ctx.font = "600 11px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Holds for all elliptic curves (no special CM needed)", rx, cssH - 18);
  } else {
    ctx.fillStyle = pal.inkPrimary;
    ctx.font = "600 11px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Sum inside a sum (outer u → inner v) · drag to orbit", 12, 20);

    draw3DNestedGimbal(Math.round(cssW / 2), 96, 52);

    ctx.fillStyle = pal.inkFaint;
    ctx.font = "400 11px Archivo, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Matching scale keeps cancellation alive across both rings", cssW / 2, 172);

    ctx.strokeStyle = pal.frameBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(12, 184);
    ctx.lineTo(cssW - 12, 184);
    ctx.stroke();

    drawWorkDropProof(12, 202, cssW - 24, true);

    ctx.fillStyle = pal.inkPrimary;
    ctx.font = "600 11px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Holds for all elliptic curves (no special CM needed)", 12, cssH - 16);
  }

  return {};
}
