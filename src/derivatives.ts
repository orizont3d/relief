// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// Terrain derivatives of an elevation grid. Every function returns one value per cell; a cell that cannot be computed
// (no data in it or in a needed neighbor, or a neighbor outside the grid with edge 'nan') is NaN, never 0.
import { DEG, sampler, type EdgeOptions, type ElevationGrid } from './grid.js';

/**
 * Slope in degrees and aspect in degrees clockwise from north, by Horn's 3x3 method (Horn 1981, "Hill shading and the
 * reflectance map", Proc. IEEE 69(1), the method of GDAL and QGIS). The aspect is the way the ground faces (downhill);
 * -1 = flat (no direction). Missing cells are NaN in both.
 */
export function slopeAspect(grid: ElevationGrid, opts: EdgeOptions = {}): { slope: Float32Array; aspect: Float32Array } {
  const at = sampler(grid, opts.edge), { width: w, height: h, cellSize: cell } = grid;
  const slope = new Float32Array(w * h), aspect = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x;
    const a = at(x - 1, y - 1), b = at(x, y - 1), c = at(x + 1, y - 1), d = at(x - 1, y), f = at(x + 1, y), g = at(x - 1, y + 1), i = at(x, y + 1), j = at(x + 1, y + 1);
    // The center does not enter Horn's weights, but a cell with no data has no slope.
    const dx = ((c + 2 * f + j) - (a + 2 * d + g)) / (8 * cell); // eastward
    const dy = ((g + 2 * i + j) - (a + 2 * b + c)) / (8 * cell); // southward (rows grow southward)
    if (dx !== dx || dy !== dy || at(x, y) !== at(x, y)) { slope[k] = NaN; aspect[k] = NaN; continue; }
    slope[k] = Math.atan(Math.hypot(dx, dy)) / DEG;
    // Downhill = minus the gradient; north = -y.
    aspect[k] = dx === 0 && dy === 0 ? -1 : (Math.atan2(-dx, dy) / DEG + 360) % 360;
  }
  return { slope, aspect };
}

/**
 * Curvature as second derivatives of height (1/m). Positive = concave (a hollow, height rises around), negative =
 * convex (a crest). `total` is the Laplacian, (sum of the 4 neighbors - 4 * center) / cell^2 (4-neighbor, needs
 * only those). `profile` (along the line of steepest slope) and `plan` (across it) come from the Zevenbergen and
 * Thorne (1987, Earth Surf. Process. Landforms 12) partial quadratic and need all 8 neighbors; both are NaN where the
 * slope is zero but the ground is not plane (no direction), and 0 on a perfect plane.
 */
export function curvature(grid: ElevationGrid, opts: EdgeOptions = {}): { total: Float32Array; profile: Float32Array; plan: Float32Array } {
  const at = sampler(grid, opts.edge), { width: w, height: h, cellSize: L } = grid;
  const total = new Float32Array(w * h), profile = new Float32Array(w * h), plan = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x;
    const z5 = at(x, y), z2 = at(x, y - 1), z8 = at(x, y + 1), z4 = at(x - 1, y), z6 = at(x + 1, y);
    total[k] = (z2 + z8 + z4 + z6 - 4 * z5) / (L * L);
    const z1 = at(x - 1, y - 1), z3 = at(x + 1, y - 1), z7 = at(x - 1, y + 1), z9 = at(x + 1, y + 1);
    // Zevenbergen and Thorne: z = D x^2 + E y^2 + F xy + G x + H y + I, x east, y north (row 0 is north).
    const D = ((z4 + z6) / 2 - z5) / (L * L), E = ((z2 + z8) / 2 - z5) / (L * L), F = (-z1 + z3 + z7 - z9) / (4 * L * L);
    const G = (z6 - z4) / (2 * L), H = (z2 - z8) / (2 * L);
    const gg = G * G + H * H;
    if (gg === 0) {
      const flat = D === 0 && E === 0 && F === 0;
      profile[k] = flat ? 0 : NaN; plan[k] = flat ? 0 : NaN;
      if (D !== D || E !== E || F !== F) { profile[k] = NaN; plan[k] = NaN; }
      continue;
    }
    // Second derivative along the gradient (profile) and across it (plan).
    profile[k] = (2 * D * G * G + 2 * F * G * H + 2 * E * H * H) / gg;
    plan[k] = (2 * D * H * H - 2 * F * G * H + 2 * E * G * G) / gg;
  }
  return { total, profile, plan };
}

