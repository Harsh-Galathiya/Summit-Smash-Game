# Soft 2.5D Cartoon redesign — QA, December 6, 2026

## Gameplay loading follow-up

The user reported the “Arena artwork could not load” recovery overlay. The old 10-second timer set a permanent error flag that also blocked readiness, so late successful image callbacks could never start the arena. Readiness now depends on the five actual image completions. A timeout reports slow loading; final successful completion clears the notice automatically. Actual decode/network failures retain Retry/Home controls. Result popups now derive from the battle's `ended` phase rather than a separate UI boolean.

Regression checks cover late completion after timeout, queued timeout after success, duplicate callbacks and real failure recovery. Lint, TypeScript, all five deterministic arena duels, assets and progression pass. A clean-cache browser run loaded the arena, accepted a throw, completed the CPU response (player health 100 → 74) and returned aiming/Throw controls without a recovery popup or runtime console errors. Screenshot: `qa/gameplay-loading-fixed.webp`.

## Project space cleanup

Removed **2,206.86 MiB (about 2.3 GB)** of generated Android build/native compiler caches, obsolete preview/export directories, old QA APKs, logs/screenshots and `.native-check` output. `space-cleanup.json` records the exact resolved paths and bytes. All targets were checked to remain inside the project before removal. Existing active assets, high-resolution masters, original sources, `.git`, `node_modules`, browser progress and the Android signing key remain intact. Build caches will regenerate when needed. Source/reference archives are retained rather than deleting unique originals.

## Scope and evidence

The user story is home → fighter/arena selection or shop/rewards → battle → pause/results, with original local profile storage and gameplay rules. There are no API, authentication or backend boundaries in this app. Review used the supplied illustrated kit, the mobile UX workflow, heuristic/microcopy/shop-pattern checks, and the React component review checklist.

The built-in image-generation tool produced 47 independent masters. `assets/ui/generation.json` records the prompts; `assets/ui/manifest.json` records 600 WebP density/slice exports. Production UI exports total **3,720,956 bytes (3.55 MiB)** across all three densities, including full images and slices. High-resolution source PNGs remain outside the app's static imports.

## Visual checks

Chrome preview on the local Expo server. Screenshots are in `docs/qa/`; the asset contact sheet is `docs/ui-artwork-contact-sheet.webp`.

| Screen / state | Viewports / action | Observed result |
| --- | --- | --- |
| Home | 640×360, 720×390, 896×414 | Original fighter remains central; wallet/profile, platform, shortcuts and primary action fit |
| Help | 640×360 | Three new gesture illustrations and text fit; Back/Got it navigation works |
| Settings | 640×360 | Illustrated ON/OFF switches; screen-shake toggled off/on and restored; Done/close work |
| Profile | 640×360 | Preserved portrait, stats and save explanation readable |
| Daily bonus | 640×360 | All seven rewards, current state, amounts and claim CTA fit; no claim made |
| Shop: characters | 640×360 | Original three fighters; locked/select/selected states distinguishable |
| Shop: coins | 640×360 | New coin stacks, quantities and diamond prices readable |
| Purchase confirmation | 640×360 | Cream popup, purple header, visible cost, red Cancel and primary Confirm; cancel preserves wallet |
| Shop: diamonds | 640×360 | New diamond stacks; unavailable purchasing clearly stated and disabled |
| Shop: outfits | 640×360 | Original outfit artwork retained; equipped and price states visible; intended shop scrolling remains |
| Fighter collection | 640×360 | New platform and default/selected frames; names, portraits and Done fit |
| Arena selection | Both pages at 640×360 | All five original scenes; normal/selected frames and previous/next disabled states work |
| Battle | 640×360, 720×390, 896×414 | Health/turn/wind HUD readable; original characters and projectile/camera remain visible |
| Battle controls | 640×360 | Angle/power controls retain behavior with 48px targets and illustrated insets |
| Pause | 640×360 and wide | Illustrated popup fits; Resume and Home navigation work |
| Victory / loss | 640×360 | Trophy/cup, reward row, stats and all actions fit |

