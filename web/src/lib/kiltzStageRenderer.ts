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
  computeKiltzCubeIntersection,
  formatVec4,
  KILTZ_SLICE_Z4,
  KILTZ_TOY_ELL,
  KILTZ_TOY_R,
} from "@/lib/kiltzTrace";
import type { CanvasThemePalette } from "@/lib/solarTheme";
import { clamp01, easeInOut, type StageRenderResult } from "@/lib/subexpStageRenderer";
import { TOY_SECRET_D } from "@/lib/subexpTrace";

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
 *   Left:  Draggable 3D 7x7x7 slice of 4D space (z4 = 2) demonstrating exact cumulative
 *          perpendicular-wall intersection: 343 cube points -> 49 (1 wall) -> 7 (2 walls,
 *          intersection line) -> 1 unique point (3 walls), plus single-wall sheet inspection
 *          when the user clicks m1..m4.
 *   Right: Four perpendicular walls M labeled with their exact cumulative narrowing roles +
 *          CRT bridge across helper primes r into the one-shot 4-of-4 key lock across 0..18.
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
  const inter = computeKiltzCubeIntersection(trace.M, KILTZ_TOY_R, KILTZ_SLICE_Z4);
  const [r0, r1, r2, r3] = inter.order;
  const colors = rowColors(pal);
  const compact = cssW < 540;

  const atRest = progress <= 0.005;
  // Cumulative intersection stage when not manually isolating a single wall:
  //   1: Wall r0 (343 -> 49)
  //   2: Walls r0 & r1 (49 -> 7 line)
  //   3: Walls r0, r1, r2 (7 -> 1 unique point)
  //   4: 1 pinned point + CRT across primes r -> one-shot lock at X = d
  const interStage: 1 | 2 | 3 | 4 =
    focusRow !== null
      ? 4
      : atRest || progress >= 0.74
        ? 4
        : progress < 0.25
          ? 1
          : progress < 0.5
            ? 2
            : 3;

  const crtSweep = atRest ? 1 : easeInOut(clamp01((progress - 0.74) / 0.22));
  const scanCursorX =
    !atRest && focusRow === null && interStage === 4 && crtSweep < 0.92
      ? Math.min(KILTZ_TOY_ELL - 1, Math.floor(crtSweep * KILTZ_TOY_ELL))
      : -1;
  const lockSnapped = atRest || focusRow !== null || crtSweep >= 0.65;

  const yaw = 0.62 + orbitYaw + (atRest ? 0 : progress * 0.42);
  const pitch = 0.34 + orbitPitch;

  const secretSlots: Array<{ d: number; x: number; y: number; w: number; h: number }> = [];
  const hyperplaneRows: KiltzHyperplaneHitbox[] = [];

  const drawWallSheets = (
    rowIdx: number,
    cx: number,
    cy: number,
    scale: number,
    fillAlpha: number,
    strokeAlpha: number
  ) => {
    const wallColor = colors[rowIdx];
    const sheets = clipWallPlanesToCube(trace.M[rowIdx], KILTZ_TOY_R, KILTZ_SLICE_Z4);
    const projectedSheets = sheets.map((poly) => {
      const pts = poly.map((p) =>
        project3D(cubeCoordToVec3(p.x, p.y, p.z), yaw, pitch, cx, cy, scale)
      );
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
      ctx.fillStyle = withAlpha(wallColor, fillAlpha);
      ctx.fill();
      ctx.strokeStyle = withAlpha(wallColor, strokeAlpha);
      ctx.lineWidth = 0.85;
      ctx.stroke();
    }
  };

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

    if (focusRow !== null) {
      drawWallSheets(focusRow, cx, cy, scale, 0.13, 0.45);
    } else if (interStage === 1) {
      drawWallSheets(r0, cx, cy, scale, 0.13, 0.45);
    } else if (interStage === 2) {
      drawWallSheets(r0, cx, cy, scale, 0.05, 0.2);
      drawWallSheets(r1, cx, cy, scale, 0.11, 0.42);
    } else if (interStage === 3) {
      drawWallSheets(r0, cx, cy, scale, 0.035, 0.14);
      drawWallSheets(r2, cx, cy, scale, 0.055, 0.26);
    } else {
      // Stage 4 / rest: light ghost context of walls r0 & r2 so the 7-point line & 1 pinned point pop cleanly
      drawWallSheets(r0, cx, cy, scale, 0.035, 0.14);
      drawWallSheets(r2, cx, cy, scale, 0.03, 0.12);
    }

    // In cumulative stages 2+, draw subtle dashed connectors along the 7-point modular line
    if (focusRow === null && interStage >= 2) {
      const lineProj = inter.linePts.map((p) =>
        project3D(cubeCoordToVec3(p.z1, p.z2, p.z3), yaw, pitch, cx, cy, scale)
      );
      ctx.save();
      ctx.strokeStyle = withAlpha(colors[r1], interStage === 2 ? 0.52 : 0.24);
      ctx.lineWidth = interStage === 2 ? 1.25 : 0.9;
      ctx.setLineDash([3, 3]);
      for (let i = 0; i < inter.linePts.length; i++) {
        for (let j = i + 1; j < inter.linePts.length; j++) {
          const a = inter.linePts[i];
          const b = inter.linePts[j];
          const dist = Math.hypot(a.z1 - b.z1, a.z2 - b.z2, a.z3 - b.z3);
          if (dist <= 3.1) {
            ctx.beginPath();
            ctx.moveTo(lineProj[i].x, lineProj[i].y);
            ctx.lineTo(lineProj[j].x, lineProj[j].y);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    }

    const uKey = `${inter.uniquePt.z1},${inter.uniquePt.z2},${inter.uniquePt.z3}`;
    const lineSet = new Set(inter.linePts.map((p) => `${p.z1},${p.z2},${p.z3}`));
    const wall1Set = new Set(inter.wall1Pts.map((p) => `${p.z1},${p.z2},${p.z3}`));

    const beads: Array<{
      pt: ProjPt;
      tier: "bg" | "wall1" | "line" | "unique" | "manual";
      z1: number;
      z2: number;
      z3: number;
    }> = [];

    for (const p of cubePts) {
      const key = `${p.z1},${p.z2},${p.z3}`;
      if (focusRow !== null) {
        if (!p.hitRows.includes(focusRow)) continue;
        beads.push({
          pt: project3D(cubeCoordToVec3(p.z1, p.z2, p.z3), yaw, pitch, cx, cy, scale),
          tier: "manual",
          z1: p.z1,
          z2: p.z2,
          z3: p.z3,
        });
      } else {
        const isUnique = key === uKey;
        const isLine = lineSet.has(key);
        const isWall1 = wall1Set.has(key);
        if (interStage === 1) {
          beads.push({
            pt: project3D(cubeCoordToVec3(p.z1, p.z2, p.z3), yaw, pitch, cx, cy, scale),
            tier: isWall1 ? "wall1" : "bg",
            z1: p.z1,
            z2: p.z2,
            z3: p.z3,
          });
        } else if (interStage === 2) {
          if (!isWall1) continue;
          beads.push({
            pt: project3D(cubeCoordToVec3(p.z1, p.z2, p.z3), yaw, pitch, cx, cy, scale),
            tier: isLine ? "line" : "bg",
            z1: p.z1,
            z2: p.z2,
            z3: p.z3,
          });
        } else {
          if (!isWall1) continue;
          beads.push({
            pt: project3D(cubeCoordToVec3(p.z1, p.z2, p.z3), yaw, pitch, cx, cy, scale),
            tier: isUnique ? "unique" : isLine ? "line" : "bg",
            z1: p.z1,
            z2: p.z2,
            z3: p.z3,
          });
        }
      }
    }
    beads.sort((a, b) => b.pt.depth - a.pt.depth);

    let uniqueProj: ProjPt | null = null;
    for (const b of beads) {
      const s = b.pt.scale;
      if (b.tier === "manual" && focusRow !== null) {
        const wallColor = colors[focusRow];
        ctx.beginPath();
        ctx.arc(b.pt.x, b.pt.y, 2.7 * s, 0, Math.PI * 2);
        ctx.fillStyle = withAlpha(wallColor, b.pt.depth > 0 ? 0.62 : 0.94);
        ctx.fill();
      } else if (b.tier === "unique") {
        uniqueProj = b.pt;
        const r = 4.4 * s;
        ctx.beginPath();
        ctx.arc(b.pt.x, b.pt.y, r + 4.2, 0, Math.PI * 2);
        ctx.strokeStyle = withAlpha(pal.moss, 0.32);
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(b.pt.x, b.pt.y, r + 1.8, 0, Math.PI * 2);
        ctx.strokeStyle = pal.moss;
        ctx.lineWidth = 1.25;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(b.pt.x, b.pt.y, r, 0, Math.PI * 2);
        ctx.fillStyle = pal.moss;
        ctx.fill();
      } else if (b.tier === "line") {
        const prominent = interStage === 2;
        const r = (prominent ? 3.5 : 2.6) * s;
        ctx.beginPath();
        ctx.arc(b.pt.x, b.pt.y, r, 0, Math.PI * 2);
        ctx.fillStyle = withAlpha(colors[r1], prominent ? 0.94 : 0.62);
        ctx.fill();
        if (prominent) {
          ctx.strokeStyle = pal.paperBg;
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      } else if (b.tier === "wall1") {
        ctx.beginPath();
        ctx.arc(b.pt.x, b.pt.y, 2.7 * s, 0, Math.PI * 2);
        ctx.fillStyle = withAlpha(colors[r0], b.pt.depth > 0 ? 0.62 : 0.92);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(b.pt.x, b.pt.y, 1.15 * s, 0, Math.PI * 2);
        ctx.fillStyle = withAlpha(pal.inkPrimary, 0.14);
        ctx.fill();
      }
    }

    if (uniqueProj && focusRow === null && interStage >= 3) {
      const label = `(${inter.uniquePt.z1},${inter.uniquePt.z2},${inter.uniquePt.z3})`;
      const rightSide = uniqueProj.x <= cx;
      const lx = uniqueProj.x + (rightSide ? 10 : -10);
      const ly = uniqueProj.y - 8;
      ctx.font = "600 11px 'IBM Plex Mono', monospace";
      const tw = ctx.measureText(label).width;
      const bgX = rightSide ? lx - 3 : lx - tw - 3;
      ctx.fillStyle = withAlpha(pal.paperBg, 0.88);
      ctx.fillRect(bgX, ly - 10, tw + 6, 13);
      ctx.fillStyle = pal.moss;
      ctx.textAlign = rightSide ? "left" : "right";
      ctx.fillText(label, lx, ly);
    }

    const ax1 = project3D({ x: 1.2, y: -1, z: -1 }, yaw, pitch, cx, cy, scale);
    const ax2 = project3D({ x: -1, y: -1, z: 1.22 }, yaw, pitch, cx, cy, scale);
    const ax3 = project3D({ x: -1, y: 1.14, z: -1 }, yaw, pitch, cx, cy, scale);
    ctx.fillStyle = pal.inkFaint;
    drawMathRuns(ctx, ["z", { sub: "1" }], ax1.x, ax1.y, "500 11px Archivo, sans-serif", 11, "center");
    drawMathRuns(ctx, ["z", { sub: "2" }], ax2.x, ax2.y, "500 11px Archivo, sans-serif", 11, "center");
    drawMathRuns(ctx, ["z", { sub: "3" }], ax3.x, ax3.y, "500 11px Archivo, sans-serif", 11, "center");
  };

  // Helper returning each wall's exact cumulative intersection role label & active state
  const wallRoleInfo = (rowIdx: number): { stepTag: string; shortTag: string; active: boolean; current: boolean } => {
    if (focusRow !== null) {
      return {
        stepTag: "49 zeros in cube",
        shortTag: "49",
        active: focusRow === rowIdx,
        current: focusRow === rowIdx,
      };
    }
    if (rowIdx === r0) {
      return { stepTag: "343 → 49 sheet", shortTag: "→49", active: interStage >= 1, current: interStage === 1 };
    }
    if (rowIdx === r1) {
      return { stepTag: "49 → 7 line", shortTag: "→7", active: interStage >= 2, current: interStage === 2 };
    }
    if (rowIdx === r2) {
      return { stepTag: "7 → 1 point", shortTag: "→1", active: interStage >= 3, current: interStage === 3 };
    }
    return { stepTag: "+ 4th dim (z4)", shortTag: "+z4", active: interStage >= 4, current: false };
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
    if (focusRow !== null) {
      drawMathRuns(
        ctx,
        ["Isolated wall m", { sub: String(focusRow + 1) }, " (49 zeros) · drag to orbit"],
        18,
        44,
        "400 11px Archivo, sans-serif",
        11
      );
    } else if (interStage === 1) {
      drawMathRuns(
        ctx,
        ["Wall 1 (m", { sub: String(r0 + 1) }, ") cuts 343 cube points down to 49 · drag to orbit"],
        18,
        44,
        "400 11px Archivo, sans-serif",
        11
      );
    } else if (interStage === 2) {
      drawMathRuns(
        ctx,
        ["+ Wall 2 (m", { sub: String(r1 + 1) }, ") intersects down to a 7-point line · drag to orbit"],
        18,
        44,
        "400 11px Archivo, sans-serif",
        11
      );
    } else if (interStage === 3) {
      drawMathRuns(
        ctx,
        ["+ Wall 3 (m", { sub: String(r2 + 1) }, ") pins 1 unique point in the cube · drag to orbit"],
        18,
        44,
        "400 11px Archivo, sans-serif",
        11
      );
    } else {
      ctx.font = "400 11px Archivo, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Cumulative cut: 343 → 49 → 7 line → 1 point · drag to orbit", 18, 44);
    }

    const cubeScale = Math.min(82, Math.floor((splitX - 96) * 0.31));
    draw3DTorsionCube(Math.round(splitX / 2), 224, cubeScale);

    ctx.fillStyle = pal.moss;
    if (focusRow !== null) {
      drawMathRuns(
        ctx,
        ["Wall m", { sub: String(focusRow + 1) }, ": 49 of 343 cube points drop to 0"],
        18,
        cssH - 18,
        "600 11px Archivo, sans-serif",
        11
      );
    } else {
      const stageFooter =
        interStage === 1
          ? "Step 1/3: 343 cube → 49 points on Wall 1"
          : interStage === 2
            ? "Step 2/3: 49 → 7 points where 2 walls cross"
            : `343 → 49 → 7 → 1 point (${inter.uniquePt.z1},${inter.uniquePt.z2},${inter.uniquePt.z3}) mod 7`;
      ctx.font = "600 11px Archivo, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(stageFooter, 18, cssH - 18);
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
      `Independent walls cut the mod-7 slice 7× each · click a wall to isolate`,
      rx,
      44
    );

    const rowTop = 58;
    const rowStep = 28;
    for (let i = 0; i < 4; i++) {
      const ry = rowTop + i * rowStep;
      const role = wallRoleInfo(i);
      const isHighlight = focusRow !== null ? focusRow === i : role.current;
      const dimmed = focusRow !== null ? focusRow !== i : !role.active;

      hyperplaneRows.push({ row: i, x: rx, y: ry, w: rw, h: 24 });

      if (isHighlight) {
        ctx.fillStyle = withAlpha(colors[i], 0.12);
        ctx.fillRect(rx, ry, rw, 24);
        ctx.strokeStyle = withAlpha(colors[i], 0.65);
        ctx.lineWidth = 1;
        ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, 23);
      } else {
        ctx.fillStyle = withAlpha(pal.inkPrimary, role.active ? 0.03 : 0.012);
        ctx.fillRect(rx, ry, rw, 24);
      }

      ctx.save();
      ctx.globalAlpha = dimmed ? 0.34 : 1;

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

      ctx.fillStyle = isHighlight ? colors[i] : pal.inkFaint;
      if (i === r3 && focusRow === null) {
        drawMathRuns(
          ctx,
          ["+ 4th dim (z", { sub: "4" }, ")"],
          rx + rw - 8,
          ry + 16,
          "500 11px Archivo, sans-serif",
          11,
          "right"
        );
      } else {
        ctx.textAlign = "right";
        ctx.font = `${isHighlight ? 600 : 400} 11px Archivo, sans-serif`;
        ctx.fillText(role.active ? role.stepTag : "waiting", rx + rw - 8, ry + 16);
      }
      ctx.restore();
    }

    const divY = 180;
    ctx.strokeStyle = pal.frameBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rx, divY);
    ctx.lineTo(rx + rw, divY);
    ctx.stroke();

    ctx.fillStyle = pal.inkPrimary;
    drawMathRuns(
      ctx,
      ["CRT across primes r reconstructs M → F(W, u(X)) ≡ W", { sup: "4" }, " (mod 19)"],
      rx,
      202,
      "600 12px Archivo, sans-serif",
      12
    );
    ctx.fillStyle = pal.inkFaint;
    ctx.font = "400 11px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(
      lockSnapped
        ? "Wall normals mod r recover M, locking one key · click 0..18 to move d"
        : "Detecting independent wall normals mod 7 (343 → 49 → 7 → 1) before CRT...",
      rx,
      220
    );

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

      const isScanned = scanCursorX === cand.x;
      for (let r = 0; r < 4; r++) {
        const py = pipBottomY - (r + 1) * pipH - r * pipGap;
        const matched = cand.matchedRows.includes(r);
        const lit = matched && lockSnapped;
        ctx.fillStyle = lit
          ? colors[r]
          : isScanned
            ? withAlpha(pal.moss, 0.24)
            : withAlpha(pal.inkPrimary, 0.05);
        ctx.fillRect(bx + 2, py, Math.max(6, slotW - 4), pipH);
        ctx.strokeStyle = lit ? colors[r] : isScanned ? pal.moss : pal.frameBorder;
        ctx.lineWidth = 0.7;
        ctx.strokeRect(bx + 2.5, py + 0.5, Math.max(5, slotW - 5), pipH - 1);
      }

      const solved = cand.isMatch && lockSnapped;
      ctx.fillStyle = solved ? pal.moss : isScanned ? withAlpha(pal.moss, 0.14) : "transparent";
      ctx.fillRect(bx, tileY, slotW, tileH);
      ctx.strokeStyle = solved || isScanned ? pal.moss : pal.frameBorder;
      ctx.lineWidth = solved ? 1.5 : 0.8;
      ctx.strokeRect(bx + 0.5, tileY + 0.5, slotW - 1, tileH - 1);

      ctx.font = `${solved ? 700 : 400} 11px 'IBM Plex Mono', monospace`;
      ctx.fillStyle = solved ? pal.paperBg : isScanned ? pal.moss : pal.inkFaint;
      ctx.textAlign = "center";
      ctx.fillText(String(cand.x), bx + slotW / 2, tileY + 16);
    }

    ctx.textAlign = "left";
    ctx.fillStyle = lockSnapped ? pal.moss : pal.inkFaint;
    ctx.font = "600 12px Archivo, sans-serif";
    ctx.fillText(
      lockSnapped
        ? `One-shot CRT match at X = ${trace.uniqueRoot} · no 20 Questions`
        : `Checking wall independence mod 7 (${interStage === 1 ? "49 sheet" : interStage === 2 ? "7 line" : "1 pt"}) → CRT...`,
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

    draw3DTorsionCube(Math.round(cssW / 2), 126, 48);

    ctx.fillStyle = pal.inkFaint;
    if (focusRow !== null) {
      drawMathRuns(
        ctx,
        ["Wall m", { sub: String(focusRow + 1) }, " parallel sheets (49 of 343 cube zeros)"],
        cssW / 2,
        204,
        "400 11px Archivo, sans-serif",
        11,
        "center"
      );
    } else {
      ctx.font = "500 11px Archivo, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        interStage === 1
          ? "Wall 1 cuts 343 cube points → 49"
          : interStage === 2
            ? "+ Wall 2 cuts 49 → 7-point line"
            : `343 → 49 → 7 line → 1 pt (${inter.uniquePt.z1},${inter.uniquePt.z2},${inter.uniquePt.z3})`,
        cssW / 2,
        204
      );
    }

    ctx.strokeStyle = pal.frameBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(12, 216);
    ctx.lineTo(cssW - 12, 216);
    ctx.stroke();

    const chipW = Math.floor((cssW - 24 - 6) / 2);
    for (let i = 0; i < 4; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const cx0 = 12 + col * (chipW + 6);
      const cy0 = 225 + row * 23;
      const role = wallRoleInfo(i);
      const isHighlight = focusRow !== null ? focusRow === i : role.current;
      hyperplaneRows.push({ row: i, x: cx0, y: cy0, w: chipW, h: 20 });

      ctx.fillStyle = isHighlight
        ? withAlpha(colors[i], 0.14)
        : withAlpha(pal.inkPrimary, role.active ? 0.03 : 0.015);
      ctx.fillRect(cx0, cy0, chipW, 20);
      if (isHighlight) {
        ctx.strokeStyle = withAlpha(colors[i], 0.65);
        ctx.lineWidth = 1;
        ctx.strokeRect(cx0 + 0.5, cy0 + 0.5, chipW - 1, 19);
      }

      ctx.save();
      ctx.globalAlpha = !role.active && focusRow === null ? 0.38 : 1;
      ctx.fillStyle = colors[i];
      ctx.fillRect(cx0 + 6, cy0 + 6, 7, 7);
      ctx.fillStyle = pal.inkPrimary;
      drawMathRuns(
        ctx,
        ["m", { sub: String(i + 1) }, `=${formatVec4(trace.M[i]).replace(/, /g, ",")}`],
        cx0 + 17,
        cy0 + 14,
        "500 11px 'IBM Plex Mono', monospace",
        11
      );
      ctx.textAlign = "right";
      ctx.font = "500 11px Archivo, sans-serif";
      ctx.fillStyle = isHighlight ? colors[i] : pal.inkFaint;
      ctx.fillText(role.shortTag, cx0 + chipW - 5, cy0 + 14);
      ctx.restore();
    }

    ctx.fillStyle = pal.inkPrimary;
    drawMathRuns(
      ctx,
      ["CRT across primes → F(W, u(X)) ≡ W", { sup: "4" }, " · tap 0..18"],
      12,
      290,
      "600 11px Archivo, sans-serif",
      11
    );

    const tileW = Math.min(44, Math.floor((cssW - 24 - 9 * 3) / 10));
    const tileH = 38;
    const gap = 3;

    for (const cand of trace.candidates) {
      const rIdx = cand.x < 10 ? 0 : 1;
      const cIdx = rIdx === 0 ? cand.x : cand.x - 10;
      const bx = 12 + cIdx * (tileW + gap);
      const by = 300 + rIdx * (tileH + 8);
      secretSlots.push({ d: cand.x, x: bx, y: by, w: tileW, h: tileH });

      const solved = cand.isMatch && lockSnapped;
      const isScanned = scanCursorX === cand.x;
      ctx.fillStyle = solved
        ? pal.moss
        : isScanned
          ? withAlpha(pal.moss, 0.14)
          : withAlpha(pal.inkPrimary, 0.02);
      ctx.fillRect(bx, by, tileW, tileH);
      ctx.strokeStyle = solved || isScanned ? pal.moss : pal.frameBorder;
      ctx.lineWidth = solved ? 1.5 : 0.8;
      ctx.strokeRect(bx + 0.5, by + 0.5, tileW - 1, tileH - 1);

      ctx.font = `${solved ? 700 : 400} 11px 'IBM Plex Mono', monospace`;
      ctx.fillStyle = solved ? pal.paperBg : isScanned ? pal.moss : pal.inkPrimary;
      ctx.textAlign = "center";
      ctx.fillText(String(cand.x), bx + tileW / 2, by + 17);

      const pipW = Math.max(3, Math.min(7, Math.floor((tileW - 10) / 4)));
      const startPipX = bx + Math.round((tileW - (4 * pipW + 3)) / 2);
      for (let wIdx = 0; wIdx < 4; wIdx++) {
        const matched = cand.matchedRows.includes(wIdx);
        ctx.fillStyle =
          matched && lockSnapped
            ? solved
              ? pal.paperBg
              : colors[wIdx]
            : withAlpha(solved ? pal.paperBg : pal.inkPrimary, 0.16);
        ctx.fillRect(startPipX + wIdx * (pipW + 1), by + tileH - 9, pipW, 4);
      }
    }

    ctx.textAlign = "left";
    ctx.fillStyle = lockSnapped ? pal.moss : pal.inkFaint;
    ctx.font = "600 11px Archivo, sans-serif";
    ctx.fillText(
      lockSnapped
        ? `One-shot CRT match at X = ${trace.uniqueRoot} · no 20 Questions`
        : `Verifying mod-7 wall normals (${interStage === 1 ? "49" : interStage === 2 ? "7" : "1"}) → CRT...`,
      12,
      cssH - 16
    );
  }

  return { secretSlots, hyperplaneRows };
}

