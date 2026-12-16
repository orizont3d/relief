// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
/** An elevation grid: row-major heights in meters, row 0 is the northern row, cells are square. */
export interface ElevationGrid {
  /** The heights in meters, `width * height` values, row by row from the north. */
  data: Float32Array | Float64Array;
  /** Cells per row (a positive integer). */
  width: number;
  /** Rows (a positive integer). */
  height: number;
  /** Cell size in meters (the ground distance between two neighboring cell centers). */
  cellSize: number;
  /** A value that means "no data" (NaN always does). */
  noData?: number;
}

/**
 * What to do at the grid's border, where a neighbor does not exist.
 * - `'nan'` (default): the cell has no answer, so it is NaN. Nothing is invented.
 * - `'extend'`: use what is there (repeat the edge cell for 3x3 and window operators, stop the search at the edge for
 *   horizon searches). The result near the border is an estimate, not a measurement.
 * A cell whose own value or whose needed neighbor is no data is NaN in both modes.
 */
export type EdgeMode = 'nan' | 'extend';
/** The border handling of an operator. */
export interface EdgeOptions {
  /** What to do at the grid's border (default 'nan'). */
  edge?: EdgeMode;
}

function checkGrid(g: ElevationGrid): void {
  if (!Number.isInteger(g.width) || !Number.isInteger(g.height) || g.width < 1 || g.height < 1) throw new RangeError('relief: width and height must be positive integers');
  if (g.data.length !== g.width * g.height) throw new RangeError(`relief: data has ${g.data.length} values, expected ${g.width * g.height}`);
  if (!(g.cellSize > 0) || !Number.isFinite(g.cellSize)) throw new RangeError('relief: cellSize must be a positive number of meters');
}

/** A reader of the grid: height at (x, y), NaN for no data; outside the grid NaN, or the nearest edge cell when `edge` is 'extend'. */
export function sampler(g: ElevationGrid, edge: EdgeMode = 'nan'): (x: number, y: number) => number {
  checkGrid(g);
  const { data, width: w, height: h, noData } = g;
  const clamp = edge === 'extend';
  return (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) {
      if (!clamp) return NaN;
      x = Math.min(w - 1, Math.max(0, x)); y = Math.min(h - 1, Math.max(0, y));
    }
    const v = data[y * w + x];
    return v !== v || v === noData ? NaN : v;
  };
}

export const DEG = Math.PI / 180;
