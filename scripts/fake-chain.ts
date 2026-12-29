/** A stand-in for both chains, both explorers, the price feed and the Lightchain API. Used by the demo and the tests. */
import { createServer } from "node:http";
import { encodeAbiParameters, encodeEventTopics, parseAbi } from "viem";
import { BRIDGE_ETH, BRIDGE_LCAI, JOB_REGISTRY, LCAI_TOKEN, LCAI_ZAP, UNISWAP_POOL } from "../lib/contracts";

const FILAMENT = "0x0fa126b579ea894bad98d89815b3494640d29ac6", FORGE = "0xb4ba841e14943184840a939134ffc5c8ab9403e1", UNI = "0x68b3465833fb72a70ecdf485e0e4c7bd8665fc45";
const DAY = 86400, NOW = Math.floor(Date.now() / 1000), LAUNCH = Date.UTC(2026, 4, 7) / 1000;
const wei = (n: number) => (BigInt(Math.round(n * 1e6)) * 10n ** 12n).toString();
const hex = (n: number | string) => "0x" + BigInt(n).toString(16);
export function rng(seed: number) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hx = (r: () => number, n: number) => "0x" + Array.from({ length: n }, () => Math.floor(r() * 16).toString(16)).join("");

type Tx = Record<string, string>;
interface W { address: string; eth: number; tokens: number; native: number; txs: { eth: Tx[]; lcai: Tx[] }; tok: Tx[]; internal: Tx[] }
export const DEMO = [
  { name: "Main Wallet", group: "personal", busy: 260, lcai: 14_200_000, days: 560 }, { name: "Trading Bot", group: "personal", busy: 900, lcai: 2_100_000, days: 150 },
  { name: "Cold Vault", group: "personal", busy: 14, lcai: 6_400_000, days: 500 }, { name: "Whale Friend", group: "watching", busy: 90, lcai: 61_000_000, days: 400 },
  { name: "New Phone", group: "personal", busy: 6, lcai: 24_000, days: 20 }, { name: "Paper Hands", group: "watching", busy: 45, lcai: 310_000, days: 210 },
].map((d, i) => ({ ...d, address: hx(rng(9000 + i), 40) }));

