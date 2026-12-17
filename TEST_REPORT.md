# Grid Lab test report

## v0.1.2 · Isometric Grid & Stroke Style

Tested in the separate Penpot Cloud **Grid Lab — Plugin QA** draft using the existing production manifest.

| Check | Evidence |
| --- | --- |
| Build and geometry | TypeScript, Vite and 23 automated tests pass. Tests verify X at 30°, Y at 150°, Z at 90°, equal 100 px side lengths, each visibility switch, the three rhombus orientations, and compatibility across all grid families. |
| Isometric controls | Toggled X, Y and Z individually in Penpot preview and verified the corresponding SVG group disappeared. Checked all four cell options in the panel. Inserted filled XY and unfilled XZ dashed rhombi. Selected a filled Cell group in Layers and expanded it to verify the closed base and patterned outline. |
| Stroke style and controls | Checked all four styles in the live panel, incremented dash, gap and offset, and rotated the grid. Exported a rotated 51-path isometric SVG with Dashed X, Dotted Y and Solid Z. Parsed its dash arrays, offset, width, opacity and line cap. Per-axis color serialization was checked by automated tests. |
| Penpot insertion and editability | Inserted a 50-path Isometric Dash-dot grid into an empty QA page, visually confirmed the dash and dot rhythm, and counted 50 selectable path rows. A separate per-axis sample was inserted and a path selected with its Stroke controls available. Penpot flattened imported SVG groups in the first test. The adapter now recreates individual patterned Cell groups from their closed base and outline, which was retested. |
| Dense pattern | Square at 1200 × 1200 and 10 px spacing inserted successfully in Penpot with 242 preview paths. Click to visible success was about 0.83 s in a single run including browser overhead. The shared engine generated 242 paths in each output. |
| Native and Hybrid | Native mode showed zero stroke-style controls. In Hybrid, a Dotted vector grid and a native guide were inserted together. |

For the density comparison, Node.js generated the shared SVG in a median of 0.35 ms (40,595 bytes), and the Penpot compound SVG in 9.48 ms (258,539 bytes). Each result used 20 warm-up calls and 60 timed calls. Penpot uses one compound path per line and the 4,000-mark limit remains. A separate 120,000-dash-run cap bounds the insert serialization and import cost. Patterned Cells use additional Penpot objects for the closed base and group, which count against the insertion budget.

SVG retains the adjustable dash arrays, offset and cap. Penpot receives editable path geometry, so its native Stroke panel cannot expose the original custom dash controls. Cap rendering and pixel-level parity were not exhaustively compared across Penpot renderers. The primary verified canvas case was Dash-dot, with Dashed, Dotted and Solid also exercised through the panel, SVG or mixed-axis insertion.

## v0.1.1 · 2026-12-17

Ran the baseline at `75ef1c7` and the update at `790366e` in the same Chrome session and Penpot Cloud **Grid Lab — Plugin QA** draft. Reloading the existing installation showed v0.1.1 using the existing production manifest.

### Confirmed causes and fixes

- The former preset label was independently stored and manually cleared on family changes. Loading a preset rebuilt all settings from global defaults except width and height. After loading, generation already used the current settings and did not reapply the preset.
- v0.1.1 loads one vector configuration and derives its label from the active settings. Board or custom dimensions and interface controls are outside the match. The current representation falls back to Lines when a family requires it. Changing families preserves compatible settings and initializes newly applicable fields.
- v0.1.0 produced Lines by extracting cell edges and deduplicating only identical segments. Square 30 at 1200 × 1200 therefore emitted 82 × 40 paths. The current version emits 41 horizontal and 41 vertical paths across the same bounds. The vector mark counter counts drawable primitives. SVG wrappers and Penpot's hidden import background are additional structure.

### Performance comparison

Square 30, Vector, Lines, 1200 × 1200, default style and transforms.

| Metric | v0.1.0 | v0.1.1 |
| --- | ---: | ---: |
| Preview vector marks | 3,280 | 82 |
| Penpot editable path objects | 3,280 inferred from imported SVG paths and visible layer rows. Exact count not independently measured | 82 observed path rows |
| SVG paths | 3,280 | 82 |
| SVG elements including root and two wrappers | 3,283 | 85 |
| SVG file size | 309,191 bytes | 7,775 bytes |
| Geometry generation, median | 2.76 ms | 0.029 ms |
| Penpot insertion, click to visible success | about 5.14 s | about 1.11 s |

Both SVGs were downloaded from the Penpot plugin and parsed as XML. The geometry timing used Node.js 22.17.1, 80 warm-up calls and 200 alternating runs per revision in one process. It covers geometry generation without SVG serialization. Penpot timing is one observed run per version using the same click and visible success check. It includes browser automation overhead and is not a repeatability benchmark.

### Automated and Penpot Cloud verification