/**
 * Part IV (2nd iteration: Kiltz, Dec 16, Sec. 1.1 & Thm. 19.1):
 *   Left:  Direct Plate-III visual continuation: 4 outer v(x)P steps (k = 0..3) each wrapping
 *          an inner u(x)P tip-to-tail arrow sum, contrasting Mismatched scale (loses phase coherence)
 *          against Matched scale (preserves coherent phase structure without denominator expansion).
 *   Right: Tufte 6-vs-2 Exponent Unit Blocks (Y^6 -> Y^2) + Labeled Trade-off Curve
 *          (c(u) = kappa/u + u/2 dropping from sqrt(12) ~ 3.46 to 2.00 across all curves).
 */
export function renderKiltzStage4NestedSums(
  ctx: CanvasRenderingContext2D,
  opts: KiltzStageRenderOptions
): KiltzStageRenderResult {
  const { progress, cssW, cssH, pal } = opts;
  const compact = cssW < 540;
  const atRest = progress <= 0.005;

  const morph = atRest ? 1 : easeInOut(clamp01((progress - 0.15) / 0.55));
  const stepFloat = atRest ? 4 : Math.min(4, Math.max(0.25, progress * 4.4));

  const drawArrowSeg = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    color: string,
    width: number,
    headSize = 5.5
  ) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    const ang = Math.atan2(y1 - y0, x1 - x0);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - headSize * Math.cos(ang - 0.45), y1 - headSize * Math.sin(ang - 0.45));
    ctx.lineTo(x1 - headSize * Math.cos(ang + 0.45), y1 - headSize * Math.sin(ang + 0.45));
    ctx.closePath();
    ctx.fill();
  };

  // Four deterministic inner arrow-sum headings (radians, standard screen Y-up before flip)
  const BAD_ANGLES = [0.35, 2.55, -2.05, -0.55] as const;
  const GOOD_ANGLES = [0.16, 0.24, 0.12, 0.21] as const;

  const drawNestedBand = (
    bx: number,
    by: number,
    bw: number,
    bh: number,
    aligned: boolean,
    compactView: boolean
  ) => {
    const accent = aligned ? pal.moss : pal.oxblood;
    const angles = aligned ? GOOD_ANGLES : BAD_ANGLES;

    // Subtle open-paper mineral wash strip
    ctx.fillStyle = withAlpha(accent, aligned ? 0.06 : 0.04);
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = withAlpha(accent, aligned ? 0.35 : 0.24);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + bw, by);
    ctx.stroke();

    // Band title
    ctx.fillStyle = accent;
    ctx.font = `600 11px Archivo, sans-serif`;
    ctx.textAlign = "left";
    ctx.fillText(
      aligned
        ? compactView
          ? "Matched scale (outer v → inner u): phase coherent"
          : "Matched scale (outer v(x)P → inner u(x)P): phases stay coherent"
        : compactView
          ? "Unmatched scale: inner phases scramble"
          : "Unmatched scale (naive split): inner u(x)P phases scramble",
      bx + 8,
      by + 15
    );

    // Left zone: 4 outer steps x = 0..3, each showing its miniature inner arrow
    const leftW = Math.round(bw * (compactView ? 0.52 : 0.5));
    const cellGap = 5;
    const cellW = Math.floor((leftW - 14 - cellGap * 3) / 4);
    const cellTop = by + 23;
    const cellH = bh - 31;
    const vecR = Math.min(cellW * 0.34, cellH * 0.34, 15);

    for (let k = 0; k < 4; k++) {
      const reveal = clamp01(stepFloat - k);
      const cx0 = bx + 8 + k * (cellW + cellGap);
      const midX = cx0 + cellW / 2;
      const midY = cellTop + cellH / 2 - (compactView ? 3 : 4);

      ctx.fillStyle = pal.paperBg;
      ctx.fillRect(cx0, cellTop, cellW, cellH);
      ctx.strokeStyle = reveal > 0.15 ? withAlpha(accent, 0.42) : pal.frameBorder;
      ctx.lineWidth = 0.85;
      ctx.strokeRect(cx0 + 0.5, cellTop + 0.5, cellW - 1, cellH - 1);

      // Subtle reference compass dot
      ctx.beginPath();
      ctx.arc(midX, midY, 1.5, 0, Math.PI * 2);
      ctx.fillStyle = pal.inkFaint;
      ctx.fill();

      if (reveal > 0.05) {
        const a = angles[k];
        const dx = Math.cos(a) * vecR * reveal;
        const dy = -Math.sin(a) * vecR * reveal;
        drawArrowSeg(midX - dx * 0.35, midY - dy * 0.35, midX + dx * 0.75, midY + dy * 0.75, accent, 1.7, 4.5);
      }

      ctx.fillStyle = pal.inkFaint;
      ctx.font = "400 10px 'IBM Plex Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillText(`k=${k}`, midX, cellTop + cellH - 3);
    }

    // Small connector arrow between the 4 inner boxes and the tip-to-tail total
    const arrowX = bx + leftW + 2;
    const arrowY = cellTop + cellH / 2;
    ctx.fillStyle = pal.inkFaint;
    ctx.font = "500 11px Archivo, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("→", arrowX + 4, arrowY + 4);

    // Right zone: tip-to-tail sum of those exact 4 inner arrows!
    const sumX0 = bx + leftW + 14;
    const sumW = bw - leftW - 22;
    const segLen = Math.min(sumW * 0.19, compactView ? 17 : 28);
    const originX = aligned ? sumX0 + 8 : sumX0 + sumW * 0.44;
    const originY = aligned
      ? cellTop + cellH * (compactView ? 0.62 : 0.72)
      : cellTop + cellH * (compactView ? 0.36 : 0.48);

    ctx.beginPath();
    ctx.arc(originX, originY, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = pal.inkPrimary;
    ctx.fill();

    let curX = originX;
    let curY = originY;
    for (let k = 0; k < 4; k++) {
      const reveal = clamp01(stepFloat - k);
      if (reveal <= 0.04) continue;
      const a = angles[k];
      const nx = curX + Math.cos(a) * segLen * reveal;
      const ny = curY - Math.sin(a) * segLen * reveal;
      drawArrowSeg(
        curX,
        curY,
        nx,
        ny,
        withAlpha(accent, aligned ? 0.75 : 0.7),
        1.5,
        4.2
      );
      curX = nx;
      curY = ny;
    }

    // Resultant vector from origin to chain tip
    const netLen = Math.hypot(curX - originX, curY - originY);
    if (stepFloat > 1.2 && netLen > 3) {
      ctx.save();
      if (!aligned) ctx.setLineDash([3, 2.5]);
      drawArrowSeg(originX, originY, curX, curY, accent, aligned ? 2.4 : 1.6, aligned ? 6.5 : 4.5);
      ctx.restore();
    }

    // Live magnitude verdict tag in bottom-right of band
    const liveMag = segLen > 0 ? netLen / segLen : 0;
    const doneSteps = stepFloat >= 3.85;
    ctx.fillStyle = accent;
    ctx.font = "600 11px 'IBM Plex Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText(
      doneSteps
        ? `|S| = ${liveMag.toFixed(1)} · ${aligned ? "coherent" : "scrambled"}`
        : `|S| = ${liveMag.toFixed(1)}`,
      bx + bw - 8,
      by + bh - 5
    );
  };

  const drawWorkDropProof = (bx: number, by: number, bw: number, compactView: boolean) => {
    const unitGap = 4;
    const blockH = compactView ? 20 : 25;
    const unitW = Math.floor((bw - unitGap * 5) / 6);

    ctx.fillStyle = pal.oxblood;
    ctx.font = "600 11px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("1st · Zhang: 6 powers of Y", bx, by);
    ctx.fillStyle = pal.inkFaint;
    ctx.font = "500 11px 'IBM Plex Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText("c = √12 ≈ 3.46", bx + bw, by);

    const y1 = by + 7;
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
    ctx.fillText("curve lift (2)", bx + unitW + unitGap / 2, y1 + blockH + 13);
    ctx.fillText("2g digit levels (4)", bx + 4 * unitW + 3.5 * unitGap, y1 + blockH + 13);

    const yLabel2 = y1 + blockH + (compactView ? 27 : 33);
    ctx.fillStyle = pal.moss;
    ctx.font = "600 11px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("2nd · Kiltz: 2 powers of Y", bx, yLabel2);
    ctx.fillStyle = pal.moss;
    ctx.font = "700 11px 'IBM Plex Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText("c = 2.00 (all curves)", bx + bw, yLabel2);

    const y2 = yLabel2 + 7;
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
    ctx.fillText("g levels (2)", bx + unitW + unitGap / 2, y2 + blockH + 13);
    ctx.font = "italic 400 11px Newsreader, Georgia, serif";
    ctx.fillText("4 powers saved (no lift, no denom.)", bx + 4 * unitW + 3.5 * unitGap, y2 + blockH + 13);

    // Labeled U-curve trade-off plot
    const spTitleY = y2 + blockH + (compactView ? 28 : 35);
    const spTop = spTitleY + 9;
    const spH = compactView ? 52 : 68;
    const spL = bx + 2;
    const spR = bx + bw - 2;
    const spW = spR - spL;
    const uMin = 1.1;
    const uMax = 6.2;
    const cMin = 0.65;
    const cMax = 5.2;

    const mapX = (u: number) => spL + ((u - uMin) / (uMax - uMin)) * spW;
    const mapY = (cVal: number) => spTop + spH - ((Math.min(cMax, cVal) - cMin) / (cMax - cMin)) * spH;

    // Subtle L-axes (cost c on Y, block size u on X)
    ctx.strokeStyle = pal.frameBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(spL, spTop);
    ctx.lineTo(spL, spTop + spH);
    ctx.lineTo(spR, spTop + spH);
    ctx.stroke();

    ctx.fillStyle = pal.inkFaint;
    ctx.font = "400 11px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("↑ cost c = κ/u + u/2 (valley floor sets speed)", spL, spTitleY);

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
    ctx.fillText("√12 ≈ 3.46", zMinX, zMinY - 8);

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
    ctx.fillText(morph > 0.85 ? "2.00" : kMinC.toFixed(2), kMinX + 4, kMinY + 11);

    // Plain-English X-axis labels below baseline
    ctx.fillStyle = pal.inkFaint;
    ctx.font = "400 11px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("← smaller blocks (κ/u)", spL, spTop + spH + 13);
    ctx.textAlign = "right";
    ctx.fillText("(u/2) larger blocks →", spR, spTop + spH + 13);
  };

  if (!compact) {
    const splitX = Math.round(cssW * 0.49);

    ctx.strokeStyle = pal.frameBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(splitX, 18);
    ctx.lineTo(splitX, cssH - 18);
    ctx.stroke();

    ctx.fillStyle = pal.inkPrimary;
    ctx.font = "600 12px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Nested phase sums (outer v → inner u)", 18, 26);

    ctx.fillStyle = pal.inkFaint;
    ctx.font = "400 11px Archivo, sans-serif";
    ctx.fillText("Each outer v(x)P step k runs an inner u(x)P arrow sum; scale must match", 18, 44);

    const lw = splitX - 34;
    drawNestedBand(18, 62, lw, 126, false, false);
    drawNestedBand(18, 202, lw, 134, true, false);

    ctx.fillStyle = pal.moss;
    drawMathRuns(
      ctx,
      ["Matching scale preserves phase structure without the Y", { sup: "4" }, " denominator"],
      18,
      cssH - 18,
      "600 11px Archivo, sans-serif",
      11
    );

    const rx = splitX + 20;
    const rw = cssW - rx - 18;
    ctx.fillStyle = pal.inkPrimary;
    ctx.font = "600 12px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Why total work drops from √12 to 2", rx, 26);

    ctx.fillStyle = pal.inkFaint;
    ctx.font = "400 11px Archivo, sans-serif";
    ctx.fillText("Powers of block size Y drop 3× (from 6 down to 2)", rx, 44);

    drawWorkDropProof(rx, 70, rw, false);

    ctx.fillStyle = pal.inkPrimary;
    ctx.font = "600 11px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Holds for all elliptic curves (no special CM needed)", rx, cssH - 18);
  } else {
    ctx.fillStyle = pal.inkPrimary;
    ctx.font = "600 11px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Nested phase sums: outer v(x)P → inner u(x)P", 12, 20);

    drawNestedBand(12, 30, cssW - 24, 70, false, true);
    drawNestedBand(12, 106, cssW - 24, 72, true, true);

    ctx.strokeStyle = pal.frameBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(12, 186);
    ctx.lineTo(cssW - 12, 186);
    ctx.stroke();

    drawWorkDropProof(12, 202, cssW - 24, true);

    ctx.fillStyle = pal.inkPrimary;
    ctx.font = "600 11px Archivo, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Holds for all elliptic curves (no special CM needed)", 12, cssH - 14);
  }

  return {};
}
