import { ok } from "@/lib/http";
import { getSupply } from "@/lib/supply";
export const dynamic = "force-dynamic";
export const GET = () => ok({ supply: getSupply() });
