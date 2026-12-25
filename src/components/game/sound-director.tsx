import { usePathname } from "expo-router";
import { useEffect, useRef } from "react";
import { useProfile } from "@/game/podium/profile";
import { playSound, setMusic, setSoundOptions, startSound } from "@/game/podium/sound";

/** Keeps the music and the sound switches in step with the screen and the saved settings. */
export function SoundDirector({ active }: { active: boolean }) {
  const { profile } = useProfile();
  const inBattle = usePathname() === "/battle";
  useEffect(startSound, []);
  useEffect(() => setSoundOptions({ sound: profile.sound, music: profile.music }), [profile.sound, profile.music]);
  // A match starts and stops its own tune.
  useEffect(() => { if (active && !inBattle) setMusic("lobby"); }, [active, inBattle]);
  // Money and gifts jingle wherever they are earned; the match result has its own sounds.
  const before = useRef(profile);
  useEffect(() => {
    const old = before.current;
    before.current = profile;
    if (!active || inBattle || old === profile) return;
    if (old.lastClaim !== profile.lastClaim) playSound("gift");
    else if (old.coins !== profile.coins || old.gems !== profile.gems) playSound("coin");
  }, [profile, active, inBattle]);
  return null;
}
