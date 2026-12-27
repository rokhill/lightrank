import assert from "node:assert/strict";
import { after, test } from "node:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DEMO, fakeEnv, startFakeChain } from "../scripts/fake-chain";

Object.assign(process.env, fakeEnv(3198), { DB_PATH: join(mkdtempSync(join(tmpdir(), "lr-")), "t.db"), AI_CARDS_PER_SYNC: "2", BIG_MOVE_WALLETS: "8" });
const server = await startFakeChain(3198, { aiDelay: 5 });
after(() => server.close());

test("snapshot, combined ranks, cards and AI text, end to end", { timeout: 180_000 }, async () => {
  const { takeSnapshot, rankOf, rankPage } = await import("../lib/rank");
  const { getDetail, ask } = await import("../lib/sync");
  const { BRIDGE_ETH } = await import("../lib/contracts");
  assert.equal(rankOf(DEMO[0].address, 5, false).reason, "pending");
  const s = await takeSnapshot();
  const page = rankPage(1, 50);
  assert.ok(s.holders > 6000); assert.equal(page.rows[0].rank, 1);
  assert.ok(rankPage(1, 7000).rows.filter((r) => r.lcai > 0).length > 3500, "every Lightchain page is read");
  assert.ok(!page.rows.some((r) => r.address === BRIDGE_ETH), "the bridge vault must not be ranked");
  for (let i = 1; i < 50; i++) assert.ok(page.rows[i - 1].total >= page.rows[i].total);
  const { getSupply } = await import("../lib/supply");
  await new Promise((r) => setTimeout(r, 300));
  const c = getSupply()!;
  const near = (x: number, y: number) => assert.ok(Math.abs(x - y) < 1, `${x} is not ${y}`), sumOf = (l: { eth: number; lcai: number }[]) => l.reduce((t, x) => t + x.eth + x.lcai, 0);
  for (const side of [c.eth, c.lcai]) near(side.circulating, side.all - side.bridge - side.burned - side.project);
  near(c.circulating, c.eth.circulating + c.lcai.circulating); near(c.circulating, c.wallets + sumOf(c.contracts) + c.otherContracts);
  near(sumOf(c.project), c.eth.project + c.lcai.project); near(c.circulating - c.fromTotal, c.unmatched);
  near(c.circulating + c.reserve.eth + c.reserve.lcai + c.burned, c.max); near(c.lcai.circulating + c.reserve.lcai, c.eth.bridge);
  assert.equal(Math.round(c.eth.bridge), 1.2e9); assert.equal(Math.round(c.eth.burned), 3.8e8);
  assert.deepEqual(c.project.slice(0, 2).map((l) => l.name), ["DAO Treasury", "Protocol Safe"]);
  assert.match(c.note!.proof.jobId, /^demo-/);
  const w = await getDetail(DEMO[0].address);
  const row = rankPage(1, 6000).rows.find((r) => r.address === DEMO[0].address)!;
  assert.equal(w.rank.rank, row.rank); assert.ok(row.eth > 0 && row.lcai > 0, "both chains count");
  assert.ok(w.unlocked > 20 && w.unlocked < 132);
  await new Promise((r) => setTimeout(r, 1500));
  const again = await getDetail(DEMO[0].address), written = again.cards.filter((c) => c.flavor);
  assert.equal(written.length, 2); assert.match(written[0].proof!.jobId, /^demo-/);
  const a = await ask(DEMO[0].address, "How many transactions?");
  assert.deepEqual(a.stray, []);

  const { getWeek } = await import("../lib/week");
  for (let i = 0; i < 100 && !getWeek()?.recap; i++) await new Promise((r) => setTimeout(r, 300));
  const week = getWeek()!;
  assert.equal(week.totals.buys, 24); assert.equal(week.totals.sells, 24);
  assert.equal(Math.round(week.totals.bought), Math.round(week.totals.sold)); assert.equal(Math.round(week.totals.toLightchain), Math.round(week.totals.toEthereum));
  assert.ok(week.moves.length > 0 && week.moves.every((m) => m.lcai >= week.min)); assert.match(week.recap!.proof.jobId, /^demo-/);

  const { checkForge, forgeFacts, decodeForge } = await import("../lib/forge");
  assert.deepEqual(await checkForge(), { coins: 12, trades: 100, graduated: 4 });
  const f = forgeFacts(DEMO[0].address);
  assert.equal(f.launched.length, 4); assert.equal(f.ownGraduated.length, 4); assert.ok(f.finalBuys.length >= 1); assert.ok(f.traderRank! >= 1 && f.traderRank! <= 6);
  assert.equal(forgeFacts(DEMO[1].address).firstBuys.length, 2, "the creator's own buy is not first in line");
  assert.equal(forgeFacts("0x" + "9".repeat(40)).launched.length, 0);
  assert.equal(decodeForge({ topics: ["0x" + "1".repeat(64)], data: "0x", blockNumber: "0x1", timeStamp: "0x1", transactionHash: "0x1", logIndex: "0x0" }), null);
  const have = new Set(w.cards.filter((c) => c.unlocked).map((c) => c.id));
  assert.ok(have.has("launch-1") && have.has("gown-1") && have.has("push-1") && !have.has("launch-2"));

  const { explain, versus, getFeed } = await import("../lib/sync");
  const e = getFeed([DEMO[0].address], 1)[0];
  const n1 = await explain(DEMO[0].address, e.chain, e.hash), n2 = await explain(DEMO[0].address, e.chain, e.hash);
  assert.match(n1!.proof.jobId, /^demo-/); assert.equal(n1!.proof.jobId, n2!.proof.jobId, "a second reader does not cost a second job");
  assert.equal(await explain(DEMO[0].address, "eth", "0x" + "0".repeat(64)), null);
  assert.equal(await versus(DEMO[0].address, DEMO[1].address, false), null);
  assert.match((await versus(DEMO[0].address, DEMO[1].address, true))!.proof.jobId, /^demo-/);
});
