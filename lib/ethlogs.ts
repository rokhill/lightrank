/**
 * Ethereum holder balances without an explorer. LCAI is an ERC-20, so every balance and every transfer is in the node's Transfer
 * logs. The first scan reads all of them. Later scans read only the new blocks.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { config } from "./config";
import { LCAI_TOKEN } from "./contracts";
import { db } from "./db";
import { isContractCode, rpc, rpcAt, units, type HolderRow } from "./chain";
import { HttpError } from "./net";

const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const ZERO = "0x0000000000000000000000000000000000000000";
/** Blocks this close to the head can still be reorganised, so they are left for the next scan. */
const SAFE = 12;
const pad = (a: string) => "0x" + a.toLowerCase().slice(2).padStart(64, "0");
export const addrOf = (topic: string) => "0x" + topic.slice(26).toLowerCase();
const hex = (n: number) => "0x" + n.toString(16);

export interface Log { topics: string[]; data: string; blockNumber: string; transactionHash: string; logIndex: string }

const kvGet = (k: string) => (db().prepare("SELECT v FROM kv WHERE k=?").get(k) as { v: string } | undefined)?.v;
const kvSet = (k: string, v: string) => db().prepare("INSERT OR REPLACE INTO kv(k,v) VALUES (?,?)").run(k, v);

/** One range of logs. If the node says there is too much in it, read it in two halves. */
export async function logRange(from: number, to: number, address = LCAI_TOKEN, topic = TRANSFER): Promise<Log[]> {
  try {
    return await rpcAt<Log[]>(config.ethLogsRpc, "eth_getLogs", [{ address, topics: [topic], fromBlock: hex(from), toBlock: hex(to) }]);
  } catch (e) {
    const refusedOutright = e instanceof HttpError && [401, 403, 429].includes(e.status);
    if (from === to || refusedOutright) throw e;
    const mid = Math.floor((from + to) / 2);
    return [...await logRange(from, mid, address, topic), ...await logRange(mid + 1, to, address, topic)];
  }
}

/** Walks the logs in order, reading a few ranges at a time. */
export async function* logChunks(from: number, to: number): AsyncGenerator<{ logs: Log[]; upTo: number }> {
  const span = config.ethLogsRange, AT_ONCE = 4;
  for (let at = from; at <= to; at += span * AT_ONCE) {
    const starts = Array.from({ length: AT_ONCE }, (_, i) => at + i * span).filter((s) => s <= to);
    const parts = await Promise.all(starts.map((s) => logRange(s, Math.min(to, s + span - 1))));
    yield { logs: parts.flat(), upTo: Math.min(to, at + span * AT_ONCE - 1) };
  }
}

export const ethHead = async () => Number(await rpc("eth", "eth_blockNumber", [])) - SAFE;

/** Asks the token itself for the biggest balances at the scanned block. One missed transfer would show up here. */
async function verify(block: number): Promise<void> {
  const d = db();
  const minus = d.prepare("SELECT COUNT(*) c FROM eth_token WHERE amt<0").get() as { c: number };
  const top = d.prepare("SELECT address, bal FROM eth_token ORDER BY amt DESC LIMIT 20").all() as { address: string; bal: string }[];
  const real = await Promise.all(top.map((r) => rpc("eth", "eth_call", [{ to: LCAI_TOKEN, data: "0x70a08231" + pad(r.address).slice(2) }, hex(block)])));
  const wrong = top.filter((r, i) => BigInt(real[i]) !== BigInt(r.bal)).length;
  if (!top.length || minus.c || wrong) {
    d.exec("DELETE FROM eth_token; DELETE FROM kv WHERE k='eth_cursor'");
    kvSet("no_seed", "1"); // Next time, read everything from the chain.
    throw new Error(`Ethereum balances from the logs do not match the token (${wrong} of ${top.length} differ, ${minus.c} negative). The scan will start over`);
  }
}

