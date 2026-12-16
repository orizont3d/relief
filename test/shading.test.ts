// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { hillshade, hillshadeMulti } from '../src/index.js';
import { idx, make } from './helpers.js';

const S45 = Math.sin(Math.PI / 4);
describe('hillshade (Horn, as GDAL)', () => {
  it('level ground gives sin(altitude)', () => {
    const g = make(5, 5, 10, () => 100);
    expect(hillshade(g, { azimuth: 315, altitude: 45 })[12]).toBeCloseTo(S45, 6);
    expect(hillshade(g, { altitude: 30 })[12]).toBeCloseTo(0.5, 6);
  });
  it('a 45 degree slope facing the sun at 45 degrees altitude is fully lit; turned away it is dark; side-on is half', () => {
    const g = make(5, 5, 10, (x) => x * 10); // rises east, faces west
    expect(hillshade(g, { azimuth: 270, altitude: 45 })[12]).toBeCloseTo(1, 6);
    expect(hillshade(g, { azimuth: 90, altitude: 45 })[12]).toBeCloseTo(0, 6);
    expect(hillshade(g, { azimuth: 0, altitude: 45 })[12]).toBeCloseTo(S45 * S45, 6);
    expect(hillshade(g, { azimuth: 180, altitude: 45 })[12]).toBeCloseTo(S45 * S45, 6);
  });
  it('lights the flank that faces the sun and darkens the other', () => {
    const w = 9, ridge = make(w, w, 30, (x) => 500 - Math.abs(x - 4) * 60);
    const west = hillshade(ridge, { azimuth: 270, altitude: 35, edge: 'extend' });
    expect(west[idx(ridge, 2, 4)]).toBeGreaterThan(west[idx(ridge, 6, 4)]);
    const east = hillshade(ridge, { azimuth: 90, altitude: 35, edge: 'extend' });
    expect(east[idx(ridge, 6, 4)]).toBeGreaterThan(east[idx(ridge, 2, 4)]);
  });
  it('the vertical exaggeration steepens: a 5 degree-ish slope at z 3 is darker away from the sun', () => {
    const g = make(5, 5, 10, (x) => x * 2);
    expect(hillshade(g, { azimuth: 90, altitude: 45, zFactor: 3 })[12]).toBeLessThan(hillshade(g, { azimuth: 90, altitude: 45 })[12]);
  });
  it('null over wrong: NaN at the border and next to no data', () => {
    const g = make(5, 5, 10, (x, y) => (x === 2 && y === 1 ? NaN : x));
    const h = hillshade(g);
    expect(h[0]).toBeNaN();
    expect(h[12]).toBeNaN();
    expect(hillshade(make(5, 5, 10, () => 1), { edge: 'extend' })[0]).toBeCloseTo(S45, 6);
  });
});

describe('multi-directional hillshade (mean over azimuths)', () => {
  it('on a plane the mean over evenly spaced azimuths is sin(alt) * cos(slope)', () => {
    const slope = 10 * (Math.PI / 180);
    const g = make(5, 5, 10, (x) => x * 10 * Math.tan(slope));
    expect(hillshadeMulti(g, { altitude: 45 })[12]).toBeCloseTo(S45 * Math.cos(slope), 5);
    expect(hillshadeMulti(g, { altitude: 45, directions: 4 })[12]).toBeCloseTo(S45 * Math.cos(slope), 5);
  });
  it('level ground and NaN as in the single hillshade', () => {
    expect(hillshadeMulti(make(5, 5, 10, () => 0))[12]).toBeCloseTo(S45, 6);
    expect(hillshadeMulti(make(5, 5, 10, () => 0))[0]).toBeNaN();
  });
});
