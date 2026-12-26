import { bad, ok, tooMany } from "@/lib/http";
import { queueCard } from "@/lib/ai";
import { db } from "@/lib/db";
import { parseAddress } from "@/lib/sync";
/** Opening an unlocked card that has no line yet asks Lightchain to write one. */
export async function POST(req: Request, { params }: { params: Promise<{ address: string }> }) {
  const a = parseAddress((await params).address);
  const body = (await req.json().catch(() => null)) as { card?: unknown } | null;
  if (!a || typeof body?.card !== "string") return bad("Missing wallet or card");
  const row = db().prepare("SELECT status, status_at, flavor FROM cards WHERE address=? AND card=?").get(a, body.card) as { status: string; status_at: number; flavor: string | null } | undefined;
  if (!row) return bad("That card is not unlocked", 404);
  if (row.flavor || (row.status === "failed" && Date.now() - row.status_at < 60_000)) return ok({ queued: false });
  if (tooMany(req, 60)) return bad("Too many cards opened at once. Try again a little later.", 429);
  queueCard(a, body.card);
  return ok({ queued: true });
}
