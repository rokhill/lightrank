/** `npm run check`: tests every live service the app depends on and says what is wrong in plain words. */
import "./env";
const { config } = await import("../lib/config");
const { getPrice, holderPages, readList, readLive, rpc } = await import("../lib/chain");
const { JOB_REGISTRY, BRIDGE_ETH, BRIDGE_LCAI, LCAI_TOKEN, PROJECT_WALLETS } = await import("../lib/contracts");
const { db } = await import("../lib/db");
const { buildEvents } = await import("../lib/facts");

let bad = 0;
async function step(name: string, fn: () => Promise<string>) {
  try { console.log(`OK    ${name}: ${await fn()}`); }
  catch (e) { bad++; console.log(`FAIL  ${name}: ${e instanceof Error ? e.message : e}`); }
}
const must = (ok: boolean, msg: string) => { if (!ok) throw new Error(msg); };
const probe = (process.argv[2] ?? PROJECT_WALLETS[0].address).toLowerCase();

await step("Ethereum RPC", async () => { const id = Number(await rpc("eth", "eth_chainId", [])); must(id === 1, `wrong chain ${id}`); return `block ${Number(await rpc("eth", "eth_blockNumber", []))}`; });
await step("Lightchain RPC", async () => { const id = Number(await rpc("lcai", "eth_chainId", [])); must(id === 9200, `wrong chain ${id}`); return `block ${Number(await rpc("lcai", "eth_blockNumber", []))}`; });
await step("Contracts exist", async () => {
  for (const [c, a, n] of [["eth", LCAI_TOKEN, "LCAI token"], ["eth", BRIDGE_ETH, "Ethereum bridge"], ["lcai", BRIDGE_LCAI, "Lightchain bridge"], ["lcai", JOB_REGISTRY, "AI job registry"]] as const)
    must((await rpc(c, "eth_getCode", [a, "latest"])).length > 2, `${n} has no code at ${a}`);
  return "token, both bridge sides and the AI job registry";
});
await step("Project wallets", async () => {
  const { OWNERSHIP, PROJECT, projectEntry } = await import("../lib/project"), { isAddress, toFunctionSelector } = await import("viem");
  for (const p of PROJECT) must(isAddress(p.address, { strict: false }), `${p.name} has a mistyped address`);
  const wrong = (await Promise.all(OWNERSHIP.map(async ([chain, contract, fn, want]) => {
    const name = `${projectEntry(contract)!.name} ${fn}`;
    try {
      const raw = await rpc(chain, "eth_call", [{ to: contract, data: toFunctionSelector(fn) }, "latest"]);
      const got = typeof want === "number" ? Number(raw) : "0x" + raw.slice(-40);
      return got === (typeof want === "number" ? want : want.toLowerCase()) ? null : `${name} says ${got}, not ${want}`;
    } catch (e) { return `${name}: ${e instanceof Error ? e.message : e}`; }
  }))).filter(Boolean);
  must(!wrong.length, `${wrong.length} of ${OWNERSHIP.length} ownership links did not match:\n        ${wrong.join("\n        ")}`);
  return `${PROJECT.length} listed, and all ${OWNERSHIP.length} ownership links match what the contracts say`;
});
await step("Balances", async () => { const l = await readLive(probe); return `${probe} has ${l.lcaiNative.toFixed(2)} LCAI on Lightchain and ${l.lcaiOnEth.toFixed(2)} on Ethereum`; });
await step("Prices", async () => { const p = await getPrice(); must(!!p, "no price came back"); return `LCAI $${p!.lcai}, ETH $${p!.eth}`; });
await step("Lightchain holder list", async () => {
  let n = 0, top = 0, last = Infinity, sum = 0;
  for await (const rows of holderPages("lcai")) {
    must(!rows.length || rows[0].amount <= last * 1.01, "balances went back up partway through the list");
    if (!rows.length) continue;
    n += rows.length; top ||= rows[0].amount; last = rows[rows.length - 1].amount; sum += rows.reduce((s, r) => s + r.amount, 0);
  }
  must(n > 0, "the list was empty");
  return `${n.toLocaleString("en-US")} addresses down to ${last.toFixed(4)}, largest ${Math.round(top).toLocaleString("en-US")}, ${Math.round(sum).toLocaleString("en-US")} LCAI in all`;
});
// Busy addresses, so that a source that quietly cuts lists short is caught.
for (const [c, action, a, what] of [["eth", "tokentx", BRIDGE_ETH, "Ethereum history"], ["lcai", "txlist", JOB_REGISTRY, "Lightchain history"]] as const) await step(what, async () => {
  const { rows } = await readList(c, action, a, action === "tokentx" ? { contractaddress: LCAI_TOKEN } : {});
  const unique = new Set(rows.map((r) => r.hash)).size;
  must(rows.length >= 1000, `only ${rows.length} rows came back for a busy contract, so pages may be capped`);
  must(unique > 1000 || rows.length === 1000, `${rows.length} rows but only ${unique} different transactions, so pages may repeat`);
  return `${rows.length} rows, ${unique} different transactions, newest ${new Date(Number(rows[0].timeStamp) * 1000).toISOString().slice(0, 16)}`;
});
await step("Wallet events", async () => {
  const [a, b, d, e] = await Promise.all([readList("eth", "txlist", probe), readList("eth", "tokentx", probe, { contractaddress: LCAI_TOKEN }), readList("lcai", "txlist", probe), readList("lcai", "txlistinternal", probe)]);
  const ev = buildEvents(probe, { eth: { txs: a.rows, tokens: b.rows }, lcai: { txs: d.rows, internals: e.rows } });
  return `${a.rows.length} Ethereum, ${b.rows.length} LCAI token, ${d.rows.length} Lightchain, ${e.rows.length} internal rows became ${ev.length} events`;
});
await step("Launchpad", async () => { const { checkForge } = await import("../lib/forge"); const r = await checkForge(); return `${r.coins} coins, ${r.trades.toLocaleString("en-US")} trades and ${r.graduated} graduations. The coin count matches the contracts`; });
const { SETS } = await import("../sets"), { checkSet } = await import("../lib/sets");
for (const s of SETS) await step(`${s.name} cards`, () => checkSet(s));
console.log("...   Reading every LCAI transfer on Ethereum. It starts from saved balances if there are any, and picks up where it left off if stopped.");
await step("Ethereum holders", async () => {
  const { value } = await holderPages("eth").next(); must(!!value?.length, "the list was empty");
  const { c } = db().prepare("SELECT COUNT(*) c FROM eth_token WHERE amt>0").get() as { c: number };
  return `${c.toLocaleString("en-US")} holders, top 20 balances match the token contract. Largest:${value!.slice(0, 5).map((h: { address: string; amount: number; contract: boolean }) => `\n        ${h.address} ${Math.round(h.amount).toLocaleString("en-US")}${h.contract ? " (contract)" : ""}`).join("")}`;
});
await step("Bridge", async () => {
  const { LAUNCH_COINS_OUT } = await import("../lib/supply"), n = (x: number) => Math.round(x).toLocaleString("en-US");
  const [vault, side] = await Promise.all([readLive(BRIDGE_ETH), readLive(BRIDGE_LCAI)]);
  let all = 0, burned = 0;
  for await (const rows of holderPages("lcai")) for (const r of rows) { all += r.amount; if (/^0x0+(dead)?$/.test(r.address)) burned += r.amount; }
  const launch = all - side.lcaiNative - burned - vault.lcaiOnEth;
  // A few transfers are always on their way across.
  must(launch < LAUNCH_COINS_OUT + 2_000_000, `${n(launch - LAUNCH_COINS_OUT)} LCAI more than expected is out on Lightchain without LCAI locked on Ethereum`);
  return `${n(vault.lcaiOnEth)} locked on Ethereum backs the LCAI on Lightchain. Launch coins outside the bridge: ${n(launch)}, as expected`;
});
if (!config.ai.key) console.log("SKIP  Lightchain AI: LIGHTCHAIN_API_KEY is not set");
else await step("Lightchain AI", async () => {
  const { runJob } = await import("../lib/ai");
  const r = await runJob("ask", probe, "You are a test.", "Reply with the single word ready.");
  return `${r.proof.model} answered as job ${r.proof.jobId}, tx ${r.proof.txHash}`;
});
console.log(bad ? `\n${bad} check${bad > 1 ? "s" : ""} failed.` : "\nEverything the app needs is working.");
process.exit(bad ? 1 : 0);
