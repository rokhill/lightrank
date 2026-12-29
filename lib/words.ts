import type { PublicFacts } from "./ai";
import type { FeedItem, WalletDetail } from "./types";

/** What a wallet's data says, in finished sentences, plus which figures are amounts of LCAI, ETH or dollars. */
export interface Told { text: string; lcai: Set<string>; eth: Set<string>; usd: Set<string>; places: Set<string> }
const key = (n: number | string) => String(Number(String(n).replace(/,/g, "")));
const round = (v: number) => (v >= 100 ? Math.round(v) : Number(v.toPrecision(4)));
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n.toLocaleString("en-US")} times`);
const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;

/** Every count a card set keeps, said the way a person would say it. */
const DID: Record<string, Record<string, (n: number, lcai: (v: number) => string) => string>> = {
  Backers: {
    presale: (n) => `bought LCAI in the presale ${times(n)}`, claimed: () => "claimed its presale bonus", slow: () => "chose to receive its presale bonus slowly, through vesting",
    months: (n) => `collected vested LCAI in ${many(n, "different month")}`, staked: (n) => `staked LCAI in Lightchain's first staking contract ${times(n)}`, worker: () => "registered a Lightchain AI worker", slashed: (n) => `had its AI worker penalized ${times(n)}`,
  },
  DAO: {
    votes: (n) => `voted on ${many(n, "DAO proposal")}`, delegated: () => "delegated its DAO votes", reasons: (n) => `gave a written reason with ${many(n, "vote")}`, old: () => "voted in the first DAO on Ethereum",
    trusted: (n) => `had ${many(n, "wallet")} delegate votes to it at once`, row: (n) => `voted on ${many(n, "proposal")} in a row`, written: (n) => `wrote ${many(n, "DAO proposal")}`, passed: (n) => `wrote ${many(n, "proposal")} that passed and got carried out`,
  },
  LightMarket: {
    bets: (n) => `made ${many(n, "prediction")} on LightMarket, a prediction market`, wins: (n) => `got ${n} of its LightMarket predictions right`, losses: (n) => `got ${n} of its LightMarket predictions wrong`,
    created: (n) => `created ${many(n, "market")} on LightMarket`, won: (n, l) => `collected ${l(n)} in LightMarket winnings`,
  },
  LightSurvivor: { games: (n) => `started ${many(n, "expedition")} in LightSurvivor, a survival game` },
  LightTable: {
    recipes: (n) => `shared ${many(n, "recipe")} on LightTable, a community cookbook`, votes: (n) => `upvoted ${many(n, "recipe")} on LightTable`, loved: (n) => `got ${many(n, "upvote")} on its LightTable recipes`,
    tips: (n) => `tipped cooks on LightTable ${times(n)}`, tipped: (n) => `got tipped for its LightTable recipes ${times(n)}`,
  },
};

type Stored = (PublicFacts & { forge?: Record<string, number>; dapps?: Record<string, unknown> }) | null;

