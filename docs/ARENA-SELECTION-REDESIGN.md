# Choose Arena implementation report

Implemented from the supplied written brief. The attachment folder contained only `Pasted text.txt`; no separate layout reference image was available for a pixel-by-pixel comparison.

## Asset audit: reused and generated

| Requirement | Decision and asset |
| --- | --- |
| Decorative screen background | Reused the supplied Indian Palace image with a dark plum scrim. Its architectural surroundings remain visible and the center stays quiet. No new background or duplicate map file. |
| Back and navigation arrows | Reused `UtilityButton`, `utility-normal`, `utility-pressed`, and the existing illustrated back glyph, mirrored for Next. Existing disabled state retained. |
| Header/title frame | Generated `name-plate`, reused for the title and all map-name labels. |
| Large preview and highlighted card | Generated `preview-frame`: amber/gold, faceted, cut corners, genuinely transparent interior. |
| Default thumbnail frame | Generated `card-frame`: cream/cocoa, cut corners, genuinely transparent interior. |
| Selected badge/checkmark | Reused `utility.webp` and `icon-check.webp`. |
| Battle normal/pressed states | Reused the existing gold Battle face, pressed face, battle icon, and `Button` component. |
| Locked cards | Not applicable: the existing arena catalog has no locking or unlock-requirement model. No fake locks or new lock artwork. |
| Fonts and map images | Reused Baloo 2 and all six supplied WebP backgrounds. Source-file equality was verified; no resizing, re-encoding, or duplication of the maps. |

Three individual masters were generated with the built-in imagegen tool using the existing UI contact sheet as the visual reference. No existing UI master was redesigned or overwritten.

Source masters:
- `assets/ui/arena-selection/source/preview-frame.png`
- `assets/ui/arena-selection/source/card-frame.png`
- `assets/ui/arena-selection/source/name-plate.png`

The builder trims external padding, exports alpha-enabled WebP, and creates nine slices per master. The 27 imported runtime slices total **143,308 bytes**. Frame corners keep their proportions while only straight edges stretch. Transparent center pixels and solid nameplate text regions were checked after export. Source PNGs and whole-image QA exports are not imported by the screen.

## Components and files

- `src/app/arenas.tsx`: route delegates to the modular chooser.
- `src/components/game/arena-selection-screen.tsx`: `ArenaSelectionScreen`, `ArenaPreview`, `ArenaCard`, `ArenaCardList`, and `SelectedBadge`. The subsequent consistency pass extracted `IllustratedFrame` and shared `GameScreenHeader` across menus. Existing `UtilityButton` handles navigation; existing `Button` handles the primary action.
- `src/game/podium/arena-ui-art.ts`: generated static slice registry.
- `scripts/build-arena-ui.cjs`: repeatable alpha-preserving export, window-transparency validation, manifest and registry generation.
- `assets/ui/arena-selection/manifest.json`: dimensions and bytes for every exported slice.
- `src/components/game/game-image.tsx`: optional web loading policy for critical images.
- `src/components/game/battle-stage.tsx`: required battle artwork explicitly loads eagerly on web. No fighter logic, terrain, physics, AI, rewards, or gameplay state changed.
- Removed the now-unused `src/components/game/location-world-map.tsx`.
- Updated this report and `docs/LOCATION-ARTWORK.md`.

## Behavior and performance

The highlighted arena is local screen state; the saved arena changes only when confirmed. Previous/Next wrap across `arenas.length`. The virtualized horizontal list reads the existing catalog, has stable IDs and measured scroll offsets, and brings the highlighted card into view. No five-map assumption or duplicate navigation/store exists.

The preview uses the original map aspect ratio. On larger landscape screens its width approaches 58% of available width. On short phones it also fits the available height, keeping the whole landmark visible rather than stretching or cropping the tower tops. The gold/plum nameplate overlaps the lower edge.

The saved arena gets the preview check badge. The highlighted card gets the gold frame/check badge. Both update consistently. Text labels remain native React Native text. Existing safe-area insets, 48-point navigation controls, 64-point compact cards, and the centered 48-point Battle action are retained.

Reanimated supplies short entrance, preview crossfade, and highlight animations. System reduced-motion preferences are respected, including automatic card scrolling. There are no continuous decorative animations or added dependencies.

The normal flow confirms the arena then replaces the route with `/battle`. The lobby-change flow preserves `selection=1`, labels the primary action “Select arena,” and returns to the lobby.

## Visual QA

Browser inspected at **640×360 (16:9)**, **720×360 (18:9)**, **800×360 (20:9)**, and **1024×600**. Phone layouts had no horizontal page overflow or clipped action buttons; only the card row scrolls horizontally. The larger preview was also inspected for image proportions and frame alignment.

## Functionality verified

Verified all six cards, dynamic preview/name updates, highlighted card/checks, arrow navigation and wraparound, last-card auto-scroll, saved-selection badge, Back, lobby confirmation, and persistence across reload. Taj Mahal was saved through the lobby flow and remained selected after reload. Great Wall was launched from the highlighted preview and its actual WebP appeared in the battle.

