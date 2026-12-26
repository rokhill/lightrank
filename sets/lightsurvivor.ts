import { count, type DappSet } from "../lib/setkit";

/** The game is paid directly: 1 LCAI for the host and 1 for each guest, five at most. It has used two wallets. */
const GAME = ["0xc780639AA99cA26F6784Af9f12080ea01f62968C", "0x0A199c6482C892c9E11FD64825BF6981DCF4fAf0"], pay = GAME.map((a) => a.toLowerCase());

export const lightsurvivor: DappSet = {
  key: "ls", name: "LightSurvivor", contracts: [], wallets: GAME, events: [], read: () => null,
  metrics: ({ transactions }) => {
    // Whole amounts from 1 to 6 are entries. Anything else sent to these wallets is a top-up.
    const games = transactions.filter((t) => t.chain === "lcai" && t.sent && !t.failed && t.kind === "send" && !!t.peer && pay.includes(t.peer) && Number.isInteger(t.lcai) && t.lcai >= 1 && t.lcai <= 6).sort((a, b) => a.ts - b.ts);
    return { games: count(games), crews: count(games.filter((g) => g.lcai >= 2)), full: count(games.filter((g) => g.lcai === 6)) };
  },
  cards: [
    { key: "land", metric: "games", scene: "ruins", voice: "a crackling mission radio on a hostile planet",
      levels: [["Touchdown", "common", 1, "Start an expedition in LightSurvivor"], ["Veteran", "rare", 5, "Start 5 expeditions in LightSurvivor"], ["Hard to Kill", "epic", 25, "Start 25 expeditions in LightSurvivor"]] },
    { key: "crew", metric: "crews", scene: "shard", voice: "a captain counting heads before the hatch closes", levels: [["Squad Leader", "rare", 1, "Bring a guest on a LightSurvivor expedition"]] },
    { key: "full", metric: "full", scene: "citadel", voice: "a captain counting heads before the hatch closes", levels: [["No One Left Behind", "epic", 1, "Bring 5 guests on one LightSurvivor expedition"]] },
  ],
};
