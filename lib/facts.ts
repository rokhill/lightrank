import { APPROVE, BRIDGE_ETH, BRIDGE_LCAI, KNOWN, LCAI_TOKEN, LCAI_ZAP, LIQUIDITY_SELECTORS, labelFor } from "./contracts";
import { VOTE, VOTE_WITH_REASON } from "./setkit";
import { projectEntry } from "./project";
import type { RawTx } from "./chain";
import type { Chain, Kind, WalletEvent } from "./types";

const DAY = 86400;
const n = (wei: string) => { try { return Number(BigInt(wei || "0") / 1_000_000_000n) / 1e9; } catch { return 0; } };
const low = (s?: string | null) => (s || "").toLowerCase();

export interface RawHistory {
  eth: { txs: RawTx[]; tokens: RawTx[] };
  lcai: { txs: RawTx[]; internals: RawTx[] };
}

/** Turns raw explorer rows into one plain event per transaction. */
export function buildEvents(address: string, raw: RawHistory): WalletEvent[] {
  const me = low(address);
  const out: WalletEvent[] = [];

  for (const chain of ["eth", "lcai"] as Chain[]) {
    const side = new Map<string, { in: number; out: number; peerIn: string; peerOut: string; ts: number }>();
    for (const r of chain === "eth" ? raw.eth.tokens : raw.lcai.internals) {
      // The token filter keeps out airdropped spam; the value filter keeps out zero-value address poisoning.
      if (chain === "eth" && low(r.contractAddress) !== LCAI_TOKEN) continue;
      if (r.isError === "1") continue;
      // A delegatecall repeats the value of the call it runs inside. No LCAI moves, so counting it would cancel the real transfer.
      if (r.callType === "delegatecall" || r.callType === "staticcall") continue;
      const v = n(r.value);
      if (v <= 0) continue;
      const hash = low(r.hash || r.transactionHash);
      const s = side.get(hash) ?? { in: 0, out: 0, peerIn: "", peerOut: "", ts: Number(r.timeStamp) };
      if (low(r.to) === me) { s.in += v; s.peerIn = low(r.from); }
      if (low(r.from) === me) { s.out += v; s.peerOut = low(r.to); }
      side.set(hash, s);
    }

    const seen = new Set<string>();
    for (const t of chain === "eth" ? raw.eth.txs : raw.lcai.txs) {
      const hash = low(t.hash);
      if (!hash || seen.has(hash)) continue;
      seen.add(hash);
      const s = side.get(hash);
      side.delete(hash);
      const from = low(t.from), to = low(t.to), sent = from === me;
      const value = n(t.value), failed = t.isError === "1";
      const net = (s?.in ?? 0) - (s?.out ?? 0);
      const base = { chain, hash, ts: Number(t.timeStamp), failed, sent };

      if (!sent) {
        if (value <= 0 && net <= 0) continue;
        const bridge = s?.peerIn === (chain === "eth" ? BRIDGE_ETH : BRIDGE_LCAI);
        out.push({
          ...base, kind: bridge ? "bridge" : "receive", dir: "in", ...(bridge ? { toChain: chain } : {}),
          lcai: chain === "lcai" ? value + Math.max(0, net) : Math.max(0, net), eth: chain === "eth" ? value : 0,
          peer: from, peerLabel: labelFor(from),
        });
        continue;
      }

      const kind = classify(chain, to, low(t.input), value, net, !t.to || !to);
      const lcaiNet = chain === "lcai" ? net - value : net;
      const peer = kind === "send" && s?.peerOut ? s.peerOut : to || low(t.contractAddress);
      out.push({
        ...base, kind,
        lcai: failed || kind === "ai_job" ? 0 : Math.abs(lcaiNet),
        eth: failed || chain !== "eth" ? 0 : value,
        dir: failed ? "none" : lcaiNet > 0 ? "in" : lcaiNet < 0 || value > 0 ? "out" : "none",
        peer, peerLabel: labelFor(peer),
        ...(projectEntry(to) && t.input && t.input !== "0x" ? { method: methodOf(low(t.input)) } : {}),
        ...(kind === "bridge" ? { toChain: (chain === "eth" ? "lcai" : "eth") as Chain } : {}),
      });
    }

    // LCAI that arrived without the wallet signing anything: bridge deliveries, sales by others, plain transfers.
    for (const [hash, s] of side) {
      const net = s.in - s.out;
      if (net === 0) continue;
      const peer = net > 0 ? s.peerIn : s.peerOut;
      const bridge = peer === (chain === "eth" ? BRIDGE_ETH : BRIDGE_LCAI);
      out.push({
        chain, hash, ts: s.ts, failed: false, sent: false, lcai: Math.abs(net), eth: 0,
        kind: bridge ? "bridge" : net > 0 ? "receive" : "send", dir: net > 0 ? "in" : "out",
        peer, peerLabel: labelFor(peer), ...(bridge ? { toChain: chain } : {}),
      });
    }
  }
  return mergeBridges(out).sort((x, y) => y.ts - x.ts);
}

