# Grid Lab 0.1.0 test report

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
