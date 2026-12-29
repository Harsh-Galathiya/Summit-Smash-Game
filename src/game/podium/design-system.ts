/**
 * The one look of the game: 3D cartoon controls with gold frames, cream panels for information,
 * purple panels for titles and battle. Gold is the main action, blue the second one,
 * green says yes, red says no and gray cannot be used.
 */
export const gameTheme = {
  colors: {
    ink: '#40273c', cream: '#fff0d2', muted: '#694638', gold: '#ffdb87', lilac: '#e6d4e6', purple: '#8e4dce',
    good: '#b7efb2', bad: '#ffb89f', night: '#302039',
  },
  /** Corner size of each frame on screen. It also sets the thickness of the gold, so frames match everywhere. */
  corners: {
    'panel-cream': 15, 'panel-purple': 13, 'reward-today': 14, 'reward-claimed': 14, 'reward-finale': 16,
    'frame-card': 15, 'frame-selected': 15, 'button-gold': 19, 'button-gold-pressed': 19, 'button-blue': 19,
    'button-green': 19, 'button-red': 19, 'button-gray': 19, 'tile-gold': 13, 'tile-gold-pressed': 13,
    utility: 18, 'utility-pressed': 18, 'utility-disabled': 18, wallet: 17,
    'progress-track': 6, 'progress-fill': 4, 'progress-fill-red': 4,
  },
} as const;
export const colors = gameTheme.colors;
