import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { isAddress } from "viem";
import { SETS } from "../sets";
import { config } from "./config";
import { aiUsedToday, queueCard, runJob, strayNumbers, type PublicFacts } from "./ai";
import { CARDS, type CardInput } from "./cards";
import { getPrice, readList, readLive, type Live } from "./chain";
import { LCAI_TOKEN, PROJECT_WALLETS, labelFor } from "./contracts";
import { db } from "./db";
import { buildEvents, buildFacts, type Facts } from "./facts";
import { NO_FORGE, forgeFacts, forgeReady, nameCoins, syncForge } from "./forge";
import { setFacts, syncSets } from "./sets";
import { latestSnapshot, rankOf, snapState } from "./rank";
import type { AiNote, AiProof, AppStatus, Balances, CardStats, Chain, FeedItem, WalletCard, WalletDetail, WalletEvent, WalletSummary } from "./types";

/** Drop a picture named after a card into public/art/cards (hold-4.webp) and that card uses it. */
const ART_DIR = join(process.cwd(), "public/art/cards");
const ownArt = new Map((existsSync(ART_DIR) ? readdirSync(ART_DIR) : []).filter((f) => /\.(webp|png|jpe?g)$/i.test(f)).map((f) => [f.replace(/\.\w+$/, ""), `/art/cards/${f}`]));

const RARITY = { common: 0, rare: 1, epic: 2, legendary: 3 };
const LIVE_MS = 60_000, HISTORY_MS = 5 * 60_000;
interface Row { address: string; live: string | null; live_at: number; facts: string | null; history_at: number; warnings: string; brief: string | null }
interface CardRow {
  card: string; unlocked_at: number; seen_at: number; observed: number; evidence_chain: Chain | null; evidence_hash: string | null;
  rank: number | null; stats: string; status: string; status_at: number; flavor: string | null; proof: string | null;
}
type StoredFacts = PublicFacts & { stats: CardStats; lastTs: number | null; forge?: Record<string, number>; dapps?: Record<string, unknown>; progress: Record<string, { have: number; need: number }> };

export function parseAddress(s: string | null | undefined): string | null {
  const t = (s ?? "").trim();
  return isAddress(t, { strict: false }) ? t.toLowerCase() : null;
}

const getRow = (a: string) => db().prepare("SELECT * FROM wallets WHERE address=?").get(a) as Row | undefined;
const g = globalThis as unknown as { __lrsync?: Map<string, Promise<void>> };
const running = (g.__lrsync ??= new Map());

/** Brings one wallet up to date. Concurrent callers share the same work. */
export function syncWallet(address: string): Promise<void> {
  const row = getRow(address);
  const now = Date.now();
  if (row?.live && now - row.live_at < LIVE_MS && now - row.history_at < HISTORY_MS) return Promise.resolve();
  let p = running.get(address);
  if (!p) { p = doSync(address, row).finally(() => running.delete(address)); running.set(address, p!); }
  return p!;
}

async function doSync(address: string, row: Row | undefined) {
  const d = db();
  const warnings: string[] = [];
  let live: Live | null = row?.live ? JSON.parse(row.live) : null;
  try {
    live = await readLive(address);
    d.prepare("INSERT INTO wallets(address,live,live_at) VALUES (?,?,?) ON CONFLICT(address) DO UPDATE SET live=excluded.live, live_at=excluded.live_at")
      .run(address, JSON.stringify(live), Date.now());
  } catch (e) {
    if (!live) throw new Error(`Could not read balances: ${e instanceof Error ? e.message : e}`);
    warnings.push("Balances could not be refreshed, so these are the last known ones.");
  }
  if (Date.now() - (row?.history_at ?? 0) >= HISTORY_MS) {
    try { await syncHistory(address, live); }
    catch (e) {
      console.warn(`[history] ${address}: ${e instanceof Error ? e.message : e}`);
      warnings.push("Transaction history could not be read just now. Cards and activity may be behind.");
      // Try again in a minute, not on every request.
      d.prepare("UPDATE wallets SET history_at=? WHERE address=?").run(Date.now() - HISTORY_MS + 60_000, address);
    }
  }
  d.prepare("UPDATE wallets SET warnings=? WHERE address=?").run(JSON.stringify(warnings), address);
}

