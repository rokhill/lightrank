import { config } from "./config";
import { holderPages } from "./chain";
import { NOT_RANKED, labelFor } from "./contracts";
import { db } from "./db";
import { explainSupply, recordSupply } from "./supply";
import { refreshWeek } from "./week";
import type { Chain, RankInfo, RankRow, Tier } from "./types";

export const tierFor = (rank: number): Tier => (rank <= 100 ? "Violet" : rank <= 1000 ? "Gold" : rank <= 5000 ? "Silver" : "Bronze");

const g = globalThis as unknown as { __lrsnap?: { running: boolean; error: string | null } };
export const snapState = (g.__lrsnap ??= { running: false, error: null });

export interface Snapshot { id: number; at: number; holders: number; floor: number }
export const latestSnapshot = () => db().prepare("SELECT id, at, holders, floor FROM snapshots WHERE done=1 ORDER BY id DESC LIMIT 1").get() as Snapshot | undefined;

/**
 * Reads every LCAI holder on both chains and adds them up per address. The same address is the same owner on
 * both chains, so its Ethereum LCAI and its Lightchain LCAI count together.
 */
export async function takeSnapshot(log: (s: string) => void = () => {}): Promise<Snapshot> {
  if (snapState.running) throw new Error("A holder snapshot is already running");
  snapState.running = true;
  const d = db();
  const id = Number(d.prepare("INSERT INTO snapshots(at) VALUES (?)").run(Date.now()).lastInsertRowid);
  const drop = (snap: number) => { d.prepare("DELETE FROM holders WHERE snapshot=?").run(snap); d.prepare("DELETE FROM snapshots WHERE id=?").run(snap); };
  try {
    const crawl = async (chain: Chain): Promise<number> => {
      const col = chain;
      const put = d.prepare(`INSERT INTO holders(snapshot,address,${col},contract) VALUES (?,?,?,?)
        ON CONFLICT(snapshot,address) DO UPDATE SET ${col}=excluded.${col}, contract=MAX(contract, excluded.contract)`);
      let pages = 0, last = Infinity;
      for await (const rows of holderPages(chain)) {
        d.transaction(() => { for (const r of rows) if (r.amount > 0) put.run(id, r.address, r.amount, r.contract || NOT_RANKED.has(r.address) ? 1 : 0); })();
        if (rows.length) last = rows[rows.length - 1].amount;
        if (++pages % 50 === 0) log(`${chain}: ${pages} pages, down to ${last.toFixed(2)} LCAI`);
        if (last < config.rank.minLcai) return config.rank.minLcai;
        if (pages >= config.rank.maxPages) return last;
      }
      return 0;
    };
    const [fe, fl] = await Promise.all([crawl("eth"), crawl("lcai")]);
    d.prepare("UPDATE holders SET total=eth+lcai WHERE snapshot=?").run(id);
    const { c } = d.prepare("SELECT COUNT(*) c FROM holders WHERE snapshot=? AND contract=0").get(id) as { c: number };
    if (!c) throw new Error("The explorers returned no holders");
    // Anyone we did not see holds less than each chain's floor, so ranks above the sum of the floors are exact.
    d.prepare("UPDATE snapshots SET done=1, holders=?, floor=?, at=? WHERE id=?").run(c, fe + fl, Date.now(), id);
    for (const o of d.prepare("SELECT id FROM snapshots WHERE id<>?").all(id) as { id: number }[]) drop(o.id);
    recordSupply(id, Date.now());
    explainSupply().catch((e) => console.warn(`[supply] ${e instanceof Error ? e.message : e}`));
    refreshWeek().catch((e) => console.warn(`[week] ${e instanceof Error ? e.message : e}`));
    snapState.error = null;
    log(`Done: ${c} wallets ranked`);
    return latestSnapshot()!;
  } catch (e) {
    drop(id);
    snapState.error = e instanceof Error ? e.message : String(e);
    throw e;
  } finally { snapState.running = false; }
}

export function rankOf(address: string, total: number, isContract: boolean): RankInfo {
  const s = latestSnapshot();
  const none = (reason: RankInfo["reason"]): RankInfo => ({ rank: null, tier: null, of: s?.holders ?? 0, reason });
  if (isContract || NOT_RANKED.has(address)) return none("contract");
  if (total <= 0) return none("empty");
  if (!s) return none("pending");
  if (total < s.floor) return none("below");
  const { c } = db().prepare("SELECT COUNT(*) c FROM holders WHERE snapshot=? AND contract=0 AND total>? AND address<>?").get(s.id, total, address) as { c: number };
  return { rank: c + 1, tier: tierFor(c + 1), of: s.holders, reason: null };
}

export function rankPage(page: number, size: number): { rows: RankRow[]; total: number } {
  const s = latestSnapshot();
  if (!s) return { rows: [], total: 0 };
  const rows = db().prepare("SELECT address, eth, lcai, total FROM holders WHERE snapshot=? AND contract=0 ORDER BY total DESC LIMIT ? OFFSET ?")
    .all(s.id, size, (page - 1) * size) as Omit<RankRow, "rank" | "tier" | "label">[];
  return { total: s.holders, rows: rows.map((r, i) => { const rank = (page - 1) * size + i + 1; return { ...r, rank, tier: tierFor(rank), label: labelFor(r.address) }; }) };
}
