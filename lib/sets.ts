/** Reads every dApp set's events from Lightchain and works out what each wallet has done. */
import { decodeEventLog, toEventSelector, toFunctionSelector, type Abi, type AbiEvent } from "viem";
import { SETS } from "../sets";
import { rpc } from "./chain";
import { db } from "./db";
import { readLogs, type ExplorerLog } from "./logs";
import type { Act, DappSet, StoredAct, Tally } from "./setkit";
import type { WalletEvent } from "./types";

export type SetFacts = Record<string, Tally>;
const FRESH_MS = 5 * 60_000;
const g = globalThis as unknown as { __lrsets?: { run: Promise<void> | null; at: number } };
const state = (g.__lrsets ??= { run: null, at: 0 });
const kvGet = (k: string) => (db().prepare("SELECT v FROM kv WHERE k=?").get(k) as { v: string } | undefined)?.v;
/** Changing a set's event list changes this, so its history is read again from the start. */
const cursorOf = (s: DappSet, contract: string) => `set:${s.key}:${contract.toLowerCase()}:${(s.events as AbiEvent[]).map((e) => toEventSelector(e).slice(2, 8)).join("")}`;

/** Tries each matching line, so a set may list an event twice when it is not known which fields are indexed. */
function decode(events: Abi, l: ExplorerLog): { eventName?: string; args?: unknown } | null {
  const topics = l.topics.filter((t): t is string => !!t) as [`0x${string}`, ...`0x${string}`[]];
  for (const line of (events as AbiEvent[]).filter((e) => toEventSelector(e) === topics[0])) {
    try { return decodeEventLog({ abi: [line] as Abi, topics, data: l.data as `0x${string}` }) as { eventName?: string; args?: unknown }; } catch { /* Try the next line. */ }
  }
  return null;
}

async function syncSet(s: DappSet, head: number) {
  for (const contract of s.contracts) {
    const key = cursorOf(s, contract), from = Number(kvGet(key) ?? -1) + 1;
    if (from > head) continue;
    const logs = await readLogs(contract, from, head), rows: { a: Act; n: number; hash: string; ts: number; idx: number }[] = [];
    for (const l of logs) {
      let e: { eventName?: string; args?: unknown };
      const hit = decode(s.events, l);
      if (!hit) continue; // Not an event this set uses.
      e = hit;
      const got = s.read(e.eventName!, (e.args ?? {}) as Record<string, unknown>);
      (Array.isArray(got) ? got : got ? [got] : []).forEach((a, n) => rows.push({ a, n, hash: l.transactionHash.toLowerCase(), ts: Number(l.timeStamp), idx: Number(l.logIndex) }));
    }
    const d = db();
    d.transaction(() => {
      if (from === 0) d.prepare("DELETE FROM set_acts WHERE setkey=? AND contract=?").run(s.key, contract.toLowerCase());
      const put = d.prepare("INSERT OR REPLACE INTO set_acts(setkey,contract,hash,idx,n,ts,act,wallet,ref,lcai,note) VALUES (?,?,?,?,?,?,?,?,?,?,?)");
      for (const r of rows) put.run(s.key, contract.toLowerCase(), r.hash, r.idx, r.n, r.ts, r.a.act, r.a.wallet, r.a.ref ?? "", r.a.lcai ?? 0, r.a.note ?? "");
      d.prepare("INSERT OR REPLACE INTO kv(k,v) VALUES (?,?)").run(key, String(head));
    })();
  }
}
/** One dApp having trouble never holds up the others. */
export function syncSets(): Promise<void> {
  if (Date.now() - state.at < FRESH_MS) return Promise.resolve();
  return (state.run ??= (async () => {
    const head = Number(await rpc("lcai", "eth_blockNumber", [])) - 5;
    await Promise.all(SETS.map((s) => syncSet(s, head).catch((e) => console.warn(`[set] ${s.name}: ${e instanceof Error ? e.message : e}`))));
    state.at = Date.now();
  })().finally(() => { state.run = null; }));
}

export function setFacts(address: string, transactions: WalletEvent[]): SetFacts {
  const d = db(), out: SetFacts = {};
  for (const s of SETS) {
    if (!s.contracts.every((c) => kvGet(cursorOf(s, c)) !== undefined)) continue; // Not read yet, so leave its cards alone.
    const get = (act: string, wallet?: string) => d.prepare(`SELECT act, wallet, ref, lcai, note, ts, hash FROM set_acts WHERE setkey=? AND act=? ${wallet ? "AND wallet=?" : ""} ORDER BY ts, idx, n`).all(...[s.key, act, ...(wallet ? [wallet] : [])]) as StoredAct[];
    try { for (const [m, t] of Object.entries(s.metrics({ me: address, mine: (act) => get(act, address), all: (act) => get(act), transactions }))) out[`${s.key}:${m}`] = t; }
    catch (e) { console.warn(`[set] ${s.name}: ${e instanceof Error ? e.message : e}`); }
  }
  return out;
}

/** For `npm run check`: reads one set from the chain and, where the contract can say how many there are, compares. */
export async function checkSet(s: DappSet): Promise<string> {
  if (!s.contracts.length) return "read from each wallet's own payments, so there is nothing to compare";
  await syncSet(s, Number(await rpc("lcai", "eth_blockNumber", [])) - 5);
  const acts = db().prepare("SELECT act, COUNT(*) c FROM set_acts WHERE setkey=? GROUP BY act ORDER BY c DESC").all(s.key) as { act: string; c: number }[];
  if (!acts.length) throw new Error("no events were found, so the address or the event list is wrong");
  if (s.verify) {
    const said = Number(await rpc("lcai", "eth_call", [{ to: s.verify.contract, data: toFunctionSelector(s.verify.fn) }, "latest"])), found = acts.find((a) => a.act === s.verify!.act)?.c ?? 0;
    if (Math.abs(said - found) > 1) throw new Error(`the contract counts ${said} but ${found} were found`);
  }
  return acts.map((a) => `${a.c} ${a.act}`).join(", ") + (s.verify ? ". The count matches the contract" : "");
}
