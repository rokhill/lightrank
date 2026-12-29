import { NextResponse } from "next/server";
import { AiError } from "./ai";
import { parseAddress } from "./sync";

export const ok = (data: unknown) => NextResponse.json(data, { headers: { "cache-control": "no-store" } });
export const bad = (message: string, status = 400) => NextResponse.json({ error: message }, { status });
export function failed(e: unknown) {
  if (e instanceof AiError) return bad(e.message, e.status);
  console.error(e);
  return bad("The chain data source did not answer. Try again in a minute.", 502);
}
export const addressList = (req: Request, max = 40) =>
  [...new Set((new URL(req.url).searchParams.get("addresses") ?? "").split(",").map(parseAddress).filter((a): a is string => !!a))].slice(0, max);

/** Who is visiting. With a front door set up (front/worker.js), only its note is believed, because anyone can type a header. */
export function visitor(req: Request): string {
  const key = process.env.FRONT_KEY || "", last = req.headers.get("x-forwarded-for")?.split(",").pop()?.trim();
  if (key) return (req.headers.get("x-visitor-key") === key ? req.headers.get("x-visitor") : null) || last || "local";
  return req.headers.get("cf-connecting-ip") ?? last ?? "local";
}
export const isLocal = (req: Request) => /^(local|::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/.test(visitor(req));

/** Per-visitor hourly brake on AI calls and on card ideas, counted apart. The daily budget in lib/ai.ts is the hard stop for AI. */
const hits = new Map<string, number[]>();
export function tooMany(req: Request, perHour = 20, what = "ai"): boolean {
  const ip = what + ":" + visitor(req);
  const now = Date.now();
  const mine = (hits.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  if (mine.length >= perHour) return true;
  mine.push(now);
  hits.set(ip, mine);
  if (hits.size > 5000) hits.delete(hits.keys().next().value!);
  return false;
}
