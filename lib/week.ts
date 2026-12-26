/**
 * This week in LCAI: the big moves on both chains, the week's totals on Uniswap and the bridge, and a short recap
 * written by a Lightchain model. Rebuilt after every holder count. Optionally posted to Discord once a week.
 */
import { config } from "./config";
import { runJob, strayNumbers } from "./ai";
import { readList, rpc, units } from "./chain";
import { BRIDGE_ETH, BRIDGE_LCAI, JOB_REGISTRY, LCAI_ZAP, UNISWAP_POOL, labelFor } from "./contracts";
import { db } from "./db";
import { addrOf, ethHead, logRange, type Log } from "./ethlogs";
import { forgeWeek, syncForge } from "./forge";
import type { AiNote, Move, MoveKind, WeekReport, WeekTotals } from "./types";

const DAY = 86400, WEEK = 7 * DAY, BLOCKS = WEEK / 12;
const SWAP = "0xc42079f94a6350d7e6235f29174924f928cc2ac818eb64fed8004e115fbcca67";
const ZERO = "0x0000000000000000000000000000000000000000", DEAD = "0x000000000000000000000000000000000000dead";
const g = globalThis as unknown as { __lrweek?: boolean };
const kvGet = (k: string) => (db().prepare("SELECT v FROM kv WHERE k=?").get(k) as { v: string } | undefined)?.v;
const kvSet = (k: string, v: string) => db().prepare("INSERT OR REPLACE INTO kv(k,v) VALUES (?,?)").run(k, v);
type Raw = Omit<Move, "fromLabel" | "toLabel">;

/** One transaction can pass LCAI through several contracts. What matters is who ended up with less and who with more. */
export function netMove(logs: { from: string; to: string; lcai: number }[]): { from: string; to: string; lcai: number } | null {
  const net = new Map<string, number>();
  for (const l of logs) { net.set(l.from, (net.get(l.from) ?? 0) - l.lcai); net.set(l.to, (net.get(l.to) ?? 0) + l.lcai); }
  let from = "", to = "", low = 0, high = 0;
  for (const [a, v] of net) { if (v < low) { low = v; from = a; } if (v > high) { high = v; to = a; } }
  return from && to ? { from, to, lcai: Math.min(-low, high) } : null;
}
function kindOf(from: string, to: string, swapped: boolean): MoveKind {
  if (to === DEAD) return "burn";
  if (to === BRIDGE_ETH) return "to_lightchain";
  if (from === BRIDGE_ETH) return "to_ethereum";
  if (from === UNISWAP_POOL) return swapped ? "buy" : "remove_liquidity";
  if (to === UNISWAP_POOL) return swapped ? "sell" : "add_liquidity";
  return "transfer";
}

async function readEthereum(): Promise<{ moves: Raw[]; totals: WeekTotals }> {
  const head = await ethHead(), first = Math.max(0, Math.floor(head - BLOCKS)), transfers: Log[] = [], swaps = new Set<string>();
  for (let at = first; at <= head; at += config.ethLogsRange) {
    const end = Math.min(head, at + config.ethLogsRange - 1);
    transfers.push(...await logRange(at, end));
    for (const l of await logRange(at, end, UNISWAP_POOL, SWAP)) swaps.add(l.transactionHash);
  }
  const byTx = new Map<string, Log[]>();
  for (const l of transfers) if (l.topics.length === 3 && l.data.length > 2) { const x = byTx.get(l.transactionHash); if (x) x.push(l); else byTx.set(l.transactionHash, [l]); }
  const totals: WeekTotals = { bought: 0, sold: 0, buys: 0, sells: 0, toLightchain: 0, toEthereum: 0, transfers: byTx.size }, big: (Omit<Raw, "ts"> & { block: number })[] = [];
  for (const [hash, logs] of byTx) {
    const m = netMove(logs.map((l) => ({ from: addrOf(l.topics[1]), to: addrOf(l.topics[2]), lcai: units(l.data) })));
    if (!m || m.from === ZERO) continue;
    const kind = kindOf(m.from, m.to, swaps.has(hash));
    if (kind === "buy") { totals.bought += m.lcai; totals.buys++; }
    if (kind === "sell") { totals.sold += m.lcai; totals.sells++; }
    if (kind === "to_lightchain") totals.toLightchain += m.lcai;
    if (kind === "to_ethereum") totals.toEthereum += m.lcai;
    if (m.lcai >= config.week.minLcai) big.push({ chain: "eth", hash, ...m, kind, block: Number(logs[0].blockNumber) });
  }
  const now = Math.floor(Date.now() / 1000);
  const moves = await Promise.all(big.map(async ({ block, ...m }) => {
    // Blocks come every 12 seconds, so if the node will not say when one was made, counting back is close enough.
    const ts = await rpc<{ timestamp: string } | null>("eth", "eth_getBlockByNumber", ["0x" + block.toString(16), false]).then((b) => Number(b!.timestamp)).catch(() => now - (head - block) * 12);
    return { ...m, ts };
  }));
  return { moves, totals };
}

