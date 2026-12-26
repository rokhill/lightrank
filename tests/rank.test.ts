import assert from "node:assert/strict";
import { after, test } from "node:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DEMO, fakeEnv, startFakeChain } from "../scripts/fake-chain";

Object.assign(process.env, fakeEnv(3198), { DB_PATH: join(mkdtempSync(join(tmpdir(), "lr-")), "t.db"), AI_CARDS_PER_SYNC: "2" });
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
  assert.ok(Math.abs(c.circulating - (c.ethTotal - c.burned - c.excluded[0].lcai)) < 1);
  assert.equal(Math.round(c.vault), 1.2e9); assert.equal(Math.round(c.burned), 3.8e8); assert.equal(Math.round(c.excluded[0].lcai), 8e8);
  assert.ok(Math.abs(c.unbacked - (c.onLcai - c.vault)) < 1 && c.unbacked > 0); assert.equal(Math.round(c.launch[0].lcai), 2.4e8);
  assert.match(c.note!.proof.jobId, /^demo-/);
  const w = await getDetail(DEMO[0].address);
  const row = rankPage(1, 6000).rows.find((r) => r.address === DEMO[0].address)!;
  assert.equal(w.rank.rank, row.rank); assert.ok(row.eth > 0 && row.lcai > 0, "both chains count");
  assert.ok(w.unlocked > 20 && w.unlocked < 60);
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

  const { explain, versus, getFeed } = await import("../lib/sync");
  const e = getFeed([DEMO[0].address], 1)[0];
  const n1 = await explain(DEMO[0].address, e.chain, e.hash), n2 = await explain(DEMO[0].address, e.chain, e.hash);
  assert.match(n1!.proof.jobId, /^demo-/); assert.equal(n1!.proof.jobId, n2!.proof.jobId, "a second reader does not cost a second job");
  assert.equal(await explain(DEMO[0].address, "eth", "0x" + "0".repeat(64)), null);
  assert.equal(await versus(DEMO[0].address, DEMO[1].address, false), null);
  assert.match((await versus(DEMO[0].address, DEMO[1].address, true))!.proof.jobId, /^demo-/);
});
