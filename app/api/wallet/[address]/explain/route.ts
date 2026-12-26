import { bad, failed, ok, tooMany } from "@/lib/http";
import { explain, parseAddress } from "@/lib/sync";
export async function POST(req: Request, { params }: { params: Promise<{ address: string }> }) {
  const a = parseAddress((await params).address);
  const body = (await req.json().catch(() => null)) as { chain?: unknown; hash?: unknown } | null;
  if (!a || (body?.chain !== "eth" && body?.chain !== "lcai") || typeof body.hash !== "string" || !/^0x[0-9a-f]{64}$/i.test(body.hash)) return bad("That is not a transaction");
  if (tooMany(req)) return bad("That is a lot of AI for one hour. Try again a little later.", 429);
  try { const n = await explain(a, body.chain, body.hash.toLowerCase()); return n ? ok(n) : bad("That transaction is not in this wallet's history", 404); } catch (e) { return failed(e); }
}
