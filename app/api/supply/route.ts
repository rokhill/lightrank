import { getPrice } from "@/lib/chain";
import { ok } from "@/lib/http";
import { getSupply } from "@/lib/supply";
export const dynamic = "force-dynamic";
export async function GET() { return ok({ supply: getSupply(), price: (await getPrice())?.lcai ?? null }); }
