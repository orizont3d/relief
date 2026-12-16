# Third-party references

No third-party source code is included. The package implements published methods from their descriptions; the code is original and MIT licensed. The methods and their sources:

| Method | Reference |
| --- | --- |
| Slope, aspect, hillshade (3x3 weighted differences) | Horn, B. K. P. (1981), Hill shading and the reflectance map, Proc. IEEE 69(1):14-47. Same formulas as GDAL `gdaldem` (MIT) and QGIS |
| Curvature (profile, plan) | Zevenbergen, L. W. and Thorne, C. R. (1987), Quantitative analysis of land surface topography, Earth Surface Processes and Landforms 12:47-56 |
| Terrain Ruggedness Index | Riley, S. J., DeGloria, S. D. and Elliot, R. (1999), Intermountain Journal of Sciences 5:23-27; Wilson, M. F. J. et al. (2007), Marine Geodesy 30:3-35 |
| Topographic Position Index | Weiss, A. (2001), Topographic position and landforms analysis, ESRI User Conference; Jenness, J. (2006) |
| Sky View Factor | Zaksek, K., Ostir, K. and Kokalj, Z. (2011), Remote Sensing 3(2):398-415; Yokoyama, R., Shirasawa, M. and Pike, R. J. (2002), Photogrammetric Engineering and Remote Sensing 68(3):257-265 |
| Geomorphons | Jasiewicz, J. and Stepinski, T. F. (2013), Geomorphology 182:147-156 (simplified reading; no code from GRASS GIS) |
| Aspect-slope map | Brewer, C. A. and Marlow, K. A. (1993), Color representation of aspect and slope simultaneously, Auto-Carto 11 |
| Illuminated contours | Tanaka, K. (1950), The relief contour method of representing topography on maps, Geographical Review 40(3) |
| Hachures, Swiss shading | Imhof, E. (1982), Cartographic Relief Presentation; Jenny, B. (2001), An interactive approach to analytical relief shading, Cartographica 38 |
| CS map (curvature and slope) | The CS map method of the Nagano Prefecture Forestry Research Center, Japan; written from its description, no code taken |
| DEM tile encodings | Mapbox Terrain-RGB and Mapzen Terrarium, as publicly documented |
