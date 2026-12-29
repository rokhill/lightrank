import assert from "node:assert/strict";
import { test } from "node:test";
import { cardLine, clean, strayNumbers } from "../lib/ai";
import { CARDS, type CardInput } from "../lib/cards";
import { NO_FORGE } from "../lib/forge";
import { POWERS } from "../lib/powers";
import { backers } from "../sets/backers";
import { dao } from "../sets/dao";
import { lightsurvivor } from "../sets/lightsurvivor";
import { BRIDGE_ETH, BRIDGE_LCAI, JOB_REGISTRY, LCAI_TOKEN, LCAI_ZAP } from "../lib/contracts";
import { buildEvents, buildFacts, type RawHistory } from "../lib/facts";

const ME = "0x" + "a".repeat(40), YOU = "0x" + "b".repeat(40), DAY = 86400, T0 = Date.UTC(2026, 5, 1, 12) / 1000;
const e18 = (n: number) => (BigInt(Math.round(n * 1000)) * 10n ** 15n).toString();
let k = 0;
const tx = (ts: number, to: string, value = 0, input = "0x", from = ME, hash = `0x${(++k).toString(16).padStart(64, "0")}`) => ({ hash, timeStamp: String(ts), from, to, value: e18(value), input, isError: "0" });
const tok = (ts: number, from: string, to: string, v: number, hash = `0x${(++k).toString(16).padStart(64, "0")}`, contractAddress = LCAI_TOKEN) => ({ hash, timeStamp: String(ts), from, to, value: e18(v), contractAddress });
const raw = (p: { et?: any[]; ek?: any[]; lt?: any[]; li?: any[] }): RawHistory => ({ eth: { txs: p.et ?? [], tokens: p.ek ?? [] }, lcai: { txs: p.lt ?? [], internals: p.li ?? [] } });
const facts = (r: RawHistory, now: number, o: Partial<{ sentCount: number; holding: boolean; complete: boolean }> = {}) => { const ev = buildEvents(ME, r); return buildFacts(ev, { sentCount: ev.filter((e) => e.sent).length, holding: true, complete: true, now, ...o }); };
const input = (f: ReturnType<typeof facts>, now: number, x: Partial<CardInput> = {}): CardInput => ({ facts: f, now, rank: null, balances: { ethNative: 0, lcaiOnEth: 0, lcaiNative: 0, lcaiTotal: 0, usd: 0 }, forge: NO_FORGE, sets: {}, ...x });
const got = (i: CardInput) => CARDS.filter((c) => c.test(i)).map((c) => c.id);

