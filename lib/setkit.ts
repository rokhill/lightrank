/** The pieces a dApp set is made from. See docs/ADD-YOUR-DAPP.md for a walk-through. */
import { parseAbi, type Abi } from "viem";
import type { Rarity, WalletEvent } from "./types";

export interface Mark { ts: number; chain: "eth" | "lcai"; hash: string }
/** A running total. Each step says how high the total was and which transaction got it there. */
export type Tally = { total: number; mark: Mark }[];

/** One thing one wallet did in the dApp. */
export interface Act {
  act: string;
  wallet: string | null;
  /** What it was about: a market number, a recipe number, a game. */
  ref?: string;
  lcai?: number;
  /** Anything else a rule needs, such as which side a bet was on. */
  note?: string;
}
export interface StoredAct extends Required<Act> { ts: number; hash: string }

export interface SetContext {
  me: string;
  /** What this wallet did, oldest first. */
  mine: (act: string) => StoredAct[];
  /** What everyone did, oldest first. */
  all: (act: string) => StoredAct[];
  /** The wallet's own transactions, for dApps that are paid directly and have no contract events. */
  transactions: WalletEvent[];
}
export type Level = [title: string, rarity: Rarity, need: number, unlock: string];
export interface SetCards { key: string; metric: string; scene: string; voice: string; levels: Level[] }
export interface DappSet {
  /** Short and permanent. Card ids start with it. */
  key: string;
  name: string;
  /** Contracts on Lightchain whose events are read. */
  contracts: string[];
  /** Other addresses to show by name in activity. */
  wallets?: string[];
  events: Abi;
  read: (event: string, args: Record<string, unknown>) => Act | Act[] | null;
  metrics: (c: SetContext) => Record<string, Tally>;
  cards: SetCards[];
  /** Optional: a contract function that returns how many of something exist, to prove nothing was missed. */
  verify?: { contract: string; fn: string; act: string };
}

/** The first DAO's two ways to vote, as function codes. */
export const VOTE = "0x56781388", VOTE_WITH_REASON = "0x7b3c71d3";

export const events = (list: string[]) => parseAbi(list) as unknown as Abi;
export const lower = (a: unknown) => String(a).toLowerCase();
/** Whole coins from the contract's smallest unit. */
export const coins = (v: unknown) => Number((v as bigint) / 1_000_000_000n) / 1e9;
export const markOf = (r: { ts: number; hash: string }): Mark => ({ ts: r.ts, chain: "lcai", hash: r.hash });

/** 1, 2, 3 and so on, one step for each row. */
export const count = (rows: { ts: number; hash: string }[]): Tally => rows.map((r, i) => ({ total: i + 1, mark: markOf(r) }));
/** Adds up the LCAI. */
export const sum = (rows: { ts: number; hash: string; lcai: number }[]): Tally => { let t = 0; return rows.map((r) => ({ total: (t += r.lcai), mark: markOf(r) })); };
/** Counts different things, so doing the same one twice counts once. */
export const distinct = <T extends { ts: number; hash: string; ref: string }>(rows: T[]): Tally => { const seen = new Set<string>(); return count(rows.filter((r) => !seen.has(r.ref) && !!seen.add(r.ref))); };
/** The wallet's own successful calls to one contract. Needed on Ethereum, where a set does not read events. */
export const calls = (c: SetContext, contract: string, ...methods: string[]) => c.transactions.filter((t) => t.sent && !t.failed && t.peer === contract.toLowerCase() && !!t.method && methods.includes(t.method)).map((t) => ({ ts: t.ts, chain: t.chain, hash: t.hash, method: t.method! })).sort((a, b) => a.ts - b.ts);
/** 1, 2, 3 and so on for things that happened on either chain. */
export const countMarks = (...lists: Mark[][]): Tally => lists.flat().sort((a, b) => a.ts - b.ts).map((m, i) => ({ total: i + 1, mark: { ts: m.ts, chain: m.chain, hash: m.hash } }));
