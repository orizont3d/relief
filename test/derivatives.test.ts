// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { curvature, geomorphons, GEOMORPHON_IDS, GEOMORPHON_NONE, skyViewFactor, slopeAspect, tpi, tri } from '../src/index.js';
import { idx, make } from './helpers.js';

const code = (id: string) => GEOMORPHON_IDS.indexOf(id as never);
const east = (rise: number, cell = 10) => make(5, 5, cell, (x) => x * rise); // rising east
const north = (rise: number) => make(5, 5, 10, (_x, y) => -y * rise); // rising north (row 0 is north)

describe('slope and aspect (Horn 3x3)', () => {
  it('a plane rising 10 m per 10 m cell is 45 degrees, one rising tan(30 deg) per cell is 30', () => {
    expect(slopeAspect(east(10)).slope[idx(east(10), 2, 2)]).toBeCloseTo(45, 5);
    const g = east(10 * Math.tan(Math.PI / 6));
    expect(slopeAspect(g).slope[12]).toBeCloseTo(30, 4);
  });
  it('a diagonal plane (1 m east and 1 m north per 10 m cell) is atan(sqrt 2 / 10) and faces south-west', () => {
    const g = make(5, 5, 10, (x, y) => x - y);
    const { slope, aspect } = slopeAspect(g);
    expect(slope[12]).toBeCloseTo((Math.atan(Math.SQRT2 / 10) * 180) / Math.PI, 5);
    expect(aspect[12]).toBeCloseTo(225, 5);
  });
  it('aspect is the way the slope faces: rising east faces west, rising north faces south, and so on', () => {
    expect(slopeAspect(east(1)).aspect[12]).toBeCloseTo(270, 6);
    expect(slopeAspect(north(1)).aspect[12]).toBeCloseTo(180, 6);
    expect(slopeAspect(make(5, 5, 10, (x) => -x)).aspect[12]).toBeCloseTo(90, 6);
    expect(slopeAspect(make(5, 5, 10, (_x, y) => y)).aspect[12]).toBeCloseTo(0, 6);
  });
  it('flat ground: slope 0, aspect -1 (no direction)', () => {
    const { slope, aspect } = slopeAspect(make(5, 5, 10, () => 7));
    expect(slope[12]).toBe(0);
    expect(aspect[12]).toBe(-1);
  });
  it('null over wrong: the border is NaN by default, and a no-data neighbor makes NaN, never 0', () => {
    const g = east(1);
    const { slope } = slopeAspect(g);
    expect(slope[0]).toBeNaN();
    expect(slope[idx(g, 4, 2)]).toBeNaN();
    expect(slope[12]).not.toBeNaN();
    const hole = make(5, 5, 10, (x, y) => (x === 2 && y === 1 ? -9999 : x), -9999);
    const s = slopeAspect(hole).slope;
    expect(s[12]).toBeNaN(); // (2,2) has the hole to its north
    expect(s[idx(hole, 2, 1)]).toBeNaN(); // the hole itself
    expect(s[idx(hole, 1, 2)]).toBeNaN(); // a diagonal neighbor of the hole
    expect(s[idx(hole, 2, 3)]).not.toBeNaN(); // out of its reach
    const nan = make(5, 5, 10, (x, y) => (x === 3 && y === 2 ? NaN : x));
    expect(slopeAspect(nan).slope[12]).toBeNaN();
  });
  it('edge "extend" repeats the border cell and gives a value there', () => {
    const s = slopeAspect(east(1), { edge: 'extend' }).slope;
    expect(s[0]).not.toBeNaN();
    expect(s[12]).toBeCloseTo(slopeAspect(east(1)).slope[12], 9);
  });
  it('validates the grid', () => {
    expect(() => slopeAspect({ data: new Float32Array(3), width: 2, height: 2, cellSize: 1 })).toThrow(RangeError);
    expect(() => slopeAspect({ data: new Float32Array(4), width: 2, height: 2, cellSize: 0 })).toThrow(RangeError);
  });
});

