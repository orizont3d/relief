// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { decodeTerrainRGB, mapboxHeight, terrariumHeight, tileMetersPerPixel } from '../src/index.js';

describe('DEM tile decoding', () => {
  it('terrarium: R*256 + G + B/256 - 32768', () => {
    expect(terrariumHeight(128, 0, 0)).toBe(0);
    expect(terrariumHeight(129, 88, 128)).toBeCloseTo(344.5, 6);
  });
  it('mapbox: -10000 + (R*65536 + G*256 + B) * 0.1', () => {
    expect(mapboxHeight(0, 0, 0)).toBe(-10000);
    expect(mapboxHeight(1, 134, 160)).toBeCloseTo(0, 6); // 65536 + 134*256 + 160 = 100000
    expect(mapboxHeight(1, 134, 170)).toBeCloseTo(1, 6);
  });
  it('decodes a tile of pixels and treats a transparent pixel as missing', () => {
    const px = Uint8ClampedArray.of(128, 0, 0, 255, 129, 88, 128, 255, 128, 0, 0, 0);
    const h = decodeTerrainRGB(px, 'terrarium');
    expect(h).toBeInstanceOf(Float32Array);
    expect([h[0], h[1]]).toEqual([0, 344.5]);
    expect(h[2]).toBeNaN();
    expect(decodeTerrainRGB(Uint8Array.of(1, 134, 170, 255), 'mapbox')[0]).toBeCloseTo(1, 4);
  });
  it('rejects a bad buffer or encoding', () => {
    expect(() => decodeTerrainRGB([1, 2, 3], 'mapbox')).toThrow(RangeError);
    expect(() => decodeTerrainRGB([1, 2, 3, 4], 'nope' as never)).toThrow(RangeError);
  });
  it('tile pixel size: the equator at zoom 0, mirrored rows, smaller toward the poles', () => {
    expect(tileMetersPerPixel(0, 0, 256)).toBeCloseTo(40075016.686 / 256, 3);
    expect(tileMetersPerPixel(1, 0, 256)).toBeCloseTo(tileMetersPerPixel(1, 1, 256), 6);
    expect(tileMetersPerPixel(1, 0, 256)).toBeLessThan(tileMetersPerPixel(0, 0, 256) / 2);
    expect(tileMetersPerPixel(10, 100, 256)).toBeLessThan(tileMetersPerPixel(10, 511, 256));
  });
});
