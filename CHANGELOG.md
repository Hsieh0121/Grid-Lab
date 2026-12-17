# Changelog

## 0.1.2

- Added isometric axis visibility, optional per-axis styles and independent triangle or XY/XZ/YZ rhombus cells.
- Added shared Solid, Dashed, Dotted and Dash-dot strokes and contextual pattern controls for vector grids and notation.
- Kept the former Dashed lines preset as Dashed rule set and converted architectural rules to continuous paths with stroke patterns.
- Added compound Penpot paths for custom patterns and regression tests for isometric geometry, SVG and the insertion budget.

## 0.1.1 · 2026-12-17

- Separated preset loading from manual grid configuration and derived preset matching from effective vector settings.
- Generated continuous Lines for regular lattices and orthogonal distributions while keeping each regional seam and each representation editable.
- Applied the 4,000-mark limit to clipped continuous line output and added state, geometry, and density regression tests.

## 0.1.0 · 2026-12-14

- Added a Penpot panel with synchronized slider and numeric controls, a live SVG preview, presets, and SVG export.
- Added seven geometric grids, uniform and five alternative distributions, four vector representations, and architectural notation.
- Added board-aware vector insertion, native square/column/row guides, shared preview in Hybrid mode, and conversion of existing board guides and fixed layout tracks.
- Added a standalone SVG catalog and reproducible geometry tests.