function make(d: (typeof DEMO)[number], i: number): W {
  const r = rng(77 + i), me = d.address, w: W = { address: me, eth: +(r() * 2).toFixed(4), tokens: d.lcai * 0.35, native: d.lcai * 0.65, txs: { eth: [], lcai: [] }, tok: [], internal: [] };
  const other = () => hx(r, 40);
  const tx = (c: "eth" | "lcai", ts: number, to: string, value = 0, input = "0x", from = me) => { const hash = hx(r, 64); w.txs[c].push({ hash, timeStamp: String(ts), from, to, value: wei(value), input, isError: r() < 0.01 ? "1" : "0", contractAddress: "" }); return hash; };
  const token = (hash: string, ts: number, from: string, to: string, v: number) => w.tok.push({ hash, timeStamp: String(ts), from, to, value: wei(v), contractAddress: LCAI_TOKEN });
  const start = NOW - d.days * DAY, h0 = hx(r, 64);
  token(h0, start, other(), me, d.lcai * 0.9);
  for (let k = 0; k < d.busy; k++) {
    // Every wallet's newest action is recent, and activity bunches up toward today.
    const ts = k === d.busy - 1 ? NOW - Math.floor(1800 + r() * 3600 * 9) : Math.floor(start + (NOW - start) * r() ** 0.7), p = r(), amt = +(d.lcai * 0.002 * (0.2 + r())).toFixed(2);
    if (ts < LAUNCH) { const h = tx("eth", ts, p < 0.6 ? UNI : other(), 0.02 + r() * 0.1, p < 0.6 ? "0x5ae401dc" : "0x"); if (p < 0.6) token(h, ts, UNI, me, amt); continue; }
    if (p < 0.08) { const h = tx("eth", ts, BRIDGE_ETH, 0.0004, "0x81b4e8b4"); token(h, ts, me, BRIDGE_ETH, amt); w.internal.push({ transactionHash: hx(r, 64), timeStamp: String(ts + 90), from: BRIDGE_LCAI, to: me, value: wei(amt), isError: "0" }); }
    else if (p < 0.13) { tx("lcai", ts, BRIDGE_LCAI, amt, "0x81b4e8b4"); const h = hx(r, 64); token(h, ts + 100, BRIDGE_ETH, me, amt); w.txs.eth.push({ hash: h, timeStamp: String(ts + 100), from: other(), to: "0x3a464f746d23ab22155710f44db16dca53e0775e", value: "0", input: "0x7c39d130", isError: "0", contractAddress: "" }); }
    else if (p < 0.38) tx("lcai", ts, FILAMENT, d.name === "Cold Vault" ? 0 : amt * 0.2, "0x7ff36ab5");
    else if (p < 0.43) tx("lcai", ts, FILAMENT, amt * 0.2, "0xf305d719");
    else if (p < 0.55) tx("lcai", ts, FORGE, 300, "0xaabbccdd");
    else if (p < 0.78) tx("lcai", ts, JOB_REGISTRY, 0.02, "0x11223344");
    else if (p < 0.88) tx("lcai", ts, other(), amt * 0.1);
    else if (p < 0.94) tx("lcai", ts, me, amt, "0x", other());
    else if (p < 0.96) { tx("eth", ts, LCAI_ZAP, 0.05, "0xdeadbeef"); w.internal.push({ transactionHash: hx(r, 64), timeStamp: String(ts + 120), from: BRIDGE_LCAI, to: me, value: wei(amt), isError: "0" }); }
    else { const h = tx("eth", ts, UNI, 0.03, "0x5ae401dc"); token(h, ts, UNI, me, amt); }
  }
  // Zero-value address poisoning, which must never show up.
  token(hx(r, 64), NOW - 500, me, other(), 0);
  return w;
}
const wallets = new Map(DEMO.map((d, i) => [d.address, make(d, i)]));
const rc = rng(5), crowd = Array.from({ length: 6200 }, (_, i) => ({ address: hx(rc, 40), total: 90_000_000 / (i + 1) ** 0.92 + rc() * 40, split: rc() }));
const holders = (c: "eth" | "lcai") => [
  ...crowd.map((h) => ({ a: h.address, v: h.total * (h.split < 0.35 ? (c === "eth" ? 1 : 0) : h.split < 0.7 ? (c === "eth" ? 0 : 1) : c === "eth" ? 0.4 : 0.6), k: false })),
  ...[...wallets.values()].map((w) => ({ a: w.address, v: c === "eth" ? w.tokens : w.native, k: false })),
  ...(c === "eth" ? [{ a: BRIDGE_ETH, v: 1.2e9, k: true }, { a: "0x000000000000000000000000000000000000dead", v: 3.8e8, k: false }] : [{ a: "0x786ede8c42ca54e54c9dceca9b30052cf4743389", v: 8e8, k: true }, { a: "0xf73712d45137c2aefd063032b208198909a28c57", v: 2.4e8, k: true }]),
].filter((h) => h.v > 0).sort((x, y) => y.v - x.v);
const lists = { eth: holders("eth"), lcai: holders("lcai") };
/** A small made-up Forge: twelve coins, four of which graduate. */
const forgeLogs = (() => {
  const abi = parseAbi(["event TokenCreated(address indexed token, address indexed creator, string name, string symbol, string metadataURI, uint256 vLcai0, address feeWallet)", "event Trade(address indexed token, address indexed trader, bool isBuy, uint256 lcaiAmount, uint256 tokenAmount, uint256 vLcai, uint256 vTok, uint256 tokensSold)", "event Graduation(address indexed token, address indexed pair, uint256 lcaiToPool, uint256 tokensToPool, uint256 liquidityBurned)"]);
  const r = rng(404), out: Tx[] = [], W = DEMO.map((d) => d.address), z = [0n, 0n, 0n, 0n] as const;
  const add = (eventName: "TokenCreated" | "Trade" | "Graduation", args: Record<string, unknown>, block: number, hash: string, ts: number) => {
    const ev = abi.find((x) => x.name === eventName)!, topics = encodeEventTopics({ abi: [ev], eventName, args } as never) as string[], rest = ev.inputs.filter((i) => !("indexed" in i && i.indexed));
    out.push({ topics: [...topics, null] as never, data: encodeAbiParameters(rest as never, rest.map((i) => args[i.name!]) as never), blockNumber: hex(block), timeStamp: hex(ts), transactionHash: hash, logIndex: hex(out.length) });
  };
  for (let c = 0; c < 12; c++) {
    const token = hx(r, 40), creator = W[c % 3], t0 = NOW - (40 - c * 3) * DAY, b0 = 1000 + c * 400;
    const trade = (who: string, amt: number, k: number, hash = hx(r, 64), isBuy = true) => { add("Trade", { token, trader: who, isBuy, lcaiAmount: BigInt(wei(amt)), tokenAmount: 1n, vLcai: z[0], vTok: z[1], tokensSold: z[2] }, b0 + k, hash, t0 + k * 600); return hash; };
    const born = wallets.get(creator)!.txs.lcai.filter((t) => t.to === FORGE)[c]?.hash ?? hx(r, 64);
    add("TokenCreated", { token, creator, name: `Coin ${c}`, symbol: `COIN${c}`, metadataURI: "", vLcai0: 1n, feeWallet: creator }, b0, born, t0);
    trade(creator, 500, 0, born);
    for (let k = 1; k < 8; k++) trade(W[(c + k) % W.length], 4000 + k * 500, k);
    if (c % 3 === 0) { const h = trade(W[(c / 3) % W.length], 30_000, 20); add("Graduation", { token, pair: hx(r, 40), lcaiToPool: 1n, tokensToPool: 1n, liquidityBurned: 1n }, b0 + 20, h, t0 + 12_000); }
  }
  return out;
})();
const LINES = ["It keeps climbing long after the crowd has turned back for the valley.", "Some wallets chase the light, but this one learned to carry its own.", "Patience did the heavy lifting here, and it barely broke a sweat.",
  "It crossed between worlds so often that both sides started saving it a seat.", "The market shouted, the wallet shrugged, and the lanterns stayed lit.", "Somewhere past midnight, it made another quiet promise to the chain."];
