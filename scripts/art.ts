/** Gives pictures named after a card's title (first-ballot.webp) the file name the app looks for, then says what is missing. */
import { readdirSync, renameSync } from "node:fs";
import { CARDS } from "../lib/cards";
const dir = "public/art/cards", slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const files = readdirSync(dir).filter((f) => /\.(webp|png|jpe?g)$/i.test(f)), ids = new Map(CARDS.map((c) => [slug(c.title), c])), have = new Set<string>();
let moved = 0;
for (const f of files) {
  const name = f.replace(/\.\w+$/, ""), c = ids.get(name);
  if (c) { renameSync(`${dir}/${f}`, `${dir}/${c.id}${f.slice(name.length)}`); have.add(c.id); moved++; }
  else if (CARDS.some((x) => x.id === name)) have.add(name);
  else console.log(`No card matches ${f}`);
}
const none = CARDS.filter((c) => !have.has(c.id));
console.log(`${moved} new. ${have.size} of ${CARDS.length} cards have their own picture.${none.length ? ` Still sharing one: ${none.map((c) => c.title).join(", ")}` : ""}`);
