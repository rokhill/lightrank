/** Polite HTTP: a few requests at a time per host, spaced out, with retries when a host says slow down. */
type Job = () => Promise<void>;
interface Lane { active: number; last: number; high: Job[]; low: Job[]; timer: ReturnType<typeof setTimeout> | null; limit: typeof EXPLORER }
const g = globalThis as unknown as { __lrlanes?: Map<string, Lane> };
const lanes = (g.__lrlanes ??= new Map());
/** Explorers cap how often you may ask. RPC nodes take far more, and every wallet needs seven quick reads. */
const EXPLORER = { active: 4, gap: 220 }, RPC = { active: 12, gap: 15 };
/** Routescan's free tier allows two requests a second. */
const SLOW = { active: 2, gap: 550 };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function pump(host: string) {
  const lane = lanes.get(host)!;
  if (lane.timer || lane.active >= lane.limit.active || !(lane.high.length || lane.low.length)) return;
  const wait = Math.max(0, lane.last + lane.limit.gap - Date.now());
  lane.timer = setTimeout(() => {
    lane.timer = null;
    const job = lane.high.shift() ?? lane.low.shift();
    if (job) {
      lane.active++;
      lane.last = Date.now();
      job().finally(() => { lane.active--; pump(host); });
    }
    pump(host);
  }, wait);
}

function queued<T>(host: string, low: boolean, limit: typeof EXPLORER, fn: () => Promise<T>): Promise<T> {
  if (!lanes.has(host)) lanes.set(host, { active: 0, last: 0, high: [], low: [], timer: null, limit });
  return new Promise<T>((resolve, reject) => {
    const lane = lanes.get(host)!;
    (low ? lane.low : lane.high).push(() => fn().then(resolve, reject));
    pump(host);
  });
}

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function getJson<T>(url: string, opts: { body?: unknown; low?: boolean; timeout?: number; tries?: number } = {}): Promise<T> {
  const host = new URL(url).host;
  const tries = opts.tries ?? 4;
  for (let i = 0; ; i++) {
    try {
      return await queued(opts.body ? `rpc ${host}` : host, !!opts.low, opts.body ? RPC : host.endsWith("routescan.io") ? SLOW : EXPLORER, async () => {
        const res = await fetch(url, {
          method: opts.body ? "POST" : "GET",
          headers: { accept: "application/json", ...(opts.body ? { "content-type": "application/json" } : {}) },
          body: opts.body ? JSON.stringify(opts.body) : undefined,
          signal: AbortSignal.timeout(opts.timeout ?? 20_000),
          cache: "no-store",
        });
        if (!res.ok) throw new HttpError(res.status, `${host} answered ${res.status} ${(await res.text().catch(() => "")).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").slice(0, 160)}`.trim());
        return (await res.json()) as T;
      });
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 0;
      const retry = status === 0 || status === 429 || status >= 500;
      if (!retry || i + 1 >= tries) throw e;
      await sleep(status === 429 ? 2000 * (i + 1) : 500 * 2 ** i);
    }
  }
}