| Area | Evidence |
| --- | --- |
| Build and automated tests | TypeScript, Vite and 16 automated tests passed. A separate baseline comparison checked line coverage to 0.0001 px across 36 cases with rotation, offset and non-uniform scale. |
| Preset workflow | Loaded Square 30. Changing to Isometric retained 30 px and showed Custom. Typed 54 px, switched to Cells, and switched to Hierarchical, which restored Lines. Loaded Regional, switched through Square and Square 50, then typed 30 px and saw Square 30 restored. Reset All showed Square 100. |
| Controls and target | Checked keyboard slider-to-numeric sync, rotation, reference grid, transparency, Widen and Narrow. Checked Custom size, Match board bounds, Native and Hybrid preview, and existing-guide choices. |
| Editing and export | Inserted both Square 30 versions and confirmed the selected output groups. Selected an individual optimized path, inserted Isometric Cells on the test board, and selected a polygon with Fill and Stroke controls available. Exported both versions from Penpot and compared their actual SVGs. |
| Output limit | Tested 2,002 and 4,000 valid continuous lines and rejection at 4,001. Cell and hexagonal generation also retain candidate-work guards. |

### Preserved behavior and open checks

Square, Rectangular, Triangular, Isometric, Oblique, Progressive, Regional and Asymmetric use continuous lines. Regional spans stop at the seam, which is emitted once. Hierarchical retains separate major and minor lines and Interrupted retains its opening. Hexagonal edges remain independent because they meet at turns. Radial uses its existing sampled rings and clipped chords. Points, Crosses, Cells and Architectural Notation retain their representation-specific output.

This QA run checked the Native and Hybrid previews and existing-guide choices. Native and Hybrid writes and existing-guide conversion were last exercised in the v0.1.0 run below. Dynamic layout tracks, nested boards, native snapping, full vector transforms and two-user collaboration retain their prior verification status.

## v0.1.0 · 2026-12-14

Tested 2026-12-14 in Penpot Cloud 2.20.1-RC1 and Chrome using the separate **Grid Lab — Plugin QA** draft.

| Area | Verification | Evidence and limits |
| --- | --- | --- |
| Source and build | Build Verified | Public GitHub `main`, locked dependencies, successful TypeScript and Vite production build. Ten automated tests cover supported geometry combinations, coordinates, angle, spacing, clipping, export escaping, track conversion, and the density limit. |
| Vercel | Deployed | Anonymous HTTPS responses for the production UI, manifest and bundle. Manifest and bundle respond with `Access-Control-Allow-Origin: *`. Penpot loaded the production iframe. |
| Installation and API | Tested in Penpot | Installed the production manifest as Grid Lab and opened the panel. Selecting a board supplied the board name, 310 × 323 px bounds and the guide count. |
| Local server | Verified by HTTP and Chrome | Vite served the UI, manifest and plugin code. Penpot Cloud rejected the localhost URL in this session. The production URL installed successfully. |
| Controls and preview | Tested in Chrome and Penpot | Changing Spacing X from 100 to 120 updated the range and geometry. Incrementing the slider updated the numeric field to 121. Hexagonal Cells and Reset were checked in Chrome. The Penpot panel reflected board aspect ratio, native/vector previews, and contextual fields. |
| Native guides | Tested in Penpot | Added Square, Columns and a hidden Rows guide, preserving all prior guides. Visible guides appeared on the board. Guide replacement and snapping behavior remain pending verification. |
| Vector placement and editing | Tested in Penpot | Inserted triangular Cells on a nonzero-position board, confirmed the group under the board in Layers and selected one polygon. A 360 × 280 px custom grid was inserted at page root. Nested boards and the complete edit/boolean/transformation checklist remain pending verification. |
| Hybrid and existing guides | Tested in Penpot | Hybrid added a hexagonal vector group and a fourth guide. Existing guides converted into a vector group with all four native guides retained. |
| Match Board Layout | Implemented | Fixed, start-aligned tracks are supported for vector SVG export. Actual Penpot layout conversion remains pending verification. Direct insert into auto-layout boards is protected. |
| Architectural notation | Tested in Penpot | Inserted a dimension group on the board. The 248 px measurement was rendered and a native Text layer appeared in Layers. |
| SVG export | Tested in Penpot | Exporting from the iframe produced a local SVG. Parsed the 310 × 323 viewBox and 248 px text. Standalone re-import and the full external vector editor checklist remain pending verification. |
| SVG library | Build Verified | Generated 29 assets across all four folders, parsed every file as SVG XML, and verified the catalog ZIP. |
| Remote collaboration | Pending User Verification | Second editor installation and editing of shared output without the plugin require a second participant. |

The initial production smoke test found two issues, both corrected and retested. The iframe now sends direct messages in Penpot's expected format, and the vector adapter positions the imported viewBox rather than relying on a named marker in the importer.