test("a bridge trip to Lightchain is one event, and the LCAI is not counted as sold", () => {
  const h = "0x" + "1".repeat(64);
  const ev = buildEvents(ME, raw({ et: [{ ...tx(T0, BRIDGE_ETH, 0.001, "0x81b4e8b4"), hash: h }], ek: [tok(T0, ME, BRIDGE_ETH, 500, h)], li: [tok(T0 + 90, BRIDGE_LCAI, ME, 500)] }));
  assert.equal(ev.length, 1);
  assert.deepEqual([ev[0].kind, ev[0].toChain, ev[0].lcai, ev[0].dir, !!ev[0].landedHash], ["bridge", "lcai", 500, "none", true]);
});
test("a bridge trip back to Ethereum joins up too", () => {
  const ev = buildEvents(ME, raw({ lt: [tx(T0, BRIDGE_LCAI, 40, "0x81b4e8b4")], ek: [tok(T0 + 60, BRIDGE_ETH, ME, 40)] }));
  assert.equal(ev.length, 1); assert.equal(ev[0].toChain, "eth"); assert.equal(ev[0].lcai, 40);
});
test("a zap from ETH takes its LCAI amount from the delivery", () => {
  const ev = buildEvents(ME, raw({ et: [tx(T0, LCAI_ZAP, 0.05, "0xdeadbeef")], li: [tok(T0 + 100, BRIDGE_LCAI, ME, 900)] }));
  assert.equal(ev.length, 1); assert.equal(ev[0].lcai, 900);
});
test("spam tokens and zero-value poisoning never appear", () => {
  assert.equal(buildEvents(ME, raw({ ek: [tok(T0, YOU, ME, 1e6, undefined, YOU), tok(T0, ME, YOU, 0)], lt: [tx(T0, ME, 0, "0x", YOU)] })).length, 0);
});
test("direction and type of ordinary actions", () => {
  const h = "0x" + "2".repeat(64), R = "0x0fA126B579eA894baD98D89815B3494640d29ac6";
  const ev = buildEvents(ME, raw({ et: [{ ...tx(T0, "0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45", 0.1, "0x5ae401dc"), hash: h }], ek: [tok(T0, YOU, ME, 100, h)], lt: [tx(T0 + 1, R, 5, "0x7ff36ab5"), tx(T0 + 2, R, 5, "0xf305d719"), tx(T0 + 3, JOB_REGISTRY, 0.02, "0x01"), tx(T0 + 4, YOU, 3), tx(T0 + 5, ME, 3, "0x", YOU), tx(T0 + 6, "", 0, "0x6080")] }));
  assert.deepEqual(ev.map((e) => `${e.kind}:${e.dir}`).reverse(), ["swap:in", "swap:out", "liquidity:out", "ai_job:out", "send:out", "receive:in", "deploy:none"]);
});
test("selling LCAI on Lightchain, where the coins arrive as an internal transfer, reads as money in", () => {
  const h = "0x" + "3".repeat(64);
  const [e] = buildEvents(ME, raw({ lt: [{ ...tx(T0, "0x0fA126B579eA894baD98D89815B3494640d29ac6", 0, "0x18cbafe5"), hash: h }], li: [tok(T0, YOU, ME, 70, h)] }));
  assert.deepEqual([e.kind, e.dir, e.lcai], ["swap", "in", 70]);
});
test("holding survives bridging, breaks on a sale, and stops while a wallet is empty", () => {
  const now = T0 + 100 * DAY;
  const held = facts(raw({ ek: [tok(T0, YOU, ME, 1000)], lt: [tx(T0 + 50 * DAY, BRIDGE_LCAI, 10, "0x1")] }), now);
  assert.equal(Math.round(held.bestHoldDays), 100);
  const sold = facts(raw({ ek: [tok(T0, YOU, ME, 1000)], lt: [tx(T0 + 60 * DAY, YOU, 10)] }), now);
  assert.equal(Math.round(sold.bestHoldDays), 60);
  const empty = facts(raw({ ek: [tok(T0, YOU, ME, 10), tok(T0 + 95 * DAY, YOU, ME, 10)], lt: [tx(T0 + 5 * DAY, YOU, 10)] }), now);
  assert.equal(Math.round(empty.bestHoldDays), 5);
});
test("streaks need consecutive days", () => {
  const f = facts(raw({ lt: [0, 1, 2, 5, 6].map((d) => tx(T0 + d * DAY, YOU, 1)) }), T0 + 9 * DAY);
  assert.equal(f.streak, 3);
  assert.ok(got(input(f, T0 + 9 * DAY)).includes("streak-1"));
});
test("cards carry the date and transaction that earned them", () => {
  const r = raw({ lt: Array.from({ length: 30 }, (_, i) => tx(T0 + i * 3600, YOU, 1)) }), f = facts(r, T0 + DAY * 3);
  const hit = CARDS.find((c) => c.id === "steps-2")!.test(input(f, T0 + DAY * 3))!;
  assert.equal(hit.at, T0 + 24 * 3600); assert.equal(hit.mark!.hash, r.lcai.txs[24].hash);
});
test("a cut-off history never invents a date, a holding streak or an age", () => {
  const f = facts(raw({ ek: [tok(T0 - 900 * DAY, YOU, ME, 1000)], lt: [tx(T0, YOU, 0.1)] }), T0, { complete: false, sentCount: 5000 }), i = input(f, T0), ids = got(i);
  assert.ok(ids.includes("steps-4")); assert.equal(CARDS.find((c) => c.id === "steps-4")!.test(i)!.at, null);
  assert.ok(!ids.some((x) => /^(age|hold|pioneer)-/.test(x)));
});
test("rank and stack cards follow their thresholds", () => {
  const f = facts(raw({}), T0), b = { ethNative: 0, lcaiOnEth: 60_000, lcaiNative: 50_000, lcaiTotal: 110_000, usd: 0 };
  assert.deepEqual(got(input(f, T0, { rank: 412, balances: b })).sort(), ["rank-1", "rank-2", "rank-3", "stack-1", "stack-2", "stack-3", "worlds-2"]);
});
test("an empty wallet earns nothing", () => assert.deepEqual(got(input(facts(raw({}), T0, { holding: false }), T0)), []));
test("there are 132 cards with unique ids and titles", () => {
  assert.equal(CARDS.length, 132); assert.equal(new Set(CARDS.map((c) => c.id)).size, 132); assert.equal(new Set(CARDS.map((c) => c.title)).size, 132);
});
test("card lines with figures or links are refused", () => {
  assert.equal(cardLine("<think>hmm 42</think>\"A quiet climber who never looks down.\""), "A quiet climber who never looks down.");
  assert.equal(cardLine("It made 42 trades before lunch today."), null);
  assert.equal(cardLine("Visit https://scam.example for prizes now."), null);
  assert.equal(cardLine("Behold the LCAI wallet, ever active upon the chain."), null); assert.ok(cardLine("The sea keeps its secrets. It keeps your ships, too."));
  assert.equal(clean("<think>never closed"), "");
});
test("numbers the model made up are caught", () => {
  assert.deepEqual(strayNumbers("It holds 1,200 LCAI and ranks 7.", '{"lcai":1200,"rank":412}'), ["7"]);
});

