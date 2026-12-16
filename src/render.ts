// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// Color renderings of the analyses, as RGBA pixels (Uint8ClampedArray, 4 per cell). A cell with no result is
// transparent (alpha 0), never a color. The ramps and looks are this package's defaults; they are one reading of each
// technique, not the only one.
import { ASPECT_COLORS, FLAT, GEOMORPHONS, SLOPE_CLASSES } from './classes.js';
import { lerp, rgb } from './color.js';
import { curvature, geomorphons, GEOMORPHON_NONE, skyViewFactor, slopeAspect, tpi, tri } from './derivatives.js';
import { DEG, sampler, type EdgeMode, type ElevationGrid } from './grid.js';

/** The relief techniques `renderRelief` draws. */
export const RELIEF_KINDS = ['slope', 'aspect', 'aspect-slope', 'contours', 'tri', 'tpi', 'curvature', 'tanaka', 'svf', 'hachures', 'swiss', 'geomorphons', 'rock', 'cs'] as const;
/** One of `RELIEF_KINDS`. */
export type ReliefKind = (typeof RELIEF_KINDS)[number];

const SLOPE_RGB = SLOPE_CLASSES.map(([d, c]) => [d, ...rgb(c)] as [number, number, number, number]);
const ASPECT_RGB = ASPECT_COLORS.map(rgb), FLAT_RGB = rgb(FLAT);
const ROCK_RGB = [224, 214, 184];
const CS_CONCAVE = [44, 123, 182], CS_CONVEX = [200, 64, 44], WHITE = [255, 255, 255];

/** The colored RGBA of a slope or aspect array (as slopeAspect returns them). NaN is transparent. */
export function colorize(values: Float32Array, kind: 'slope' | 'aspect'): Uint8ClampedArray {
  const out = new Uint8ClampedArray(values.length * 4);
  for (let k = 0; k < values.length; k++) {
    const v = values[k];
    if (v !== v) continue;
    const c = kind === 'slope' ? (SLOPE_RGB.find(([d]) => v < d) ?? SLOPE_RGB[SLOPE_RGB.length - 1]).slice(1)
      : v < 0 ? FLAT_RGB : ASPECT_RGB[Math.round(v / 45) % 8];
    out.set([c[0], c[1], c[2], 255], k * 4);
  }
  return out;
}

/**
 * One pixel of the CS map (curvature and slope, the method of the Nagano Prefecture Forestry Research Center): `lap` the
 * 4-neighbor Laplacian of the heights in meters (a hollow is positive), the cell in meters, the slope in degrees.
 * Hollows blue, crests red, flat white, darker where steeper.
 */
export function csColor(lap: number, cell: number, slopeDeg: number): number[] {
  const t = Math.max(-1, Math.min(1, (lap / (cell * cell)) * 400));
  const hue = t >= 0 ? lerp(WHITE, CS_CONCAVE, t) : lerp(WHITE, CS_CONVEX, -t);
  const dark = 1 - 0.65 * Math.min(1, slopeDeg / 45);
  return hue.map((c) => Math.round(c * dark));
}

/** A contour interval in meters for a web map zoom: 10 m close, coarser further out. */
export const contourInterval = (z: number): number => (z >= 14 ? 10 : z >= 13 ? 20 : z >= 12 ? 50 : z >= 10 ? 100 : 200);

/** Options for `renderRelief`. */
export interface RenderOptions {
  /** Contour interval in meters for 'contours' and 'tanaka' (default 10). Every fifth contour is an index contour. */
  interval?: number;
  /** TPI ring radius in meters for 'tpi' (default 150). */
  tpiRadius?: number;
  /** Border handling (default 'extend', so tiles join without a seam; 'nan' leaves the border transparent). */
  edge?: EdgeMode;
}