describe('curvature (positive = hollow)', () => {
  it('a parabola z = (x-2)^2, cell 1, at x = 3: Laplacian 2, profile 2, plan 0', () => {
    const g = make(5, 5, 1, (x) => (x - 2) ** 2);
    const c = curvature(g);
    const k = idx(g, 3, 2);
    expect(c.total[k]).toBeCloseTo(2, 6);
    expect(c.profile[k]).toBeCloseTo(2, 6);
    expect(c.plan[k]).toBeCloseTo(0, 6);
  });
  it('the cell size scales it: z = 0.05 X^2 (X in meters) has second derivative 0.1', () => {
    const g = make(5, 5, 10, (x) => 0.05 * (10 * (x - 2)) ** 2);
    expect(curvature(g).total[idx(g, 3, 2)]).toBeCloseTo(0.1, 5);
    expect(curvature(g).profile[idx(g, 3, 2)]).toBeCloseTo(0.1, 5);
  });
  it('a paraboloid x^2 + y^2 at (3, 2): total 4, profile 2, plan 2; a dome is the same with the signs reversed', () => {
    const bowl = make(5, 5, 1, (x, y) => (x - 2) ** 2 + (y - 2) ** 2), dome = make(5, 5, 1, (x, y) => -((x - 2) ** 2 + (y - 2) ** 2));
    const k = idx(bowl, 3, 2);
    const b = curvature(bowl), d = curvature(dome);
    expect([b.total[k], b.profile[k], b.plan[k]].map((v) => Math.round(v * 1e6) / 1e6)).toEqual([4, 2, 2]);
    expect([d.total[k], d.profile[k], d.plan[k]].map((v) => Math.round(v * 1e6) / 1e6)).toEqual([-4, -2, -2]);
  });
  it('a plane has no curvature; a bowl bottom has total curvature but no profile / plan direction (NaN)', () => {
    const p = curvature(east(3));
    expect([p.total[12], p.profile[12], p.plan[12]]).toEqual([0, 0, 0]);
    const bowl = make(5, 5, 1, (x, y) => (x - 2) ** 2 + (y - 2) ** 2), c = curvature(bowl);
    expect(c.total[12]).toBeCloseTo(4, 6);
    expect(c.profile[12]).toBeNaN();
    expect(curvature(bowl).total[0]).toBeNaN(); // border
  });
});

describe('TRI', () => {
  const peak = make(5, 5, 10, (x, y) => (x === 2 && y === 2 ? 50 : 0));
  it('a 50 m peak over level ground: 50 m (mean absolute difference), sqrt(8 * 2500) m (Riley)', () => {
    expect(tri(peak)[12]).toBeCloseTo(50, 6);
    expect(tri(peak, { method: 'riley' })[12]).toBeCloseTo(Math.sqrt(20000), 4);
  });
  it('a plane rising 10 m per cell along x: (4 * 10 + 2 * 10) / 8 = 7.5 m; flat is 0; the border is NaN', () => {
    expect(tri(east(10))[12]).toBeCloseTo(7.5, 6);
    expect(tri(east(10), { method: 'riley' })[12]).toBeCloseTo(Math.sqrt(600), 4);
    expect(tri(make(5, 5, 10, () => 3))[12]).toBe(0);
    expect(tri(peak)[0]).toBeNaN();
  });
});

