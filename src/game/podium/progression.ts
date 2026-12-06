export const outfits = [
  { id: "classic", name: "Classic", cost: 0, color: "#f2933d" },
  { id: "royal", name: "Royal Violet", cost: 2000, color: "#8963b0" },
  { id: "jade", name: "Jade Champion", cost: 5000, color: "#448c78" },
  { id: "midnight", name: "Midnight Gold", cost: 8000, color: "#374867" },
] as const;
export type OutfitId = (typeof outfits)[number]["id"];
export function battleReward(won: boolean, previousStreak: number) {
  const streak = won ? previousStreak + 1 : 0;
  return { coins: won ? 50 : 10, gems: won && streak >= 3 ? 2 : 0, streak };
}
export function purchaseOutfit<T extends { coins: number; outfit: OutfitId; ownedOutfits: OutfitId[] }>(profile: T, id: OutfitId): T {
  const outfit = outfits.find((item) => item.id === id);
  if (!outfit) return profile;
  if (profile.ownedOutfits.includes(id)) return { ...profile, outfit: id };
  if (profile.coins < outfit.cost) return profile;
  return { ...profile, coins: profile.coins - outfit.cost, outfit: id, ownedOutfits: [...profile.ownedOutfits, id] };
}
// Only clothing colors change; faces, silhouettes and gameplay stay identical.
export function outfitColor(fill: string, id: OutfitId, part: string) {
  if (id === "classic" || part === "head" || !["torso", "pelvis", "armL", "armR", "legL", "legR"].includes(part)) return fill;
  const colors: Record<string, string[]> = {
    royal: ["#8963B0", "#654782", "#B08BCB", "#E9D5AB"],
    jade: ["#448C78", "#2E6558", "#74AE91", "#F1DFAC"],
    midnight: ["#374867", "#24334D", "#657597", "#E8BD65"],
  };
  const palette = colors[id];
  const value = fill.toUpperCase();
  // Orange also appears in Chai's fingers and feet. Recolor it only on the vest.
  if (part === "torso" && ["#E36421", "#F3803C"].includes(value)) return palette[0];
  if (part === "torso" && ["#CF5224", "#9B4011"].includes(value)) return palette[1];
  if (value === "#FCF4ED") return palette[0];
  if (["#F5E6DD", "#2D3C5B", "#40537B", "#334669"].includes(value)) return palette[1];
  if (["#EBD9CD", "#5A6B97"].includes(value)) return palette[2];
  return fill;
}
