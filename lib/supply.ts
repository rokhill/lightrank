/**
 * Circulating LCAI, counted the way CoinMarketCap and CoinGecko define it: what the public holds. Every balance on both
 * chains is added up, then the bridge (or bridged LCAI would count twice), burned LCAI and project wallets are taken off.
 * LCAI in pools and staking belongs to its owners, so it stays in.
 * The model only puts the result into words, and its text is thrown away if it uses a number it was not given.
 */
import { config } from "./config";
import { runJob, strayNumbers } from "./ai";
import { BRIDGE_ETH, BRIDGE_LCAI, NOT_CIRCULATING, labelFor } from "./contracts";
import { db } from "./db";
import type { AiProof, SupplyChain, SupplyLine, SupplyReport } from "./types";

const BURN = ["0x0000000000000000000000000000000000000000", "0x000000000000000000000000000000000000dead"];
/** Raise this when the method changes, so counts made in different ways are never compared. */
const METHOD = 3;
type Numbers = Omit<SupplyReport, "at" | "previous" | "note" | "reserve" | "burned">;
/**
 * Launch coins outside the bridge and outside the burn address, traced from the first wallet on December 27, 2026: they sit
 * in the Protocol Safe, Genesis Deployer, Lightchain Deployer and DAO Treasury. If this grows, LCAI is leaving the
 * Lightchain side of the bridge without LCAI being locked on Ethereum. `npm run check` watches it.
 */
export const LAUNCH_COINS_OUT = 564_507_136;

/** Runs right after a holder count, while that count is the only one in the table. */
export function recordSupply(snapshot: number, at: number): void {
  const d = db();
  const held = (address: string): SupplyLine => {
    const r = d.prepare("SELECT eth, lcai FROM holders WHERE snapshot=? AND address=?").get(snapshot, address) as { eth: number; lcai: number } | undefined;
    return { address, name: labelFor(address), eth: r?.eth ?? 0, lcai: r?.lcai ?? 0 };
  };
  const both = (l: SupplyLine) => l.eth + l.lcai, add = (list: SupplyLine[], c: "eth" | "lcai") => list.reduce((s, l) => s + l[c], 0);
  const all = {
    eth: (d.prepare("SELECT COALESCE(SUM(amt),0) s FROM eth_token WHERE amt>0").get() as { s: number }).s,
    lcai: (d.prepare("SELECT COALESCE(SUM(lcai),0) s FROM holders WHERE snapshot=?").get(snapshot) as { s: number }).s,
  };
  const burns = BURN.map(held), project = NOT_CIRCULATING.map((w) => ({ ...held(w.address), name: w.name })).filter((l) => both(l) >= 1).sort((x, y) => both(y) - both(x));
  const side = (c: "eth" | "lcai"): SupplyChain => {
    const bridge = held(c === "eth" ? BRIDGE_ETH : BRIDGE_LCAI)[c], burned = add(burns, c), ours = add(project, c);
    return { all: all[c], bridge, burned, project: ours, circulating: all[c] - bridge - burned - ours };
  };
  const eth = side("eth"), lcai = side("lcai"), circulating = eth.circulating + lcai.circulating;
  // Each chain's side of the bridge was handled above. Anything it holds of the other chain's LCAI is left alone.
  const skip = new Set([...BURN, BRIDGE_ETH, BRIDGE_LCAI, ...NOT_CIRCULATING.map((w) => w.address)]);
  const contracts = (d.prepare("SELECT address, eth, lcai FROM holders WHERE snapshot=? AND contract=1 ORDER BY total DESC").all(snapshot) as SupplyLine[])
    .filter((c) => !skip.has(c.address)).map((c) => ({ ...c, name: labelFor(c.address) }));
  const top = contracts.slice(0, 8), otherContracts = contracts.slice(8).reduce((s, l) => s + both(l), 0);
  const n: Numbers = {
    circulating, max: all.eth, eth, lcai, project, contracts: top, otherContracts,
    wallets: circulating - otherContracts - top.reduce((s, l) => s + both(l), 0),
    unmatched: lcai.all - lcai.bridge - lcai.burned - eth.bridge,
    fromTotal: all.eth - eth.burned - eth.project - lcai.project,
  };
  d.prepare("INSERT OR REPLACE INTO supply(at,body) VALUES (?,?)").run(at, JSON.stringify({ ...n, method: METHOD }));
}

export function getSupply(): SupplyReport | null {
  const rows = (db().prepare("SELECT at, body, note FROM supply ORDER BY at DESC LIMIT 2").all() as { at: number; body: string; note: string | null }[])
    .map((r) => ({ ...r, n: JSON.parse(r.body) as Numbers & { method?: number } })).filter((r) => r.n.method === METHOD);
  if (!rows.length) return null;
  const now = rows[0].n;
  // Names can improve after a count was saved.
  for (const l of [...now.project, ...now.contracts]) l.name = labelFor(l.address) ?? l.name;
  return {
    ...now, reserve: { eth: now.eth.project, lcai: now.lcai.project - now.unmatched }, burned: now.eth.burned, at: rows[0].at, note: rows[0].note ? (JSON.parse(rows[0].note) as { text: string; proof: AiProof }) : null,
    previous: rows[1] ? { at: rows[1].at, circulating: rows[1].n.circulating } : null,
  };
}

/** One job per count, so visitors cannot spend credit here. */
export async function explainSupply(): Promise<void> {
  const s = getSupply();
  if (!s || s.note || !config.ai.key) return;
  const f = (x: number) => Math.round(x).toLocaleString("en-US");
  const change = s.previous ? Math.round(s.circulating) - Math.round(s.previous.circulating) : null;
  const data = [
    `Circulating LCAI, held by the public on both chains: ${f(s.circulating)}`,
    `Of that, on Ethereum: ${f(s.eth.circulating)}`, `Of that, on Lightchain: ${f(s.lcai.circulating)}`,
    `Held by the DAO Treasury and project wallets, not circulating: ${f(s.reserve.eth + s.reserve.lcai)}`, `Burned, gone for good: ${f(s.burned)}`, `All LCAI: ${f(s.max)}`,
    change === null ? "There is no earlier count to compare with." : change === 0 ? "No change since the last count." : `Since the last count it went ${change > 0 ? "up" : "down"} by ${f(Math.abs(change))}.`,
  ].join("\n");
  const system = "You explain a token supply estimate to ordinary holders. Use only the figures you are given, copied exactly. Do not calculate, round or add figures. No price talk and no financial advice. Plain text.";
  for (let i = 0; i < 2; i++) {
    const r = await runJob("supply", "", system, `${data}\n\nExplain this in 2 to 4 short sentences: the estimate, what was taken off and why, and what changed.`);
    if (strayNumbers(r.text, data).length) continue;
    db().prepare("UPDATE supply SET note=? WHERE at=?").run(JSON.stringify({ text: r.text, proof: r.proof }), s.at);
    return;
  }
}
