/**
 * Filament Forge: every coin launched, traded and graduated, read from the launchpad's own event logs. One shared
 * index serves all wallets, so the Forge cards can know things a wallet's own history cannot show, such as whether a
 * coin it backed went on to graduate.
 */
import { decodeEventLog, parseAbi, toFunctionSelector } from "viem";
import { config } from "./config";
import { rpc, units } from "./chain";
import { FORGES } from "./contracts";
import { db } from "./db";
import type { Mark } from "./facts";
import { getJson } from "./net";
import type { CoinNote, WalletEvent } from "./types";

/** The current launchpad's launch event carries the fee wallet as well. The first launchpad's did not. */
export const ABI = parseAbi([
  "event TokenCreated(address indexed token, address indexed creator, string name, string symbol, string metadataURI, uint256 vLcai0, address feeWallet)",
  "event TokenCreated(address indexed token, address indexed creator, string name, string symbol, string metadataURI, uint256 vLcai0)",
  "event Trade(address indexed token, address indexed trader, bool isBuy, uint256 lcaiAmount, uint256 tokenAmount, uint256 vLcai, uint256 vTok, uint256 tokensSold)",
  "event Graduation(address indexed token, address indexed pair, uint256 lcaiToPool, uint256 tokensToPool, uint256 liquidityBurned)",
]);
interface ExplorerLog { topics: (string | null)[]; data: string; blockNumber: string; timeStamp: string; transactionHash: string; logIndex: string }
type Row = { hash: string; idx: number; ts: number; kind: "create" | "trade" | "graduate"; token: string; wallet: string | null; buy: number; lcai: number; symbol: string | null };

const FULL = 1000, FRESH_MS = 5 * 60_000;
/** The explorer returns at most 1,000 logs. A full answer may be cut short, so read it again in two halves. */
async function readLogs(address: string, from: number, to: number): Promise<ExplorerLog[]> {
  const q = new URLSearchParams({ module: "logs", action: "getLogs", address, fromBlock: String(from), toBlock: String(to) });
  const r = await getJson<{ message?: string; result: ExplorerLog[] | string | null }>(`${config.lcaiExplorerApi.replace(/\/$/, "")}/api?${q}`, { timeout: 60_000 });
  if (!Array.isArray(r.result)) {
    if (/no .*found/i.test(r.message ?? "")) return [];
    throw new Error(`Forge logs: ${r.message || "unexpected answer"}`);
  }
  if (r.result.length < FULL || from >= to) return r.result;
  const mid = Math.floor((from + to) / 2);
  return [...await readLogs(address, from, mid), ...await readLogs(address, mid + 1, to)];
}

/** Coin symbols are typed by strangers and shown on screen and to the model, so only letters, digits and emoji survive. */
const plain = (s: string) => s.replace(/[^\p{L}\p{N}\p{Extended_Pictographic}]/gu, "").slice(0, 16) || "?";
export function decodeForge(l: ExplorerLog): Row | null {
  try {
    const e = decodeEventLog({ abi: ABI, topics: l.topics.filter((t): t is string => !!t) as [`0x${string}`, ...`0x${string}`[]], data: l.data as `0x${string}` });
    const base = { hash: l.transactionHash.toLowerCase(), idx: Number(l.logIndex), ts: Number(l.timeStamp), token: e.args.token.toLowerCase(), buy: 0, lcai: 0, symbol: null };
    if (e.eventName === "TokenCreated") return { ...base, kind: "create", wallet: e.args.creator.toLowerCase(), symbol: plain(e.args.symbol) };
    if (e.eventName === "Trade") return { ...base, kind: "trade", wallet: e.args.trader.toLowerCase(), buy: e.args.isBuy ? 1 : 0, lcai: units(e.args.lcaiAmount) };
    return { ...base, kind: "graduate", wallet: null };
  } catch { return null; }
}

