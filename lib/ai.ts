import { config } from "./config";
import { CARD_BY_ID } from "./cards";
import { db } from "./db";
import type { AiProof } from "./types";

export class AiError extends Error { constructor(message: string, public status = 502) { super(message); } }

interface Completion { choices?: { message?: { content?: string } }[]; lightchain?: LcJob; error?: { message?: string; code?: string } }
interface LcJob { job_id: string | number; session_id?: string | number; tx_hash?: string; worker?: string }

const headers = () => ({ "content-type": "application/json", authorization: `Bearer ${config.ai.key}` });
const g = globalThis as unknown as { __lrmodel?: { id: string; at: number }; __lrq?: { items: { address: string; card: string }[]; active: number } };

export async function pickModel(): Promise<string> {
  if (config.ai.model) return config.ai.model;
  if (g.__lrmodel && Date.now() - g.__lrmodel.at < 600_000) return g.__lrmodel.id;
  const r = await fetch(`${config.ai.baseUrl}/models`, { headers: headers(), signal: AbortSignal.timeout(20_000), cache: "no-store" });
  if (!r.ok) throw new AiError(`Lightchain's model list answered ${r.status}`);
  const ids = ((await r.json()) as { data?: { id: string }[] }).data?.map((m) => m.id) ?? [];
  if (!ids.length) throw new AiError("No Lightchain worker is serving a model right now", 503);
  const id = ["gpt-oss", "gemma4", "qwen3", "llama3"].map((p) => ids.find((i) => i.startsWith(p))).find(Boolean) ?? ids[0];
  g.__lrmodel = { id, at: Date.now() };
  return id;
}

export const aiUsedToday = () => (db().prepare("SELECT COUNT(*) c FROM ai_calls WHERE at>?").get(Date.now() - 86_400_000) as { c: number }).c;

/** Runs one job on Lightchain. Every call, good or bad, is written to the job log. */
export async function runJob(kind: "card" | "brief" | "ask" | "supply" | "explain" | "versus" | "week", address: string, system: string, user: string): Promise<{ text: string; proof: AiProof }> {
  if (!config.ai.key) throw new AiError("No Lightchain API key is set on this server", 503);
  if (aiUsedToday() >= config.ai.dailyLimit) throw new AiError("Today's AI budget is used up. It frees up over the next 24 hours.", 429);
  const model = await pickModel();
  const row = db().prepare("INSERT INTO ai_calls(kind,address,model,at,ok,note) VALUES (?,?,?,?,0,'running')").run(kind, address, model, Date.now()).lastInsertRowid;
  const fail = (m: string, status?: number): never => { db().prepare("UPDATE ai_calls SET note=? WHERE id=?").run(m.slice(0, 200), row); throw new AiError(m, status); };
  let res: Response, body: Completion;
  try {
    res = await fetch(`${config.ai.baseUrl}/chat/completions`, {
      method: "POST", headers: headers(), signal: AbortSignal.timeout(310_000), cache: "no-store",
      body: JSON.stringify({ model, messages: [{ role: "system", content: system }, { role: "user", content: user }] }),
    });
    body = (await res.json()) as Completion;
  } catch { return fail("Lightchain did not answer in time", 504); }
  if (!res.ok) return fail(res.status === 402 ? "The Lightchain key is out of credit" : body.error?.message || `Lightchain answered ${res.status}`, res.status === 429 ? 429 : 502);
  let job = body.lightchain;
  if (!job) { try { job = JSON.parse(res.headers.get("x-lightchain") || "null") ?? undefined; } catch { /* no header */ } }
  const text = clean(body.choices?.[0]?.message?.content ?? "");
  if (job) db().prepare("UPDATE ai_calls SET job_id=?, tx_hash=?, worker=? WHERE id=?").run(String(job.job_id), job.tx_hash ?? null, job.worker ?? null, row);
  if (!job) return fail("The answer came back without a job ID");
  if (!text) return fail("The model returned an empty answer");
  db().prepare("UPDATE ai_calls SET ok=1, note=NULL WHERE id=?").run(row);
  return { text, proof: { model, jobId: String(job.job_id), txHash: job.tx_hash ?? null, worker: job.worker ?? null, at: Date.now() } };
}

