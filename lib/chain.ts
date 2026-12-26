import { config } from "./config";
import { LCAI_TOKEN } from "./contracts";
import { getJson, HttpError } from "./net";
import type { Chain } from "./types";

export const units = (wei: string | bigint | null | undefined): number => {
  if (wei === null || wei === undefined || wei === "") return 0;
  const v = BigInt(wei);
  return Number(v / 1_000_000_000n) / 1e9;
};

let rpcId = 0;
export const rpc = <T = string>(chain: Chain, method: string, params: unknown[]): Promise<T> =>
  rpcAt<T>(chain === "eth" ? config.ethRpc : config.lcaiRpc, method, params);

export async function rpcAt<T>(urls: string[], method: string, params: unknown[]): Promise<T> {
  let last: unknown;
  for (const url of urls) {
    try {
      const r = await getJson<{ result?: T; error?: { message: string } }>(url, {
        body: { jsonrpc: "2.0", id: ++rpcId, method, params }, tries: 3,
      });
      if (r.error || r.result === undefined) throw new Error(r.error?.message || "empty RPC answer");
      return r.result;
    } catch (e) { last = e; }
  }
  throw last;
}

export interface Live { ethNative: number; lcaiOnEth: number; lcaiNative: number; nonceEth: number; nonceLcai: number; isContract: boolean }

/** Accounts that delegate with EIP-7702 carry code but are still ordinary wallets. */
export const isContractCode = (code: string) => code.length > 2 && !code.toLowerCase().startsWith("0xef0100");

export async function readLive(address: string): Promise<Live> {
  const at = [address, "latest"];
  const [e, l, t, ne, nl, ce, cl] = await Promise.all([
    rpc("eth", "eth_getBalance", at),
    rpc("lcai", "eth_getBalance", at),
    rpc("eth", "eth_call", [{ to: LCAI_TOKEN, data: "0x70a08231" + address.slice(2).padStart(64, "0") }, "latest"]),
    rpc("eth", "eth_getTransactionCount", at),
    rpc("lcai", "eth_getTransactionCount", at),
    rpc("eth", "eth_getCode", at),
    rpc("lcai", "eth_getCode", at),
  ]);
  return {
    ethNative: units(e), lcaiNative: units(l), lcaiOnEth: units(t === "0x" ? "0x0" : t),
    nonceEth: Number(ne), nonceLcai: Number(nl), isContract: isContractCode(ce) || isContractCode(cl),
  };
}

const base = (c: Chain) => (c === "eth" ? config.ethExplorerApi : config.lcaiExplorerApi).replace(/\/$/, "");

export interface RawTx {
  hash?: string; transactionHash?: string; timeStamp: string; from: string; to: string; value: string;
  input?: string; isError?: string; contractAddress?: string; callType?: string;
}

/** Etherscan-style account lists, newest first. */
export async function readList(
  chain: Chain, action: "txlist" | "tokentx" | "txlistinternal", address: string, extra: Record<string, string> = {}, limit = config.historyLimit, low = false,
): Promise<{ rows: RawTx[]; full: boolean }> {
  const PAGE = 1000;
  const rows: RawTx[] = [];
  for (let page = 1; rows.length < limit; page++) {
    const q = new URLSearchParams({ module: "account", action, address, sort: "desc", page: String(page), offset: String(PAGE), ...extra });
    if (chain === "eth" && config.ethExplorerKey) q.set("apikey", config.ethExplorerKey);
    let r!: { status: string; message: string; result: RawTx[] | string | null };
    for (let i = 0; i < 4; i++) {
      r = await getJson(`${base(chain)}/api?${q}`, { timeout: 40_000, low });
      // Etherscan-style APIs report "too fast" as a normal answer, not as a 429.
      if (typeof r.result !== "string" || !/rate limit/i.test(r.result)) break;
      await new Promise((ok) => setTimeout(ok, 1500 * (i + 1)));
    }
    if (!Array.isArray(r.result)) {
      if (/no .*found/i.test(r.message || "")) return { rows, full: true };
      throw new Error(`${chain} ${action}: ${typeof r.result === "string" && r.result ? r.result : r.message || "unexpected answer"}`);
    }
    rows.push(...r.result);
    if (r.result.length < PAGE) return { rows, full: true };
  }
  return { rows, full: false };
}

export interface HolderRow { address: string; amount: number; contract: boolean }
interface Addr { hash: string; is_contract?: boolean | null; proxy_type?: string | null }
interface Page<T> { items: T[]; next_page_params: Record<string, string | number | null> | null }

/** Walks every holder, largest first, until the balances turn to dust. */
export async function* holderPages(chain: Chain): AsyncGenerator<HolderRow[]> {
  if (chain === "eth") {
    const { ethHolders } = await import("./ethlogs");
    yield* ethHolders();
    return;
  }
  let next: Page<unknown>["next_page_params"] = {};
  const seen = new Set<string>();
  while (next) {
    const q = new URLSearchParams();
    // Empty fields must be sent as the word null. Leave one out and the explorer quietly starts again from page one.
    for (const [k, v] of Object.entries(next)) q.set(k, String(v));
    if (seen.has(q.toString())) throw new Error("The Lightchain holder list repeated itself, so the count was stopped");
    seen.add(q.toString());
    const url = `${base(chain)}/api/v2/addresses${q.size ? `?${q}` : ""}`;
    const page: Page<Addr & { coin_balance: string }> = await getJson(url, { low: true, timeout: 40_000, tries: 6 });
    const wallet = (x: Addr) => !!x.is_contract && x.proxy_type !== "eip7702";
    yield page.items.map((i) => ({ address: i.hash.toLowerCase(), amount: units(i.coin_balance), contract: wallet(i) }));
    next = page.next_page_params;
  }
}

const gp = globalThis as unknown as { __lrprice?: { eth: number; lcai: number; at: number }; __lrpriceTry?: number };
export async function getPrice() {
  const now = Date.now();
  if ((!gp.__lrprice || now - gp.__lrprice.at > 120_000) && now - (gp.__lrpriceTry ?? 0) > 30_000) {
    gp.__lrpriceTry = now;
    try {
      const r = await getJson<Record<string, { usd?: number }>>(config.priceUrl, { tries: 2, timeout: 8000 });
      const eth = r.ethereum?.usd, lcai = r["lightchain-ai"]?.usd;
      if (eth && lcai) gp.__lrprice = { eth, lcai, at: now };
    } catch { /* keep the last good price */ }
  }
  return gp.__lrprice ?? null;
}
export { HttpError };
