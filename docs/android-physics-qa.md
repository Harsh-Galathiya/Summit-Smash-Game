# Android drag and throw verification

> This report describes the earlier 2D version. Its vector body parts, joint springs and `build:battle-vectors` have since been removed; battles are now drawn in 3D.

Verified on 16 December 2026 with the installed debug app loading the current JavaScript from Metro.

## SVG grip and gaze revision

Chai and Rival now render native SVG layers through the SDK-compatible `react-native-svg` 15.16.0 module. `build:battle-vectors` extracts Chai's original vector path data and the six supplied `rival-motion.svg` groups without changing the source artwork. The SVG strings remain static; only the articulated parent views animate.

The rear arm has separate shoulder, elbow and wrist pivots. The elbow folds toward the grip and the wrist is limited to ±65 degrees, keeping the thumb above the fingertips during aiming without an extreme wrist fold. The original cup artwork stays upright in the grip and is transferred to the projectile at release. Forecast and visible cup position share the same joint geometry for either hero/facing. Head gaze is compensated for chest lean rather than adding both rotations.

The new ARM64 debug APK was built and installed successfully on the Galaxy A52s. Native SVG aiming, cancellation, player throw and mirrored enemy throw were visually checked. The regression suite covers both selected heroes, both facings, and 18/44/78-degree launch angles, including wrist limits and exact grip-to-projectile continuity.

Latest local evidence: `outputs/grip-qa/final/` (screenshots and native recording), `outputs/grip-qa/final-errors.txt` (app-scoped runtime errors), and `outputs/grip-qa/android-build.log` (successful native build). The Android 16 emulator checks below refer to the earlier raster-rendered rig; this SVG revision was checked on the physical Android 14 phone.

## Physical device

Samsung Galaxy A52s (SM-A528B), Android 14, landscape 2400 × 1080.

| Check | Result |
| --- | --- |
| Pull backward at low and high strength | Rear/screen-left hand follows the pull; opposite arm balances |
| Shoulder and elbow alignment | Both remain connected through draw, windup and release |
| Return finger close to drag origin and release | Cancels without firing; arm returns to rest |
| Forward drag and tap | No projectile or turn change |
| Player release and follow-through | Overarm motion continues forward and settles |
| Mirrored CPU throw and impact | CPU releases toward player; impact/recoil and next turn complete |
| Long idle, then another touch | App stays alive; no new native crash |
| Background during drag and reopen | Match pauses; Resume restores play |

The app originally crashed twice with `java.lang.ArrayIndexOutOfBoundsException: stod: out of range` from Reanimated's native transform serializer. Settling springs can produce subnormal angles; interpolating these directly into `deg` strings sends scientific notation to the native `std::stod` parser, which throws on underflow.

`rotationDegrees` now bounds angles to one revolution, rounds to 0.0001 degrees and substitutes zero for non-finite input. Fighter joints, body rotation, projectile and aiming/trail transforms all use it. This preserves visible movement while preventing unsafe angle strings. Subsequent app-scoped JavaScript/native error logs were empty and the process stayed alive after repeated gestures, a complete player/CPU turn, extended idle, and background/resume.

Local evidence (ignored output files):

- `outputs/android-qa/native-fixed-release.mp4`: 22-second native screen recording of pull, cancellation, player release, mirrored CPU release and impact.
- `outputs/android-qa/fixed-full-pull.png`, `fixed-canceled-drag.png`, `fixed-invalid-pull.png`, and `fixed-paused.png`: native screenshots.

## Emulator

Pixel 9a AVD, Android 16 (API 36), x86_64, landscape 2424 × 1080. Built and installed the matching x86_64 debug APK, then loaded the current code through Metro. Repeated the backward drag, attached shoulder/elbow rendering, return-to-origin cancellation, player release, CPU turn, impact and return to player control. The process remained alive with empty app-scoped JavaScript/native error logs.

Local screenshots and the second recording are in `outputs/android-qa/emulator/`. Post-fix error logs for both targets are saved as `outputs/android-qa/phone-post-fix-errors.txt` and `emulator-post-fix-errors.txt` (both empty).

The first parallel emulator build exhausted compiler resources on this host. A retry with one Gradle worker and parallel native compilation limited succeeded; no generated native source was edited. The emulator's app-only debug server preference uses `localhost:8081` with ADB reverse forwarding.

## Automated checks

Passed: `npm run lint`, `npm run typecheck`, `npm run test:rig`, and `npm run test:game`. Native x86_64 debug APK build also passed.

The rig suite includes subnormal/non-finite angle cases, long-running rotation bounds, a 90-second spring-idle regression, continuous windup/release for both facings and low/high launch angles, recoil recovery and 60/120 Hz consistency.

This is debug-build interaction verification, not a release-build frame-rate or thermal benchmark. Scout still uses its existing single-sprite body animation; articulated shoulder/elbow verification covers Chai and Rival.