/** Lightchain has no transfer log for its own coin, so this reads the largest wallets' transactions. Bridge trips are counted on the Ethereum side. */
async function readLightchain(): Promise<Raw[]> {
  const since = Date.now() / 1000 - WEEK, skip = new Set([BRIDGE_LCAI, JOB_REGISTRY, LCAI_ZAP]);
  const list = (db().prepare("SELECT address FROM holders WHERE lcai>=? ORDER BY lcai DESC LIMIT ?").all(config.week.minLcai, config.week.wallets) as { address: string }[]).filter((r) => !skip.has(r.address));
  const found = new Map<string, Raw>();
  let missed = 0;
  await Promise.all(list.map(async ({ address }) => {
    try {
      for (const action of ["txlist", "txlistinternal"] as const) {
        for (const t of (await readList("lcai", action, address, {}, 1000, true)).rows) {
          const ts = Number(t.timeStamp), lcai = units(t.value), from = t.from.toLowerCase(), to = (t.to || "").toLowerCase(), hash = (t.hash || t.transactionHash || "").toLowerCase();
          if (ts < since || lcai < config.week.minLcai || t.isError === "1" || t.callType === "delegatecall" || t.callType === "staticcall" || !to || from === to || skip.has(from) || skip.has(to)) continue;
          found.set(`${hash}:${from}:${to}`, { chain: "lcai", hash, ts, from, to, lcai, kind: to === DEAD ? "burn" : "transfer" });
        }
      }
    } catch { missed++; }
  }));
  if (missed) console.warn(`[week] ${missed} of ${list.length} Lightchain wallets could not be read`);
  return [...found.values()];
}

export async function refreshWeek(): Promise<void> {
  if (g.__lrweek) return;
  g.__lrweek = true;
  try {
    const [eth, lcai] = await Promise.all([readEthereum(), readLightchain(), syncForge().catch((e) => console.warn(`[forge] ${e.message}`))]);
    const d = db();
    d.transaction(() => {
      d.exec("DELETE FROM moves");
      const put = d.prepare("INSERT OR REPLACE INTO moves(id,chain,hash,ts,sender,receiver,lcai,kind) VALUES (?,?,?,?,?,?,?,?)");
      for (const m of [...eth.moves, ...lcai]) put.run(`${m.chain}:${m.hash}:${m.from}:${m.to}`, m.chain, m.hash, m.ts, m.from, m.to, m.lcai, m.kind);
      kvSet("week", JSON.stringify({ at: Date.now(), totals: eth.totals }));
    })();
    console.log(`[week] ${eth.moves.length + lcai.length} big moves found`);
    await writeRecap();
    await postToDiscord();
  } finally { g.__lrweek = false; }
}