export const SEED = join(/* turbopackIgnore: true */ process.cwd(), "seed/eth-balances.json.gz");
/**
 * Reading the token's whole history takes about half an hour, so the repository carries a saved copy of the balances at
 * one block. A fresh install starts there and reads only newer blocks. The result is still checked against the token.
 */
export function loadSeed(file = SEED): void {
  if (config.demo || kvGet("eth_cursor") !== undefined || kvGet("no_seed") || !existsSync(/* turbopackIgnore: true */ file)) return;
  const s = JSON.parse(gunzipSync(readFileSync(/* turbopackIgnore: true */ file)).toString()) as { block: number; balances: [string, string][] };
  const d = db(), put = d.prepare("INSERT OR REPLACE INTO eth_token(address,bal,amt) VALUES (?,?,?)");
  d.transaction(() => { for (const [a, b] of s.balances) put.run(a, b, units(b)); kvSet("eth_cursor", String(s.block)); })();
  console.log(`[eth scan] started from the saved balances at block ${s.block.toLocaleString("en-US")}`);
}

/** Brings the stored balances up to the current block. The first run reads the token's whole life, later runs only the new blocks. */
export async function syncEthToken(): Promise<void> {
  const d = db();
  loadSeed();
  const head = await ethHead();
  let cursor = Number(kvGet("eth_cursor") ?? config.ethStartBlock - 1);
  if (cursor >= head) return;
  const bal = new Map<string, bigint>();
  for (const r of d.prepare("SELECT address, bal FROM eth_token").all() as { address: string; bal: string }[]) bal.set(r.address, BigInt(r.bal));
  const put = d.prepare("INSERT OR REPLACE INTO eth_token(address,bal,amt) VALUES (?,?,?)");
  let chunks = 0;
  for await (const { logs, upTo } of logChunks(cursor + 1, head)) {
    const touched = new Set<string>();
    for (const l of logs) {
      if (l.topics.length !== 3 || l.data.length <= 2) continue; // NFTs share the event name but index the token id.
      const v = BigInt(l.data), from = addrOf(l.topics[1]), to = addrOf(l.topics[2]);
      if (from !== ZERO) { bal.set(from, (bal.get(from) ?? 0n) - v); touched.add(from); }
      if (to !== ZERO) { bal.set(to, (bal.get(to) ?? 0n) + v); touched.add(to); }
    }
    d.transaction(() => {
      for (const a of touched) { const b = bal.get(a)!; put.run(a, b.toString(), units(b)); }
      kvSet("eth_cursor", String(upTo));
    })();
    cursor = upTo;
    if (++chunks % 25 === 0) console.log(`[eth scan] block ${upTo.toLocaleString("en-US")} of ${head.toLocaleString("en-US")}`);
  }
  // A long first scan leaves its own end block too old for the node to answer about, so catch up before checking.
  if (await ethHead() - head > 50) return syncEthToken();
  await verify(head);
}

/** Ethereum holders, largest first. The biggest ones are checked for contract code, because contracts are not ranked. */
export async function* ethHolders(): AsyncGenerator<HolderRow[]> {
  await syncEthToken();
  const d = db(), PAGE = 1000;
  const cached = d.prepare("SELECT contract FROM eth_code WHERE address=?"), store = d.prepare("INSERT OR REPLACE INTO eth_code(address,contract) VALUES (?,?)");
  for (let off = 0; ; off += PAGE) {
    const rows = d.prepare("SELECT address, amt FROM eth_token WHERE amt>0 ORDER BY amt DESC LIMIT ? OFFSET ?").all(PAGE, off) as { address: string; amt: number }[];
    if (!rows.length) return;
    const out = await Promise.all(rows.map(async (r, i) => {
      let contract = false;
      if (off + i < config.rank.contractCheck) {
        const hit = cached.get(r.address) as { contract: number } | undefined;
        if (hit) contract = !!hit.contract;
        else { contract = isContractCode(await rpc("eth", "eth_getCode", [r.address, "latest"])); store.run(r.address, contract ? 1 : 0); }
      }
      return { address: r.address, amount: r.amt, contract };
    }));
    yield out;
    if (rows.length < PAGE) return;
  }
}
