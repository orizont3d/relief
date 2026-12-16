// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
/** Slope classes: [upper bound in degrees (exclusive), color], flat green to steep red, as a slope map is read. */
export const SLOPE_CLASSES: ReadonlyArray<readonly [number, string]> = [[2, '#1a9850'], [5, '#91cf60'], [10, '#d9ef8b'], [15, '#fee08b'], [25, '#fc8d59'], [35, '#d73027'], [90, '#7f0000']];
/** Aspect: eight sectors of 45 degrees centered on N, NE, E, SE, S, SW, W, NW, as a color wheel. */
export const ASPECT_COLORS: readonly string[] = ['#e31a1c', '#ff7f00', '#ffdd33', '#33a02c', '#1fb5b5', '#1f78b4', '#6a3d9a', '#e7298a'];
/** The names of the eight aspect sectors, by `aspectSector` index. */
export const ASPECT_NAMES: readonly string[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
/** The color of flat ground (no aspect). */
export const FLAT = '#bdbdbd';

/** The ten landforms of the geomorphons (Jasiewicz and Stepinski 2013) with their usual colors; index = geomorphons() code. */
export const GEOMORPHONS: ReadonlyArray<{ id: string; name: string; color: string }> = [
  { id: 'flat', name: 'flat', color: '#dcdcdc' },
  { id: 'peak', name: 'peak', color: '#380000' },
  { id: 'ridge', name: 'ridge', color: '#c80000' },
  { id: 'shoulder', name: 'shoulder', color: '#ff5014' },
  { id: 'spur', name: 'spur', color: '#fad200' },
  { id: 'slope', name: 'slope', color: '#fffadc' },
  { id: 'hollow', name: 'hollow', color: '#b4e6c8' },
  { id: 'footslope', name: 'footslope', color: '#3caaf0' },
  { id: 'valley', name: 'valley', color: '#0014ff' },
  { id: 'pit', name: 'pit', color: '#000038' },
];

/** Index into SLOPE_CLASSES of a slope in degrees; null for NaN. */
export function slopeClass(deg: number): number | null {
  if (Number.isNaN(deg)) return null;
  const k = SLOPE_CLASSES.findIndex(([d]) => deg < d);
  return k < 0 ? SLOPE_CLASSES.length - 1 : k;
}

/** The aspect sector of an aspect in degrees: 0 = N ... 7 = NW; -1 = flat (aspect -1); null for NaN. */
export function aspectSector(deg: number): number | null {
  if (Number.isNaN(deg)) return null;
  return deg < 0 ? -1 : Math.round(deg / 45) % 8;
}

/** The landform of a geomorphons() code; null for "none" (255). */
export function geomorphonClass(code: number): (typeof GEOMORPHONS)[number] | null {
  return GEOMORPHONS[code] ?? null;
}
