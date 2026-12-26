/** `npm run seed`: saves the current Ethereum balances to seed/, so a fresh install does not read the token's whole history. */
import "./env";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { gzipSync } from "node:zlib";
const { db } = await import("../lib/db");
const { SEED, syncEthToken } = await import("../lib/ethlogs");

await syncEthToken(); // Catches up and checks the balances against the token contract before anything is saved.
const block = Number((db().prepare("SELECT v FROM kv WHERE k='eth_cursor'").get() as { v: string }).v);
const balances = (db().prepare("SELECT address, bal FROM eth_token WHERE bal<>'0' ORDER BY address").all() as { address: string; bal: string }[]).map((r) => [r.address, r.bal]);
mkdirSync(dirname(SEED), { recursive: true });
const out = gzipSync(JSON.stringify({ block, balances }), { level: 9 });
writeFileSync(SEED, out);
console.log(`Saved ${balances.length.toLocaleString("en-US")} balances at block ${block.toLocaleString("en-US")} (${(out.length / 1e6).toFixed(1)} MB)`);
process.exit(0);