test("a delegatecall does not cancel the payment it runs inside", async () => {
  const { buildEvents } = await import("../lib/facts");
  const me = "0x" + "1".repeat(40), row = { transactionHash: "0x" + "a".repeat(64), timeStamp: "1798267782", value: "20250000000000000", isError: "0" };
  const ev = buildEvents(me, { eth: { txs: [], tokens: [] }, lcai: { txs: [], internals: [
    { ...row, callType: "delegatecall", from: me, to: "0x" + "2".repeat(40) }, { ...row, callType: "call", from: "0x" + "3".repeat(40), to: me }] } });
  assert.equal(ev.length, 1); assert.equal(ev[0].dir, "in"); assert.equal(ev[0].lcai, 0.02025);
});

test("a trade routed through other contracts counts once, from seller to pool", async () => {
  const { netMove } = await import("../lib/week");
  assert.deepEqual(netMove([{ from: "me", to: "router", lcai: 100 }, { from: "router", to: "pool", lcai: 99 }, { from: "router", to: "fee", lcai: 1 }]), { from: "me", to: "pool", lcai: 99 });
  assert.equal(netMove([{ from: "me", to: "me", lcai: 5 }]), null);
});

test("saved balances are written and loaded back exactly", async () => {
  const { gzipSync } = await import("node:zlib"), { mkdtempSync, writeFileSync } = await import("node:fs"), { tmpdir } = await import("node:os"), { join } = await import("node:path");
  const dir = mkdtempSync(join(tmpdir(), "lr-seed-")), file = join(dir, "s.gz"), { config } = await import("../lib/config");
  config.dbPath = join(dir, "t.db"); config.demo = false;
  writeFileSync(file, gzipSync(JSON.stringify({ block: 123, balances: [["0xabc", "1500000000000000001"]] })));
  const { loadSeed } = await import("../lib/ethlogs"), { db } = await import("../lib/db");
  loadSeed(file); loadSeed(file);
  assert.deepEqual(db().prepare("SELECT bal, amt FROM eth_token").all(), [{ bal: "1500000000000000001", amt: 1.5 }]);
  assert.deepEqual(db().prepare("SELECT v FROM kv WHERE k='eth_cursor'").get(), { v: "123" });
});

test("trading and pool cards add up LCAI on Lightchain only", () => {
  const FIL = "0x0fA126B579eA894baD98D89815B3494640d29ac6", UNI = "0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45";
  const f = facts(raw({ et: [tx(T0 - 9, UNI, 5, "0x5ae401dc")], lt: [tx(T0, FIL, 6_000, "0x7ff36ab5"), tx(T0 + 1, FIL, 5_000, "0x7ff36ab5"), tx(T0 + 2, FIL, 120_000, "0xf305d719")] }), T0 + DAY);
  const ids = got(input(f, T0 + DAY));
  assert.equal(f.localSwaps.length, 2); assert.equal(f.localSwaps[1].total, 11_000);
  assert.ok(ids.includes("wire-1") && ids.includes("flow-1") && !ids.includes("flow-2") && ids.includes("glow-1") && ids.includes("glow-2"));
});

