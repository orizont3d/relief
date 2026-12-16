# @orizont3d/relief

Terrain analysis on a grid of elevations: slope, aspect, TRI, TPI, curvature, sky view factor, geomorphons, hillshade (single and multi-directional) and relief classes, as pure TypeScript with no DOM and no map library.

It works with any library that can give you heights (MapLibre, OpenLayers, deck.gl, Cesium, Node scripts): you hand it a `Float32Array` and a cell size, you get arrays back. `decodeTerrainRGB` turns a Mapbox or Terrarium DEM tile into such a grid.

Extracted from the Orizont engine (https://github.com/orizont3d/orizont).

## Install

```sh
npm install @orizont3d/relief
```

Node 20 or newer, or any bundler. ESM only, no dependencies.

## Example (Node)

```js
import { decodeTerrainRGB, slopeAspect, hillshade, skyViewFactor, tileMetersPerPixel } from '@orizont3d/relief';

// rgba: the 256 x 256 RGBA pixels of a Terrarium DEM tile (from a PNG decoder, a canvas or a GPU read-back)
const data = decodeTerrainRGB(rgba, 'terrarium');                // Float32Array of meters, NaN = no data
const grid = { data, width: 256, height: 256, cellSize: tileMetersPerPixel(12, 1400, 256) };

const { slope, aspect } = slopeAspect(grid);                      // degrees; aspect -1 = flat
const shade = hillshade(grid, { azimuth: 315, altitude: 45 });    // 0..1
const sky = skyViewFactor(grid);                                  // 0..1, 1 = open sky
console.log(slope[128 * 256 + 128], aspect[128 * 256 + 128], shade[0], sky[0]); // border cells are NaN
```

## The grid

```ts
interface ElevationGrid {
  data: Float32Array | Float64Array; // row-major meters, row 0 = north
  width: number; height: number;
  cellSize: number;                  // meters between cell centers (square cells)
  noData?: number;                   // a value that means "no data" (NaN always does)
}
```

Heights and `cellSize` must be in the same unit (meters). For a grid in degrees, convert the cell size to meters at your latitude first. Every function checks the grid and throws a `RangeError` if `data.length !== width * height` or `cellSize` is not positive.

## Missing values: null over wrong

A cell that cannot be computed is `NaN` (or `255` for the landform codes), never 0. That means the cell has no data, or a neighbor it needs has none, or the neighbor lies outside the grid. So the one-cell border of a grid is NaN for 3x3 operators, and a horizon search (sky view factor, geomorphons) is NaN where it would leave the grid.

Every function takes `edge`: `'nan'` (default) leaves such cells NaN; `'extend'` repeats the edge cell (3x3 and window operators) or stops the search at the edge (horizon searches), which gives an estimate near the border instead of nothing. The renderings default to `'extend'`, so a map tile has no empty border, and leave no-data cells transparent. A tile's edge pixels do not see the neighboring tile, so analyze tiles with a margin (a one-cell margin for slope, hillshade and curvature, the search radius for the horizon methods) and crop it afterwards.

## API

| Function | Result | Method and source |
| --- | --- | --- |
| `slopeAspect(grid)` | `{ slope, aspect }` in degrees, aspect clockwise from north, the way the ground faces, -1 = flat | Horn 3x3 (Horn 1981, Proc. IEEE 69(1):14-47), as GDAL and QGIS |
| `curvature(grid)` | `{ total, profile, plan }` in 1/m, positive = hollow, negative = crest | `total`: 4-neighbor Laplacian. `profile` and `plan`: Zevenbergen and Thorne 1987 (Earth Surf. Process. Landforms 12:47-56) |
| `tri(grid, { method })` | meters | `'wilson'` (default): mean absolute difference to the 8 neighbors (Wilson et al. 2007, Marine Geodesy 30:3-35, GDAL's default). `'riley'`: root of the sum of squared differences (Riley, DeGloria and Elliot 1999, Intermountain J. Sci. 5:23-27) |
| `tpi(grid, { radius, step })` | meters | Height minus the mean of its window (Weiss 2001, ESRI User Conference). Default radius 1 is GDAL's TPI |
| `skyViewFactor(grid, { steps })` | 0..1 | 1 - mean sin(horizon angle) over 8 directions (Zaksek, Ostir and Kokalj 2011, Remote Sensing 3(2):398-415; openness after Yokoyama et al. 2002) |
| `geomorphons(grid, { radius, flatDeg })` | codes into `GEOMORPHONS` (255 = none) | Count-based reading of Jasiewicz and Stepinski 2013 (Geomorphology 182:147-156). Simplified: not the 498-pattern lookup of GRASS `r.geomorphon` |
| `hillshade(grid, { azimuth, altitude, zFactor })` | 0..1 | Horn slope and aspect, GDAL's hillshade formula |
| `hillshadeMulti(grid, { altitude, directions })` | 0..1 | Own method: mean of hillshades from evenly spaced azimuths (default 16). Not GDAL's weighted 4-azimuth mode |
| `slopeClass`, `aspectSector`, `geomorphonClass`, `SLOPE_CLASSES`, `ASPECT_COLORS`, `GEOMORPHONS` | classes and colors | Own class breaks (slope 2, 5, 10, 15, 25, 35 degrees; eight 45 degree aspect sectors); geomorphon names and colors after Jasiewicz and Stepinski 2013 |
| `renderRelief(kind, grid, opts)` | RGBA `Uint8ClampedArray`, no result = transparent | Color readings: `slope`, `aspect`, `aspect-slope` (after Brewer and Marlow 1993), `contours`, `tri`, `tpi`, `curvature`, `tanaka` (after Tanaka 1950), `svf`, `hachures` (after Imhof 1982), `swiss` (own simplified rendering after Imhof 1982 and Jenny 2001), `geomorphons`, `rock` (own: pale stone by slope, not a rock map), `cs` (the CS map of the Nagano Prefecture Forestry Research Center) |
| `decodeTerrainRGB(rgba, 'mapbox' \| 'terrarium')` | `Float32Array` of meters, alpha 0 = NaN | Mapbox: -10000 + (R * 65536 + G * 256 + B) * 0.1. Terrarium: R * 256 + G + B / 256 - 32768 |
| `tileMetersPerPixel(z, y, size)` | meters | Web Mercator tile pixel at the latitude of row y's center |
| `reliefSteps`, `heightRange`, `rampAt` | three RGBA pictures | Own: heights as gray, plus a color ramp, plus hillshade |
| `lightShade`, `lightPixel` | shade 0..1, overlay pixel | Own: blend of three pre-computed layers (texture shading, sky view, mean hillshade) into a shadow and highlight overlay |

The rows marked "Own" and the formulas without a citation are methods written for this package.

Errors: a wrong argument throws at once, a `TypeError` for the wrong kind (a missing id, not a number, not a place) and a `RangeError` for a value not allowed (out of range, an unknown name). Every message starts with `relief:`.

## Limits

- Cells are square and the cell size is constant over the grid (no per-row latitude correction).
- The geomorphon reading is simplified and the horizon methods use fixed sampling distances, so values differ somewhat from GRASS and SAGA.
- `hillshadeMulti`, `swiss`, `rock` and the class breaks are readings made for map display, not standard products.
- Results at the border are NaN unless you ask for `edge: 'extend'`, and then they are estimates.

## Not in this package

Fetching and tiling DEM tiles and projecting a mesh are left to the map library.

## Accessibility

No user interface. The color classes are for display only; give the numbers (for example the slope class and its range in degrees) as text or a table next to any map that uses them, and do not rely on color alone.

## Browser support

Any browser with ES2022 modules and typed arrays (recent Chrome, Edge, Firefox and Safari, desktop and mobile), and Node 20 or newer. It needs no DOM, no WebGL and no network: it works on the numbers it is given, in a worker too.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the setup, the checks a change must pass and the sign-off. Please follow the [code of conduct](CODE_OF_CONDUCT.md), and report security issues privately as in [SECURITY.md](SECURITY.md).

## License

MIT, see LICENSE. Third-party references: THIRD_PARTY.md.

Part of the Orizont family, the open engine behind MapTheClouds Map Stories, by MapTheClouds.
