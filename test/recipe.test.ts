// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { heightRange, lightPixel, lightShade, LIGHT_LOOK, parseHex, rampAt, reliefSteps, rgb } from '../src/index.js';
import { make } from './helpers.js';

describe('color helpers and the recipe', () => {
  it('reads colors and walks the ramp from its first stop to its last', () => {
    expect(rgb('#0b6f86')).toEqual([11, 111, 134]);
    expect(rgb('#fff')).toEqual([255, 255, 255]);
    expect(parseHex('nonsense')).toBeNull();
    const ramp = [[0, 0, 0], [100, 100, 100], [200, 0, 0]] as [number, number, number][];
    expect(rampAt(ramp, 0)).toEqual([0, 0, 0]);
    expect(rampAt(ramp, 1)).toEqual([200, 0, 0]);
    expect(rampAt(ramp, 0.25)).toEqual([50, 50, 50]);
    expect(rampAt(ramp, 2)).toEqual([200, 0, 0]);
  });
  it('finds the range, with a span for a flat tile and NaN ignored', () => {
    expect(heightRange(new Float32Array([300, NaN, 420, 350]))).toEqual({ min: 300, max: 420 });
    expect(heightRange(new Float32Array([5, 5, 5]))).toEqual({ min: 5, max: 6 });
    expect(heightRange(new Float32Array([NaN]))).toEqual({ min: 0, max: 1 });
  });
  const look = { ramp: ['#000000', '#ffffff'], shadow: '#000000', highlight: '#ffffff', strength: 0.5 };
  it('draws three pictures: gray by height, the ramp by height, the ramp shaded', () => {
    const slope = make(5, 5, 30, (x) => 100 + x * 50);
    const [gray, color, shaded] = reliefSteps(slope, look, { azimuth: 270, altitude: 40 });
    expect(gray[0]).toBe(40); expect(gray[4 * 4]).toBe(240); expect(gray[3]).toBe(255);
    expect(color[0]).toBe(0); expect(color[4 * 4]).toBe(255); expect(color[2 * 4]).toBe(128);
    // A slope rising to the east faces west: lit from the west it is brighter than the plain color, from the east darker.
    expect(shaded[2 * 4]).toBeGreaterThan(color[2 * 4]);
    const [, , away] = reliefSteps(slope, look, { azimuth: 90, altitude: 40 });
    expect(away[2 * 4]).toBeLessThan(color[2 * 4]);
    // At night the light stays low but on.
    const [, , night] = reliefSteps(slope, look, { azimuth: 270, altitude: -20 });
    expect(night[2 * 4]).toBeGreaterThan(color[2 * 4]);
  });
  it('null over wrong: a cell with no height is transparent in all three pictures', () => {
    const g = make(5, 5, 30, (x) => x * 50);
    g.data[12] = NaN;
    for (const p of reliefSteps(g, look, { azimuth: 270, altitude: 40 })) expect(p[12 * 4 + 3]).toBe(0);
  });
  it('null over wrong: the noData value is no height, so it neither shows nor stretches the ramp', () => {
    const withNaN = make(5, 5, 30, (x) => 100 + x * 50), withNoData = make(5, 5, 30, (x) => 100 + x * 50, -32768);
    withNaN.data[12] = NaN; withNoData.data[12] = -32768;
    const a = reliefSteps(withNaN, look, { azimuth: 270, altitude: 40 }), b = reliefSteps(withNoData, look, { azimuth: 270, altitude: 40 });
    for (let k = 0; k < 3; k++) { expect(b[k][12 * 4 + 3]).toBe(0); expect([...b[k]]).toEqual([...a[k]]); }
    expect(b[0][0]).toBe(40); // the lowest real height is still the dark end
    expect(heightRange(withNoData.data, -32768)).toEqual({ min: 100, max: 300 });
  });
});

describe('relief with no light direction', () => {
  it('weights the three layers and windows the result', () => {
    const k = LIGHT_LOOK;
    expect(lightShade(0, 0, 0, k)).toBe(0);
    expect(lightShade(255, 255, 255, k)).toBeCloseTo(Math.min(1, (0.85 - 0.18) / 0.64), 9);
    expect(lightShade(255, 0, 0, { ...k, texture: 1, sky: 0, hillshade: 0, lo: 0, hi: 1 })).toBe(1);
  });
  it('darkens the hollows, lifts the ridges, leaves the middle clear', () => {
    expect(lightPixel(0.5)[3]).toBe(0);
    expect(lightPixel(0)).toEqual([0, 0, 0, Math.round(0.55 * 255)]);
    expect(lightPixel(1)[0]).toBe(255);
  });
});
