import { ok } from "@/lib/http";
import { rankPage } from "@/lib/rank";
export const dynamic = "force-dynamic";
export function GET(req: Request) {
  const page = Math.min(100_000, Math.max(1, Math.floor(Number(new URL(req.url).searchParams.get("page")) || 1)));
  return ok({ page, size: 50, ...rankPage(page, 50) });
}