test("launchpad events match the codes the live contract emits", async () => {
  const { toEventSelector } = await import("viem"), { ABI } = await import("../lib/forge"), codes = ABI.map((e) => toEventSelector(e));
  for (const seen of ["0xb9f4964df4e4fde345845d3598e846e4cf7f488517f3515a1bdd55652697c16b", "0x2c76e7a47fd53e2854856ac3f0a5f3ee40d15cfaa82266357ea9779c486ab9c3", "0x87ece6ae87f63ef38f596f64744e430b4ff9f0ef3c45a93b5e82ae668cbf2181"]) assert.ok(codes.includes(seen as `0x${string}`), seen);
});

test("LightMarket judges wins, streaks and upsets from bets and results", async () => {
  const { lightmarket } = await import("../sets/lightmarket"), rows: Record<string, unknown>[] = [];
  const row = (act: string, wallet: string | null, ref: string, ts: number, lcai = 0, note = "") => rows.push({ act, wallet, ref, ts, lcai, note, hash: `${act}${ref}${wallet}` });
  for (let m = 1; m <= 6; m++) { row("create", "z", `${m}`, m, 0, "yes-no"); row("bet", "me", `${m}`, 10 + m, 5, "yes"); row("bet", "you", `${m}`, 10 + m, m === 2 ? 50 : 1, "no"); row("resolve", null, `${m}`, 20 + m, 0, m === 6 ? "no" : "yes"); }
  row("bet", "me", "7", 30, 5, "no"); // Never settled, and not a yes-or-no market.
  const pick = (act: string, w?: string) => rows.filter((r) => r.act === act && (!w || r.wallet === w)) as never;
  const m = lightmarket.metrics({ me: "me", mine: (a) => pick(a, "me"), all: (a) => pick(a), transactions: [] }), last = (k: string) => m[k].at(-1)?.total ?? 0;
  assert.deepEqual([last("bets"), last("wins"), last("losses"), last("streak"), last("upsets")], [7, 5, 1, 5, 1]);
});
test("LightTable ignores votes and tips on your own recipes", async () => {
  const { lighttable } = await import("../sets/lighttable");
  const rows = [["recipe", "me", "1", ""], ["vote", "me", "1", ""], ["vote", "a", "1", ""], ["vote", "b", "1", ""], ["tipped", "me", "1", "me"], ["tipped", "me", "1", "a"]].map(([act, wallet, ref, note], ts) => ({ act, wallet, ref, note, ts, hash: `${ts}`, lcai: 1 }));
  const m = lighttable.metrics({ me: "me", mine: (a) => rows.filter((r) => r.act === a && r.wallet === "me"), all: (a) => rows.filter((r) => r.act === a), transactions: [] });
  assert.deepEqual([m.recipes.length, m.votes.length, m.loved.length, m.dish.at(-1)!.total, m.tipped.length], [1, 0, 2, 2, 1]);
});
test("LightSurvivor counts entries and not top-ups", () => {
  const BOT = "0xc780639AA99cA26F6784Af9f12080ea01f62968C", r = raw({ lt: [tx(T0, BOT, 1), tx(T0 + 1, BOT, 6), tx(T0 + 2, BOT, 50), tx(T0 + 3, BOT, 1.5), tx(T0 + 4, YOU, 1)] });
  const m = lightsurvivor.metrics({ me: ME, mine: () => [], all: () => [], transactions: buildEvents(ME, r) });
  assert.deepEqual([m.games.length, m.crews.length, m.full.length], [2, 1, 1]);
});

test("project wallets are valid, listed once and never ranked", async () => {
  const { PROJECT, OWNERSHIP, projectEntry } = await import("../lib/project"), { NOT_CIRCULATING, NOT_RANKED, labelFor, PROJECT_WALLETS } = await import("../lib/contracts"), { isAddress } = await import("viem");
  assert.equal(new Set(PROJECT.map((p) => p.address.toLowerCase())).size, PROJECT.length); assert.equal(PROJECT_WALLETS.length, 7);
  assert.ok(!NOT_CIRCULATING.some((w) => w.name.startsWith("DUNA Clearing House")), "the DUNA spends its LCAI, so it counts as circulating");
  for (const p of PROJECT) { assert.ok(isAddress(p.address, { strict: false }), p.name); assert.ok(NOT_RANKED.has(p.address.toLowerCase())); assert.equal(labelFor(p.address), p.name); }
  for (const [, c, , want] of OWNERSHIP) { assert.ok(projectEntry(c)); if (typeof want === "string") assert.ok(projectEntry(want)); }
});

