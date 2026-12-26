import { bad, failed, ok, tooMany } from "@/lib/http";
import { parseAddress, writeBrief } from "@/lib/sync";
export async function POST(req: Request, { params }: { params: Promise<{ address: string }> }) {
  const a = parseAddress((await params).address);
  if (!a) return bad("That is not a wallet address");
  if (tooMany(req)) return bad("That is a lot of AI for one hour. Try again a little later.", 429);
  try { return ok(await writeBrief(a)); } catch (e) { return failed(e); }
}
