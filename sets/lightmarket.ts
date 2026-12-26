import { coins, count, events, lower, sum, type DappSet, type StoredAct } from "../lib/setkit";

const MARKET = "0xa20f046945a362b713695BEC3896cedC954CF55A";

export const lightmarket: DappSet = {
  key: "lm", name: "LightMarket", contracts: [MARKET],
  events: events([
    "event MarketCreated(uint256 indexed marketId, address indexed creator, uint8 marketType, string question, uint256 closesAt, uint256 resolvesAt)",
    "event BetPlaced(uint256 indexed marketId, address indexed bettor, uint256 amount, bool isYes, uint256 predictedPrice)",
    "event MarketResolved(uint256 indexed marketId, uint8 outcome, uint256 resolvedPrice, bytes32 attestationHash)",
    "event WinningsClaimed(uint256 indexed marketId, address indexed bettor, uint256 amount)",
  ]),
  read: (event, a) => {
    const ref = String(a.marketId);
    if (event === "MarketCreated") return { act: "create", wallet: lower(a.creator), ref, note: a.marketType === 0 ? "yes-no" : "price" };
    if (event === "BetPlaced") return { act: "bet", wallet: lower(a.bettor), ref, lcai: coins(a.amount), note: a.isYes ? "yes" : "no" };
    if (event === "MarketResolved") return { act: "resolve", wallet: null, ref, note: a.outcome === 1 ? "yes" : a.outcome === 2 ? "no" : "none" };
    return { act: "claim", wallet: lower(a.bettor), ref, lcai: coins(a.amount) };
  },
  metrics: ({ mine, all }) => {
    const bets = mine("bet"), result = new Map(all("resolve").map((r) => [r.ref, r]));
    // Only yes-or-no markets have a right side. A wallet that bet both ways is judged by where it put more.
    const yesNo = new Set(all("create").filter((m) => m.note === "yes-no").map((m) => m.ref)), stake = new Map<string, number>();
    for (const b of bets) if (yesNo.has(b.ref)) stake.set(b.ref, (stake.get(b.ref) ?? 0) + (b.note === "yes" ? b.lcai : -b.lcai));
    const pools = new Map<string, { yes: number; no: number }>();
    for (const b of all("bet")) { const p = pools.get(b.ref) ?? { yes: 0, no: 0 }; p[b.note as "yes" | "no"] += b.lcai; pools.set(b.ref, p); }
    const judged = [...stake].flatMap(([ref, s]): (StoredAct & { won: boolean })[] => { const r = result.get(ref); return r && r.note !== "none" && s !== 0 ? [{ ...r, won: s > 0 === (r.note === "yes") }] : []; }).sort((x, y) => x.ts - y.ts);
    const wins = judged.filter((r) => r.won);
    let run = 0, best = 0;
    const streak = judged.flatMap((r) => { run = r.won ? run + 1 : 0; return run > best ? [{ ...r, best: (best = run) }] : []; });
    const upset = wins.filter((r) => { const p = pools.get(r.ref)!; return r.note === "yes" ? p.yes < p.no : p.no < p.yes; });
    return { bets: count(bets), wins: count(wins), losses: count(judged.filter((r) => !r.won)), streak: count(streak), upsets: count(upset), created: count(mine("create")), won: sum(mine("claim")) };
  },
  cards: [
    { key: "bet", metric: "bets", scene: "spiral", voice: "a fortune teller warming up the crystal ball",
      levels: [["First Call", "common", 1, "Make a prediction on LightMarket"], ["Regular", "rare", 10, "Make 10 predictions on LightMarket"], ["Always at the Table", "epic", 50, "Make 50 predictions on LightMarket"]] },
    { key: "win", metric: "wins", scene: "peaks", voice: "an oracle who is only a little bit smug",
      levels: [["Called It", "common", 1, "Get a LightMarket prediction right"], ["Sharp Eye", "rare", 5, "Get 5 LightMarket predictions right"], ["The Oracle", "legendary", 25, "Get 25 LightMarket predictions right"]] },
    { key: "hot", metric: "streak", scene: "spire", voice: "a casino announcer losing his voice", levels: [["Hot Hand", "epic", 5, "Get 5 LightMarket predictions right in a row"]] },
    { key: "upset", metric: "upsets", scene: "ruins", voice: "a gravel-voiced underdog boxing coach", levels: [["Against the Crowd", "epic", 1, "Win a LightMarket prediction when most of the money was on the other side"]] },
    { key: "wrong", metric: "losses", scene: "grove", voice: "a kind grandparent after a bad day", levels: [["Beautifully Wrong", "common", 1, "Get a LightMarket prediction wrong"]] },
    { key: "ask", metric: "created", scene: "citadel", voice: "a game show host reading the next question", levels: [["Question Master", "rare", 1, "Create a market on LightMarket"], ["House of Questions", "epic", 10, "Create 10 markets on LightMarket"]] },
    { key: "pay", metric: "won", scene: "whale", voice: "a bank teller sliding over a heavy bag", levels: [["Payday", "rare", 100, "Collect 100 LCAI in LightMarket winnings"], ["Jackpot", "legendary", 1_000, "Collect 1,000 LCAI in LightMarket winnings"]] },
  ],
  verify: { contract: MARKET, fn: "marketCount()", act: "create" },
};