const OLD_GOV = "0x6dfa413B5900a1a7947BC75E68AbBA093cB2492d", CLAIMS = "0x23aa6134a556eBcc7d1Bf1556BDfc7AD5EAba5E0";
const word = (n: number) => n.toString(16).padStart(64, "0");
const act = (a: string, wallet: string | null, ref = "", note = "", ts = T0) => ({ act: a, wallet, ref, note, lcai: 0, ts, hash: `0x${(++k).toString(16)}` });
const ctx = (all: ReturnType<typeof act>[], ev = buildEvents(ME, raw({}))) => ({ me: ME, all: (a: string) => all.filter((x) => x.act === a), mine: (a: string) => all.filter((x) => x.act === a && x.wallet === ME), transactions: ev });
const high = (t: { total: number }[]) => t.at(-1)?.total ?? 0;
test("DAO cards count votes on both chains, streaks and trust", () => {
  const ev = buildEvents(ME, raw({ et: [tx(T0, OLD_GOV, 0, "0x56781388" + word(1) + word(0)), tx(T0 + 1, OLD_GOV, 0, "0x7b3c71d3" + word(2) + word(1) + word(96) + word(0)), tx(T0 + 2, OLD_GOV, 0, "0x7b3c71d3" + word(3) + word(1) + word(96) + word(4)), { ...tx(T0 + 3, OLD_GOV, 0, "0x56781388" + word(4) + word(0)), isError: "1" }] }));
  const p = [1, 2, 3, 4, 5].map((n) => act("proposal", n === 5 ? ME : YOU, `p${n}`)), v = ["p1", "p2", "p4"].map((r) => act("vote", ME, r, "", T0 + 99));
  const m = dao.metrics(ctx([...p, act("canceled", null, "p3"), act("carried out", null, "p5"), ...v, act("delegate", YOU, "", ME), act("delegate", ME, "", ME), act("delegate", YOU, "", YOU)], ev));
  assert.deepEqual([high(m.votes), high(m.old), high(m.reasons), high(m.row), high(m.trusted), high(m.delegated), high(m.passed), high(m.both)], [6, 3, 1, 3, 1, 1, 1, 1]);
});
test("vesting is counted by month, and a claim is not a trade", () => {
  const h = "0x" + "9".repeat(64), D = 86400;
  const ev = buildEvents(ME, raw({ et: [{ ...tx(T0, CLAIMS, 0, "0x2e09eb67"), hash: h }, tx(T0 + D, CLAIMS, 0, "0xd01c44cd"), tx(T0 + 2 * D, CLAIMS, 0, "0xd01c44cd"), tx(T0 + 40 * D, CLAIMS, 0, "0xd01c44cd")], ek: [tok(T0, CLAIMS, ME, 50, h)] }));
  assert.ok(ev.every((e) => e.kind === "call"));
  const m = backers.metrics(ctx([act("worker", ME)], ev));
  assert.deepEqual([high(m.claimed), high(m.slow), high(m.months), high(m.worker), high(m.slashed)], [1, 1, 2, 1, 0]);
});

test("every card has a battle power, and no power is left over", () => {
  assert.deepEqual(Object.keys(POWERS).sort(), CARDS.map((c) => c.id).sort());
  for (const p of Object.values(POWERS)) assert.ok(p.power.length > 10 && p.attack >= 0 && p.health > 0);
});

test("visitors are told apart only by the front door, and made-up headers are ignored", async () => {
  const { visitor, isLocal } = await import("../lib/http"), ask = (h: Record<string, string>) => visitor(new Request("http://x/", { headers: h }));
  process.env.FRONT_KEY = "secret";
  try {
    assert.equal(ask({ "x-visitor": "1.1.1.1", "x-visitor-key": "secret", "x-forwarded-for": "9.9.9.9" }), "1.1.1.1");
    assert.equal(ask({ "x-visitor": "1.1.1.1", "x-visitor-key": "guess", "cf-connecting-ip": "2.2.2.2", "x-forwarded-for": "3.3.3.3, 9.9.9.9" }), "9.9.9.9");
    assert.equal(isLocal(new Request("http://x/")), true);
    assert.equal(isLocal(new Request("http://x/", { headers: { "x-forwarded-for": "9.9.9.9" } })), false);
  } finally { delete process.env.FRONT_KEY; }
});
