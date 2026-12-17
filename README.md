# Grid Lab v0.1.1

A Penpot plugin for parametric geometric grids, native board guides, and editable vector notation.

## Install

- [Penpot production manifest](https://grid-lab-seven.vercel.app/manifest.json)
- [Standalone Grid Lab panel](https://grid-lab-seven.vercel.app/)

In a Penpot design file, open **Plugins** from the toolbar, paste the manifest URL, choose **Install**, then open **Grid Lab**. Use the same production manifest link on each workstation. A local manifest works from the computer that runs the server. Installation and edit access are managed independently by Penpot.

To load a new release, close the Grid Lab panel and open it again in **Plugins**. If the panel still shows the previous version, refresh the Penpot tab and reopen the plugin. The installation URL stays the same.

## Workshop workflow

1. Select one board or a layer inside it. **Match board bounds** uses the board's dimensions and top-left. **Custom size** generates free-canvas artwork at the viewport center or at custom page coordinates.
2. Select **Vector**, **Native**, or **Hybrid**. Use **Preset** to load vector settings in one step, or edit the **Grid Configuration** directly. The preset name follows active vector settings. Board and custom canvas dimensions are placement settings and are kept when loading a preset. Use **Advanced** for rotation around the origin, scale, and offsets. For Radial, offsets move the ring center.
3. Drag sliders or type values. The plugin preview updates on input. **Reset all** restores the controls. Both actions leave the canvas as it was.
4. Choose **Insert grid** to update the canvas, or **Export SVG** to download the vector layer. Hybrid adds a separate native guide and an editable vector group. Native mode enables board-grid snapping in accordance with Penpot's snapping settings.
5. Native guides default to **Add guide**. To replace one guide, select the numbered entry and review the confirmation. **Match existing guides** converts the selected entries to vector boundaries. **Match board layout** exports fixed, start-aligned tracks. Grid and Flex auto-layout boards use SVG export and manual absolute placement.
6. For SVG-only use, open [the visual catalog](svg-library/index.html), download a sample and drag the file into a Penpot draft. Ungroup as needed to select individual elements. Penpot may import SVG text differently depending on its importer. The live plugin creates notation labels using the native text API.

## Develop

Use Node.js 22.17 or newer. The dependency lock pins the build and the Penpot API declarations.

```sh
npm ci
npm run dev
npm test
npm run library
npm run build
npm run preview
```

Local development manifest: `http://localhost:5173/manifest.json`. The plugin code is served at `/plugin.js`. Build output is in `dist/`. Vercel uses `npm run build` and publishes `dist/` on the production branch. The manifest uses Penpot's version 2 relative URLs. The hosted UI and manifest must be public and iframe-compatible.

`src/core/` contains settings, geometry, distribution, notation, representation, SVG serialization and preset definitions. `src/plugin/` contains board detection, the message contract and canvas insertion. `src/ui/components.ts` defines controls and `src/ui/styles.css` defines color, typography, spacing, borders and focus tokens under `:root`. The dependency-free library generator uses the same SVG engine as the panel.

## Limits

- Vector insertion protects auto-layout, locked, variant and transformed boards. For auto-layout or transformed boards, export SVG and place the imported group manually. For exact dynamic layout tracks, match them manually from Penpot's layout controls.
- Native modes use the selected board's origin. Vector rotation, scaling and offsets apply to the vector layer. Native snapping remains exclusive to native guides.
- Vector output is capped at 4,000 drawable marks after clipping. Cell-based generation also has a candidate-work guard. Square, Rectangular, Triangular, Isometric, Oblique, Progressive, Regional and Asymmetric generate continuous Lines within their respective bounds. Canvas bounds are capped at 20,000 px per side. Increase spacing on large or dense grids. Radial circles use sampled polygons. Distribution variants use deterministic orthogonal layouts.
- Radial Cells and non-Line representations for Hierarchical and Interrupted are unavailable. Cell gaps, a separate per-cell stroke control, custom saved presets, JSON, theme integration, and guide copying across boards are deferred.
- Match Board Layout is vector-only and limited to fixed tracks aligned to start. Dimensions are in px. Labels are editable text and can render with font-metric differences from SVG.

Next priorities are transformed board placement, safe absolute auto-layout insertion, and broader layout and representation coverage. See [the test report](TEST_REPORT.md) for verified behavior.
