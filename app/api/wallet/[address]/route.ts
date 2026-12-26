import { bad, failed, ok } from "@/lib/http";
import { getDetail, parseAddress } from "@/lib/sync";
export const dynamic = "force-dynamic";
export async function GET(_: Request, { params }: { params: Promise<{ address: string }> }) {
  const a = parseAddress((await params).address);
  if (!a) return bad("That is not a wallet address");
  try { return ok(await getDetail(a)); } catch (e) { return failed(e); }
}
