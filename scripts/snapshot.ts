import "./env";
const { takeSnapshot } = await import("../lib/rank");
const t = Date.now();
await takeSnapshot(console.log);
console.log(`Took ${Math.round((Date.now() - t) / 1000)} seconds`);