const kvGet = (k: string) => (db().prepare("SELECT v FROM kv WHERE k=?").get(k) as { v: string } | undefined)?.v;
const g = globalThis as unknown as { __lrforge?: { run: Promise<void> | null; at: number } };
const state = (g.__lrforge ??= { run: null, at: 0 });

export function syncForge(): Promise<void> {
  if (Date.now() - state.at < FRESH_MS) return Promise.resolve();
  return (state.run ??= (async () => {
    const head = Number(await rpc("lcai", "eth_blockNumber", [])) - 5;
    for (const forge of FORGES) {
      const from = Number(kvGet(`launchpad:${forge}`) ?? -1) + 1;
      if (from > head) continue;
      const rows = (await readLogs(forge, from, head)).map(decodeForge).filter((r): r is Row => !!r);
      const d = db();
      d.transaction(() => {
        const put = d.prepare("INSERT OR REPLACE INTO forge_events(hash,idx,forge,ts,kind,token,wallet,buy,lcai,symbol) VALUES (?,?,?,?,?,?,?,?,?,?)");
        for (const r of rows) put.run(r.hash, r.idx, forge, r.ts, r.kind, r.token, r.wallet, r.buy, r.lcai, r.symbol);
        d.prepare("INSERT OR REPLACE INTO kv(k,v) VALUES (?,?)").run(`launchpad:${forge}`, String(head));
      })();
    }
    state.at = Date.now();
  })().finally(() => { state.run = null; }));
}
export const forgeReady = () => FORGES.every((f) => kvGet(`launchpad:${f}`) !== undefined);

/** Compares the index with the number of coins each launchpad says it has made. */
export async function checkForge(): Promise<{ coins: number; trades: number; graduated: number }> {
  state.at = 0;
  await syncForge();
  const n = (sql: string, ...a: unknown[]) => (db().prepare(sql).get(...a) as { c: number }).c;
  for (const f of FORGES) {
    const said = Number(await rpc("lcai", "eth_call", [{ to: f, data: toFunctionSelector("tokenCount()") }, "latest"])), found = n("SELECT COUNT(*) c FROM forge_events WHERE forge=? AND kind='create'", f);
    // A coin launched in the last few seconds may not be indexed yet.
    if (found > said || said - found > 1) {
      db().prepare("DELETE FROM forge_events WHERE forge=?").run(f);
      db().prepare("DELETE FROM kv WHERE k=?").run(`launchpad:${f}`); // Read it all again next time.
      state.at = 0;
      throw new Error(`the launchpad at ${f} has made ${said} coins but the logs show ${found}`);
    }
  }
  return { coins: n("SELECT COUNT(*) c FROM forge_events WHERE kind='create'"), trades: n("SELECT COUNT(*) c FROM forge_events WHERE kind='trade'"), graduated: n("SELECT COUNT(*) c FROM forge_events WHERE kind='graduate'") };
}

export interface ForgeFacts {
  /** Each list is in the order it happened. */
  launched: Mark[]; ownGraduated: Mark[]; coinsBought: Mark[]; backedGraduated: Mark[]; finalBuys: Mark[]; firstBuys: Mark[]; fastBuys: Mark[];
  volume: number; volumeMarks: { total: number; mark: Mark }[];
  /** Place among all launchpad traders by LCAI traded. */
  traderRank: number | null;
}
export const NO_FORGE: ForgeFacts = { launched: [], ownGraduated: [], coinsBought: [], backedGraduated: [], finalBuys: [], firstBuys: [], fastBuys: [], volume: 0, volumeMarks: [], traderRank: null };