Victory/loss screenshots used **temporary display-only component state** to avoid awarding rewards or recording matches. Those fixtures were removed and the normal battle component restored. Their screenshots do not represent completed user matches. The victory screenshot predates the final wording-only change from “gems” to “diamonds.” Browser wallet remained 12,730 coins / 86 diamonds with zero wins; settings were restored. No shop purchase or daily claim was committed.

Screenshots show the current saved fighter and arena; the interface and game support the unchanged other choices. Home and battle were checked at all three sizes; the remaining screens were inspected at the smallest size rather than claiming an exhaustive viewport matrix.

## Findings fixed

- **Major, consistency/readability:** old SVG surfaces mixed with bitmap artwork. Replaced inline UI SVG components with the centralized illustrated family.
- **Major, readability:** new frame edges covered arena subtitles. Increased details' lower inset and rechecked both pages.
- **Minor, control visibility:** battle hint/control corners and thin progress fills exceeded available height. Reduced cap sizes, increased control insets and rechecked the compact layout.
- **Minor, terminology:** result currency said “gems” while shop/wallet said “diamonds.” Unified the visible result wording; stored field names/economy unchanged.
- **Development reliability:** Metro exhausted Windows file handles while eagerly compiling all web routes. Removed the startup's parallel eight-route warmup; route chunks now load on navigation. Restarted the preview and verified result rendering afterward.
- A transient `ProfileProvider is missing` error appeared during bulk Fast Refresh edits. The final clean reload, normal battle entry/aim adjustment/pause/home flow and subsequent clean reload succeeded. No new console errors or warnings were captured after the final reload checkpoint.
- Purchase costs remain explicit; Cancel/close remain available; unavailable diamond sales stay disabled. No fake offers, new monetization, ad buttons or nonexistent features were introduced.

## Regression and build checks

Completed command results:

| Check | Result |
| --- | --- |
| Expo lint | PASS; no warnings in the final run |
| TypeScript | PASS |
| Asset validation | PASS; 94 protected originals, 47 masters, 600 exports |
| Gameplay | PASS; complete deterministic duels across all five arenas |
| Progression / saved profile | PASS |
| Android JavaScript export | PASS; 2,041 modules, Hermes bundle emitted to `.native-check` |
| Whitespace / retired-reference scan | PASS |

Commands:

```sh
npm run lint
npm run typecheck
npm run test:assets
npm run test:game
npm run test:progression
npx expo export --platform android --output-dir .native-check
```

Asset validation checks all 94 protected original hashes, high-resolution master alpha, all export dimensions/densities, transparent card windows, every static reference, native branding references, Baloo 2 licensing, and all five terrain/collision alignments. Gameplay checks cover deterministic complete duels in all five arenas, AI, damage, misses, knockback, pausing, aiming/cancellation and throw gating. Progression checks cover purchases, ownership migration, balances, rewards, streaks and daily-claim dates.

## Performance and remaining limits

- Original cached fighter/terrain rendering, camera transforms, fixed-step physics and AI search budgets remain unchanged.
- New decorative surfaces are static WebP images. Nine-slicing avoids stretched corners. Labels/fills remain independent and animated via transforms, with Reanimated health/currency/claim feedback.
- No new dependencies, native modules, backend changes or economy changes. Retired the old UI atlases, skins, unused branding exports and their generators after replacement checks.
- Actual sustained frame rate, memory, thermals and battery use are **not measured** in this pass. Nine-sliced UI adds static image views; device profiling remains necessary.
- `adb devices` returned no connected devices. **No Android/iOS device test or release APK build was performed.** Android JS export is not an APK. New native icon/splash art requires a new installed build.
- Screen-reader and large text-scale behavior have not had a full device audit. Buttons retain semantic roles, labels, disabled/selected states and keyboard focus indication.
- Only amber and utility surfaces have separately generated pressed artwork. Other action tones use their illustrated default surface with press compression. Claimed gift/reward states use the shared artwork plus state labels/checkmarks.
- Existing outfit scope remains: lobby/shop use outfit artwork; gameplay uses classic fighters. No new sound/music features were added.