/** A vote cast "with a reason" that left the reason empty is stored as a plain vote. */
function methodOf(input: string): string {
  const m = input.slice(0, 10);
  return m === VOTE_WITH_REASON && !/[1-9a-f]/.test(input.slice(10 + 64 * 3, 10 + 64 * 4)) ? VOTE : m;
}

function classify(chain: Chain, to: string, input: string, value: number, net: number, creation: boolean): Kind {
  if (creation) return "deploy";
  const selector = input.slice(0, 10);
  if (selector === APPROVE) return "approve";
  const known = KNOWN[chain][to];
  if (to === LCAI_ZAP || known?.role === "bridge") return "bridge";
  if (known?.role === "ai") return "ai_job";
  if (known?.role === "launchpad") return "launchpad";
  if (known?.role === "liquidity" || (known?.role === "dex" && LIQUIDITY_SELECTORS.has(selector))) return "liquidity";
  if (known?.role === "dex") return "swap";
  if (chain === "eth" && to === LCAI_TOKEN && net < 0) return "send";
  if (input === "" || input === "0x") return value > 0 ? "send" : "call";
  // LCAI moving through an unfamiliar Ethereum contract is nearly always an aggregator trade.
  if (chain === "eth" && net > 0 && !projectEntry(to)) return "swap";
  return "call";
}

/** A bridge trip is a departure on one chain and a delivery on the other. Join them into one event. */
function mergeBridges(events: WalletEvent[]): WalletEvent[] {
  const arrivals = events.filter((e) => e.kind === "bridge" && !e.sent && e.dir === "in").sort((a, b) => a.ts - b.ts);
  const used = new Set<WalletEvent>();
  for (const d of events.filter((e) => e.kind === "bridge" && e.sent && !e.failed).sort((a, b) => a.ts - b.ts)) {
    const hit = arrivals.find((a) => !used.has(a) && a.chain === d.toChain && a.ts >= d.ts - 120 && a.ts <= d.ts + 6 * 3600 &&
      // A zap starts as ETH, so there is no LCAI amount to compare on departure.
      (d.lcai === 0 || Math.abs(a.lcai - d.lcai) <= Math.max(1, d.lcai * 0.001)));
    if (!hit) continue;
    used.add(hit);
    d.landedHash = hit.hash;
    d.landedTs = hit.ts;
    if (d.lcai === 0) d.lcai = hit.lcai;
    d.dir = "none";
  }
  return events.filter((e) => !used.has(e));
}

export interface Mark { ts: number; chain: Chain; hash: string }

export interface Facts {
  complete: boolean;
  first: Mark | null;
  lastTs: number | null;
  sentCount: number;
  volumeLcai: number;
  volumeEth: number;
  streak: number;
  streakMarks: Mark[];
  counts: Record<Kind, number>;
  marks: Record<Kind, Mark[]>;
  sentMarks: Mark[];
  nightMarks: Mark[];
  gaps: { days: number; mark: Mark }[];
  bothChains: Mark | null;
  sameDay: Mark | null;
  holdFrom: Mark | null;
  bestHoldDays: number;
  holds: { days: number; from: Mark }[];
  fastestFlip: { seconds: number; mark: Mark } | null;
  moves: { lcai: number; mark: Mark }[];
  /** Swaps, and LCAI put into pools, on any Lightchain exchange, each with the running LCAI total. */
  localSwaps: { total: number; mark: Mark }[];
  localPools: { total: number; mark: Mark }[];
}

const KINDS: Kind[] = ["send", "receive", "bridge", "swap", "liquidity", "launchpad", "ai_job", "deploy", "approve", "call"];