async function syncHistory(address: string, live: Live) {
  // The Forge index is shared by every wallet. If it is slow or down, carry on with what is already stored.
  const forge = Promise.race([Promise.all([syncForge(), syncSets()]), new Promise((ok) => setTimeout(ok, 25_000))]).catch((e) => console.warn(`[forge] ${e instanceof Error ? e.message : e}`));
  const [et, ek, lt, li] = await Promise.all([
    readList("eth", "txlist", address),
    readList("eth", "tokentx", address, { contractaddress: LCAI_TOKEN }),
    readList("lcai", "txlist", address),
    readList("lcai", "txlistinternal", address),
  ]);
  const complete = et.full && ek.full && lt.full && li.full;
  const events = buildEvents(address, { eth: { txs: et.rows, tokens: ek.rows }, lcai: { txs: lt.rows, internals: li.rows } });
  await forge;
  nameCoins(address, events);
  const forged = forgeReady() ? forgeFacts(address) : NO_FORGE;
  const sets = setFacts(address, events);
  const balances = await toBalances(live);
  const rank = rankOf(address, balances.lcaiTotal, live.isContract);
  const now = Math.floor(Date.now() / 1000);
  const facts = buildFacts(events, { sentCount: live.nonceEth + live.nonceLcai, holding: balances.lcaiTotal >= 1, complete, now });
  const price = await getPrice();
  const stats: CardStats = {
    txns: facts.sentCount, streak: facts.streak, partial: !complete,
    volumeUsd: price ? facts.volumeLcai * price.lcai + facts.volumeEth * price.eth : null,
  };
  const input: CardInput = { facts, balances, rank: rank.rank, now, forge: forged, sets };
  const stored: StoredFacts = {
    ...publicFacts(facts, rank.tier, now), stats, lastTs: facts.lastTs,
    forge: { coins_launched: forged.launched.length, own_coins_graduated: forged.ownGraduated.length, coins_bought: forged.coinsBought.length, backed_coins_graduated: forged.backedGraduated.length, lcai_traded: Math.round(forged.volume) },
    dapps: Object.fromEntries(SETS.map((s) => [s.name, Object.fromEntries(Object.entries(sets).filter(([k, t]) => k.startsWith(`${s.key}:`) && t.length).map(([k, t]) => [k.split(":")[1], Math.round(t.at(-1)!.total)]))]).filter(([, v]) => Object.keys(v).length)),
    progress: Object.fromEntries(CARDS.map((c) => [c.id, c.progress(input)]).filter(([, p]) => p)),
  };

  const d = db();
  const fresh: { id: string; at: number; tie: number }[] = [];
  d.transaction(() => {
    d.prepare("DELETE FROM events WHERE address=?").run(address);
    const put = d.prepare("INSERT OR REPLACE INTO events(address,chain,hash,ts,body) VALUES (?,?,?,?,?)");
    for (const e of events) put.run(address, e.chain, e.hash, e.ts, JSON.stringify(e));
    d.prepare("UPDATE wallets SET facts=?, history_at=? WHERE address=?").run(JSON.stringify(stored), Date.now(), address);
    if (live.isContract) return; // Contracts are tracked, but they do not collect cards.
    const add = d.prepare(`INSERT OR IGNORE INTO cards(address,card,unlocked_at,seen_at,observed,evidence_chain,evidence_hash,rank,stats)
      VALUES (?,?,?,?,?,?,?,?,?)`);
    for (const c of CARDS) {
      const hit = c.test(input);
      if (!hit) continue;
      const at = hit.at ?? now;
      if (add.run(address, c.id, at, now, hit.at === null ? 1 : 0, hit.mark?.chain ?? null, hit.mark?.hash ?? null, rank.rank, JSON.stringify(stats)).changes) fresh.push({ id: c.id, at, tie: RARITY[c.rarity] });
    }
  })();
  // A wallet's first sync can unlock dozens at once. Write the newest now and the rest when someone opens them.
  fresh.sort((a, b) => b.at - a.at || b.tie - a.tie).slice(0, config.ai.cardsPerSync).forEach((c) => queueCard(address, c.id));
}

