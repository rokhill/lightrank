type Eth = { request: (a: { method: string; params?: unknown[] }) => Promise<unknown> };
export const eth = () => (window as unknown as { ethereum?: Eth }).ethereum;

/** The account someone picks. A wallet that is already connected hands back the same account without asking, so this makes it ask again. */
export async function pickAccount(ask = true): Promise<string | null> {
  const p = eth();
  if (!p) return null;
  const now = (await p.request({ method: "eth_accounts" }).catch(() => [])) as string[];
  if (ask && now?.length) {
    const params = [{ eth_accounts: {} }];
    // Not every wallet can forget a site or ask again. Those just keep the account they have.
    try { await p.request({ method: "wallet_revokePermissions", params }); } catch { /* fine */ }
    try { await p.request({ method: "wallet_requestPermissions", params }); } catch (e) { if ((e as { code?: number })?.code === 4001) throw e; }
  }
  return ((await p.request({ method: "eth_requestAccounts" })) as string[])[0]?.toLowerCase() ?? null;
}
