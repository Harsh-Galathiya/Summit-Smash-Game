# Android game, layout and asset audit

## Result

Reviewed the entire current game flow: launch, lobby, fighter collection, six-arena chooser, all shop categories, purchase confirmation, Settings, Profile, Daily Bonus, Help, gameplay HUD/controls and Pause. Original fighters and landmark illustrations remain intentional artwork; consistent gold/cream/plum frames, lighting, typography and button roles connect the screens.

Two dedicated illustrated popup assets were generated with the built-in image tool during this work: a cream body and a plum title plaque. The existing kit was reused wherever it fit; no replacement map or character images were necessary. Their exact prompts are in `assets/ui/popups/generation.json`, and their final lossless WebP masters are `assets/ui/popups/source/popup-body.webp` and `popup-header.webp`.

## Mobile layout and experience changes

- Popups use their own scalable artwork, separate 48px close controls, readable live titles and scrollable safe-area viewports. Removed the second opacity-gated JS entrance animation; native modal/route presentation still operates.
- Critical shared surfaces and glyphs load eagerly. The existing startup warmup batches include the small popup kit and load hidden images eagerly without delaying launch.
- Fixed clipped Help instructions at 568 × 320: compact icon/title rows and correctly applied inner panel padding now show all three explanations. The scroll fallback supports additional content or larger text; at normal scaling its viewport/content measured 158/158px, so no scrolling was required.
- Fixed the arena preview name wrapping on short screens by widening the compact plaque and fitting a single live-text line.
- Shop tabs keep 48px touch targets and 8px gaps, with narrower internal padding so the wallet stays on the same row at 568 × 320. The inventory remains vertically scrollable.
- Improved spacing between battle control groups and popup actions without changing physics, AI, progression, prices or rewards.

## WebP optimization and cleanup

| Measurement | Result |
| --- | --- |
| Asset directory before | 82,793,200 bytes |
| Asset directory after | 40,108,221 bytes |
| Removed duplicate/unused image files | 146 |
| Authoring sources converted losslessly | 53 |
| Documentation previews converted to WebP | 23 |
| Runtime project WebP artwork | 3,352,290 bytes (approximately 3.35 MB); not the APK size |
| Remaining PNG files | 4 platform inputs |

The source conversion compared decoded visible pixel hashes before deleting each original. Final UI exports use quality-90 WebP with full alpha quality and retained 1×/2×/3× densities. Nine-slice frames preserve corners instead of stretching them across different screen sizes. The six supplied map WebPs remain byte-identical (625,202 bytes total).

Removed superseded scenery, splash poses, old currency pack variants, duplicate PNG renders, unused generated SVG previews, and standalone frame QA duplicates. Lossless authoring masters and the terrain/vector inputs used by maintained build scripts remain in the project; they are not runtime imports. Build scripts now consume WebP sources and avoid recreating retired backgrounds or duplicate PNG outputs.

Four platform PNG exceptions are `assets/branding/icon.png`, `adaptive-foreground.png`, `splash-mark.png` and `favicon.png`. Expo requires PNG for the native splash and documents PNG inputs for launcher artwork; its current favicon image pipeline rejected WebP with `Unsupported MIME type: image/webp`, so the favicon remains PNG too. See [Expo's icon/splash requirements](https://docs.expo.dev/develop/user-interface/splash-screen-and-app-icon/). Fonts, JSON and the maintained source SVG are not runtime raster artwork.

Full per-file conversion/removal evidence is in `docs/asset-optimization.json`. `npm run test:asset-policy` rejects non-WebP runtime images, missing references, unexpected PNGs and unreferenced image files while allowing documented authoring inputs and Metro density siblings.

## Verification

Mobile browser frames used: 568 × 320 and 640 × 360 (16:9), 720 × 360 (18:9), 800 × 360 (20:9); popup/arena scaling also checked at 1024 × 600 during the preceding popup work. Checked screenshots and rendered geometry, including 48px shop targets and no page-level horizontal overflow.

Verified preview selection, map arrows, back navigation, popup close/Done, purchase Cancel, angle adjustment, Throw, the CPU response, return to the player's turn, Pause/Resume and Home. No purchases or reward claims were submitted; browser profile remained Chai Commander / Indian Palace / 12,480 coins / 86 diamonds / 0 wins. No match was completed in that browser profile.

Bulk asset changes temporarily invalidated Metro's development module IDs and hit a Windows file-handle limit. Stopped the audit server during image rebuilding, removed temporary export artifacts and restarted it. A clean reload then passed Settings, Daily Bonus, Profile, battle startup and Pause with no new browser warnings or errors. The favicon format error was separately corrected as described above.

Automated checks: Expo lint, TypeScript, asset dimensions/transparency/references, WebP policy, unchanged map bytes, profile migrations, daily rewards, purchase guards, delayed artwork recovery, and deterministic complete duels across all six arenas. Combat checks include direct hits, misses, knockback, AI timing, pause, results and pull-to-aim cancellation/clamping.

`npx expo export --platform android --output-dir .android-asset-audit` also passed after the cleanup, producing the Android Hermes bundle (approximately 4.4 MB). The temporary export is removed after inspection. Expo Router's own dependency images are managed by the dependency and are not modified by this project-artwork policy.

ADB was checked successfully with host access: no Android device was attached. Browser mobile-frame checks and a native JavaScript export do not replace physical-device testing of safe areas, system Back, haptics, frame rate or release splash behavior.