describe('TPI', () => {
  const peak = make(7, 7, 10, (x, y) => (x === 3 && y === 3 ? 50 : 0));
  it('a peak is its height above its ring, a pit the same below, a plane 0', () => {
    expect(tpi(peak)[idx(peak, 3, 3)]).toBeCloseTo(50, 6);
    expect(tpi(peak, { radius: 2 })[idx(peak, 3, 3)]).toBeCloseTo(50, 6);
    expect(tpi(make(7, 7, 10, (x, y) => (x === 3 && y === 3 ? -20 : 0)))[idx(peak, 3, 3)]).toBeCloseTo(-20, 6);
    expect(tpi(east(10))[12]).toBeCloseTo(0, 6);
  });
  it('the mean of the ring, by hand: a cell of 10 with neighbors 0,0,0,0,0,0,0,80 is 10 - 10 = 0', () => {
    const g = make(3, 3, 1, (x, y) => (x === 1 && y === 1 ? 10 : x === 2 && y === 2 ? 80 : 0));
    expect(tpi(g)[4]).toBeCloseTo(0, 6);
  });
  it('a wide ring needs room: NaN where it leaves the grid, a value with edge "extend"', () => {
    expect(tpi(peak, { radius: 3 })[idx(peak, 3, 3)]).toBeCloseTo(50, 6);
    expect(tpi(peak, { radius: 3 })[0]).toBeNaN();
    expect(tpi(peak, { radius: 3, edge: 'extend' })[0]).not.toBeNaN();
  });
});

describe('sky view factor (Zaksek et al. 2011)', () => {
  const N = 41, bowl = make(N, N, 10, (x, y) => 8 * Math.hypot(x - 20, y - 20)), mid = idx(bowl, 20, 20);
  it('level ground sees all the sky; a peak does too (the horizon is never below level)', () => {
    expect(skyViewFactor(make(N, N, 10, () => 5))[mid]).toBe(1);
    expect(skyViewFactor(make(N, N, 10, (x, y) => 100 - 8 * Math.hypot(x - 20, y - 20)))[mid]).toBe(1);
  });
  it('the bottom of a cone-shaped bowl with 0.8 gradient: 1 - sin(atan 0.8) = 0.3753', () => {
    expect(skyViewFactor(bowl)[mid]).toBeCloseTo(1 - 0.8 / Math.sqrt(1.64), 5);
  });
  it('null over wrong: a search that leaves the grid is NaN; "extend" stops at the edge', () => {
    expect(skyViewFactor(bowl)[0]).toBeNaN();
    const small = make(21, 21, 10, (x, y) => 8 * Math.hypot(x - 10, y - 10));
    expect(skyViewFactor(small)[idx(small, 10, 10)]).toBeNaN(); // the 16-cell step reaches past a 10-cell margin
    expect(skyViewFactor(small, { edge: 'extend' })[idx(small, 10, 10)]).toBeCloseTo(1 - 0.8 / Math.sqrt(1.64), 5);
    expect(skyViewFactor(small, { steps: [1, 2, 4, 8] })[idx(small, 10, 10)]).toBeCloseTo(1 - 0.8 / Math.sqrt(1.64), 5);
  });
  it('a no-data center is NaN', () => {
    const g = make(N, N, 10, () => 5);
    g.data[mid] = NaN;
    expect(skyViewFactor(g)[mid]).toBeNaN();
  });
});

describe('geomorphons (simplified)', () => {
  const N = 21, mid = 10 * N + 10;
  const cone = make(N, N, 10, (x, y) => 100 - 8 * Math.hypot(x - 10, y - 10)), bowl = make(N, N, 10, (x, y) => 8 * Math.hypot(x - 10, y - 10));
  it('a cone top is a peak, a bowl bottom a pit, level ground flat, an inclined plane a slope', () => {
    expect(geomorphons(cone)[mid]).toBe(code('peak'));
    expect(geomorphons(bowl)[mid]).toBe(code('pit'));
    expect(geomorphons(make(N, N, 10, () => 0))[mid]).toBe(code('flat'));
    expect(geomorphons(make(N, N, 10, (x) => x * 5))[mid]).toBe(code('slope'));
  });
  it('null over wrong: 255 where the search leaves the grid or the cell has no data; "extend" classifies the border', () => {
    expect(geomorphons(cone)[0]).toBe(GEOMORPHON_NONE);
    expect(geomorphons(cone, { edge: 'extend' })[0]).not.toBe(GEOMORPHON_NONE);
    const g = make(N, N, 10, () => 0);
    g.data[mid] = NaN;
    expect(geomorphons(g)[mid]).toBe(GEOMORPHON_NONE);
  });
});
