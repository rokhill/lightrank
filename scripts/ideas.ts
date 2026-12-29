import "./env";
const { ideas } = await import("../lib/ideas");
const list = ideas();
console.log(list.length ? `${list.length} card idea${list.length === 1 ? "" : "s"}, newest first\n` : "No card ideas yet");
for (const i of list) console.log(`${new Date(i.at).toISOString().slice(0, 10)}  ${i.name} (${i.rarity})\n            ${i.rule.replaceAll("\n", "\n            ")}\n`);
