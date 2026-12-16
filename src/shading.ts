// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import { DEG, sampler, type EdgeOptions, type ElevationGrid } from './grid.js';

/** Options for `hillshade`; `hillshadeMulti` takes them without `azimuth`. */
export interface HillshadeOptions extends EdgeOptions {
  /** Degrees clockwise from north the light comes from (default 315, northwest). */
  azimuth?: number;
  /** Degrees above the horizon (default 45). */
  altitude?: number;
  /** Vertical exaggeration (default 1). */
  zFactor?: number;
}

/**
 * Hillshade 0..1 (Horn's slope and aspect, the formula of GDAL's gdaldem hillshade, shade clamped at 0): the cosine of
 * the angle between the surface normal and the light. Level ground gives sin(altitude). NaN where the cell or a needed
 * neighbor is missing.
 */
export function hillshade(grid: ElevationGrid, opts: HillshadeOptions = {}): Float32Array {
  const out = new Float32Array(grid.width * grid.height);
  shadeInto(out, grid, opts.azimuth ?? 315, opts.altitude ?? 45, opts.zFactor ?? 1, opts.edge, 1);
  return out;
}

/**
 * Multi-directional hillshade 0..1: the mean of `directions` hillshades lit from evenly spaced azimuths (default 16)
 * at one altitude, so no slope is lost in a shadow. Own method (a plain average; not GDAL's weighted 4-azimuth
 * -multidirectional, and not Imhof's manual shading).
 */
export function hillshadeMulti(grid: ElevationGrid, opts: Omit<HillshadeOptions, 'azimuth'> & { directions?: number } = {}): Float32Array {
  const n = Math.max(1, Math.round(opts.directions ?? 16)), { width: w, height: h } = grid;
  const out = new Float32Array(w * h);
  for (let i = 0; i < n; i++) shadeInto(out, grid, (360 * i) / n, opts.altitude ?? 45, opts.zFactor ?? 1, opts.edge, 1 / n);
  return out;
}

function shadeInto(out: Float32Array, grid: ElevationGrid, azimuth: number, altitude: number, z: number, edge: EdgeOptions['edge'], weight: number): void {
  const at = sampler(grid, edge), { width: w, height: h, cellSize: mpp } = grid;
  const alt = altitude * DEG;
  // GDAL's convention: the azimuth measured from the x axis, so 360 - azimuth + 90.
  const az = ((((360 - azimuth + 90) % 360) + 360) % 360) * DEG;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = at(x - 1, y - 1), b = at(x, y - 1), c = at(x + 1, y - 1), d = at(x - 1, y), f = at(x + 1, y), g = at(x - 1, y + 1), hh = at(x, y + 1), i = at(x + 1, y + 1);
    const dzdx = (((c + 2 * f + i) - (a + 2 * d + g)) * z) / (8 * mpp), dzdy = (((g + 2 * hh + i) - (a + 2 * b + c)) * z) / (8 * mpp);
    const slope = Math.atan(Math.hypot(dzdx, dzdy)), aspect = Math.atan2(dzdy, -dzdx);
    const v = Math.sin(alt) * Math.cos(slope) + Math.cos(alt) * Math.sin(slope) * Math.cos(az - aspect);
    const k = y * w + x;
    out[k] = at(x, y) !== at(x, y) ? NaN : (out[k] === out[k] ? out[k] : 0) + weight * Math.min(1, Math.max(0, v));
  }
}
