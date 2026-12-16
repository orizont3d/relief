// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('package boundary', () => {
  it('no file of src/ imports anything but its own files (the package has no dependencies)', () => {
    const files = readdirSync(new URL('../src/', import.meta.url)).filter((f) => f.endsWith('.ts'));
    expect(files.length).toBeGreaterThan(5);
    for (const f of files) {
      const text = readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
      for (const m of text.matchAll(/(?:import|export)[^'"]*?from\s+['"]([^'"]+)['"]/g)) {
        expect(m[1], `${f} imports ${m[1]}`).toMatch(/^\.\//);
      }
    }
  });
  it('no DOM, map library or app names in src/', () => {
    for (const f of readdirSync(new URL('../src/', import.meta.url))) {
      const text = readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
      expect(text).not.toMatch(/\b(document|window)\.|HTMLCanvasElement|maplibre|from 'three'/i);
    }
  });
});