export function getWeek(limit = 100): WeekReport | null {
  const head = JSON.parse(kvGet("week") ?? "null") as { at: number; totals: WeekTotals } | null;
  if (!head) return null;
  const rows = db().prepare("SELECT chain, hash, ts, sender, receiver, lcai, kind FROM moves ORDER BY ts DESC LIMIT ?").all(limit) as (Raw & { sender: string; receiver: string })[];
  return {
    ...head, forge: forgeWeek(Math.floor(Date.now() / 1000) - WEEK), min: config.week.minLcai, recap: JSON.parse(kvGet("week_recap") ?? "null") as AiNote | null,
    moves: rows.map(({ sender, receiver, ...m }) => ({ ...m, from: sender, to: receiver, fromLabel: labelFor(sender), toLabel: labelFor(receiver) })),
  };
}

const SAY: Record<MoveKind, string> = {
  buy: "bought on Uniswap", sell: "sold on Uniswap", add_liquidity: "added to the Uniswap pool", remove_liquidity: "taken out of the Uniswap pool",
  to_lightchain: "bridged to Lightchain", to_ethereum: "bridged to Ethereum", burn: "burned", transfer: "sent between wallets",
};
/** One recap a day. */
async function writeRecap(): Promise<void> {
  const old = JSON.parse(kvGet("week_recap") ?? "null") as AiNote | null, w = getWeek(500);
  if (!w || !config.ai.key || (old && Date.now() - old.proof.at < DAY * 1000 - 3_600_000)) return;
  const f = (x: number) => Math.round(x).toLocaleString("en-US"), t = w.totals, gap = Math.round(t.bought) - Math.round(t.sold);
  const top = [...w.moves].sort((a, b) => b.lcai - a.lcai).slice(0, 6);
  const data = [
    `LCAI bought on Uniswap this week: ${f(t.bought)} in ${f(t.buys)} trades`, `LCAI sold on Uniswap this week: ${f(t.sold)} in ${f(t.sells)} trades`,
    gap ? `Net: ${f(Math.abs(gap))} more ${gap > 0 ? "bought than sold" : "sold than bought"}` : "Buying and selling were even",
    `Bridged from Ethereum to Lightchain: ${f(t.toLightchain)}`, `Bridged from Lightchain to Ethereum: ${f(t.toEthereum)}`,
    ...(w.forge ? [`Coins launched on the Lightchain launchpad: ${f(w.forge.launched)}`, `Launchpad coins that graduated to an exchange: ${f(w.forge.graduated)}`] : []),
    `Moves of ${f(w.min)} LCAI or more: ${f(w.moves.length)}`,
    ...top.map((m, i) => `Big move ${i + 1}: ${f(m.lcai)} LCAI ${SAY[m.kind]}${m.fromLabel && m.kind === "transfer" ? `, from ${m.fromLabel}` : ""}${m.toLabel && m.kind === "transfer" ? `, to ${m.toLabel}` : ""}`),
  ].join("\n");
  const system = "You write a weekly on-chain recap for the Lightchain community. Use only the facts given and copy figures exactly. Do not calculate, round or add figures. " +
    "Do not guess who owns a wallet or why something moved. No price predictions, no hype and no financial advice. Plain text, no lists or markdown.";
  for (let i = 0; i < 2; i++) {
    const r = await runJob("week", "", system, `${data}\n\nWrite 3 to 5 short sentences: whether more was bought or sold, which way the bridge flowed, and the most notable big move.`);
    if (strayNumbers(r.text, data).length) continue;
    kvSet("week_recap", JSON.stringify({ text: r.text, proof: r.proof }));
    return;
  }
}
async function postToDiscord(): Promise<void> {
  const w = getWeek(1);
  if (!config.week.discord || !w?.recap || Date.now() - Number(kvGet("week_posted") ?? 0) < WEEK * 1000 - 3_600_000) return;
  const content = `**This week in LCAI**\n${w.recap.text}\n\nWritten by ${w.recap.proof.model} on Lightchain, job ${w.recap.proof.jobId}${config.week.publicUrl ? `\n${config.week.publicUrl}/week` : ""}`.slice(0, 1900);
  const r = await fetch(config.week.discord, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ content, allowed_mentions: { parse: [] } }), signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`Discord answered ${r.status}`);
  kvSet("week_posted", String(Date.now()));
}
