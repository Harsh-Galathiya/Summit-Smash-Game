# Asset consistency and popup review — 8 December 2026

## Asset consistency check

The shared style is **Illustrated 2.5D Cartoon Game UI with Faceted Gold Frames**. The six supplied landscape illustrations belong together: saturated colors, simplified landmarks, soft atmospheric backgrounds and a clear foreground. Existing cream utility controls and sculpted action buttons share the gold/cocoa palette, upper-left highlights and Baloo typography. They remain reusable controls; generating duplicates would add weight without improving hierarchy.

The popup body and title previously reused a generic cream panel and the arena nameplate. This was a minor consistency issue: the popup had no dedicated artwork and the close control crowded its title. New popup-specific artwork now matches the faceted arena trim while keeping a quiet cream reading surface.

Visual priorities: one readable title, one primary action, secondary actions below or beside it, and a separate 48px close control. No extra gems, ribbons, ornamental badges or baked-in text were added. Overdesign verdict: restrained; maps remain the focal point on the arena screen.

## Popup display check and changes

Settings opened successfully before changes in the web preview; a permanently missing popup was not reproduced. Cold route compilation and first image loads could show incomplete decoration. Shared panel slices defaulted to lazy web loading, and the popup also started at opacity zero behind a second JS entrance animation.

- Removed the inner opacity/scale animation. Existing route/native modal transitions remain responsible for presentation; popup content no longer relies on a JS animation completing.
- Added eager loading for shared illustrated surfaces, close/navigation glyphs, settings toggles and popup backgrounds.
- Warm the small popup kit in existing background batches; hidden warmup images now load eagerly. Launch is not blocked by this warmup.
- Added a labelled dialog with modal accessibility semantics, a dedicated cream body, and a dedicated plum title plaque.
- Kept close outside the title plaque, with long titles allowed to fit two lines. Crest space is balanced on pause/result titles.
- Retained safe areas and the scrollable viewport for short screens or enlarged content.

## Generated assets and integration

Built-in `image_gen` mode; references were the existing artwork contact sheet and the user's arena screenshot. Original generated files were copied into the project. Dynamic labels remain live text.

- `assets/ui/popups/source/popup-body.webp` — lossless cream panel master, converted from the generated PNG during the subsequent full-app cleanup.
- `assets/ui/popups/source/popup-header.webp` — lossless plum title master.
- Standalone QA duplicates were removed; the masters remain usable as separate full assets.
- 18 alpha-enabled WebP nine-slices, **58,666 bytes** total, imported through `src/game/podium/popup-ui-art.ts`.
- `scripts/build-popup-ui.cjs` reproduces optimized exports and validates solid reading areas and transparent exteriors.

Nine-slice corners keep their proportions across popup sizes. Existing action faces, pressed states, utility controls, toggle artwork, icons and reward illustrations are reused. The six supplied map WebPs remain byte-identical, totaling 625,202 bytes.

Changed components: `GamePopup`, `IllustratedFrame`, `SkinSurface`, `PopupScreen`, `StartupWarmup`, shared `Icon`, and Settings toggle images. Popup actions, shop confirmation logic, rewards and combat rules are unchanged.

## Visual and interaction verification

- 640 × 360: Settings, Player profile, Daily bonus, purchase confirmation and Pause all fit with readable titles and visible actions. Daily bonus fit without vertical scrolling at this size.
- 720 × 360: Pause frame and buttons fit the wider landscape viewport.
- 1024 × 600: Settings and Choose Arena retained proportionate frames and controls. Previewing Liberty Harbor still updated its large illustration and highlighted card.
- Close/Done returned from Settings; close returned from Profile and Daily bonus. Purchase confirmation opened and Cancel dismissed it. Pause → Resume → Pause → Home worked.
- Popup slices were observed loaded and eager in the rendered purchase dialog; its opacity was 1. No runtime errors were returned by browser logs.
- No purchase, reward claim, settings change or completed match occurred during QA. Saved arena, fighter, balances and progression stayed unchanged.

Physical Android/iOS rendering and the user's exact missing-popup scenario still require device confirmation. Browser checks distinguish cold development compilation/image arrival from a permanently hidden dialog.

## Generation prompts

Exact prompt metadata is saved beside the assets in `assets/ui/popups/generation.json`.

## Automated checks

- `npx expo lint` — passed.
- `npx tsc --noEmit` — passed.
- `node scripts/check-cartoon-assets.cjs` — passed: 81 preserved originals, 47 original UI masters, 600 density exports and 266 static references. New popup masters are separately validated by their builder.
- `node scripts/build-popup-ui.cjs` — passed: two solid reading surfaces, transparent exteriors and 18 WebP slices.
- `node scripts/build-location-art.cjs D:/downloads/location` — all six supplied WebPs matched byte-for-byte.
- Targeted `git diff --check` — passed (only Windows line-ending notices).
