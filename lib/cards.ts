import type { Facts, Mark } from "./facts";
import { SETS } from "../sets";
import type { ForgeFacts } from "./forge";
import type { SetFacts } from "./sets";
import type { Balances, Kind, Rarity } from "./types";

export interface CardInput { facts: Facts; balances: Balances; rank: number | null; now: number; forge: ForgeFacts; sets: SetFacts }
/** `at: null` means the condition holds now but has no on-chain date, so the unlock is dated when we saw it. */
export interface Hit { at: number | null; mark: Mark | null }

export interface CardDef {
  id: string; no: number; set: string; family: string; title: string; rarity: Rarity; scene: string; unlock: string; voice: string;
  test: (i: CardInput) => Hit | null;
  progress: (i: CardInput) => { have: number; need: number } | null;
}

type Level = [title: string, rarity: Rarity, need: number, unlock: string];
interface Family {
  set?: string;
  key: string; name: string; scene: string; voice: string; levels: Level[];
  hit: (i: CardInput, need: number) => Hit | null;
  have?: (i: CardInput) => number;
}

const DAY = 86400;
const on = (m: Mark | null | undefined): Hit | null => (m ? { at: m.ts, mark: m } : null);

/** The Nth time something happened. With a truncated history the Nth row is not the Nth ever, so leave it undated. */
const nth = (i: CardInput, marks: Mark[], total: number, need: number): Hit | null =>
  total < need ? null : i.facts.complete && marks[need - 1] ? on(marks[need - 1]) : { at: null, mark: null };
const count = (kind: Kind) => ({
  hit: (i: CardInput, need: number) => nth(i, i.facts.marks[kind], i.facts.counts[kind], need),
  have: (i: CardInput) => i.facts.counts[kind],
});
/** The launchpad index covers every launchpad trade ever made, so the Nth one is always the real Nth. */
const forged = (pick: (f: ForgeFacts) => Mark[]) => ({ hit: (i: CardInput, need: number) => on(pick(i.forge)[need - 1]), have: (i: CardInput) => pick(i.forge).length });
const now = (ok: boolean): Hit | null => (ok ? { at: null, mark: null } : null);

/** Lightchain mainnet went live on 7 May 2026. */
const LAUNCH = Date.UTC(2026, 4, 7) / 1000;
const firstLcai = (i: CardInput) => i.facts.sentMarks.find((m) => m.chain === "lcai" && m.ts >= LAUNCH) ?? null;

