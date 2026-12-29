import { config } from "./config";
import { CARD_BY_ID } from "./cards";
import { db } from "./db";
import { POWERS } from "./powers";
import type { AiProof } from "./types";

export class AiError extends Error { constructor(message: string, public status = 502) { super(message); } }

interface Completion { choices?: { message?: { content?: string } }[]; lightchain?: LcJob; error?: { message?: string; code?: string } }
interface LcJob { job_id: string | number; session_id?: string | number; tx_hash?: string; worker?: string }

const headers = () => ({ "content-type": "application/json", authorization: `Bearer ${config.ai.key}` });
const g = globalThis as unknown as { __lrmodel?: { id: string; at: number }; __lrq?: { items: string[]; active: number } };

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

export const clean = (s: string) => s.replace(/<think>[\s\S]*?(<\/think>|$)/gi, "").replace(/[*_`#]+/g, "").replace(/\r/g, "").replace(/\blcai\b/gi, "LCAI").trim();

/** Words that would drag a card line out of its own world. */
const OFF_WORLD = /\b(wallets?|crypto\w*|tokens?|coins?|block ?chains?|lcai|ethereum|lightchain|transactions?|holders?|traders?|trading|defi|nfts?|decks?|players?)\b/i;
/** Card lines may not contain figures: every number on a card is printed from chain data. */
export function cardLine(raw: string): string | null {
  const t = clean(raw).replace(/\s+/g, " ").replace(/^["'“”‘’]+|["'“”‘’]+$/g, "").trim();
  if (t.length < 12 || t.length > 130 || /\d|https?:|0x/i.test(t) || OFF_WORLD.test(t)) return null;
  return t;
}

/** Numbers in an answer that do not appear in the data the model was given. */
export function strayNumbers(text: string, source: string): string[] {
  const norm = (s: string) => String(Number(s.replace(/,/g, "")));
  const known = new Set((source.match(/\d[\d,]*(\.\d+)?/g) ?? []).map(norm));
  return [...new Set((text.match(/\d[\d,]*(\.\d+)?/g) ?? []).map((s) => s.replace(/,$/, "")))].filter((s) => !known.has(norm(s)));
}

/** Most cards are serious. One in six is dry and funny. The first entry is the mood, the rest show how it sounds. */
const MOODS = [
  ["grim and heavy", "The mountain does not hate you. It simply will not move.", "What it buries stays buried."],
  ["quiet and eerie", "Its lantern is always lit. No one has seen who lights it.", "The birds stopped singing an hour ago."],
  ["grand, like a legend told by a fire", "Kings were crowned in its shadow, and it outlived them all.", "Before the first wall was raised, it was already standing guard."],
  ["dry and a little funny", "It has never lost an argument. It has also never spoken.", "The ferryman accepts payment, apologies and snacks."],
  ["fierce and proud", "It was offered peace once. It kept the messenger's boots.", "Wounds are only maps of where it refused to fall."],
  ["calm and wise", "The river never pushes. It only waits for the stone to tire.", "Plant the seed. Let the storm wonder what you are smiling about."],
];
const TIRED = /\b(hear ye|behold|unleash\w*|surge\w*|foes?|champions?|bestow\w*|triumphant|whispers? of|legends? say|might\b)|!/i;

/** Writes the line for one card. It is about the card itself, so every wallet that owns the card shares it and it is paid for once. */
async function writeCard(cardId: string) {
  const def = CARD_BY_ID.get(cardId), power = POWERS[cardId];
  if (!def || !power) return;
  const now = Date.now(), d = db();
  d.prepare("INSERT OR IGNORE INTO card_text(card) VALUES (?)").run(cardId);
  // Claim it, so two visitors opening the same card pay for one job. A claim older than 12 minutes is treated as dead.
  if (!d.prepare("UPDATE card_text SET status='writing', status_at=? WHERE card=? AND line IS NULL AND (status<>'writing' OR status_at<?)").run(now, cardId, now - 720_000).changes) return;
  const mood = MOODS[def.no % MOODS.length];
  const system = "You write the italic flavor line at the bottom of a fantasy trading card. Good flavor text is short, concrete and quotable. " +
    "It shows one image or one truth about the character, creature or place on the card, in a way that fits its power. It does not describe the power.\n" +
    `Mood for this card: ${mood[0]}. Lines from other cards in this mood, for tone only, never copy them:\n${mood.slice(1).map((l) => `- ${l}`).join("\n")}\n` +
    "Rules: one or two short sentences, 5 to 16 words in total. Plain, strong words. No old-timey speech, no exclamation marks, no lists. " +
    "Stay inside the fantasy world: never mention wallets, crypto, tokens, coins, blockchains, trading, transactions, holders, players, cards, decks or the game. " +
    "No digits, links, hashtags, emoji or quotation marks. Reply with the line only.";
  const user = `Card: ${def.title}\nGroup it belongs to: ${def.family}\nRarity: ${def.rarity}\nIts power in battle: ${power.power}`;
  try {
    for (let i = 0; i < 3; i++) {
      const r = await runJob("card", "", system, user), line = cardLine(r.text);
      // A tired phrase gets another try, but a tired line beats no line.
      if (line && (i === 2 || !TIRED.test(line))) { d.prepare("UPDATE card_text SET line=?, proof=?, status='done', status_at=? WHERE card=?").run(line, JSON.stringify(r.proof), Date.now(), cardId); return; }
    }
    throw new AiError("The model kept breaking the card rules");
  } catch (e) {
    d.prepare("UPDATE card_text SET status='failed', status_at=? WHERE card=?").run(Date.now(), cardId);
    console.warn(`[cards] ${cardId}: ${e instanceof Error ? e.message : e}`);
  }
}

export interface PublicFacts {
  ageDays: number; activeOn: string; tier: string | null; nightShare: number; quietDays: number;
  counts: { swaps: number; bridges: number; launchpad: number; aiJobs: number; liquidity: number; sends: number; receives: number; deploys: number };
}

const q = (g.__lrq ??= { items: [], active: 0 });
/** Two at a time: the API refuses a fifth call in flight, and visitors asking questions need room too. */
export function queueCard(card: string) {
  if (!config.ai.key || q.items.includes(card)) return;
  if ((db().prepare("SELECT line FROM card_text WHERE card=?").get(card) as { line: string | null } | undefined)?.line) return;
  q.items.push(card);
  drain();
}
function drain() {
  while (q.active < 2 && q.items.length) {
    const card = q.items.shift()!;
    q.active++;
    writeCard(card).finally(() => { q.active--; drain(); });
  }
}
