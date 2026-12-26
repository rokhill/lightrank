import { addressList, ok } from "@/lib/http";
import { getFeed, syncWallet } from "@/lib/sync";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const list = addressList(req);
  await Promise.allSettled(list.map(syncWallet));
  return ok({ events: getFeed(list) });
}