function publicFacts(f: Facts, tier: string | null, now: number): PublicFacts {
  const eth = f.sentMarks.some((m) => m.chain === "eth"), lcai = f.sentMarks.some((m) => m.chain === "lcai");
  return {
    ageDays: f.first ? Math.floor((now - f.first.ts) / 86400) : 0, tier,
    activeOn: eth && lcai ? "both Ethereum and Lightchain" : eth ? "Ethereum" : lcai ? "Lightchain" : "neither chain yet",
    nightShare: f.sentMarks.length ? f.nightMarks.length / f.sentMarks.length : 0,
    quietDays: f.lastTs ? Math.floor((now - f.lastTs) / 86400) : 0,
    counts: { swaps: f.counts.swap, bridges: f.counts.bridge, launchpad: f.counts.launchpad, aiJobs: f.counts.ai_job, liquidity: f.counts.liquidity, sends: f.counts.send, receives: f.counts.receive, deploys: f.counts.deploy },
  };
}

async function toBalances(l: Live): Promise<Balances> {
  const p = await getPrice();
  const lcaiTotal = l.lcaiNative + l.lcaiOnEth;
  return { ethNative: l.ethNative, lcaiOnEth: l.lcaiOnEth, lcaiNative: l.lcaiNative, lcaiTotal, usd: p ? l.ethNative * p.eth + lcaiTotal * p.lcai : null };
}

function buildCards(address: string, stored: StoredFacts | null): WalletCard[] {
  const rows = new Map((db().prepare("SELECT * FROM cards WHERE address=?").all(address) as CardRow[]).map((r) => [r.card, r]));
  return CARDS.map((c) => {
    const r = rows.get(c.id);
    return {
      id: c.id, no: c.no, title: c.title, family: c.family, set: c.set, rarity: c.rarity, art: ownArt.get(c.id) ?? `/art/${c.scene}.webp`, ownArt: ownArt.has(c.id), unlock: c.unlock,
      unlocked: !!r, unlockedAt: r?.unlocked_at ?? null, observed: !!r?.observed,
      evidence: r?.evidence_hash && r.evidence_chain ? { chain: r.evidence_chain, hash: r.evidence_hash } : null,
      progress: r ? null : stored?.progress[c.id] ?? null, rank: r?.rank ?? null,
      stats: r ? (JSON.parse(r.stats) as CardStats) : null, flavor: r?.flavor ?? null,
      writing: (r?.status ?? "idle") as WalletCard["writing"], proof: r?.proof ? (JSON.parse(r.proof) as AiProof) : null,
    };
  });
}

