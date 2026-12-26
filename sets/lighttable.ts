import { coins, count, events, lower, type DappSet } from "../lib/setkit";

export const lighttable: DappSet = {
  key: "lt", name: "LightTable", contracts: ["0xD55bd722178c22cE776d2b4a09D984feaDA2e870"],
  events: events([
    "event RecipeSubmitted(uint256 indexed id, address indexed creator, bytes32 contentHash)",
    "event Tipped(uint256 indexed id, address indexed from, address indexed creator, uint256 amount, uint256 fee)",
    "event Upvoted(uint256 indexed id, address indexed voter, uint64 newCount)",
  ]),
  read: (event, a) => {
    const ref = String(a.id);
    if (event === "RecipeSubmitted") return { act: "recipe", wallet: lower(a.creator), ref };
    if (event === "Upvoted") return { act: "vote", wallet: lower(a.voter), ref };
    return [{ act: "tip", wallet: lower(a.from), ref, lcai: coins(a.amount), note: lower(a.creator) }, { act: "tipped", wallet: lower(a.creator), ref, lcai: coins(a.amount), note: lower(a.from) }];
  },
  metrics: ({ me, mine, all }) => {
    const own = new Set(mine("recipe").map((r) => r.ref)), loved = all("vote").filter((v) => own.has(v.ref) && v.wallet !== me), per = new Map<string, number>();
    let best = 0;
    const dish = loved.filter((v) => { const n = (per.get(v.ref) ?? 0) + 1; per.set(v.ref, n); return n > best && !!(best = n); });
    // Voting for or tipping yourself does not count.
    return { recipes: count(mine("recipe")), votes: count(mine("vote").filter((v) => !own.has(v.ref))), loved: count(loved), dish: count(dish), tips: count(mine("tip").filter((t) => t.note !== me)), tipped: count(mine("tipped").filter((t) => t.note !== me)) };
  },
  cards: [
    { key: "cook", metric: "recipes", scene: "grove", voice: "a warm grandmother who never measures anything",
      levels: [["Home Cook", "common", 1, "Share a recipe on LightTable"], ["Head Chef", "rare", 5, "Share 5 recipes on LightTable"], ["Full Cookbook", "epic", 20, "Share 20 recipes on LightTable"]] },
    { key: "taste", metric: "votes", scene: "whale", voice: "a food critic trying hard not to smile", levels: [["Good Taste", "common", 1, "Upvote someone's recipe on LightTable"], ["Food Critic", "rare", 10, "Upvote 10 recipes on LightTable"]] },
    { key: "love", metric: "loved", scene: "peaks", voice: "a head waiter carrying plates back empty", levels: [["Crowd Pleaser", "rare", 5, "Get 5 upvotes on your LightTable recipes"], ["Talk of the Town", "epic", 25, "Get 25 upvotes on your LightTable recipes"]] },
    { key: "dish", metric: "dish", scene: "citadel", voice: "a judge lifting the lid on the winning dish", levels: [["Signature Dish", "legendary", 10, "Get 10 upvotes on a single LightTable recipe"]] },
    { key: "tip", metric: "tips", scene: "shard", voice: "a happy regular on the way out the door", levels: [["Compliments to the Chef", "rare", 1, "Tip a cook on LightTable"]] },
    { key: "jar", metric: "tipped", scene: "ruins", voice: "a street cook counting the jar at closing time", levels: [["Tip Jar", "rare", 1, "Get a tip on a LightTable recipe"]] },
  ],
};
