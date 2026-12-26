/** `npm run demo`: the real app on made-up chain data. Needs no keys and no network. */
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { DEMO, fakeEnv, startFakeChain } from "./fake-chain";

await startFakeChain(3199);
writeFileSync("data/demo-wallets.json", JSON.stringify({ wallets: DEMO.map(({ address, name, group }) => ({ address, name, group })), mine: DEMO[0].address }, null, 2));
console.log("\nDemo data is running. Open http://localhost:3100, then Settings, Load a copy, and pick data/demo-wallets.json\n");
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", process.argv[2] === "start" ? "start" : "dev", "-p", "3100"], { stdio: "inherit", env: { ...process.env, ...fakeEnv(3199), DB_PATH: "./data/demo.db" } });
app.on("exit", (c) => process.exit(c ?? 0));
for (const s of ["SIGINT", "SIGTERM"] as const) process.on(s, () => app.kill(s));
