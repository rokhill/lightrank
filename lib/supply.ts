/**
 * Circulating LCAI. The token on Ethereum is the whole supply, and LCAI on Lightchain is backed by what the bridge locks
 * there, so the estimate starts from the Ethereum total and takes off what is burned or held in reserve on either chain.
 * The model only puts the result into words, and its text is thrown away if it uses a number it was not given.
 */
import { config } from "./config";
import { runJob, strayNumbers } from "./ai";
import { BRIDGE_ETH, BRIDGE_LCAI, LAUNCH_COINS, NOT_CIRCULATING, labelFor } from "./contracts";
import { db } from "./db";
import type { AiProof, SupplyLine, SupplyReport } from "./types";

const BURN = ["0x0000000000000000000000000000000000000000", "0x000000000000000000000000000000000000dead"];
type Numbers = Omit<SupplyReport, "at" | "previous" | "note">;

/** Runs right after a holder count, while that count is the only one in the table. */
export function recordSupply(snapshot: number, at: number): void {
  const d = db();
  const held = (address: string): SupplyLine => {
    const r = d.prepare("SELECT eth, lcai FROM holders WHERE snapshot=? AND address=?").get(snapshot, address) as { eth: number; lcai: number } | undefined;
    return { address, name: labelFor(address), eth: r?.eth ?? 0, lcai: r?.lcai ?? 0 };
  };
  const ethTotal = (d.prepare("SELECT COALESCE(SUM(amt),0) s FROM eth_token WHERE amt>0").get() as { s: number }).s;
  const lcaiTotal = (d.prepare("SELECT COALESCE(SUM(lcai),0) s FROM holders WHERE snapshot=?").get(snapshot) as { s: number }).s;
  const vault = held(BRIDGE_ETH).eth, unreleased = held(BRIDGE_LCAI).lcai;
  const burns = BURN.map(held), burned = burns.reduce((s, l) => s + l.eth, 0), burnedLcai = burns.reduce((s, l) => s + l.lcai, 0);
  const excluded = NOT_CIRCULATING.map((w) => ({ ...held(w.address.toLowerCase()), name: w.name }));
  const launch = LAUNCH_COINS.map((w) => ({ ...held(w.address.toLowerCase()), name: w.name })).filter((l) => l.lcai > 0);
  const skip = new Set([...BURN, BRIDGE_ETH, BRIDGE_LCAI, ...launch.map((l) => l.address), ...excluded.map((e) => e.address)]);
  const contracts = (d.prepare("SELECT address, eth, lcai FROM holders WHERE snapshot=? AND contract=1 ORDER BY total DESC LIMIT 40").all(snapshot) as SupplyLine[])
    .filter((c) => !skip.has(c.address)).slice(0, 10).map((c) => ({ ...c, name: labelFor(c.address) }));
  const onEth = ethTotal - vault - burned, onLcai = lcaiTotal - unreleased - burnedLcai;
  const n: Numbers = {
    ethTotal, vault, onEth, onLcai, burned, excluded, contracts, launch, unbacked: Math.max(0, onLcai - vault),
    circulating: ethTotal - burned - excluded.reduce((s, l) => s + l.eth + l.lcai, 0),
  };
  d.prepare("INSERT OR REPLACE INTO supply(at,body) VALUES (?,?)").run(at, JSON.stringify(n));
}

export function getSupply(): SupplyReport | null {
  const rows = db().prepare("SELECT at, body, note FROM supply ORDER BY at DESC LIMIT 2").all() as { at: number; body: string; note: string | null }[];
  if (!rows.length) return null;
  const now = JSON.parse(rows[0].body) as Numbers;
  // Names can improve after a count was saved.
  for (const l of [...now.excluded, ...(now.launch ?? []), ...now.contracts]) l.name = labelFor(l.address) ?? l.name;
  return {
    ...now, at: rows[0].at, note: rows[0].note ? (JSON.parse(rows[0].note) as { text: string; proof: AiProof }) : null,
    previous: rows[1] ? { at: rows[1].at, circulating: (JSON.parse(rows[1].body) as Numbers).circulating } : null,
  };
}

/** One job per count, so visitors cannot spend credit here. */
export async function explainSupply(): Promise<void> {
  const s = getSupply();
  if (!s || s.note || !config.ai.key) return;
  const f = (x: number) => Math.round(x).toLocaleString("en-US");
  const change = s.previous ? Math.round(s.circulating) - Math.round(s.previous.circulating) : null;
  const data = [
    `Estimated circulating LCAI: ${f(s.circulating)}`, `Total LCAI created: ${f(s.ethTotal)}`,
    `Burned, taken off: ${f(s.burned)}`, ...s.excluded.map((e) => `Held by ${e.name}, taken off: ${f(e.eth + e.lcai)}`),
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
