# Summit Smash art direction

The UI style is **Illustrated 2.5D Cartoon Game UI with Faceted Gold Frames**: cream panels, cocoa outlines, amber primary actions, blue secondary actions, plum title plates and dimensional rewards.

Shape follows role: title/name frames use clipped faceted corners; controls keep soft sculpted bevels; reward icons and characters retain their organic silhouettes. These belong to one visual family through the shared palette, Baloo typography, upper-left highlights and lower-right depth. Do not force characters, coins or buttons into the same silhouette.

Full-screen menus share `GameScreenHeader`; dialog banners and menu headers reuse `IllustratedFrame`. Default arena card labels are cream/cocoa; highlighted labels are plum/gold with a check. The preview's current-arena badge denotes the saved choice, separately from the highlighted card.

Preserve the geometric original fighters, outfits, proportions, colors and poses. They remain intentional character artwork alongside the dimensional UI controls. Use the six user-supplied WebP landmark backgrounds without re-encoding, and preserve the shared terrain collision geometry.

Runtime game artwork must be WebP with transparent alpha where required and density variants where used. Only the three Expo native icon/adaptive-icon/splash inputs and the web favicon stay PNG: Expo's favicon pipeline cannot decode WebP. Authoring masters are lossless WebP and remain build inputs, outside the runtime import graph. Run `npm run test:asset-policy` to reject missing, unused or non-WebP runtime images. See [the Android asset audit](docs/ANDROID-ASSET-AUDIT.md) for cleanup and mobile-frame verification.

The current visual tokens, generated asset inventory, integration map and production requirements are documented in [docs/UI-REDESIGN.md](docs/UI-REDESIGN.md). Verification evidence is in [docs/UI-QA.md](docs/UI-QA.md).