export async function getDetail(address: string): Promise<WalletDetail> {
  await syncWallet(address);
  const row = getRow(address)!;
  const live = JSON.parse(row.live!) as Live;
  const stored = row.facts ? (JSON.parse(row.facts) as StoredFacts) : null;
  const balances = await toBalances(live);
  const cards = buildCards(address, stored);
  const open = cards.filter((c) => c.unlocked).sort((a, b) => b.unlockedAt! - a.unlockedAt! || RARITY[b.rarity] - RARITY[a.rarity] || b.no - a.no);
  const chains: Chain[] = [];
  if (live.lcaiNative > 0 || live.nonceLcai > 0) chains.push("lcai");
  if (live.lcaiOnEth > 0 || live.ethNative > 0 || live.nonceEth > 0) chains.push("eth");
  return {
    address, isContract: live.isContract, label: labelFor(address), balances, chains,
    rank: rankOf(address, balances.lcaiTotal, live.isContract), lastActivity: stored?.lastTs ?? null,
    unlocked: open.length, totalCards: CARDS.length, newest: open[0] ?? null, warnings: JSON.parse(row.warnings),
    cards, stats: stored?.stats ?? { txns: live.nonceEth + live.nonceLcai, volumeUsd: null, streak: 0, partial: true },
    brief: row.brief ? JSON.parse(row.brief) : null,
  };
}

export async function getSummary(address: string): Promise<WalletSummary> {
  const { cards: _c, stats: _s, brief: _b, ...summary } = await getDetail(address);
  return summary;
}

export function getFeed(addresses: string[], limit = 200): FeedItem[] {
  if (!addresses.length) return [];
  const marks = addresses.map(() => "?").join(",");
  return (db().prepare(`SELECT address, body FROM events WHERE address IN (${marks}) ORDER BY ts DESC LIMIT ?`).all(...addresses, limit) as { address: string; body: string }[])
    .map((r) => ({ address: r.address, ...(JSON.parse(r.body) as WalletEvent) }));
}

/** Everything the model may see for a brief or a question. It is also the list its numbers are checked against. */
async function dossier(address: string): Promise<string> {
  const w = await getDetail(address);
  const f = JSON.parse(getRow(address)!.facts ?? "null") as StoredFacts | null;
  const now = Date.now() / 1000;
  const r = (v: number) => (v >= 100 ? Math.round(v) : Number(v.toPrecision(4)));
  const week = getFeed([address], 500).filter((e) => now - e.ts < 7 * 86400 && !e.failed);
  const sum = (kind: string, dir?: string) => { const m = week.filter((e) => e.kind === kind && (!dir || e.dir === dir)); return { times: m.length, lcai: r(m.reduce((s, e) => s + e.lcai, 0)) }; };
  return JSON.stringify({
    today_utc: new Date().toISOString().slice(0, 10),
    balances: { lcai_on_lightchain: r(w.balances.lcaiNative), lcai_on_ethereum: r(w.balances.lcaiOnEth), lcai_total: r(w.balances.lcaiTotal), eth: r(w.balances.ethNative), usd_value: w.balances.usd === null ? "unknown" : r(w.balances.usd) },
    rank_among_lcai_holders: w.rank.rank ?? "unranked", wallets_ranked: w.rank.of, tier: w.rank.tier ?? "none",
    transactions_sent: w.stats.txns, longest_daily_streak: w.stats.streak, history_is_complete: !w.stats.partial,
    all_time_counts: f?.counts, launchpad: f?.forge, dapps_used: f?.dapps, first_active_days_ago: f?.ageDays, last_active_days_ago: f?.quietDays,
    last_7_days: { events: week.length, sent: sum("send"), received: sum("receive"), swaps_buying_lcai: sum("swap", "in"), swaps_selling_lcai: sum("swap", "out"), bridged: sum("bridge"), ai_jobs: week.filter((e) => e.kind === "ai_job").length, launchpad_uses: week.filter((e) => e.kind === "launchpad").length },
    recent_events: week.slice(0, 25).map((e) => ({ date: new Date(e.ts * 1000).toISOString().slice(0, 10), chain: e.chain === "eth" ? "Ethereum" : "Lightchain", did: e.kind, direction: e.dir, ...(e.coin ? { coin: `${e.coin.did} ${e.coin.symbol}` } : {}), lcai: r(e.lcai), eth: r(e.eth), with: e.peerLabel ?? "unlabelled address" })),
    cards_unlocked: w.unlocked, cards_total: w.totalCards, newest_cards: w.cards.filter((c) => c.unlocked).sort((a, b) => b.unlockedAt! - a.unlockedAt!).slice(0, 5).map((c) => c.title),
  });
}

