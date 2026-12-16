// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import type { ElevationGrid } from '../src/grid.js';

/** A synthetic grid whose height at column x, row y (row 0 = north, rows grow southwards) is f(x, y). */
export function make(w: number, h: number, cellSize: number, f: (x: number, y: number) => number, noData?: number): ElevationGrid {
  return { data: Float32Array.from({ length: w * h }, (_, k) => f(k % w, Math.floor(k / w))), width: w, height: h, cellSize, noData };
}
export const idx = (g: ElevationGrid, x: number, y: number): number => y * g.width + x;
