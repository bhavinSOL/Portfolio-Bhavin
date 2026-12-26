# Bhavin Parmar — The Lost World

A third-person adventure portfolio in a procedurally built jungle. Enter through the title screen, follow the earth trails and approach the golden relics. Press **E** to open an archive. Discoveries and settings are saved in the current browser.

[Title](previews/title.jpg) | [Explorer](previews/explorer.png) | [River at noon](previews/river.png) | [River at night](previews/night.png) | [Completed map, contains spoilers](previews/completed-map.png)

## Run locally

Use Node.js 22 or newer. From this directory, run the following commands.

```sh
npm ci
npm run dev
```

Open [the local game](http://127.0.0.1:5174/). For deployment at the root of a website, run `npm run build` and serve the contents of `dist/` over HTTPS.

## Edit the portfolio

[src/config/expedition.ts](src/config/expedition.ts) contains the profile, records, physical locations and provisional assignments. Change `previewAssignments` to move any portfolio section to a different landmark. Each record supports an optional link and action label. Add Bhavin’s verified employment history, résumé, contact information and additional projects here.

## Play

| Input | Action |
| --- | --- |
| W A S D | Move |
| Mouse | Look around |
| Space | Jump |
| Shift | Sprint |
| E | Read a nearby relic or open a chest |
| M | Open or close the checkpoint map |
| Escape | Pause or close a panel |
| Left and right arrows | Turn |
| Up and down arrows | Walk forward and backward |

With mouse capture disabled, drag the scene to look around. Touch devices have movement and jump buttons, drag-to-look and tappable relic prompts. The field guide includes controls and a discovery journal. Settings also provide a lightweight trail map with access to all six records. The map opens automatically if WebGL 2 is unavailable.

## The treasure trail

Open each of the six archive relics with **E**. They can be visited in any order. The map marks the next unexplored checkpoint, the player’s current heading, and the river crossings. Once all six records have been read, follow the eastern trail to the Cartographer’s Chest. Open it to add the highland route to the map. Follow the gold posts to the Sanctuary of the Sun and open its chest to claim the Heart of the Sun. Progress is saved in the browser. Re-entering the world returns you to the latest activated checkpoint. Restart clears discoveries and treasure progress.

The world spans 288 × 288 scene units with a 228 × 228 playable interior. One cycle lasts 21 minutes of active play, beginning at sunrise. Day lasts 15 minutes and night lasts 6. Menus pause the cycle.

## Implementation

- React, TypeScript, Zustand and GSAP manage the title, menus and expedition state.
- React Three Fiber, Drei and Three.js render instanced vegetation, architecture, animated water, birds and airborne particles. The jungle combines imported and procedural meshes with deterministic placements. The terrain blends scanned soil and leaf litter with their own normal and roughness maps. Procedural bark and sandstone use maps derived from local albedo textures.
- Rapier handles the capsule controller, gravity, ground snapping, steps, slopes, terrain and landmark collisions.
- The game preloads the 3D engine and local model bundles on the title screen when data saving is off. Four quality settings control rendering resolution, shadow quality, foliage distance and particles. A frame-time monitor adjusts resolution during play.
- The soundscape uses synthesized weather, birds, environmental effects and surface-specific footsteps. The original Sound-generated score is delivered as a 24 kHz mono WAV.

## Original artwork and audio

The opening image is stored in [public/rainforest-river.webp](public/rainforest-river.webp). Built-in ImageGen was used for the following original assets.

- **Title artwork**. A photorealistic widescreen view along a shallow jade stream with mossy terraces, shaded buttress roots, an atmospheric waterfall and a ruined arch on the right bank.
- **[Botanical atlas](public/materials/botanical.webp)**. Four transparent quadrants for an arched palm frond, a finely divided fern, a torn banana leaf and a spray of leaflets. Stems point toward the bottom edge.
- **[Understory atlas](public/materials/understory.webp)**. Four isolated patches of upright tropical sword ferns, wet grasses, flowering ginger and hanging ivy with transparent edges.
- **[Basin panorama](public/materials/basin.webp)**. Wide layered rainforest ridges, limestone mountains, distant waterfalls, tropical clouds and mist.

The original [gate concept](public/jungle-gate.webp) used this direction.

> A wide cinematic environmental photograph for an original jungle exploration title screen. An ancient weathered sandstone gateway stands to the right above a winding mossy stairway. Tropical forest, distant waterfalls, silk-cotton roots and hanging vines surround it. Golden sunlight pierces the mist and catches the carved stone edges. Keep the left side naturally shaded for the title. Full-bleed scenery without lettering, people or interface graphics.

The original four material maps, including the retired soil material, in [public/materials](public/materials) come from a second built-in ImageGen asset. Its direction specified an evenly lit, square four-quadrant atlas of mossy weathered sandstone, ridged tropical bark, compact forest soil with leaf litter, and a full-frame tropical leaf with a centered midrib.

Tree crowns use a separate [transparent leaf cluster](public/materials/canopy.webp) made with built-in ImageGen. Its direction specified a horizontally spreading cluster of mature rainforest leaves, fine woody twigs, diffuse olive-green daylight and natural gaps between leaves. Intersecting textured planes give each cluster depth while keeping its triangle count small.

The instrumental score uses bowed strings, wood flute and soft wooden mallets. The original Sound master and matching continuation data are stored in [assets/score](assets/score).

## Browser smoke test

With the game running, execute `node tests/smoke.mjs`. The test uses Microsoft Edge by default. Set `CHROME_PATH` to use another Chromium executable, or `GAME_URL` to test a different server. It checks the title, field guide, graphics controls, map, movement to the gate, interaction, pause, restart, mobile fallback and saved discoveries.

Set `WALK_TRAIL=1` against the Vite development server to walk the complete route and open all six records. This check uses the explorer’s position to steer the ordinary physics controller. It crosses the bridge to the lookout and continues to both treasure chests.


Run `node tests/world.mjs` against the development server to check the gate and temple supports, all tree segments, bridge approaches, the completed map at 800 by 500, saved checkpoint, locked treasure, water stability and daylight cycle. This test renders High quality at noon and midnight with a browser-only clock override.

Medium and higher enable soft shadows and nearby planar water reflections on compatible hardware. High adds bloom and Ultra adds ambient occlusion. Low uses the basin panorama in the river. The explorer and trekking pack use imported meshes. The jungle mixes imported assets with procedural vegetation and wildlife. The water simulation models height waves, buoyancy and drag, with a separate shader and spray particles for the falls.


## Imported game assets

The game loads the prepared assets from [public/models](public/models). These files already contain the textures and animations they need. No external asset host is required while playing.

- The player uses Adobe Mixamo's Remy, sourced as [Remy.glb](https://huggingface.co/datasets/tanish434/Mixamo-Animations-Characters/tree/main/character_refined_glb) and adapted for use in this game. The character remains subject to [Adobe Mixamo terms](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html). Distribute it as part of the game. The model is not a CC0 asset.
- [Quaternius and KinemIQ](https://github.com/Kinemiq/free-game-animations/releases/tag/v1.0) supplied the CC0 animation library. The game uses Idle relaxed, Walk forwards, Run jog forwards, Jump take off, Jump in the air and Jump landing. The [animation build script](scripts/retarget.mjs) converts bind poses, bakes joint rotations and removes travel from the source clips. Rapier controls actual movement.
- The [Grab3D trekking pack](https://grab3d.com/models/props/hiking-backpack/) is CC0. The [gear build script](scripts/pack-gear.mjs) optimizes its maps. A runtime material adjustment gives it a muted canvas finish.
- Poly Haven [CC0 assets](https://polyhaven.com/license) include [Island Tree 01](https://polyhaven.com/a/island_tree_01), [Island Tree 02](https://polyhaven.com/a/island_tree_02), [Pachira Aquatica 01](https://polyhaven.com/a/pachira_aquatica_01), [Fern 02](https://polyhaven.com/a/fern_02), [Rock Moss Set 01](https://polyhaven.com/a/rock_moss_set_01), [Rock Moss Set 02](https://polyhaven.com/a/rock_moss_set_02), [Forest Ground 04](https://polyhaven.com/a/forest_ground_04) and [Forest Leaves 03](https://polyhaven.com/a/forest_leaves_03). The [forest build script](scripts/pack-forest.mjs) simplifies meshes, preserves whole leaves at reduced densities, adds foliage opacity masks and encodes the two detail levels in a shared compressed glTF bundle.

The optional offline build scripts read the local, ignored .asset-source folder. Normal development and production builds use the prepared game files directly.

## Visibility and motion testing

The renderer keeps local meshes resident and selects instance lists in 16 metre cells. Whole trees change detail together with a two metre margin to prevent rapid switching. Terrain tiles use shared vertices and separate bounds. The camera rejects out-of-view chunks, and a terrain height test hides small objects behind ridges. Graphics quality changes the distance at which the canopy blends into the mist.

Run node tests/motion.mjs on the Vite server using the same browser settings as the smoke test. This check records visible mesh counts and submitted triangles, checks all six motion states, tests the jump height, and fails if movement triggers more model or texture requests.