const RULES = "You explain crypto wallet activity in plain English. Use only the JSON data provided. Never state a number that is not in the data, and do not add numbers together. " +
  "If the data cannot answer, say so. Do not guess who owns the wallet. No financial advice or price predictions. Plain text only, no lists or markdown.";

async function checked(kind: "brief" | "ask" | "explain" | "versus", address: string, data: string, user: string, extra = "") {
  for (let i = 0; ; i++) {
    const r = await runJob(kind, address, RULES, user);
    const stray = strayNumbers(r.text, data + extra);
    if (!stray.length || i === 1) return { text: r.text.slice(0, 1200), proof: r.proof, stray };
  }
}

export async function writeBrief(address: string) {
  const data = await dossier(address);
  const r = await checked("brief", address, data, `Data: ${data}\n\nReview this wallet in 3 to 5 sentences: how it ranks and what it holds, how it uses the two chains over its whole history, what it did in the last 7 days, and what makes it stand out.`);
  if (!r.stray.length) db().prepare("UPDATE wallets SET brief=? WHERE address=?").run(JSON.stringify({ text: r.text, proof: r.proof }), address);
  return r;
}
export async function ask(address: string, question: string) {
  const data = await dossier(address);
  return checked("ask", address, data, `Data: ${data}\n\nQuestion from a visitor, to be answered from the data in 1 to 3 sentences: ${JSON.stringify(question)}`, question);
}

export async function getStatus(): Promise<AppStatus> {
  const s = latestSnapshot();
  return {
    aiReady: !!config.ai.key, aiUsedToday: aiUsedToday(), aiDailyLimit: config.ai.dailyLimit, demo: config.demo,
    snapshot: s ? { at: s.at, holders: s.holders, complete: s.floor <= config.rank.minLcai * 2 } : null,
    snapshotRunning: snapState.running, snapshotError: snapState.error, price: await getPrice(),
    project: PROJECT_WALLETS.map((w) => ({ ...w, address: w.address.toLowerCase() })),
  };
}

const note = (k: string) => { const r = db().prepare("SELECT text, proof, at FROM notes WHERE k=?").get(k) as { text: string; proof: string; at: number } | undefined; return r ? { text: r.text, proof: JSON.parse(r.proof) as AiProof, at: r.at } : null; };
const keep = (k: string, n: AiNote) => { if (!n.stray?.length) db().prepare("INSERT OR REPLACE INTO notes(k,at,text,proof) VALUES (?,?,?,?)").run(k, Date.now(), n.text, JSON.stringify(n.proof)); return n; };
const busy = new Map<string, Promise<AiNote>>();
/** Two people asking for the same thing at once share one job. */
function once(k: string, make: () => Promise<AiNote>): Promise<AiNote> {
  let p = busy.get(k);
  if (!p) { p = make().then((n) => keep(k, n)).finally(() => busy.delete(k)); busy.set(k, p); }
  return p;
}