/** Turns a wallet's data into plain sentences. The model only ever sees these, never field names it could misread. */
export function tell(w: WalletDetail, f: Stored, week: FeedItem[], name = "This wallet"): Told {
  const t: Told = { text: "", lcai: new Set(), eth: new Set(), usd: new Set(), places: new Set() }, out: string[] = [];
  const put = (set: Set<string>, v: number) => { const r = round(v); set.add(key(r)); return r.toLocaleString("en-US", { maximumFractionDigits: 8 }); };
  const lcai = (v: number) => `${put(t.lcai, v)} LCAI`, eth = (v: number) => `${put(t.eth, v)} ETH`;
  const b = w.balances, c = f?.counts;
  if (w.rank.rank) { t.places.add(key(w.rank.rank)); out.push(`${name} is number ${w.rank.rank.toLocaleString("en-US")} out of ${w.rank.of.toLocaleString("en-US")} ranked wallets, by how much LCAI it holds.${w.rank.tier ? ` That puts it in the ${w.rank.tier} tier.` : ""}`); }
  else out.push(`${name} is not ranked among LCAI holders.`);
  out.push(b.lcaiTotal <= 0 ? "It holds no LCAI right now." : b.lcaiNative > 0 && b.lcaiOnEth > 0 ? `It holds ${lcai(b.lcaiTotal)} in all: ${lcai(b.lcaiOnEth)} on Ethereum and ${lcai(b.lcaiNative)} on Lightchain.` : `It holds ${lcai(b.lcaiTotal)}, all of it on ${b.lcaiNative > 0 ? "Lightchain" : "Ethereum"}.`);
  if (b.ethNative > 0) out.push(`It also holds ${eth(b.ethNative)}.`);
  if (b.usd !== null) out.push(`Its LCAI and ETH are worth about $${put(t.usd, b.usd)} together.`);
  if (f) out.push(`Its first activity was ${many(f.ageDays, "day")} ago and its latest was ${f.quietDays === 0 ? "today" : `${many(f.quietDays, "day")} ago`}.`);
  out.push(`It has signed ${many(w.stats.txns, "transaction")} in total. The most days in a row it was active is ${w.stats.streak}.`);
  if (c) {
    const did = [[c.sends, "sent coins to another address"], [c.receives, "received coins"], [c.swaps, "swapped on an exchange"], [c.bridges, "bridged LCAI between Ethereum and Lightchain"], [c.liquidity, "added or removed exchange liquidity"], [c.aiJobs, "paid for an AI job on Lightchain"], [c.launchpad, "used a coin launchpad"], [c.deploys, "launched a smart contract"]] as [number, string][];
    const yes = did.filter(([n]) => n > 0), no = did.filter(([n]) => !n);
    if (yes.length) out.push(`Since it started, it has ${yes.map(([n, s]) => `${s} ${times(n)}`).join(", ")}.`);
    if (no.length) out.push(`It has never ${no.map(([, s]) => s).join(", never ")}.`);
  }
  const special = Object.entries(f?.dapps ?? {}).flatMap(([set, m]) => Object.entries(m as Record<string, number>).map(([k, n]) => (n > 0 ? DID[set]?.[k]?.(n, lcai) : undefined))).filter(Boolean);
  if (special.length) out.push(`It also ${special.join("; ")}.`);
  const g = f?.forge ?? {}, forge = [g.coins_launched && `launched ${many(g.coins_launched, "coin")}`, g.own_coins_graduated && `saw ${g.own_coins_graduated} of its own coins graduate to an exchange`, g.coins_bought && `bought ${many(g.coins_bought, "different coin")}`, g.lcai_traded && `traded ${lcai(g.lcai_traded)} in all`].filter(Boolean);
  if (forge.length) out.push(`On the coin launchpad it ${forge.join(", ")}.`);
  const ok = week.filter((e) => !e.failed);
  if (!ok.length) out.push("In the last 7 days it did nothing.");
  else {
    const part = (label: string, l: FeedItem[]) => { const s = l.reduce((n, e) => n + e.lcai, 0); return l.length ? `${label} ${times(l.length)}${s > 0 ? ` for ${lcai(s)} in all` : ""}` : ""; };
    const kind = (k: string, d?: string) => ok.filter((e) => e.kind === k && (!d || e.dir === d));
    const l = [part("sent coins", kind("send")), part("received coins", kind("receive")), part("swapped to buy LCAI", kind("swap", "in")), part("swapped to sell LCAI", kind("swap", "out")), part("bridged LCAI", kind("bridge")), part("ran AI jobs", kind("ai_job")), part("used the launchpad", kind("launchpad"))].filter(Boolean);
    out.push(l.length ? `In the last 7 days it ${l.join(", ")}.` : `In the last 7 days it made ${many(ok.length, "small move")}, such as approvals or contract calls.`);
    const from = new Map<string, number>(); for (const e of ok) if (e.dir === "in" && e.lcai > 0 && e.peerLabel) from.set(e.peerLabel, (from.get(e.peerLabel) ?? 0) + e.lcai);
    if (from.size) out.push(`LCAI that came in during those days came from ${[...from].slice(0, 4).map(([p, n]) => `${p} (${lcai(n)})`).join(", ")}.`);
  }
  const open = w.cards.filter((x) => x.unlocked).sort((x, y) => y.unlockedAt! - x.unlockedAt!);
  out.push(`It has earned ${w.unlocked} of the ${w.totalCards} LightRank cards${open.length ? `, most recently ${open.slice(0, 3).map((x) => x.title).join(", ")}` : ""}.`);
  if (w.stats.partial) out.push("Its history is too long to read in full, so the counts here are the least it has done, not the exact total.");
  t.text = out.join("\n");
  return t;
}

/** Finds figures used as the wrong thing, such as a count written as an amount of LCAI or a total written as a place in the ranking. */
export function misused(text: string, told: Told[]): string[] {
  const known = (k: "lcai" | "eth" | "usd" | "places") => new Set(told.flatMap((t) => [...t[k]])), bad: string[] = [];
  const test = (re: RegExp, ok: Set<string>) => { for (const m of text.matchAll(re)) if (!ok.has(key(m[1].replace(/[.,]$/, "")))) bad.push(m[0].trim()); };
  test(/(\d[\d,]*(?:\.\d+)?)\s*LCAI\b/g, known("lcai")); test(/(\d[\d,]*(?:\.\d+)?)\s*ETH\b/g, known("eth")); test(/\$\s?(\d[\d,]*(?:\.\d+)?)/g, known("usd"));
  test(/(\d[\d,]*)(?:st|nd|rd|th)\b/g, known("places")); test(/\branked?(?:\s+(?:at|as|number|no\.?))?\s+#?(\d[\d,]*)\b(?!\s*(?:wallets|holders))/gi, known("places")); test(/#(\d[\d,]*)/g, known("places"));
  return bad;
}
