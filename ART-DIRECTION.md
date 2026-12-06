# Summit Smash art direction

Use the approved UI kit as the reference for new game assets and components. Keep the existing SVG fighter designs and their flat, angular silhouettes.

## Approved references

| Reference | Use |
| --- | --- |
| [Icon sheet](assets/podium/ui-kit/icons.png) | Crossed swords, fighter portraits, folded arena map, settings gear, navigation, trophy, and gift |
| [Wallet sheet](assets/podium/ui-kit/wallet-badges.png) | Gold star coin, faceted blue gem, and gold star |
| [Daily Gift artwork](assets/podium/lobby/summit-daily-gift.png) | Warm gold box with an orange bow, readable at card size |
| [Lobby artwork components](src/components/game/lobby-artwork.tsx) | Gold Battle button silhouette and the darker matching arena frame |

Use chunky shapes, beveled edges, and a few distinct color facets. Light comes from the upper left. Build highlights with pale cream and amber, use ochre and burnt orange for lower facets, and use plum or navy for the darkest shadows. Keep the blue gem cool. Use transparent backgrounds for individual icons and avoid fine details that disappear at mobile sizes.

On the home screen, the gold **Battle** button is the main action. The arena selector uses the folded map and a quieter frame. Use the existing mobile icon and badge exports when the kit already has the right artwork. Keep labels, balances, arena names, and claimed states as live text. The **Your Record** panel is omitted from the lobby; wins and streaks still belong to the player profile.
