import { bad, failed, ok, tooMany } from "@/lib/http";
import { ask, parseAddress } from "@/lib/sync";
export async function POST(req: Request, { params }: { params: Promise<{ address: string }> }) {
  const a = parseAddress((await params).address);
  if (!a) return bad("That is not a wallet address");
  const body = (await req.json().catch(() => null)) as { question?: unknown } | null;
  const question = typeof body?.question === "string" ? body.question.trim().slice(0, 200) : "";
  if (question.length < 3) return bad("Type a question first");
  if (tooMany(req)) return bad("That is a lot of AI for one hour. Try again a little later.", 429);
  try { return ok(await ask(a, question)); } catch (e) { return failed(e); }
}
