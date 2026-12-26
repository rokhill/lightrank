import { addressList, ok } from "@/lib/http";
import { getSummary } from "@/lib/sync";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const list = addressList(req);
  const got = await Promise.allSettled(list.map(getSummary));
  return ok({
    wallets: got.flatMap((r) => (r.status === "fulfilled" ? [r.value] : [])),
    failed: list.filter((_, i) => got[i].status === "rejected"),
  });
}