let jobs = 48210;
const padTopic = (a: string) => "0x" + a.slice(2).padStart(64, "0");
const ZERO = "0x0000000000000000000000000000000000000000", TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const mkLog = (from: string, to: string, value: string, block: number, hash: string, index: number) =>
  ({ address: LCAI_TOKEN, topics: [TRANSFER, padTopic(from), padTopic(to)], data: hex(value), blockNumber: hex(block), transactionHash: hash, logIndex: hex(index) });

export function startFakeChain(port: number, opts: { aiDelay?: number; failAi?: boolean } = {}) {
  const server = createServer(async (req, res) => {
    let raw = ""; for await (const c of req) raw += c;
    const u = new URL(req.url!, "http://x"), send = (o: unknown, code = 200) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(o)); };
    const [, chain] = u.pathname.split("/") as [string, "eth" | "lcai"], q = u.searchParams;
    if (u.pathname.endsWith("/rpc")) {
      const { method, params, id } = JSON.parse(raw), ok = (result: string) => send({ jsonrpc: "2.0", id, result });
      const known = lists[chain].find((h) => h.a === String(method === "eth_call" ? "0x" + params[0].data.slice(34) : params[0]).toLowerCase()), w = wallets.get(String(params[0]).toLowerCase());
      if (chain === "eth" && method === "eth_blockNumber") return ok(hex(45_000));
      if (chain === "eth" && method === "eth_getBlockByNumber") return send({ jsonrpc: "2.0", id, result: { timestamp: hex(NOW - (45_000 - parseInt(params[0], 16)) * 12) } });
      if (chain === "eth" && method === "eth_getLogs") {
        const lo = parseInt(params[0].fromBlock, 16), hi = parseInt(params[0].toBlock, 16), no = (message: string) => send({ jsonrpc: "2.0", id, error: { message } });
        if (hi - lo >= 10_000) return no("range exceeds limit of 10000");
        const logs = lists.eth.map((h, i) => mkLog(ZERO, h.a, wei(h.v), 1000 + i * 3, hex(i + 1), 0)).filter((l) => +l.blockNumber >= lo && +l.blockNumber <= hi);
        // A small week of market activity whose amounts cancel out, so balances stay as listed.
        const loop = crowd.slice(100, 124).flatMap((h, i) => { const o = crowd[200 + i].address, v = wei(300_000 + i * 90_000), b = 20_000 + i * 1000, t = (k: number) => hex((i + 1) * 100 + k).padEnd(66, "e"); return [mkLog(UNISWAP_POOL, h.address, v, b, t(1), 0), mkLog(h.address, BRIDGE_ETH, v, b + 50, t(2), 0), mkLog(BRIDGE_ETH, o, v, b + 100, t(3), 0), mkLog(o, UNISWAP_POOL, v, b + 150, t(4), 0)]; }).filter((l) => +l.blockNumber >= lo && +l.blockNumber <= hi);
        if (params[0].address === UNISWAP_POOL) return send({ jsonrpc: "2.0", id, result: loop.filter((l) => /(1|4)$/.test(BigInt(l.transactionHash.replace(/e+$/, "")).toString())) });
        logs.push(...loop);
        // Some nodes also refuse big answers, so the app has to split the range.
        return logs.length > 1500 ? no("query returned too many results") : send({ jsonrpc: "2.0", id, result: logs });
      }
      if (chain === "lcai" && method === "eth_call") return ok(hex(params[0].to === FORGE ? 12 : 0));
      if (method === "eth_call") return ok(hex(wei(known?.v ?? 0)));
      if (method === "eth_getBalance") return ok(hex(wei(chain === "eth" ? w?.eth ?? 0 : known?.v ?? 0)));
      if (method === "eth_getTransactionCount") return ok(hex(w ? w.txs[chain].filter((t) => t.from === w.address).length : 0));
      if (method === "eth_getCode") return ok(known?.k || [BRIDGE_LCAI, JOB_REGISTRY, "0x42545ed06681ef9406cd6946e2fd6b615505aef2", "0x786ede8c42ca54e54c9dceca9b30052cf4743389"].includes(String(params[0]).toLowerCase()) ? "0x6080" : "0x");
      return ok("0x58fbc2");
    }
    if (u.pathname === `/${chain}/api` && q.get("module") === "logs") {
      const lo = Number(q.get("fromBlock")), hi = Number(q.get("toBlock")), rows = q.get("address") === FORGE ? forgeLogs.filter((l) => +l.blockNumber >= lo && +l.blockNumber <= hi) : [];
      return send(rows.length ? { status: "1", message: "OK", result: rows.slice(0, 1000) } : { status: "0", message: "No logs found", result: [] });
    }
    if (u.pathname === `/${chain}/api`) {
      const w = wallets.get(q.get("address")!.toLowerCase()), a = q.get("action"), size = Number(q.get("offset")), p = Number(q.get("page"));
      const rows = (!w ? [] : a === "txlist" ? w.txs[chain] : a === "tokentx" ? w.tok : chain === "lcai" ? w.internal : []).slice().sort((x, y) => +y.timeStamp - +x.timeStamp).slice((p - 1) * size, p * size);
      return send(rows.length ? { status: "1", message: "OK", result: rows } : { status: "0", message: "No transactions found", result: [] });
    }
    if (u.pathname.startsWith(`/${chain}/api/v2/`)) {
      // Like the real explorer: some cursors carry an empty field, and a request without that field starts over.
      const at = q.has("transactions_count") ? Number(q.get("items_count") ?? 0) : 0, l = lists[chain].slice(at, at + 50);
      const next = at + 50 < lists[chain].length ? { items_count: at + 50, transactions_count: at % 150 === 100 ? null : 3 } : null;
      return send({ items: l.map((h) => (chain === "eth" ? { address: { hash: h.a, is_contract: h.k }, value: wei(h.v) } : { hash: h.a, is_contract: h.k, coin_balance: wei(h.v) })), next_page_params: next });
    }
    if (u.pathname === "/price") return send({ ethereum: { usd: 2412.5 }, "lightchain-ai": { usd: 0.000793 } });
    if (u.pathname === "/v1/models") return send({ object: "list", data: [{ id: "demo-model" }] });
    if (u.pathname === "/v1/chat/completions") {
      await new Promise((r) => setTimeout(r, opts.aiDelay ?? 400));
      if (opts.failAi) return send({ error: { message: "No worker took the job", code: "no_worker_available" } }, 503);
      const text = JSON.parse(raw).messages.at(-1).content as string, id = ++jobs, data = text.match(/has signed ([\d,]+) transaction/);
      const content = data ? `This is demo text. The wallet has sent ${data[1]} transactions so far, and it was active this week.` : LINES[id % LINES.length];
      return send({ choices: [{ message: { role: "assistant", content } }], lightchain: { job_id: `demo-${id}`, session_id: "1", tx_hash: hx(rng(id), 64), worker: hx(rng(id + 1), 40) } });
    }
    send({ error: "not found" }, 404);
  });
  return new Promise<typeof server>((ok) => server.listen(port, "127.0.0.1", () => ok(server)));
}
export const fakeEnv = (port: number) => ({
  ETH_RPC_URL: `http://127.0.0.1:${port}/eth/rpc`, ETH_LOGS_RPC_URL: `http://127.0.0.1:${port}/eth/rpc`, ETH_START_BLOCK: "0", ETH_EXPLORER_API: `http://127.0.0.1:${port}/eth`, LCAI_RPC_URL: `http://127.0.0.1:${port}/lcai/rpc`, LCAI_EXPLORER_API: `http://127.0.0.1:${port}/lcai`,
  PRICE_URL: `http://127.0.0.1:${port}/price`, LIGHTCHAIN_API_URL: `http://127.0.0.1:${port}/v1`, LIGHTCHAIN_API_KEY: "demo", LIGHTCHAIN_MODEL: "", DEMO: "1",
});