export function forgeFacts(address: string): ForgeFacts {
  const d = db(), mark = (r: { ts: number; hash: string }): Mark => ({ ts: r.ts, chain: "lcai", hash: r.hash });
  const all = (sql: string, ...a: unknown[]) => d.prepare(sql).all(...a) as Row[];
  const mine = all("SELECT * FROM forge_events WHERE wallet=? ORDER BY ts, idx", address);
  if (!mine.length) return NO_FORGE;
  const graduated = new Map(all("SELECT * FROM forge_events WHERE kind='graduate'").map((r) => [r.token, r])), gradTx = new Set([...graduated.values()].map((r) => r.hash));
  const launched = mine.filter((r) => r.kind === "create"), own = new Set(launched.map((r) => r.token)), buys = mine.filter((r) => r.kind === "trade" && r.buy);
  const firstOf = new Map<string, Row>();
  for (const b of buys) if (!firstOf.has(b.token)) firstOf.set(b.token, b);
  const byTime = (a: Mark, b: Mark) => a.ts - b.ts;
  // The first buyer who is not the coin's own creator.
  const opener = d.prepare(`SELECT t.wallet FROM forge_events t JOIN forge_events c ON c.token=t.token AND c.kind='create'
    WHERE t.token=? AND t.kind='trade' AND t.buy=1 AND t.wallet<>c.wallet ORDER BY t.ts, t.idx LIMIT 1`);
  const born = d.prepare("SELECT ts FROM forge_events WHERE token=? AND kind='create'");
  let volume = 0;
  const volumeMarks = mine.filter((r) => r.kind === "trade").map((r) => ({ total: (volume += r.lcai), mark: mark(r) }));
  return {
    launched: launched.map(mark),
    ownGraduated: launched.flatMap((r) => (graduated.has(r.token) ? [mark(graduated.get(r.token)!)] : [])).sort(byTime),
    coinsBought: [...firstOf.values()].map(mark),
    // Everything bought on the launchpad was bought before that coin graduated, because graduating ends trading there.
    backedGraduated: [...firstOf.values()].flatMap((r) => (!own.has(r.token) && graduated.has(r.token) ? [mark(graduated.get(r.token)!)] : [])).sort(byTime),
    finalBuys: buys.filter((r) => gradTx.has(r.hash)).map(mark),
    firstBuys: [...firstOf.values()].filter((r) => !own.has(r.token) && (opener.get(r.token) as { wallet: string } | undefined)?.wallet === address).map(mark),
    fastBuys: [...firstOf.values()].filter((r) => { const b = born.get(r.token) as { ts: number } | undefined; return !own.has(r.token) && !!b && r.ts - b.ts <= 60; }).map(mark),
    volume, volumeMarks,
    traderRank: volume > 0 ? 1 + (d.prepare("SELECT COUNT(*) c FROM (SELECT SUM(lcai) v FROM forge_events WHERE kind='trade' GROUP BY wallet HAVING v>?)").get(volume + 1e-6) as { c: number }).c : null,
  };
}

/** Says which coin a launchpad transaction was about. */
export function nameCoins(address: string, events: WalletEvent[]): void {
  const rows = db().prepare(`SELECT e.hash, e.kind, e.buy, c.symbol FROM forge_events e LEFT JOIN forge_events c ON c.token=e.token AND c.kind='create'
    WHERE e.wallet=? ORDER BY CASE e.kind WHEN 'create' THEN 1 ELSE 0 END`).all(address) as { hash: string; kind: string; buy: number; symbol: string | null }[];
  const by = new Map(rows.map((r): [string, CoinNote] => [r.hash, { symbol: r.symbol ?? "?", did: r.kind === "create" ? "launched" : r.buy ? "bought" : "sold" }]));
  for (const e of events) if (e.chain === "lcai" && e.kind === "launchpad" && by.has(e.hash)) e.coin = by.get(e.hash);
}

export function forgeWeek(since: number): { launched: number; graduated: number; volume: number } | null {
  if (!forgeReady()) return null;
  const q = (sql: string) => (db().prepare(sql).get(since) as { v: number | null }).v ?? 0;
  return {
    launched: q("SELECT COUNT(*) v FROM forge_events WHERE kind='create' AND ts>=?"), graduated: q("SELECT COUNT(*) v FROM forge_events WHERE kind='graduate' AND ts>=?"),
    volume: q("SELECT SUM(lcai) v FROM forge_events WHERE kind='trade' AND ts>=?"),
  };
}
