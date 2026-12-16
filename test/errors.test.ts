// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// Errors look the same in every tool: a TypeError for the wrong kind, a RangeError for a value not allowed, the package first.
import { describe, expect, it } from 'vitest';
import { decodeTerrainRGB, sampler } from '../src/index.js';

describe('errors', () => {
  it('a value not allowed is a RangeError that names the package', () => {
    expect(() => decodeTerrainRGB([1, 2, 3], 'terrarium')).toThrow(RangeError);
    expect(() => decodeTerrainRGB([1, 2, 3], 'terrarium')).toThrow(/^relief: decodeTerrainRGB: /);
    expect(() => decodeTerrainRGB([1, 2, 3, 4], 'other' as never)).toThrow(/^relief: decodeTerrainRGB: /);
    expect(() => sampler({ width: 0, height: 1, cellSize: 1, data: new Float32Array(0) })).toThrow(/^relief: /);
  });
});