/** The RGBA picture (width x height) of one relief technique; transparent where it draws nothing or has no result. */
export function renderRelief(kind: ReliefKind, grid: ElevationGrid, opts: RenderOptions = {}): Uint8ClampedArray {
  const { width: w, height: ht, cellSize: cell } = grid, edge = opts.edge ?? 'extend', eq = opts.interval ?? 10;
  const at = sampler(grid, edge);
  const out = new Uint8ClampedArray(w * ht * 4);
  const put = (k: number, c: number[], a = 255) => out.set([c[0], c[1], c[2], a], k * 4);
  const ok = (...v: number[]) => v.every((x) => x === x);
  if (kind === 'slope' || kind === 'aspect') return colorize(slopeAspect(grid, { edge })[kind], kind);
  if (kind === 'aspect-slope') {
    // Brewer and Marlow's aspect-slope map (1993): the hue says the direction, its strength the steepness (flat = gray).
    const { slope, aspect } = slopeAspect(grid, { edge });
    for (let k = 0; k < slope.length; k++) if (ok(slope[k], aspect[k])) put(k, aspect[k] < 0 ? FLAT_RGB : lerp(FLAT_RGB, ASPECT_RGB[Math.round(aspect[k] / 45) % 8], slope[k] / 30));
    return out;
  }
  if (kind === 'contours') {
    // A pixel is on a contour where its band (height / interval) differs from its right or lower neighbor's.
    for (let y = 0; y < ht; y++) for (let x = 0; x < w; x++) {
      const v = at(x, y), r = at(x + 1, y), d = at(x, y + 1);
      if (!ok(v, r, d)) continue;
      const b = Math.floor(v / eq), br = Math.floor(r / eq), bd = Math.floor(d / eq);
      if (b === br && b === bd) continue;
      const index = Math.max(b, br, bd) % 5 === 0;
      put(y * w + x, index ? [92, 64, 40] : [140, 104, 72], index ? 235 : 170);
    }
    return out;
  }
  if (kind === 'tri') {
    const t = tri(grid, { edge });
    for (let k = 0; k < t.length; k++) if (ok(t[k])) put(k, lerp([255, 247, 236], [127, 0, 0], t[k] / 25), Math.round(60 + 195 * Math.min(1, t[k] / 25)));
    return out;
  }
  if (kind === 'tpi') {
    // The height above the mean of a ring ~150 m around; ridges warm, valleys cool.
    const r = Math.max(2, Math.round((opts.tpiRadius ?? 150) / cell));
    const t = tpi(grid, { edge, radius: r, step: Math.max(1, r >> 2) });
    for (let k = 0; k < t.length; k++) if (ok(t[k])) put(k, t[k] >= 0 ? lerp([245, 245, 245], [166, 97, 26], t[k] / 30) : lerp([245, 245, 245], [1, 102, 144], -t[k] / 30));
    return out;
  }
  if (kind === 'tanaka') {
    // Tanaka's illuminated contours (Tanaka 1950): gray steps by height, each contour white where it faces the light
    // (northwest) and dark where it turns away.
    const { aspect } = slopeAspect(grid, { edge });
    for (let y = 0; y < ht; y++) for (let x = 0; x < w; x++) {
      const k = y * w + x, v = at(x, y), r = at(x + 1, y), d = at(x, y + 1);
      if (!ok(v, r, d, aspect[k])) continue;
      const b = Math.floor(v / eq);
      const step = Math.round(90 + 110 * Math.min(1, Math.max(0, (b * eq) / 1500)));
      put(k, [step, step, step + 6]);
      if (b !== Math.floor(r / eq) || b !== Math.floor(d / eq)) {
        const lit = aspect[k] < 0 ? 0 : Math.cos(((aspect[k] - 315) * Math.PI) / 180);
        put(k, lit >= 0 ? lerp([step, step, step], [255, 255, 255], 0.4 + 0.6 * lit) : lerp([step, step, step], [20, 20, 30], 0.4 - 0.6 * lit));
      }
    }
    return out;
  }
  if (kind === 'svf') {
    // The more sky a pixel sees, the lighter (crests white, gorges dark).
    const s = skyViewFactor(grid, { edge });
    for (let k = 0; k < s.length; k++) if (ok(s[k])) { const v = Math.round(255 * Math.min(1, Math.max(0, (s[k] - 0.6) / 0.4))); put(k, [v, v, v]); }
    return out;
  }
  if (kind === 'hachures') {
    // Hachures (after Imhof 1982): short strokes down the slope every 6 px, longer and darker where steeper; nothing on
    // flat ground. Drawn as single-pixel lines.
    const { slope, aspect } = slopeAspect(grid, { edge });
    for (let y = 3; y < ht; y += 6) for (let x = 3; x < w; x += 6) {
      const k = y * w + x;
      if (!ok(slope[k], aspect[k]) || slope[k] < 3 || aspect[k] < 0) continue;
      const len = Math.min(6, 1.5 + slope[k] / 6), a = aspect[k] * DEG, ink = Math.min(255, 90 + slope[k] * 5);
      const ex = Math.sin(a), ey = -Math.cos(a);
      for (let t = -len / 2; t <= len / 2; t += 0.5) {
        const px = Math.round(x + ex * t), py = Math.round(y + ey * t);
        if (px >= 0 && py >= 0 && px < w && py < ht) put(py * w + px, [70, 50, 30], ink);
      }
    }
    return out;
  }
  if (kind === 'swiss') {
    // Swiss-style shading (after Imhof 1982 and Jenny 2001; own simplified rendering): a northwest hillshade over an
    // aerial tint, bluish gray low down and warm high up, its contrast growing with height.
    const { slope, aspect } = slopeAspect(grid, { edge });
    const sunAlt = 45 * DEG;
    for (let y = 0; y < ht; y++) for (let x = 0; x < w; x++) {
      const k = y * w + x, v = at(x, y);
      if (!ok(slope[k], aspect[k], v)) continue;
      const sl = slope[k] * DEG, asp = aspect[k] < 0 ? 0 : aspect[k] * DEG;
      const shade = Math.max(0, Math.cos(sl) * Math.sin(sunAlt) + Math.sin(sl) * Math.cos(sunAlt) * Math.cos(asp - 315 * DEG));
      const t = Math.min(1, Math.max(0, v / 1800));
      const base = lerp([184, 200, 208], [240, 230, 200], t);
      const kk = 1 - (0.35 + 0.35 * t) * (1 - shade / Math.sin(sunAlt + 1e-6));
      put(k, base.map((c) => Math.round(Math.min(255, c * Math.max(0.35, kk)))));
    }
    return out;
  }
  if (kind === 'rock') {
    // Bare rock by slope: steep ground shows as pale stone, fading in from 28 to 42 degrees; the rest stays clear. A
    // reading of the slope, not a rock map.
    const { slope } = slopeAspect(grid, { edge });
    for (let k = 0; k < slope.length; k++) {
      if (!ok(slope[k])) continue;
      const t = Math.min(1, Math.max(0, (slope[k] - 28) / 14));
      if (t > 0) put(k, ROCK_RGB, Math.round(235 * t * t * (3 - 2 * t)));
    }
    return out;
  }
  if (kind === 'geomorphons') {
    const codes = geomorphons(grid, { edge }), colors = GEOMORPHONS.map((g) => rgb(g.color));
    for (let k = 0; k < codes.length; k++) if (codes[k] !== GEOMORPHON_NONE) put(k, colors[codes[k]]);
    return out;
  }
  if (kind === 'cs') {
    const { slope } = slopeAspect(grid, { edge }), { total } = curvature(grid, { edge });
    for (let k = 0; k < slope.length; k++) if (ok(slope[k], total[k])) put(k, csColor(total[k] * cell * cell, cell, slope[k]));
    return out;
  }
  // curvature: the Laplacian of the heights; convex edges light, concave hollows dark (a line-art relief).
  const { total } = curvature(grid, { edge });
  for (let k = 0; k < total.length; k++) if (ok(total[k])) { const v = Math.round(128 - Math.max(-1, Math.min(1, total[k] * 400)) * 127); put(k, [v, v, v]); }
  return out;
}
