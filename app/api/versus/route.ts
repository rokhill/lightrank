import { bad, failed, ok, tooMany } from "@/lib/http";
import { parseAddress, versus } from "@/lib/sync";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, a = parseAddress(q.get("a")), b = parseAddress(q.get("b"));
  if (!a || !b) return bad("Pick two wallets");
  return ok({ note: await versus(a, b, false) });
}
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { a?: string; b?: string } | null;
  const a = parseAddress(body?.a), b = parseAddress(body?.b);
  if (!a || !b || a === b) return bad("Pick two different wallets");
  if (tooMany(req)) return bad("That is a lot of AI for one hour. Try again a little later.", 429);
  try { return ok({ note: await versus(a, b, true) }); } catch (e) { return failed(e); }
}
