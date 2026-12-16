// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// A relief picture in three cumulative steps (heights as gray, plus a color ramp by height, plus the hillshade).
import { rampAt, rgb } from './color.js';
import { type ElevationGrid } from './grid.js';
import { hillshade } from './shading.js';

/**
 * The lowest and highest height, ignoring NaN and `noData` (the grid's "no data" value, when it has one); a flat grid
 * gets a 1 m span so nothing divides by zero.
 */
export function heightRange(heights: ArrayLike<number>, noData?: number): { min: number; max: number } {
  let min = Infinity, max = -Infinity;
  for (let i = 0; i < heights.length; i++) { const h = heights[i]; if (Number.isNaN(h) || h === noData) continue; if (h < min) min = h; if (h > max) max = h; }
  if (!Number.isFinite(min)) return { min: 0, max: 1 };
  return max - min < 1 ? { min, max: min + 1 } : { min, max };
}

/** The colors of `reliefSteps`. A color that is not hex is read as black. */
export interface ReliefLook {
  /** The color ramp ('#rrggbb' stops), low to high. */
  ramp: string[];
  /** The color the hillshade darkens toward ('#rrggbb'). */
  shadow: string;
  /** The color the hillshade lightens toward ('#rrggbb'). */
  highlight: string;
  /** How much the shade darkens / lightens the color (0..1). */
  strength: number;
}

/**
 * The three steps as RGBA buffers: heights as gray, the ramp by height, the ramp with the hillshade. Cells with no
 * height (NaN or `grid.noData`) are transparent and stay out of the height range. The light is never lower than `minAltitude` degrees (default 15) so forms still read at night.
 */
export function reliefSteps(grid: ElevationGrid, look: ReliefLook, sun: { azimuth: number; altitude: number }, exaggeration = 1, minAltitude = 15): [Uint8ClampedArray, Uint8ClampedArray, Uint8ClampedArray] {
  const { width: w, height: h } = grid, heights = grid.data;
  const { min, max } = heightRange(heights, grid.noData);
  const ramp = look.ramp.map(rgb), sh = rgb(look.shadow), hi = rgb(look.highlight);
  const shade = hillshade(grid, { azimuth: sun.azimuth, altitude: Math.max(minAltitude, sun.altitude), zFactor: exaggeration, edge: 'extend' });
  const gray = new Uint8ClampedArray(w * h * 4), color = new Uint8ClampedArray(w * h * 4), shaded = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const v = heights[i];
    if (Number.isNaN(v) || v === grid.noData) continue;
    const t = (v - min) / (max - min), g = Math.round(40 + 200 * t);
    gray.set([g, g, g, 255], i * 4);
    const c = rampAt(ramp, t);
    color.set([c[0], c[1], c[2], 255], i * 4);
    // Shade below 0.5 blends toward the shadow color, above it toward the highlight; the strength scales both.
    const s = (shade[i] - 0.5) * 2 * look.strength, target = s < 0 ? sh : hi, k = Math.abs(s);
    shaded.set(Number.isNaN(s) ? [c[0], c[1], c[2], 255] : [c[0] + (target[0] - c[0]) * k, c[1] + (target[1] - c[1]) * k, c[2] + (target[2] - c[2]) * k, 255], i * 4);
  }
  return [gray, color, shaded];
}