/** "What happened here?" for one transaction. The answer is kept, so each transaction costs one job however many people ask. */
export async function explain(address: string, chain: Chain, hash: string): Promise<AiNote | null> {
  const k = `explain:${address}:${chain}:${hash}`, old = note(k);
  if (old) return old;
  await syncWallet(address);
  const r = db().prepare("SELECT body FROM events WHERE address=? AND chain=? AND hash=?").get(address, chain, hash) as { body: string } | undefined;
  if (!r) return null;
  return once(k, async () => {
    const e = JSON.parse(r.body) as WalletEvent, w = await getDetail(address), side = (c: Chain) => (c === "eth" ? "Ethereum" : "Lightchain");
    const n = (v: number) => (v >= 100 ? Math.round(v) : Number(v.toPrecision(4)));
    const { c } = db().prepare("SELECT COUNT(*) c FROM events WHERE address=? AND ts<? AND json_extract(body,'$.kind')=?").get(address, e.ts, e.kind) as { c: number };
    const what: Record<WalletEvent["kind"], string> = {
      send: "sent coins", receive: "received coins", bridge: "moved LCAI between Ethereum and Lightchain through the official bridge", swap: "traded on an exchange", liquidity: "added or removed exchange liquidity",
      launchpad: "used a token launchpad", ai_job: "paid for an AI job on Lightchain", deploy: "deployed a smart contract", approve: "gave a contract permission to spend a token, which moves nothing by itself", call: "used a smart contract the app does not recognise",
    };
    const data = JSON.stringify({
      date_utc: new Date(e.ts * 1000).toISOString().slice(0, 16).replace("T", " "), chain: side(e.chain), what_happened: e.coin ? `${e.coin.did} the coin ${e.coin.symbol} on the launchpad` : what[e.kind], result: e.failed ? "it failed, so nothing moved except the network fee" : "it went through",
      lcai_moved: n(e.lcai), eth_moved: n(e.eth), direction_for_this_wallet: e.dir, started_by_this_wallet: e.sent, other_side: e.peerLabel ?? "an address with no known name",
      ...(e.kind === "bridge" ? { bridge_to: side(e.toChain ?? "lcai"), arrived: e.landedHash ? "yes" : e.sent ? "not seen yet" : "yes", ...(e.landedTs && e.landedTs > e.ts ? { minutes_to_arrive: Math.max(1, Math.round((e.landedTs - e.ts) / 60)) } : {}) } : {}),
      times_this_wallet_did_this_before: c, wallet_holds_now_lcai: n(w.balances.lcaiTotal),
    });
    return checked("explain", address, data, `Data: ${data}\n\nIn 1 to 3 sentences, tell someone who has never used a block explorer what happened in this transaction, from the wallet's point of view. Call it "this wallet".`);
  });
}

const DAY_MS = 86_400_000;
export async function versus(a: string, b: string, make: boolean): Promise<AiNote | null> {
  const k = `versus:${a}:${b}`, old = note(k);
  if (old && Date.now() - old.at < DAY_MS) return old;
  if (!make) return null;
  return once(k, async () => {
    const [x, y] = await Promise.all([getDetail(a), getDetail(b)]);
    const n = (v: number) => (v >= 100 ? Math.round(v) : Number(v.toPrecision(4)));
    const side = (w: WalletDetail, other: WalletDetail) => {
      const theirs = new Set(other.cards.filter((c) => c.unlocked).map((c) => c.id)), f = JSON.parse(getRow(w.address)!.facts ?? "null") as StoredFacts | null;
      return {
        rank: w.rank.rank ?? "unranked", tier: w.rank.tier ?? "none", lcai_total: n(w.balances.lcaiTotal), lcai_on_lightchain: n(w.balances.lcaiNative), lcai_on_ethereum: n(w.balances.lcaiOnEth),
        transactions_sent: w.stats.txns, longest_daily_streak: w.stats.streak, cards_unlocked: w.unlocked, days_since_first_activity: f?.ageDays ?? "unknown", counts: f?.counts,
        cards_only_this_wallet_has: w.cards.filter((c) => c.unlocked && !theirs.has(c.id)).sort((p, q) => RARITY[q.rarity] - RARITY[p.rarity]).slice(0, 6).map((c) => `${c.title} (${c.unlock})`),
      };
    };
    const data = JSON.stringify({ "Wallet A": side(x, y), "Wallet B": side(y, x) });
    return checked("versus", a, data, `Data: ${data}\n\nWrite a playful but fair matchup in 3 to 5 sentences: where each wallet is stronger and what sets them apart. Call them exactly "Wallet A" and "Wallet B". A smaller rank number is better. Do not insult anyone.`);
  });
}
