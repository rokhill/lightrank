import { config } from "./config";
import { getJson } from "./net";

export interface ExplorerLog { topics: (string | null)[]; data: string; blockNumber: string; timeStamp: string; transactionHash: string; logIndex: string }

const FULL = 1000;
/** The explorer returns at most 1,000 logs. A full answer may be cut short, so read it again in two halves. */
export async function readLogs(address: string, from: number, to: number): Promise<ExplorerLog[]> {
  const q = new URLSearchParams({ module: "logs", action: "getLogs", address, fromBlock: String(from), toBlock: String(to) });
  const r = await getJson<{ message?: string; result: ExplorerLog[] | string | null }>(`${config.lcaiExplorerApi.replace(/\/$/, "")}/api?${q}`, { timeout: 60_000 });
  if (!Array.isArray(r.result)) {
    if (/no .*found/i.test(r.message ?? "")) return [];
    throw new Error(`Lightscan logs: ${r.message || "unexpected answer"}`);
  }
  if (r.result.length < FULL || from >= to) return r.result;
  const mid = Math.floor((from + to) / 2);
  return [...await readLogs(address, from, mid), ...await readLogs(address, mid + 1, to)];
}
