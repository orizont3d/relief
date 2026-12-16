# Changelog

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-25

First public release.

### Added

- Grid analysis: slope and aspect (Horn), curvature (Laplacian, Zevenbergen-Thorne profile and plan), TRI (Wilson and Riley), TPI, sky view factor, geomorphons.
- Hillshade and multi-directional hillshade.
- Slope, aspect and landform classes, and color renderings of the analyses as RGBA.
- `decodeTerrainRGB` for Mapbox and Terrarium DEM tiles, `tileMetersPerPixel`.
- Missing values and grid borders are NaN, never 0.

[0.1.0]: https://github.com/orizont3d/relief/releases/tag/v0.1.0