export function buildFacts(events: WalletEvent[], opts: { sentCount: number; holding: boolean; complete: boolean; now: number }): Facts {
  const asc = events.filter((e) => !e.failed).sort((a, b) => a.ts - b.ts);
  const mark = (e: WalletEvent): Mark => ({ ts: e.ts, chain: e.chain, hash: e.hash });
  const sent = asc.filter((e) => e.sent);
  const marks = Object.fromEntries(KINDS.map((k) => [k, [] as Mark[]])) as Record<Kind, Mark[]>;
  for (const e of asc) if (e.sent || (e.kind === "bridge" && e.dir === "in")) marks[e.kind].push(mark(e));

  // Longest run of days with a signed transaction, and the moment each new length was first reached.
  const streakMarks: Mark[] = [];
  let run = 0, prev = -9;
  for (const e of sent) {
    const day = Math.floor(e.ts / DAY);
    if (day === prev) continue;
    run = day === prev + 1 ? run + 1 : 1;
    prev = day;
    if (run > streakMarks.length) streakMarks.push(mark(e));
  }

  const gaps: Facts["gaps"] = [];
  for (let i = 1; i < sent.length; i++) gaps.push({ days: (sent[i].ts - sent[i - 1].ts) / DAY, mark: mark(sent[i]) });

  const firstOn = (c: Chain) => sent.find((e) => e.chain === c);
  const fe = firstOn("eth"), fl = firstOn("lcai");
  const bothChains = fe && fl ? mark(fe.ts > fl.ts ? fe : fl) : null;
  const daysByChain = new Map<number, Chain>();
  let sameDay: Mark | null = null;
  for (const e of sent) {
    const d = Math.floor(e.ts / DAY), was = daysByChain.get(d);
    if (was && was !== e.chain) { sameDay = mark(e); break; }
    daysByChain.set(d, e.chain);
  }

  // Holding: from the first LCAI in, until LCAI leaves the owner. Bridging is still holding.
  const leaves = (e: WalletEvent) => e.lcai > 0 && e.dir === "out" && e.kind !== "bridge";
  const holds: Facts["holds"] = [];
  let bal = 0;
  let from: Mark | null = null, lastIn: WalletEvent | null = null, flip: Facts["fastestFlip"] = null;
  for (const e of asc) {
    if (e.lcai > 0 && (e.dir === "in" || e.kind === "bridge")) { if (e.dir === "in") bal += e.lcai; from ??= mark(e); if (e.kind !== "bridge") lastIn = e; }
    else if (leaves(e)) {
      if (from) holds.push({ days: (e.ts - from.ts) / DAY, from });
      if (lastIn && lastIn.hash !== e.hash) {
        const seconds = e.ts - lastIn.ts;
        if (!flip || seconds < flip.seconds) flip = { seconds, mark: mark(e) };
      }
      bal = Math.max(0, bal - e.lcai);
      from = bal >= 1 ? mark(e) : null; // Emptied out: the clock stops until LCAI comes back.
      lastIn = null;
    }
  }
  if (from && opts.holding) holds.push({ days: (opts.now - from.ts) / DAY, from });

  const running = (list: WalletEvent[]) => { let total = 0; return list.map((e) => ({ total: (total += e.lcai), mark: mark(e) })); };
  return {
    complete: opts.complete,
    first: asc[0] ? mark(asc[0]) : null,
    lastTs: asc.length ? asc[asc.length - 1].ts : null,
    sentCount: opts.sentCount,
    volumeLcai: asc.reduce((s, e) => s + e.lcai, 0),
    volumeEth: asc.reduce((s, e) => s + e.eth, 0),
    streak: streakMarks.length, streakMarks,
    counts: Object.fromEntries(KINDS.map((k) => [k, marks[k].length])) as Record<Kind, number>,
    marks,
    sentMarks: sent.map(mark),
    nightMarks: sent.filter((e) => Math.floor((e.ts % DAY) / 3600) < 5).map(mark),
    gaps, bothChains, sameDay,
    holdFrom: opts.holding ? from : null,
    bestHoldDays: holds.reduce((m, h) => Math.max(m, h.days), 0), holds,
    fastestFlip: flip,
    localSwaps: running(sent.filter((e) => e.chain === "lcai" && e.kind === "swap")),
    localPools: running(sent.filter((e) => e.chain === "lcai" && e.kind === "liquidity" && e.dir === "out" && e.lcai > 0)),
    moves: asc.filter((e) => e.lcai >= 100_000 && e.kind !== "approve").map((e) => ({ lcai: e.lcai, mark: mark(e) })),
  };
}
