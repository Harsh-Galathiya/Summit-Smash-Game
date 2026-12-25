import type { HeroId } from "./catalog";
import type { VoiceName } from "./voice-files";

export type BanterEvent = "hello" | "ouch" | "head" | "dizzy" | "oops" | "phew" | "hit" | "win" | "lose";

/**
 * Short, silly, good-natured lines in English. Nothing here refers to real events or politics.
 * Each line is also spoken: after changing one, run scripts/build-voices.py again.
 */
export const lines: Record<HeroId, Record<BanterEvent, string[]>> = {
  chai: {
    hello: ["Chai first, then fight!", "Mind my glasses!"],
    ouch: ["My chai spilled!", "Oof! My knees!", "That tickled… a lot!"],
    head: ["Who turned off the sun?", "My glasses!"],
    dizzy: ["Why are there three of you?"],
    oops: ["The wind did it!", "I was only stretching!", "Slippery saucer!"],
    phew: ["Too slow!", "I felt a nice breeze!"],
    hit: ["Special delivery!", "Fresh and hot!"],
    win: ["Chai for everyone!", "Still got it!"],
    lose: ["Nap time…", "Wake me for chai…"],
  },
  rival: {
    hello: ["Watch the hair!", "Best throw ever, coming up!"],
    ouch: ["Not the suit!", "Ow! That really hurt!", "My tie!"],
    head: ["MY HAIR!", "The hair! Not the hair!"],
    dizzy: ["So many birds…"],
    oops: ["That was practice!", "The handle slipped!", "I meant to do that!"],
    phew: ["Missed the hair!", "Ha! You missed me!"],
    hit: ["Signed and delivered!", "Case closed!"],
    win: ["Huge win! Huge!", "Perfect hair, perfect throw!"],
    lose: ["I need a comb…", "Best of three?"],
  },
  scout: {
    hello: ["Game on!", "Ready for flower power?"],
    ouch: ["Oh my goodness!", "Foul! That's a foul!", "Careful with my sari!"],
    head: ["What was that?!", "Referee!"],
    dizzy: ["Is the field spinning?"],
    oops: ["My poor flowers!", "Wind! Did you see?", "Offside, maybe?"],
    phew: ["Saved!", "Not today, my friend!"],
    hit: ["Flowers for you!", "Full bloom!"],
    win: ["Champion! Sweets for all!", "What a blast!"],
    lose: ["Half time, please…", "Extra time?"],
  },
  santa: {
    hello: ["Ho ho ho! Gift time!", "Have you been naughty?"],
    ouch: ["Ho ho… ow!", "My cookies!", "Right in the belly!"],
    head: ["Hey! Where is my hat?", "Jingle bells…"],
    dizzy: ["So many reindeer…"],
    oops: ["Wrong chimney!", "Lost in the post!", "The elves packed it!"],
    phew: ["Ho ho no!", "You are on the naughty list!"],
    hit: ["Special delivery!", "Merry BOOM!"],
    win: ["Merry victory to all!", "Cookies for everyone!"],
    lose: ["Too many cookies…", "See you next year…"],
  },
  rahul: {
    hello: ["Hello, my friends!", "Who ordered potatoes?"],
    ouch: ["Ouch! My fries!", "Hey, I just ironed this!", "That was not a hug!"],
    head: ["Is my beard still there?", "My poor potato head!"],
    dizzy: ["Is it raining potatoes?"],
    oops: ["Too hot to hold!", "That one had wings!", "Slippery potato!"],
    phew: ["Nice try, my friend!", "Too quick for you!"],
    hit: ["Hot potato!", "Mashed it!"],
    win: ["Fries for everyone!", "Group hug, everybody!"],
    lose: ["I am a couch potato now…", "All fine! Just resting…"],
  },
  modi: {
    hello: ["Namaste!", "Fresh dhokla, coming up!"],
    ouch: ["Arre bhai!", "Careful! New jacket!", "My lovely dhokla!"],
    head: ["Where are my glasses?", "Who switched off the light?"],
    dizzy: ["Is this a new yoga pose?"],
    oops: ["I wanted to eat that one!", "Too much bounce!", "The wind was hungry!"],
    phew: ["Yoga keeps me quick!", "Nice try, my friend!"],
    hit: ["Hot and spongy!", "Extra chutney!"],
    win: ["Wah! Kya baat hai!", "Dhokla party for all!"],
    lose: ["Just resting, my friends…", "Tea break, please…"],
  },
};

/** The line for this moment, and the name of its recording. */
export function banter(hero: HeroId, event: BanterEvent, turn: number): { text: string; voice: VoiceName } {
  const list = lines[hero][event], i = turn % list.length;
  return { text: list[i], voice: `${hero}-${event}-${i}` as VoiceName };
}

const impactWords: Record<HeroId, string[]> = {
  chai: ["SPLASH!", "CLINK!", "SLURP!"],
  rival: ["THUD!", "CLUNK!", "DEAL!"],
  scout: ["BLOOM!", "CRASH!", "POW!"],
  santa: ["HO HO!", "JINGLE!", "BOOM!"],
  rahul: ["SPUD!", "MASH!", "THUNK!"],
  modi: ["SPLOOSH!", "BOING!", "YUM!"],
};

/** The comic word for a landed throw, chosen by who threw it. */
export function impactWord(thrower: HeroId, zone: "head" | "body" | "legs", turn: number) {
  if (zone === "head") return "BONK!!";
  if (zone === "legs") return "SPLAT!";
  return impactWords[thrower][turn % 3];
}
