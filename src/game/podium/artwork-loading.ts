export type ArtworkLoadState = {
  loaded: number;
  issue: 'slow' | 'failed' | null;
};

export type ArtworkLoadEvent =
  | { type: 'loaded'; bit: number }
  | { type: 'timeout' }
  | { type: 'failed' };

// Backdrop, terrain, both fighters and cup must load before physics starts.
export const allBattleArtwork = 1 | 2 | 4 | 8 | 16;
export const initialArtworkLoad: ArtworkLoadState = { loaded: 0, issue: null };

export function artworkLoadReducer(state: ArtworkLoadState, event: ArtworkLoadEvent): ArtworkLoadState {
  if (event.type === 'loaded') {
    const loaded = state.loaded | event.bit;
    if (loaded === state.loaded) return state;
    return { loaded, issue: loaded === allBattleArtwork ? null : state.issue };
  }
  if (state.loaded === allBattleArtwork) return state;
  // A timeout reports slow loading; it never permanently rejects late images.
  const issue = event.type === 'failed' || state.issue === 'failed' ? 'failed' : 'slow';
  return state.issue === issue ? state : { ...state, issue };
}
