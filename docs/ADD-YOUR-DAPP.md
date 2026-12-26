# Add your dApp

Your dApp can have its own set of cards. It takes one file in `sets/` and one line in `sets/index.ts`. Wallets that already used your dApp unlock their cards the next time they are read.

Not a coder? Open [Suggest a card](https://github.com/rokhill/lightrank/issues/new?template=card.yml), pick "A new category of cards" and include your contract address.

## What you need

- A contract on Lightchain mainnet that emits events. If people pay a wallet directly instead, copy `sets/lightsurvivor.ts`.
- The event lines from your contract's source, exactly as deployed.

## 1. Write the set

```ts
import { count, events, lower, type DappSet } from "../lib/setkit";

export const mygame: DappSet = {
  key: "mg", // Two or three letters. It can never change.
  name: "My Game",
  contracts: ["0xYourContract"],
  events: events(["event LevelCleared(address indexed player, uint256 level)"]),

  // Turn each event into something a wallet did.
  read: (event, a) => ({ act: "clear", wallet: lower(a.player), ref: String(a.level) }),

  // Turn what a wallet did into running totals.
  metrics: ({ mine }) => ({ cleared: count(mine("clear")) }),

  // Each card unlocks when its total is reached.
  cards: [{
    key: "clear", metric: "cleared", scene: "ruins", voice: "a dungeon guide with a torch",
    levels: [["First Door", "common", 1, "Clear a level in My Game"], ["Deep Diver", "epic", 50, "Clear 50 levels in My Game"]],
  }],
};
```

- **Totals:** `count` adds one for each row, `sum` adds up LCAI and `distinct` counts different things once. `mine` gives this wallet's rows and `all` gives everyone's, for rules such as "be the first".
- **Rarity:** common, rare, epic or legendary. Keep legendary for something only a few wallets will manage.
- **Scene:** citadel, grove, peaks, ruins, shard, spiral, spire or whale. Add your own picture by following [CARD-ART.md](CARD-ART.md).
- **Voice:** who is talking when the model writes the card's line.
- **Proof:** if your contract can say how many of something exist, add `verify: { contract, fn: "gameCount()", act: "create" }`. The check then proves no event was missed.

## 2. Add it to the list

Add your set to the **end** of the list in `sets/index.ts`. Card numbers follow that order, and people already hold cards.

## 3. Test it

```bash
npm run check    # reads your contract and reports what it found
npm test
```

The test in `tests/core.test.ts` that counts all the cards needs the new total. Then open a pull request with your contract's address, a link to its verified source and a wallet that should unlock a card.

## Rules

- Every card has to be provable from Lightchain or Ethereum.
- Do not reward spending for its own sake, and do not ask anyone to connect a wallet or sign anything.
- Card text must be true, and must not promise value or prizes.
