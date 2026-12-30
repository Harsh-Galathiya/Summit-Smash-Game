import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { battleReward, purchaseOutfit, type OutfitId } from "./progression";

import { buyOrSelectHero, claimDailyBonus, coinPacks, diamondPacks, exchangeCoins, exchangeDiamonds, initial, sanitizeProfile, localDay, type Profile } from "./profile-data";
export { sanitizeProfile, localDay, type Profile } from "./profile-data";
const key = "podium-native-profile-v1";

type Store = {
  profile: Profile;
  rewardDate: Date;
  ready: boolean;
  storageError: string | null;
  storageReady: boolean;
  retryStorage(): void;
  update(patch: Partial<Profile>): void;
  claim(): void;
  finish(won: boolean, bonusCoins?: number): void;
  equipOutfit(id: OutfitId): void;
  chooseHero(id: Profile["hero"]): void;
  buyCoins(id: (typeof coinPacks)[number]["id"]): void;
  buyDiamonds(id: (typeof diamondPacks)[number]["id"]): void;
};
const Context = createContext<Store | null>(null);
export function ProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState(initial);
  const [rewardDate, setRewardDate] = useState(() => new Date());
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const writes = useRef(Promise.resolve());
  const [storageReady, setStorageReady] = useState(false);
  const [readAttempt, setReadAttempt] = useState(0);
  const [writeAttempt, setWriteAttempt] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setRewardDate(previous => localDay(previous) === localDay(now) ? previous : now);
    }, 15_000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    let alive = true;
    const timeout = setTimeout(() => {
      if (!alive) return;
      setStorageError("Saved progress took too long to load.");
      setReady(true);
    }, 4000);

    AsyncStorage.getItem(key)
      .then(async (value) => {
        if (!alive) return;
        if (value !== null) {
          let parsed: unknown;
          try {
            parsed = JSON.parse(value);
            if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid profile");
          } catch (error) {
            if (readAttempt === 0) throw error;
            // Preserve the original bytes before recovering from an unreadable save.
            await AsyncStorage.setItem(`${key}-corrupt-backup-${Date.now()}`, value);
            parsed = initial;
          }
          if (!alive) return;
          setProfile(sanitizeProfile(parsed));
        }
        setStorageReady(true);
        setStorageError(null);
      })
      .catch(() => {
        if (alive) setStorageError("Saved progress could not be loaded.");
      })
      .finally(() => {
        clearTimeout(timeout);
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
      clearTimeout(timeout);
    };
  }, [readAttempt]);
  useEffect(() => {
    if (!storageReady) return;
    let current = true;
    writes.current = writes.current
      .then(() => AsyncStorage.setItem(key, JSON.stringify(profile)))
      .then(() => { if (current) setStorageError(null); })
      .catch(() => { if (current) setStorageError("Progress could not be saved. Retry before closing the game."); });
    return () => { current = false; };
  }, [profile, storageReady, writeAttempt]);
  const retryStorage = () => {
    setStorageError(storageReady ? "Saving progress…" : "Loading saved progress…");
    if (storageReady) setWriteAttempt(attempt => attempt + 1);
    else setReadAttempt(attempt => attempt + 1);
  };
  const update = (patch: Partial<Profile>) => {
    if (storageReady) setProfile((p) => ({ ...p, ...patch }));
  };
  const claim = () => {
    if (!storageReady) return;
    const now = new Date();
    const day = localDay(now);
    setRewardDate(now);
    setProfile(current => claimDailyBonus(current, day));
  };
  const finish = (won: boolean, bonusCoins = 0) => {
    if (!storageReady) return;
    setProfile((p) => {
      const reward = battleReward(won, p.streak);
      return {
        ...p,
        battles: p.battles + 1,
        wins: p.wins + Number(won),
        streak: reward.streak,
        losses: won ? 0 : p.losses + 1,
        coins: p.coins + reward.coins + bonusCoins,
        gems: p.gems + reward.gems,
      };
    });
  };
  const equipOutfit = (id: OutfitId) => {
    if (storageReady) setProfile((p) => purchaseOutfit(p, id));
  };
  const chooseHero = (id: Profile["hero"]) => {
    if (storageReady) setProfile(profile => buyOrSelectHero(profile, id));
  };
  const buyCoins = (id: (typeof coinPacks)[number]["id"]) => {
    if (storageReady) setProfile(profile => exchangeCoins(profile, id));
  };
  const buyDiamonds = (id: (typeof diamondPacks)[number]["id"]) => {
    if (storageReady) setProfile(profile => exchangeDiamonds(profile, id));
  };
  return (
    <Context.Provider
      value={{ profile, rewardDate, ready, storageReady, storageError, retryStorage, update, claim, finish, equipOutfit, chooseHero, buyCoins, buyDiamonds }}
    >
      {children}
    </Context.Provider>
  );
}
export function useProfile() {
  const store = useContext(Context);
  if (!store) throw new Error("ProfileProvider is missing");
  return store;
}