const FAMILIES: Family[] = [
  { key: "steps", name: "Footsteps", scene: "peaks", voice: "a mountain guide, proud and unhurried",
    hit: (i, x) => nth(i, i.facts.sentMarks, i.facts.sentCount, x), have: (i) => i.facts.sentCount,
    levels: [["First Light", "common", 1, "Send your first transaction"], ["Switchback", "common", 25, "Send 25 transactions"],
      ["High Camp", "rare", 250, "Send 250 transactions"], ["Summit Fever", "epic", 1000, "Send 1,000 transactions"]] },
  { key: "age", name: "Old Growth", scene: "grove", voice: "an ancient tree who has seen every season",
    hit: (i, x) => (i.facts.complete && i.facts.first && i.now - i.facts.first.ts >= x * DAY ? { at: i.facts.first.ts + x * DAY, mark: i.facts.first } : null),
    have: (i) => (i.facts.first ? Math.floor((i.now - i.facts.first.ts) / DAY) : 0),
    levels: [["Sapling", "common", 30, "Be active for 30 days"], ["Deep Roots", "common", 180, "Be active for 180 days"],
      ["Ring Counter", "rare", 365, "Be active for a year"], ["Old Growth", "epic", 730, "Be active for two years"]] },
  { key: "hold", name: "Diamond Hands", scene: "spire", voice: "a jeweller who respects patience, dry and admiring",
    hit: (i, x) => { const h = i.facts.complete ? i.facts.holds.find((o) => o.days >= x) : null; return h ? { at: h.from.ts + x * DAY, mark: h.from } : null; },
    have: (i) => Math.floor(i.facts.bestHoldDays),
    levels: [["Steady Grip", "common", 7, "Hold LCAI for 7 days without letting any go"], ["Cold Storage", "common", 30, "Hold LCAI for 30 days without letting any go"],
      ["Crystal Grip", "rare", 90, "Hold LCAI for 90 days without letting any go"], ["Diamond Hands", "epic", 180, "Hold LCAI for 180 days without letting any go"],
      ["Unbreakable", "legendary", 365, "Hold LCAI for a year without letting any go"]] },
  { key: "stack", name: "The Deep", scene: "whale", voice: "an old sailor describing something enormous under the boat",
    hit: (i, x) => now(i.balances.lcaiTotal >= x), have: (i) => Math.floor(i.balances.lcaiTotal),
    levels: [["Shoreline", "common", 1_000, "Hold 1,000 LCAI across both chains"], ["Open Water", "common", 10_000, "Hold 10,000 LCAI across both chains"],
      ["Dolphin Pod", "rare", 100_000, "Hold 100,000 LCAI across both chains"], ["Abyssal Whale", "epic", 1_000_000, "Hold 1 million LCAI across both chains"],
      ["Leviathan", "legendary", 10_000_000, "Hold 10 million LCAI across both chains"]] },
  { key: "rank", name: "The Citadel", scene: "citadel", voice: "a royal herald announcing a guest at court",
    hit: (i, x) => now(i.rank !== null && i.rank <= x),
    levels: [["Citizen", "common", 10_000, "Reach the top 10,000 LCAI holders"], ["Gatekeeper", "rare", 2_500, "Reach the top 2,500 LCAI holders"],
      ["Court Member", "rare", 500, "Reach the top 500 LCAI holders"], ["High Council", "epic", 100, "Reach the top 100 LCAI holders"],
      ["Celestial Throne", "legendary", 10, "Reach the top 10 LCAI holders"]] },
  { key: "bridge", name: "Crossings", scene: "spiral", voice: "a calm starship captain logging a jump between worlds", ...count("bridge"),
    levels: [["First Crossing", "common", 1, "Bridge LCAI once"], ["Star Ferry", "rare", 5, "Bridge LCAI 5 times"], ["Event Horizon", "epic", 25, "Bridge LCAI 25 times"]] },
  { key: "worlds", name: "Two Worlds", scene: "shard", voice: "a traveller with two passports, amused by borders",
    hit: (i, x) => (x === 1 ? on(i.facts.bothChains) : x === 2 ? now(i.balances.lcaiNative >= 1 && i.balances.lcaiOnEth >= 1) : on(i.facts.sameDay)),
    levels: [["Dual Citizen", "common", 1, "Send transactions on both Ethereum and Lightchain"], ["Split Stash", "rare", 2, "Hold LCAI on both chains at once"],
      ["Double Shift", "rare", 3, "Use both chains on the same day"]] },
  { key: "swap", name: "The Exchange", scene: "spire", voice: "a fast-talking market trader", ...count("swap"),
    levels: [["First Trade", "common", 1, "Make a swap"], ["Tape Reader", "rare", 25, "Make 25 swaps"], ["Market Maven", "epic", 100, "Make 100 swaps"]] },
  { key: "pool", name: "Liquidity", scene: "whale", voice: "a lighthouse keeper, quietly keeping things running", ...count("liquidity"),
    levels: [["Pool Party", "rare", 1, "Add or remove liquidity"], ["Tidekeeper", "epic", 10, "Add or remove liquidity 10 times"]] },
  { key: "forge", name: "Launchpad", scene: "ruins", voice: "a blacksmith who has seen a lot of strange requests", ...count("launchpad"),
    levels: [["Forge Visitor", "common", 1, "Use a Lightchain launchpad"], ["Hot Metal", "rare", 10, "Use a launchpad 10 times"], ["Forge Master", "epic", 50, "Use a launchpad 50 times"]] },
  { key: "ai", name: "Machine Minds", scene: "spiral", voice: "a friendly machine speaking to one of its own", ...count("ai_job"),
    levels: [["Hello, Machine", "common", 1, "Run an AI job on Lightchain"], ["Prompt Runner", "rare", 10, "Run 10 AI jobs on Lightchain"],
      ["Void Whisperer", "epic", 100, "Run 100 AI jobs on Lightchain"], ["Ghost Operator", "legendary", 1000, "Run 1,000 AI jobs on Lightchain"]] },
  { key: "streak", name: "Unbroken", scene: "grove", voice: "a running coach on a cold morning",
    hit: (i, x) => on(i.facts.streakMarks[x - 1]), have: (i) => i.facts.streak,
    levels: [["Warming Up", "common", 3, "Be active 3 days in a row"], ["Full Week", "rare", 7, "Be active 7 days in a row"],
      ["Fortnight", "epic", 14, "Be active 14 days in a row"], ["Eternal Flame", "legendary", 30, "Be active 30 days in a row"]] },
  { key: "night", name: "Night Shift", scene: "peaks", voice: "a late-night radio host",
    hit: (i, x) => (i.facts.nightMarks.length >= x ? on(i.facts.nightMarks[x - 1]) : null), have: (i) => i.facts.nightMarks.length,
    levels: [["Night Owl", "common", 1, "Send a transaction between midnight and 5 am UTC"], ["Graveyard Shift", "rare", 10, "Send 10 transactions between midnight and 5 am UTC"],
      ["Nocturne", "epic", 50, "Send 50 transactions between midnight and 5 am UTC"]] },
  { key: "return", name: "The Return", scene: "ruins", voice: "a sardonic ghost welcoming someone home",
    hit: (i, x) => on(i.facts.gaps.find((g) => g.days >= x)?.mark), have: (i) => Math.floor(i.facts.gaps.reduce((m, g) => Math.max(m, g.days), 0)),
    levels: [["Back Again", "common", 30, "Come back after 30 quiet days"], ["Long Slumber", "rare", 90, "Come back after 90 quiet days"], ["Risen", "epic", 180, "Come back after 180 quiet days"]] },
  { key: "flip", name: "Paper Hands", scene: "shard", voice: "a friendly roast comic, never cruel",
    hit: (i, x) => (i.facts.fastestFlip && i.facts.fastestFlip.seconds <= x * 3600 ? on(i.facts.fastestFlip.mark) : null),
    levels: [["Paper Hands", "common", 24, "Let LCAI go within a day of getting it"], ["Hot Potato", "rare", 1, "Let LCAI go within an hour of getting it"]] },
  { key: "move", name: "Heavy Traffic", scene: "whale", voice: "a sports commentator losing their composure",
    hit: (i, x) => on(i.facts.moves.find((m) => m.lcai >= x)?.mark), have: (i) => Math.floor(i.facts.moves.reduce((m, v) => Math.max(m, v.lcai), 0)),
    levels: [["Big Splash", "rare", 100_000, "Move 100,000 LCAI in one go"], ["Tidal Wave", "epic", 1_000_000, "Move 1 million LCAI in one go"],
      ["Sea Change", "legendary", 10_000_000, "Move 10 million LCAI in one go"]] },
  { key: "build", name: "Architects", scene: "citadel", voice: "an architect showing visitors around", ...count("deploy"),
    levels: [["Cornerstone", "rare", 1, "Deploy a contract"], ["Master Builder", "epic", 5, "Deploy 5 contracts"]] },
  { key: "pioneer", name: "Pioneers", scene: "shard", voice: "a historian writing about day one",
    hit: (i, x) => { const m = firstLcai(i); return i.facts.complete && m && m.ts < LAUNCH + x * DAY ? on(m) : null; },
    levels: [["Early Settler", "epic", 30, "Use Lightchain within 30 days of its launch"], ["Genesis Week", "legendary", 7, "Use Lightchain in its first week"]] },
  // New families go at the end, so the numbers on cards people already hold never change.
  { key: "launch", name: "The Foundry", scene: "ruins", voice: "a master smith naming a new blade", ...forged((f) => f.launched),
    levels: [["Strike the Anvil", "rare", 1, "Launch a coin on Lightchain"], ["Serial Smith", "epic", 5, "Launch 5 coins on Lightchain"]] },
  { key: "gown", name: "The Foundry", scene: "citadel", voice: "a proud parent at a graduation, holding back tears", ...forged((f) => f.ownGraduated),
    levels: [["Cap and Gown", "legendary", 1, "Launch a coin that graduates to an exchange"], ["Dynasty", "legendary", 3, "Launch 3 coins that graduate"]] },
  { key: "scout", name: "The Foundry", scene: "peaks", voice: "a talent scout who swears they knew all along", ...forged((f) => f.backedGraduated),
    levels: [["Early Believer", "rare", 1, "Buy someone else's new coin that goes on to graduate"], ["Talent Scout", "epic", 5, "Buy 5 new coins that go on to graduate"], ["Kingmaker", "legendary", 10, "Buy 10 new coins that go on to graduate"]] },
  { key: "push", name: "The Foundry", scene: "spire", voice: "a stadium announcer calling the winning goal", ...forged((f) => f.finalBuys),
    levels: [["The Final Push", "epic", 1, "Make the buy that graduates a coin"]] },
  { key: "curve", name: "The Foundry", scene: "ruins", voice: "a flea market regular who cannot walk past a stall", ...forged((f) => f.coinsBought),
    levels: [["First Spark", "common", 1, "Buy a coin on the launchpad"], ["Full Rack", "rare", 10, "Buy 10 different launchpad coins"], ["The Whole Shop", "epic", 25, "Buy 25 different launchpad coins"]] },
  { key: "opener", name: "The Foundry", scene: "grove", voice: "the first person on the dance floor", ...forged((f) => f.firstBuys),
    levels: [["First in Line", "rare", 1, "Be the first to buy someone else's new coin"]] },
  { key: "fuel", name: "The Foundry", scene: "ruins", voice: "a furnace operator shouting over the roar",
    hit: (i, x) => on(i.forge.volumeMarks.find((v) => v.total >= x)?.mark), have: (i) => Math.floor(i.forge.volume),
    levels: [["Furnace Fuel", "epic", 100_000, "Trade 100,000 LCAI in all on the launchpad"], ["Volcano", "legendary", 1_000_000, "Trade 1 million LCAI in all on the launchpad"]] },
  { key: "quick", name: "The Foundry", scene: "shard", voice: "a race commentator who nearly missed it", ...forged((f) => f.fastBuys),
    levels: [["Lightning Reflexes", "epic", 1, "Buy someone else's new coin within a minute of its launch"]] },
  { key: "crown", name: "The Foundry", scene: "citadel", voice: "a dwarven king passing on the hammer, solemn and loud",
    hit: (i, x) => now(i.forge.traderRank !== null && i.forge.traderRank <= x),
    levels: [["Forge Royalty", "epic", 25, "Be one of the 25 biggest traders on the launchpad"], ["Lord of the Forge", "legendary", 5, "Be one of the 5 biggest traders on the launchpad"]] },
  { key: "wire", name: "Lightchain Markets", scene: "spiral", voice: "an inventor watching a bulb light up for the first time",
    hit: (i, x) => nth(i, i.facts.localSwaps.map((v) => v.mark), i.facts.localSwaps.length, x), have: (i) => i.facts.localSwaps.length,
    levels: [["Lights On", "common", 1, "Make a swap on a Lightchain exchange"], ["White Hot", "epic", 50, "Make 50 swaps on Lightchain exchanges"]] },
  { key: "flow", name: "Lightchain Markets", scene: "spire", voice: "a power station engineer reading the dials",
    hit: (i, x) => { const m = i.facts.localSwaps.find((v) => v.total >= x); return m ? (i.facts.complete ? on(m.mark) : now(true)) : null; }, have: (i) => Math.floor(i.facts.localSwaps.at(-1)?.total ?? 0),
    levels: [["Small Current", "common", 10_000, "Trade 10,000 LCAI in all on Lightchain exchanges"], ["Live Wire", "rare", 100_000, "Trade 100,000 LCAI in all on Lightchain exchanges"], ["Power Plant", "epic", 1_000_000, "Trade 1 million LCAI in all on Lightchain exchanges"], ["Supernova", "legendary", 10_000_000, "Trade 10 million LCAI in all on Lightchain exchanges"]] },
  { key: "glow", name: "Lightchain Markets", scene: "whale", voice: "a lamplighter doing the evening round",
    hit: (i, x) => { const m = i.facts.localPools.find((v) => (x === 1 ? true : v.total >= x)); return m ? (i.facts.complete ? on(m.mark) : now(true)) : null; },
    levels: [["Keeper of the Glow", "rare", 1, "Put LCAI into a Lightchain pool"], ["The Deep End", "epic", 100_000, "Put 100,000 LCAI in all into Lightchain pools"]] },
];