Issues fixed during QA:
- Wide matte in the preview: constrained the frame to the map ratio and available height.
- Initial list appearing partway through its first card: deferred scrolling until list width is measured and avoided overlapping initial/resize animations.
- Offscreen opponent deferred by the browser on a larger view: SDK 58 defaults `expo-image` to lazy web loading, which could keep battle readiness waiting. Required battle images now opt into eager web loading; native rendering is unaffected.
- Added explicit web selected-state metadata to the cards while retaining native accessibility state.

## Validation and limits

| Check | Outcome |
| --- | --- |
| Expo lint | PASS |
| TypeScript | PASS |
| Existing asset validation | PASS: 81 retained protected originals unchanged; all static asset references resolve |
| Supplied WebP integrity | PASS: all six files equal the originals byte for byte |
| New frame export | PASS: 27 alpha-enabled slices; transparent frame windows; solid text areas |
| Saved-profile/progression checks | PASS |
| Deterministic gameplay regression | PASS: complete duels across all six scenic arenas, hit/miss feedback, pause and result behavior |
| Android JavaScript export | PASS: 2,068 modules bundled; Hermes bundle and assets emitted successfully |
| Browser runtime | PASS: final console check contained no errors or warnings |

The Android export was verified with `npx expo export --platform android --output-dir .native-arena-check`; the temporary export directory was then removed. Final larger-view testing confirmed Liberty Harbor reaches “Your turn” with its offscreen opponent image loaded eagerly. Browser card metadata correctly changes `aria-selected` from false to true. Indian Palace was restored as the saved selection; the wallet remained 12,480 coins / 86 diamonds with zero wins.

Physical Android inspection was unavailable: adb/platform-tools was not present at the standard SDK path. Browser QA and an Android JavaScript export supplement TypeScript; they do not replace physical-device rendering. No separate reference screenshot accompanied the written brief.

No match was completed in the browser, and no reward or purchase was claimed. Temporary browser arena changes are restored to the original Indian Palace selection before finishing.

## Generation prompts

Built-in imagegen mode; the existing `docs/ui-artwork-contact-sheet.webp` was supplied as a style/color/lighting reference. All three requests used genuine transparent backgrounds.

### preview-frame

Use case: stylized-concept. Reusable individual UI asset for Summit Smash: Leader Fight, matching the supplied project contact sheet's warm gold, cream, cocoa and plum game artwork. Reference image role: style/color/lighting only. Stylized 2D hand-painted game illustration with shallow sculpted bevels, angular faceted surfaces, cut diagonal corners, crisp cocoa outline, highlights from upper left, restrained lower-right shadow. No text, no letters, no symbols, no scene, no characters, no other assets. Object must fill canvas closely with only minimal transparent margin. Genuinely transparent background. One single EMPTY horizontal rectangular preview frame, landscape 16:9 aspect. Chunky golden amber metal rim, cream inner bevel, cocoa outer outline, simple faceted clipped corners, straight uniform edges suitable for nine-slicing. The entire large interior window is genuinely transparent, not a solid color or scenery. No center badge or ornaments. Frame rim thickness approximately 4 percent of overall height. Keep the inner window nearly rectangular with small cut corners. Premium clean mobile game frame.

### card-frame

Use case: stylized-concept. Reusable individual UI asset for Summit Smash: Leader Fight, matching the supplied project contact sheet's warm gold, cream, cocoa and plum game artwork. Reference image role: style/color/lighting only. Stylized 2D hand-painted game illustration with shallow sculpted bevels, angular faceted surfaces, cut diagonal corners, crisp cocoa outline, highlights from upper left, restrained lower-right shadow. No text, no letters, no symbols, no scene, no characters, no other assets. Object must fill canvas closely with only minimal transparent margin. Genuinely transparent background. One single EMPTY horizontal rectangular thumbnail frame, landscape 16:9 aspect. Warm ivory cream rim with cocoa outer outline and subtle golden inner line, simple faceted clipped corners, straight uniform edges suitable for nine-slicing. The entire large interior window is genuinely transparent. No purple top tab, no badge or ornaments. Rim thickness approximately 5 percent of overall height. Premium clean mobile game card frame.

### name-plate

Use case: stylized-concept. Reusable individual UI asset for Summit Smash: Leader Fight, matching the supplied project contact sheet's warm gold, cream, cocoa and plum game artwork. Reference image role: style/color/lighting only. Stylized 2D hand-painted game illustration with shallow sculpted bevels, angular faceted surfaces, cut diagonal corners, crisp cocoa outline, highlights from upper left, restrained lower-right shadow. No text, no letters, no symbols, no scene, no characters, no other assets. Object must fill canvas closely with only minimal transparent margin. Genuinely transparent background. One single horizontal name plate, wide 5:1 aspect, solid dark aubergine-purple center with a narrow warm golden amber beveled rim and cocoa outer outline, clipped angular corners, tiny symmetric gold end caps. Straight upper and lower edges, no ornate flourishes, no cutouts, no tiny details. Broad blank dark center to hold separately rendered cream game text. No text. Center is solid plum; outside is genuinely transparent. Suitable for both a game screen heading and arena name label.