/** The TRI formula: 'wilson' (the mean absolute difference) or 'riley' (the root of the summed squares); see `tri`. */
export type TriMethod = 'wilson' | 'riley';
/**
 * Terrain Ruggedness Index in meters. 'wilson' (default, as in GDAL): the mean absolute
 * height difference to the 8 neighbors (Wilson et al. 2007, Marine Geodesy 30). 'riley': the square root of the sum of
 * squared differences (Riley, DeGloria and Elliot 1999, Intermountain J. Sci. 5), the original definition.
 */
export function tri(grid: ElevationGrid, opts: EdgeOptions & { method?: TriMethod } = {}): Float32Array {
  const at = sampler(grid, opts.edge), { width: w, height: h } = grid, riley = opts.method === 'riley';
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = at(x, y);
    let s = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      if (!i && !j) continue;
      const d = at(x + i, y + j) - c;
      s += riley ? d * d : Math.abs(d);
    }
    out[y * w + x] = riley ? Math.sqrt(s) : s / 8;
  }
  return out;
}

/**
 * Topographic Position Index in meters: the cell's height minus the mean height of its neighborhood (Weiss 2001,
 * "Topographic position and landforms analysis", ESRI User Conference; Jenness 2006 for the GIS forms). The window is
 * the square of cells at offsets -radius, -radius + step, ... up to radius in x and y, without the cell itself.
 * radius 1, step 1 (default) is GDAL's TPI (the 8 neighbors); a larger radius with a coarser step reads a wider ring
 * cheaply (for example ~150 m with step = radius / 4). Positive = above its surroundings (ridge), negative = below.
 */
export function tpi(grid: ElevationGrid, opts: EdgeOptions & { radius?: number; step?: number } = {}): Float32Array {
  const radius = Math.max(1, Math.round(opts.radius ?? 1)), step = Math.max(1, Math.round(opts.step ?? 1));
  const at = sampler(grid, opts.edge), { width: w, height: h } = grid;
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, n = 0;
    for (let j = -radius; j <= radius; j += step) for (let i = -radius; i <= radius; i += step) {
      if (i || j) { s += at(x + i, y + j); n++; }
    }
    out[y * w + x] = n ? at(x, y) - s / n : NaN;
  }
  return out;
}

/** The 8 search directions of the horizon searches, (dx, dy) in cells, E, SE, S, SW, W, NW, N, NE (y grows southward). */
export const DIRECTIONS_8: ReadonlyArray<readonly [number, number]> = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
/** The distances in cells looked at along each direction by default (the largest is the search radius). */
export const SVF_STEPS: readonly number[] = [1, 2, 4, 8, 16];

/**
 * Sky View Factor, 0..1 (1 = sees the whole sky: level ground and crests; low = enclosed: gorges, pits). In 8
 * directions the highest horizon angle within the search is taken (never below the horizontal) and
 * SVF = 1 - mean(sin(horizon angle)), after Zaksek, Ostir and Kokalj 2011 (Remote Sensing 3(2):398-415, building on the
 * openness of Yokoyama et al. 2002, Photogramm. Eng. Remote Sens. 68(3)). Distances are those of `steps` (cells).
 * With edge 'nan' a cell whose search leaves the grid, or meets no data, is NaN; with 'extend' the search stops at the
 * edge and skips no-data samples (the horizon seen is then a lower bound).
 */