export const clean = (s: string) => s.replace(/<think>[\s\S]*?(<\/think>|$)/gi, "").replace(/[*_`#]+/g, "").replace(/\r/g, "").trim();

/** Card lines may not contain figures: every number on a card is printed from chain data. */
export function cardLine(raw: string): string | null {
  const t = clean(raw).replace(/\s+/g, " ").replace(/^["'“”‘’]+|["'“”‘’]+$/g, "").trim();
  if (t.length < 12 || t.length > 130 || /\d|https?:|0x/i.test(t)) return null;
  return t;
}

/** Numbers in an answer that do not appear in the data the model was given. */
export function strayNumbers(text: string, source: string): string[] {
  const norm = (s: string) => String(Number(s.replace(/,/g, "")));
  const known = new Set((source.match(/\d[\d,]*(\.\d+)?/g) ?? []).map(norm));
  return [...new Set((text.match(/\d[\d,]*(\.\d+)?/g) ?? []).map((s) => s.replace(/,$/, "")))].filter((s) => !known.has(norm(s)));
}

async function writeCard(address: string, cardId: string) {
  const def = CARD_BY_ID.get(cardId);
  const w = db().prepare("SELECT facts FROM wallets WHERE address=?").get(address) as { facts: string | null } | undefined;
  if (!def || !w?.facts) return;
  const now = Date.now();
  // Claim it, so two visitors opening the same card pay for one job. A claim older than 12 minutes is treated as dead.
  const claimed = db().prepare("UPDATE cards SET status='writing', status_at=? WHERE address=? AND card=? AND flavor IS NULL AND (status<>'writing' OR status_at<?)")
    .run(now, address, cardId, now - 720_000).changes;
  if (!claimed) return;
  const system = `You write the flavor line on a collectible trading card about a crypto wallet. Voice: ${def.voice}. ` +
    "Write exactly one sentence, 8 to 18 words, about this wallet. Do not use digits, amounts, links, hashtags, emoji or quotation marks. " +
    "Do not give financial advice or predict prices. Do not guess who owns the wallet. Reply with the sentence only.";
  const user = `Card: ${def.title} (${def.rarity}). Earned for: ${def.unlock}.\nWhat this wallet is like: ${describe(JSON.parse(w.facts))}`;
  try {
    for (let i = 0; i < 2; i++) {
      const r = await runJob("card", address, system, user);
      const line = cardLine(r.text);
      if (line) {
        db().prepare("UPDATE cards SET flavor=?, proof=?, status='done', status_at=? WHERE address=? AND card=?").run(line, JSON.stringify(r.proof), Date.now(), address, cardId);
        return;
      }
    }
    throw new AiError("The model kept breaking the card rules");
  } catch (e) {
    db().prepare("UPDATE cards SET status='failed', status_at=? WHERE address=? AND card=?").run(Date.now(), address, cardId);
    console.warn(`[cards] ${cardId} for ${address}: ${e instanceof Error ? e.message : e}`);
  }
}

/** Facts in words, so the model has something real to riff on without any figures to misquote. */
function describe(f: PublicFacts): string {
  const much = (x: number) => (x === 0 ? "never" : x < 5 ? "a few times" : x < 50 ? "often" : "constantly");
  const c = f.counts;
  return [
    `it is ${f.ageDays < 60 ? "new" : f.ageDays < 365 ? "months old" : "more than a year old"}`,
    `it is active on ${f.activeOn}`, `it swaps ${much(c.swaps)}`, `it bridges ${much(c.bridges)}`,
    `it uses launchpads ${much(c.launchpad)}`, `it runs AI jobs ${much(c.aiJobs)}`, `it provides liquidity ${much(c.liquidity)}`,
    f.tier ? `it is in the ${f.tier} tier of LCAI holders` : "it is not ranked among LCAI holders",
    f.nightShare > 0.3 ? "it is mostly awake at night" : "", f.quietDays > 30 ? "it has gone quiet lately" : "it was active recently",
  ].filter(Boolean).join("; ") + ".";
}

export interface PublicFacts {
  ageDays: number; activeOn: string; tier: string | null; nightShare: number; quietDays: number;
  counts: { swaps: number; bridges: number; launchpad: number; aiJobs: number; liquidity: number; sends: number; receives: number; deploys: number };
}

const q = (g.__lrq ??= { items: [], active: 0 });
/** Two at a time: the API refuses a fifth call in flight, and visitors asking questions need room too. */
export function queueCard(address: string, card: string) {
  if (!config.ai.key || q.items.some((i) => i.address === address && i.card === card)) return;
  q.items.push({ address, card });
  drain();
}
function drain() {
  while (q.active < 2 && q.items.length) {
    const i = q.items.shift()!;
    q.active++;
    writeCard(i.address, i.card).finally(() => { q.active--; drain(); });
  }
}
