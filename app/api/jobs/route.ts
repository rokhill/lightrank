import { ok } from "@/lib/http";
import { db } from "@/lib/db";
export const dynamic = "force-dynamic";
export function GET() {
  const jobs = db().prepare("SELECT id, kind, address, model, job_id jobId, tx_hash txHash, worker, at, ok, note FROM ai_calls ORDER BY id DESC LIMIT 100").all();
  const { total } = db().prepare("SELECT COUNT(*) total FROM ai_calls WHERE job_id IS NOT NULL").get() as { total: number };
  return ok({ jobs, total });
}