const LOCAL = new Set(["The Foundry", "Lightchain Markets"]);
/** Each dApp's cards come from its own file in sets/. They follow everything above, so card numbers stay put. */
const DAPPS: Family[] = SETS.flatMap((s) => s.cards.map((c): Family => {
  const tally = (i: CardInput) => i.sets[`${s.key}:${c.metric}`] ?? [];
  return { set: s.name, key: `${s.key}-${c.key}`, name: s.name, scene: c.scene, voice: c.voice, levels: c.levels, hit: (i, x) => on(tally(i).find((t) => t.total >= x)?.mark), have: (i) => Math.floor(tally(i).at(-1)?.total ?? 0) };
}));
export const CARDS: CardDef[] = [...FAMILIES, ...DAPPS].flatMap((f) => f.levels.map(([title, rarity, need, unlock], n): Omit<CardDef, "no"> => ({
  id: `${f.key}-${n + 1}`, set: f.set ?? (LOCAL.has(f.name) ? "Lightchain" : "Core"), family: f.name, title, rarity, scene: f.scene, unlock, voice: f.voice,
  test: (i) => f.hit(i, need),
  progress: (i) => (f.have ? { have: Math.min(f.have(i), need), need } : null),
}))).map((c, i) => ({ ...c, no: i + 1 }));

export const CARD_BY_ID = new Map(CARDS.map((c) => [c.id, c]));
