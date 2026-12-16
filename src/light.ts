// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// Relief with no light direction, blended from three pre-computed layers (texture shading, sky view factor and a
// hillshade averaged over many azimuths, each as 8-bit pixels). A weighted sum, then a window lo..hi.

/** How `lightShade` and `lightPixel` blend the three layers. */
export interface LightLook {
  /** The weight of the texture shading layer (red channel). */
  texture: number;
  /** The weight of the sky view factor layer (green channel). */
  sky: number;
  /** The weight of the hillshade layer (blue channel). */
  hillshade: number;
  /** The window of the weighted sum mapped to shade 0..1: `lo` gives shade 0. */
  lo: number;
  /** The weighted sum (0..1) that gives shade 1. */
  hi: number;
  /** The strength 0..1 of the darkening in hollows (shade below 0.5). */
  shadow: number;
  /** The strength 0..1 of the lift on ridges (shade above 0.5). */
  light: number;
}
/** The default weights, window and strengths. */
export const LIGHT_LOOK: LightLook = { texture: 0.45, sky: 0.2, hillshade: 0.2, lo: 0.18, hi: 0.82, shadow: 0.55, light: 0.25 };

/** The shade 0..1 of one pixel of the three layers (r, g, b = texture, sky, hillshade, 0..255). Weights are used as given. */
export function lightShade(r: number, g: number, b: number, k: LightLook = LIGHT_LOOK): number {
  const s = (k.texture * r + k.sky * g + k.hillshade * b) / 255;
  return Math.min(1, Math.max(0, (s - k.lo) / Math.max(k.hi - k.lo, 1e-6)));
}

/** The overlay pixel for a shade: black with alpha below the middle, white with alpha above (RGBA 0..255). */
export function lightPixel(shade: number, k: LightLook = LIGHT_LOOK): [number, number, number, number] {
  return shade < 0.5 ? [0, 0, 0, Math.round((0.5 - shade) * 2 * k.shadow * 255)] : [255, 255, 255, Math.round((shade - 0.5) * 2 * k.light * 255)];
}
