import { bad, ok } from "@/lib/http";
import { config } from "@/lib/config";
import { parseAddress } from "@/lib/sync";
export const dynamic = "force-dynamic";
/** This wallet's record in the card game, or null if it never played or the game isn't running. */
export async function GET(_: Request, { params }: { params: Promise<{ address: string }> }) {
  const a = parseAddress((await params).address);
  if (!a) return bad("That is not a wallet address");
  const r = await fetch(`${config.gameApi}/api/player/${a}`, { signal: AbortSignal.timeout(4000) }).then((x) => (x.ok ? x.json() : null)).catch(() => null);
  return ok({ player: r?.player ?? null });
}
