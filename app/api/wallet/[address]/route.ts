import { bad, failed, isLocal, ok, tooMany } from "@/lib/http";
import { getDetail, parseAddress } from "@/lib/sync";
export const dynamic = "force-dynamic";
export async function GET(req: Request, { params }: { params: Promise<{ address: string }> }) {
  const a = parseAddress((await params).address);
  if (!a) return bad("That is not a wallet address");
  // A wallet nobody has opened yet means reading two chains. Programs on this machine, like the card game, can ask as often as they need.
  if (!isLocal(req) && tooMany(req, 600, "wallet")) return bad("That is a lot of wallets for one hour. Try again a little later.", 429);
  try { return ok(await getDetail(a)); } catch (e) { return failed(e); }
}
