import { config } from "./config";
import { db } from "./db";

export interface Idea { id: number; at: number; name: string; rule: string; rarity: string }
export const IDEA_RARITY = ["Common", "Rare", "Epic", "Legendary", "Not sure"];
/** Stored in the rarity column to mark a request for a whole set. */
export const SET = "Card set";
const DAY = 86_400_000, PER_DAY = 200;
const tidy = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\p{Cc}\p{Cf}]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Checks and saves one card idea from the site. Returns what is wrong with it, or null when it is saved. */
export function saveIdea(b: { name?: unknown; rule?: unknown; rarity?: unknown; set?: unknown }): string | null {
  if (b.set && typeof b.set === "object") return saveSet(b.set as Record<string, unknown>);
  const name = tidy(b.name, 40), rule = tidy(b.rule, 300), rarity = IDEA_RARITY.includes(String(b.rarity)) ? String(b.rarity) : "Not sure";
  if (name.length < 2) return "Give the card a name";
  if (rule.length < 8) return "Say how a wallet earns it";
  return keep(name, rule, rarity);
}

/** A request for a whole set: what it's about, and up to eight cards with how each one is earned. */
function saveSet(s: Record<string, unknown>): string | null {
  const name = tidy(s.name, 40), about = tidy(s.about, 300);
  if (name.length < 2) return "Give the set a name";
  if (about.length < 8) return "Say what the set is about";
  const cards = (Array.isArray(s.cards) ? s.cards : []).slice(0, 8).map((c) => ({ name: tidy(c?.name, 40), rule: tidy(c?.rule, 140) })).filter((c) => c.name || c.rule);
  if (!cards.length) return "Add at least one card idea";
  if (cards.some((c) => c.name.length < 2 || c.rule.length < 4)) return "Every card needs a name and a way to earn it";
  return keep(name, [about, ...cards.map((c) => `- ${c.name}: ${c.rule}`)].join("\n"), SET);
}

function keep(name: string, rule: string, rarity: string): string | null {
  if (db().prepare("SELECT 1 FROM ideas WHERE lower(name)=lower(?) AND lower(rule)=lower(?)").get(name, rule)) return null;
  const today = (db().prepare("SELECT COUNT(*) n FROM ideas WHERE at>?").get(Date.now() - DAY) as { n: number }).n;
  if (today >= PER_DAY) return "The idea box is full for today. Try again tomorrow.";
  db().prepare("INSERT INTO ideas (at, name, rule, rarity) VALUES (?,?,?,?)").run(Date.now(), name, rule, rarity);
  void tell({ name, rule, rarity });
  return null;
}

/** The saved copy is what counts, so a failed Discord post is only logged. */
async function tell(i: Omit<Idea, "id" | "at">) {
  if (!config.week.ideas) return;
  const text = (i.rarity === SET ? `${i.name}\n${i.rule}` : `${i.name} (${i.rarity})\n${i.rule}`).replaceAll("`", "'");
  await fetch(config.week.ideas, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ content: `${i.rarity === SET ? "**NEW CARD SET REQUEST**" : "New card idea"}\n\`\`\`\n${text}\n\`\`\``, allowed_mentions: { parse: [] } }), signal: AbortSignal.timeout(20_000) })
    .then((r) => { if (!r.ok) console.error(`Card idea saved, but Discord answered ${r.status}`); }).catch(() => console.error("Card idea saved, but Discord did not answer"));
}

export const ideas = () => db().prepare("SELECT * FROM ideas ORDER BY at DESC").all() as Idea[];
