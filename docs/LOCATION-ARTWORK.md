# Supplied WebP location backgrounds

Six supplied WebP images are integrated into the arena catalog and gameplay backdrop registry. Files are copied exactly without resizing, re-encoding, or creating PNG duplicates. Their combined size is 625,202 bytes (about 625 KB), compared with 1,163,626 bytes for the previous palace WebP alone.

| Location | Runtime file | Bytes |
| --- | --- | ---: |
| Indian Palace | palace.webp | 64,420 |
| Great Wall | great-wall.webp | 88,422 |
| Taj Mahal | taj-mahal.webp | 119,446 |
| Liberty Harbor | liberty-harbor.webp | 123,224 |
| Colosseum | colosseum.webp | 121,904 |
| Eiffel Tower | eiffel-tower.webp | 107,786 |

All files are under `assets/ui/locations/`. Widths are 1671 or 1672 pixels; height is 941 pixels. `locations-manifest.json` records exact dimensions, supplied filenames, bytes, and SHA-256 hashes.

Run `node scripts/build-location-art.cjs` to validate the WebP assets and rebuild the manifest. Append the original supplied folder to verify every file is an exact byte-for-byte copy. This script no longer transcodes images or needs a PNG source.

The previous palace PNG source and old single-image manifest were removed. Runtime images use static asset references and existing cover scaling. Startup warms only the saved location's background rather than all six scenes. WebP reduces compressed file size; decoded texture memory still depends on pixel dimensions.

## Integration scope

- Six stable arena IDs: palace, great-wall, taj-mahal, liberty-harbor, colosseum, eiffel-tower.
- Current palace saves remain valid. All new IDs survive profile sanitization. Retired older arena IDs continue to fall back to palace while preserving progress.
- Six backgrounds reuse the existing validated terrain image and collision profile, without duplicating terrain assets or changing physics.
- The chooser now implements the supplied written redesign brief with a framed preview, navigation arrows, dynamic thumbnail list, and existing Battle/confirmation flows. See `docs/ARENA-SELECTION-REDESIGN.md`.
- All six scenes can be highlighted from the chooser; additions are read from the same arena catalog.

## Checks

Exact source-file equality and WebP metadata were verified for all six images. Lint, TypeScript, asset validation, saved-profile validation, and deterministic duel checks cover the integration. Physical native device rendering remains unverified; the chooser has been visually inspected at the documented landscape browser sizes.