export function skyViewFactor(grid: ElevationGrid, opts: EdgeOptions & { steps?: readonly number[] } = {}): Float32Array {
  const steps = opts.steps ?? SVF_STEPS, edge = opts.edge ?? 'nan';
  const at = sampler(grid, 'nan'), { width: w, height: h, cellSize: cell } = grid;
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = at(x, y);
    if (c !== c) { out[y * w + x] = NaN; continue; }
    let sky = 0, bad = false;
    for (const [dx, dy] of DIRECTIONS_8) {
      let best = 0;
      for (const s of steps) {
        const xx = x + dx * s, yy = y + dy * s;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) { if (edge === 'nan') bad = true; break; }
        const v = at(xx, yy);
        if (v !== v) { if (edge === 'nan') { bad = true; break; } continue; }
        best = Math.max(best, Math.atan2(v - c, s * cell * Math.hypot(dx, dy)));
      }
      if (bad) break;
      sky += 1 - Math.sin(best);
    }
    out[y * w + x] = bad ? NaN : sky / DIRECTIONS_8.length;
  }
  return out;
}

/** Geomorphon landform codes: the index into GEOMORPHONS (classes.ts). */
export const GEOMORPHON_IDS = ['flat', 'peak', 'ridge', 'shoulder', 'spur', 'slope', 'hollow', 'footslope', 'valley', 'pit'] as const;
/** The code of a cell with no landform (no data, or a search that left the grid). */
export const GEOMORPHON_NONE = 255;

/**
 * Landforms in the manner of geomorphons (Jasiewicz and Stepinski 2013, Geomorphology 182:147-156): in 8 directions the
 * terrain within `radius` cells is higher (+), lower (-) or level (the line of sight stays within `flatDeg`); the
 * counts of higher and lower directions name one of ten forms. This is a simplified, count-based reading with a
 * fixed-step search, NOT the full 498-pattern lookup of GRASS r.geomorphon, so forms can differ at the margins.
 * Returns codes into GEOMORPHON_IDS (255 = none). With edge 'nan' a search that leaves the grid or meets no data gives
 * 255; with 'extend' it stops at the edge and uses the directions that had samples.
 */
export function geomorphons(grid: ElevationGrid, opts: EdgeOptions & { radius?: number; flatDeg?: number } = {}): Uint8Array {
  const radius = Math.max(1, Math.round(opts.radius ?? 10)), flat = Math.tan((opts.flatDeg ?? 1) * DEG), edge = opts.edge ?? 'nan';
  const at = sampler(grid, 'nan'), { width: w, height: h, cellSize: cell } = grid;
  const out = new Uint8Array(w * h).fill(GEOMORPHON_NONE);
  const code = (id: (typeof GEOMORPHON_IDS)[number]) => GEOMORPHON_IDS.indexOf(id);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = at(x, y);
    if (c !== c) continue;
    let hi = 0, lo = 0, bad = false;
    for (const [dx, dy] of DIRECTIONS_8) {
      let up = -Infinity, down = Infinity;
      for (let s = 1; s <= radius; s++) {
        const xx = x + dx * s, yy = y + dy * s;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) { if (edge === 'nan') bad = true; break; }
        const v = at(xx, yy);
        if (v !== v) { if (edge === 'nan') { bad = true; break; } continue; }
        const g = (v - c) / (s * cell * Math.hypot(dx, dy));
        up = Math.max(up, g); down = Math.min(down, g);
      }
      if (bad) break;
      if (up === -Infinity) continue;
      if (up > flat && -down <= up) hi++; else if (down < -flat) lo++;
    }
    if (bad) continue;
    const id = hi === 0 && lo === 0 ? 'flat' : hi === 0 && lo >= 6 ? 'peak' : hi <= 1 && lo >= 5 ? 'ridge' : hi === 0 ? 'shoulder'
      : lo === 0 && hi >= 6 ? 'pit' : lo <= 1 && hi >= 5 ? 'valley' : lo === 0 ? 'footslope' : lo >= hi + 3 ? 'spur' : hi >= lo + 3 ? 'hollow' : 'slope';
    out[y * w + x] = code(id);
  }
  return out;
}
