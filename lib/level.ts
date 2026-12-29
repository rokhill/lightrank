import type { Rarity, WalletCard } from "./types";

/** What each card adds to a binder. Finishing a whole set adds a bonus on top. */
export const POINTS: Record<Rarity, number> = { common: 1, rare: 3, epic: 8, legendary: 20 };
export const SET_BONUS = 25;
/** The levels, and the share of all possible points each one takes. */
export const LEVELS = [["Rookie", 0], ["Scout", 0.03], ["Collector", 0.08], ["Raider", 0.15], ["Champion", 0.25], ["Master", 0.38], ["Mythic", 0.55], ["Legend", 0.75]] as const;

type Card = Pick<WalletCard, "id" | "title" | "rarity" | "set" | "unlocked" | "unlock" | "progress">;
export interface BinderLevel { level: number; name: string; points: number; floor: number; next: { name: string; at: number } | null; sets: string[]; closest: { id: string; title: string; rarity: Rarity; unlock: string; adds: number; have: number; need: number }[] }

/** How good a binder is on its own, from the cards in it. It never compares wallets. */
export function binderLevel(cards: Card[]): BinderLevel {
  const names = [...new Set(cards.map((c) => c.set))], of = (n: string) => cards.filter((c) => c.set === n), sum = (l: Card[]) => l.reduce((n, c) => n + POINTS[c.rarity], 0);
  const sets = names.filter((n) => of(n).every((c) => c.unlocked)), max = sum(cards) + names.length * SET_BONUS, points = sum(cards.filter((c) => c.unlocked)) + sets.length * SET_BONUS;
  const at = LEVELS.map(([, share]) => Math.ceil(share * max)), level = at.reduce((n, need, i) => (points >= need ? i : n), 0), up = LEVELS[level + 1];
  const closest = cards.filter((c) => !c.unlocked && c.progress && c.progress.need > 0 && c.progress.have > 0).sort((a, b) => b.progress!.have / b.progress!.need - a.progress!.have / a.progress!.need || POINTS[b.rarity] - POINTS[a.rarity]).slice(0, 3)
    .map((c) => ({ id: c.id, title: c.title, rarity: c.rarity, unlock: c.unlock, adds: POINTS[c.rarity], have: c.progress!.have, need: c.progress!.need }));
  return { level: level + 1, name: LEVELS[level][0], points, floor: at[level], next: up ? { name: up[0], at: at[level + 1] } : null, sets, closest };
}
