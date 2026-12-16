// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
/** Height in meters of a Terrarium pixel (Mapzen / AWS terrain tiles): R * 256 + G + B / 256 - 32768. */
export const terrariumHeight = (r: number, g: number, b: number): number => r * 256 + g + b / 256 - 32768;

/** Height in meters of a Mapbox Terrain-RGB pixel (also MapTiler and others): -10000 + (R * 65536 + G * 256 + B) * 0.1. */
export const mapboxHeight = (r: number, g: number, b: number): number => -10000 + (r * 65536 + g * 256 + b) * 0.1;

/**
 * Turn the RGBA pixels of a DEM tile into a height grid (Float32Array, one value per pixel, meters).
 * A fully transparent pixel (alpha 0) is no data and becomes NaN. Throws a RangeError when the length is not a
 * multiple of 4 or the encoding is unknown.
 */
export function decodeTerrainRGB(rgba: ArrayLike<number>, encoding: 'mapbox' | 'terrarium'): Float32Array {
  if (rgba.length % 4 !== 0) throw new RangeError('relief: decodeTerrainRGB: rgba length must be a multiple of 4');
  const decode = encoding === 'mapbox' ? mapboxHeight : encoding === 'terrarium' ? terrariumHeight : null;
  if (!decode) throw new RangeError(`relief: decodeTerrainRGB: unknown encoding "${String(encoding)}"`);
  const out = new Float32Array(rgba.length / 4);
  for (let i = 0; i < out.length; i++) {
    const k = i * 4;
    out[i] = rgba[k + 3] === 0 ? NaN : decode(rgba[k], rgba[k + 1], rgba[k + 2]);
  }
  return out;
}

/** Meters per pixel of a Web Mercator tile `size` px wide at zoom z, at the latitude of the center of tile row y. */
export function tileMetersPerPixel(z: number, y: number, size: number): number {
  const n = Math.PI - (2 * Math.PI * (y + 0.5)) / 2 ** z;
  const lat = Math.atan(Math.sinh(n));
  return (40075016.686 * Math.cos(lat)) / (2 ** z * size);
}
