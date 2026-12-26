import { ok } from "@/lib/http";
import { getStatus } from "@/lib/sync";
export const dynamic = "force-dynamic";
export async function GET() { return ok(await getStatus()); }
