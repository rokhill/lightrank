import { bad, ok, tooMany } from "@/lib/http";
import { saveIdea } from "@/lib/ideas";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return bad("Write your idea first");
  if (tooMany(req, 10, "idea")) return bad("That is a lot of ideas for one hour. Try again a little later.", 429);
  const wrong = saveIdea(body);
  return wrong ? bad(wrong) : ok({ saved: true });
}
