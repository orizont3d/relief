// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { ASPECT_COLORS, aspectSector, colorize, contourInterval, csColor, geomorphonClass, renderRelief, slopeClass } from '../src/index.js';
import { make } from './helpers.js';

const plane = (toward: 'east' | 'north', rise: number) => make(5, 5, 10, (x, y) => (toward === 'east' ? x : -y) * rise);
const alpha = (px: Uint8ClampedArray, k: number) => px[k * 4 + 3];
const px = (a: Uint8ClampedArray, k: number) => [...a.slice(k * 4, k * 4 + 4)];

describe('classes', () => {
  it('slope class, aspect sector and landform lookups; NaN is null', () => {
    expect([0, 1.99, 2, 4.9, 34, 35, 89, 90, 95].map(slopeClass)).toEqual([0, 0, 1, 1, 5, 6, 6, 6, 6]);
    expect(slopeClass(NaN)).toBeNull();
    expect([0, 22, 23, 90, 337, 338, 359.9].map(aspectSector)).toEqual([0, 0, 1, 2, 7, 0, 0]);
    expect(aspectSector(-1)).toBe(-1);
    expect(aspectSector(NaN)).toBeNull();
    expect(geomorphonClass(1)?.id).toBe('peak');
    expect(geomorphonClass(255)).toBeNull();
    expect(ASPECT_COLORS).toHaveLength(8);
  });
});

