import { ok } from "@/lib/http";
import { db } from "@/lib/db";
import { PROJECT } from "@/lib/project";
import { latestSnapshot } from "@/lib/rank";
export const dynamic = "force-dynamic";
export function GET() {
  const s = latestSnapshot(), held = db().prepare("SELECT eth, lcai FROM holders WHERE snapshot=? AND address=?");
  return ok({ at: s?.at ?? null, entries: PROJECT.map((p) => { const h = s ? (held.get(s.id, p.address.toLowerCase()) as { eth: number; lcai: number } | undefined) : undefined; return { ...p, address: p.address.toLowerCase(), eth: h?.eth ?? 0, lcai: h?.lcai ?? 0 }; }) });
}
