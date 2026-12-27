export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { config } = await import("./lib/config");
  const { latestSnapshot, takeSnapshot, snapState } = await import("./lib/rank");
  const { getSupply } = await import("./lib/supply");
  const tick = () => {
    const age = Date.now() - (latestSnapshot()?.at ?? 0);
    // No supply means the last count was made with an older method, so count again.
    if (snapState.running || (age < config.rank.refreshHours * 3_600_000 && getSupply())) return;
    takeSnapshot((m) => console.log(`[rank] ${m}`)).catch((e) => console.warn(`[rank] ${e.message}`));
  };
  // After a restart with a recent count, refresh what is built on top of it, including text that was waiting for an API key.
  const catchUp = async () => {
    if (snapState.running || !latestSnapshot()) return;
    const [{ refreshWeek }, { explainSupply }] = await Promise.all([import("./lib/week"), import("./lib/supply")]);
    refreshWeek().catch((e) => console.warn(`[week] ${e.message}`));
    explainSupply().catch((e) => console.warn(`[supply] ${e.message}`));
  };
  setTimeout(() => { tick(); catchUp(); }, 2000);
  setInterval(tick, 10 * 60_000);
}