describe('color renderings', () => {
  it('colors: gentle green, steep red, flat gray; every valid pixel opaque, NaN transparent', () => {
    const c = colorize(Float32Array.of(1, 40, NaN), 'slope');
    expect(px(c, 0)).toEqual([0x1a, 0x98, 0x50, 255]);
    expect(px(c, 1)).toEqual([0x7f, 0, 0, 255]);
    expect(px(c, 2)).toEqual([0, 0, 0, 0]);
    expect([...colorize(Float32Array.of(-1), 'aspect').slice(0, 3)]).toEqual([0xbd, 0xbd, 0xbd]);
  });
  it('a rendered slope: the middle of a 45 degree plane is steep red; with edge "nan" the border is transparent', () => {
    expect(px(renderRelief('slope', plane('east', 10)), 12)).toEqual([0x7f, 0, 0, 255]);
    expect(alpha(renderRelief('slope', plane('east', 10), { edge: 'nan' }), 0)).toBe(0);
    expect(alpha(renderRelief('slope', plane('east', 10)), 0)).toBe(255);
  });
  const ramp = make(10, 10, 10, (x) => x * 7);
  it('contours: drawn where a band changes, nothing on flat ground', () => {
    expect(contourInterval(15)).toBe(10);
    const c = renderRelief('contours', ramp);
    const drawn = Array.from({ length: 100 }, (_, k) => alpha(c, k)).filter((a) => a > 0).length;
    expect(drawn).toBeGreaterThan(0);
    expect(drawn).toBeLessThan(100);
    expect(renderRelief('contours', make(10, 10, 10, () => 0)).some((v) => v !== 0)).toBe(false);
  });
  it('TRI: flat ground is faint, a cliff rugged and nearly opaque', () => {
    const cliff = make(10, 10, 10, (x) => (x < 5 ? 0 : 60));
    expect(alpha(renderRelief('tri', make(10, 10, 10, () => 0)), 55)).toBe(60);
    expect(alpha(renderRelief('tri', cliff), 54)).toBeGreaterThan(220);
  });
  it('TPI and curvature: a peak is warm and light, a pit cool and dark', () => {
    const peak = make(10, 10, 10, (x, y) => (x === 5 && y === 5 ? 50 : 0)), pit = make(10, 10, 10, (x, y) => (x === 5 && y === 5 ? -50 : 0));
    const warm = px(renderRelief('tpi', peak), 55), cool = px(renderRelief('tpi', pit), 55);
    expect(warm[0]).toBeGreaterThan(warm[2]);
    expect(cool[2]).toBeGreaterThan(cool[0]);
    expect(renderRelief('curvature', peak)[55 * 4]).toBeGreaterThan(200);
    expect(renderRelief('curvature', pit)[55 * 4]).toBeLessThan(60);
  });
  it('aspect-slope: flat gray, a steep west-facing slope in the west color', () => {
    expect(px(renderRelief('aspect-slope', make(10, 10, 10, () => 0)), 0).slice(0, 3)).toEqual([0xbd, 0xbd, 0xbd]);
    expect(px(renderRelief('aspect-slope', make(10, 10, 10, (x) => x * 20)), 55).slice(0, 3)).toEqual([0x6a, 0x3d, 0x9a]);
  });
  const N = 21, mid = 10 * N + 10;
  const cone = make(N, N, 10, (x, y) => 100 - 8 * Math.hypot(x - 10, y - 10)), bowl = make(N, N, 10, (x, y) => 8 * Math.hypot(x - 10, y - 10));
  it('geomorphons: a cone top is a peak, a bowl bottom a pit, level ground flat; rock only on steep ground', () => {
    expect(px(renderRelief('geomorphons', cone), mid).slice(0, 3)).toEqual([0x38, 0, 0]);
    expect(px(renderRelief('geomorphons', bowl), mid).slice(0, 3)).toEqual([0, 0, 0x38]);
    expect(px(renderRelief('geomorphons', make(N, N, 10, () => 0)), mid).slice(0, 3)).toEqual([0xdc, 0xdc, 0xdc]);
    expect(renderRelief('rock', plane('east', 2))[12 * 4 + 3]).toBe(0);
    expect(px(renderRelief('rock', plane('east', 20)), 12)).toEqual([224, 214, 184, 235]);
  });
  it('sky view: level ground is white, a bowl bottom much darker', () => {
    expect(px(renderRelief('svf', make(N, N, 10, () => 0)), mid)[0]).toBe(255);
    expect(px(renderRelief('svf', bowl), mid)[0]).toBeLessThan(150);
  });
  it('hachures: none on level ground, strokes on a slope', () => {
    expect(renderRelief('hachures', make(N, N, 10, () => 0)).some((v) => v !== 0)).toBe(false);
    expect(renderRelief('hachures', make(N, N, 10, (x) => x * 4)).some((v) => v !== 0)).toBe(true);
  });
  it('Swiss shading and Tanaka: the side facing the north-west light is brighter than the side turned away', () => {
    const facesWest = make(N, N, 10, (x) => x * 4), facesEast = make(N, N, 10, (x) => -x * 4 + 200);
    expect(px(renderRelief('swiss', facesWest), mid)[0]).toBeGreaterThan(px(renderRelief('swiss', facesEast), mid)[0]);
    const lit = renderRelief('tanaka', facesWest), dark = renderRelief('tanaka', facesEast);
    const brightest = (a: Uint8ClampedArray) => Math.max(...Array.from({ length: N * N }, (_, k) => a[k * 4]));
    const darkest = (a: Uint8ClampedArray) => Math.min(...Array.from({ length: N * N }, (_, k) => a[k * 4]));
    expect(brightest(lit)).toBeGreaterThan(200);
    expect(darkest(dark)).toBeLessThan(80);
  });
  it('no data stays transparent in every technique', () => {
    const g = make(N, N, 10, (x) => x * 4);
    g.data[mid] = NaN;
    for (const kind of ['slope', 'aspect', 'tri', 'tpi', 'curvature', 'svf', 'swiss', 'geomorphons', 'cs', 'tanaka', 'aspect-slope'] as const) {
      expect(alpha(renderRelief(kind, g), mid), kind).toBe(0);
    }
  });
});

describe('the CS relief', () => {
  it('colors a hollow blue, a crest red, flat ground white, and darkens with the slope', () => {
    expect(csColor(0, 30, 0)).toEqual([255, 255, 255]);
    const hollow = csColor(10, 30, 0), crest = csColor(-10, 30, 0);
    expect(hollow[2]).toBeGreaterThan(hollow[0]);
    expect(crest[0]).toBeGreaterThan(crest[2]);
    expect(csColor(0, 30, 45)).toEqual([89, 89, 89]);
  });
  it('renders a bowl with a blue bottom', () => {
    const g = make(5, 5, 1, (x, y) => (x - 2) ** 2 + (y - 2) ** 2);
    const c = px(renderRelief('cs', g), 12);
    expect(c[2]).toBeGreaterThan(c[0]);
  });
});
