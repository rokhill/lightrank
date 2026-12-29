# LightRank

**Your LCAI rank across Ethereum and Lightchain in one number, and a binder of trading cards your wallet earns on chain.**

Paste any address. There is nothing to connect and nothing to sign. LightRank adds up the wallet's LCAI on both chains, ranks it against every other holder, and unlocks cards for what it has really done: holding through a year, voting in the DAO, running a worker, launching a coin that graduates.

![The card binder with 56 of 132 cards unlocked, on demo data](docs/img/binder.webp)

## Why come back

- **New cards to chase.** 132 cards in four rarities, each with its own painting. Locked cards show the rule and how close you are.
- **This week in LCAI.** Big moves, trading and bridge totals, with a recap you can post to Discord.
- **Your rank moves.** Holders are counted again every six hours.
- **Head to head.** Put any two wallets side by side and let the model call the match.

![Eight of the legendary cards](docs/img/cards.webp)

## What is in it

| Page | What you get |
| --- | --- |
| **Ranks** | Every wallet that holds LCAI, with both chains added together. Known project and community wallets are listed apart, without a rank |
| **Binder** | A wallet's cards, its history in plain words, and the transaction behind each card |
| **Supply** | Circulating LCAI from every balance on both chains. It adds up to 10 billion and shows its math |
| **This week** | The week's biggest moves and totals |
| **Versus** | Two wallets compared |
| **Project wallets** | Each project wallet we name, and how we know |
| **AI jobs** | Every model answer with its on-chain job ID |

![The Supply page, counted on December 27, 2026](docs/img/supply.webp)

![This week in LCAI: Uniswap and bridge totals and the biggest moves](docs/img/week.webp)

## What the model does

An open model on the Lightchain network reviews any wallet on request, explains a transaction in plain words, calls matchups, writes each card's line and recaps the week. It runs through the Lightchain Developer API, and every answer keeps its job ID.

It never supplies a figure. Code works out every number, rank and unlock from chain data. Card lore is written once for each card, about the card and its power, and lines with digits or crypto talk are refused, and any number in an answer that is not in the wallet's data is flagged to the reader.

## Run it

You need Node 20.9 or newer.

```bash
npm install
cp .env.example .env.local   # add LIGHTCHAIN_API_KEY
npm run check                # tests every live service and says what is wrong
npm run build
npm start                    # http://localhost:3100
```

The first holder count starts on its own and usually takes a few minutes. Ranks, supply and the weekly page appear when it finishes. It starts from saved Ethereum balances in `seed/` and reads only newer blocks, then checks the largest balances against the token contract. Delete `seed/` to rebuild everything from the chain, which takes about half an hour.

**No key, or no network?** `npm run demo` runs the same app on made-up chain data. In Settings, choose Load a copy and pick `data/demo-wallets.json`.

To keep it running with PM2: `pm2 start ecosystem.config.cjs && pm2 save`

## Try the AI

Every one of these runs a real job on Lightchain. The job ID appears under the answer and on the AI jobs page.

1. Open **Ranks** and click any wallet, or paste an address. To try one now, use the DAO Treasury: `0x786eDe8C42Ca54E54c9dCECa9b30052CF4743389`.
2. Press **Review this wallet**.
3. Open **Recent activity** and press **What happened?** on any line.
4. Press **Compare with another wallet**, pick a second address, then **Call the match**.
5. Open **This week** for the recap. **Copy for Discord** puts it on your clipboard.

If an answer fails, the page says why and lets you try again. Nothing else in the app depends on it. If the key runs out of credit, ranks, cards, activity and supply keep working.

## How it works

- **Rank.** An address belongs to the same owner on both chains, so its LCAI token balance on Ethereum and its native LCAI on Lightchain are added together. The app builds the holder list every six hours: Lightchain from Lightscan, Ethereum from the LCAI token's Transfer logs (starting from the saved balances in `seed/`, then only new blocks), then places live balances against that count. Contracts are left out. So is the bridge vault, because counting it would count bridged LCAI twice. LCAI that is staked or sitting in a pool belongs to a contract, so it does not count toward a wallet's rank. Exchange wallets that are not contracts do appear.
- **Circulating supply.** Every balance on both chains, less the bridge, burned LCAI and treasury and project wallets. LCAI in pools and staking counts. Circulating, treasury and project, and burned always add up to the 10 billion on Ethereum. Lightchain started with its own coins so the bridge had something to release. The ones never put behind the bridge are left out, and `npm run check` fails if more of them appear.
- **Tiers.** Violet is the top 100, Gold the top 1,000, Silver the top 5,000, Bronze everyone else with a rank.
- **Cards.** There are 132, defined in `lib/cards.ts`, including sets for launching and trading coins on Lightchain, for the DAO, for early backers and workers, and for LightMarket, LightTable and LightSurvivor. Any dApp can add its own set. See [docs/ADD-YOUR-DAPP.md](docs/ADD-YOUR-DAPP.md). Code decides every unlock from chain data and stores the transaction that earned it. Cards are kept once earned. Cards for a balance or rank have no transaction, so they carry the date they were first seen.
- **Activity.** A bridge trip is a departure on one chain and a delivery on the other. The app joins the two into one event, so bridging does not look like selling.
- **Volume** on a card is the LCAI and ETH the wallet has moved, at prices when the card was unlocked. A `+` means the wallet has more history than the app reads.
- **Privacy.** Wallet names, groups and your watchlist stay in your browser. The server sees only addresses.

## Where things are

| Path | What it does |
| --- | --- |
| `lib/contracts.ts` | Known contracts, and which wallets are not ranked or not circulating |
| `lib/chain.ts` | RPC, explorer and price reads |
| `lib/week.ts` | The week's big moves, trading and bridge totals, the recap and the Discord post |
| `lib/project.ts` | Every project wallet we name, how it is known, and the ownership links `npm run check` tests |
| `lib/supply.ts` | Circulating supply. Project wallets it takes off come from `lib/project.ts`, sorted by `NOT_CIRCULATING` in `lib/contracts.ts`. `npm run snapshot` counts again and prints every line |
| `lib/ethlogs.ts` | Ethereum holder balances from Transfer logs |
| `lib/forge.ts` | Every coin launched, traded and graduated on the launchpad, from its event logs |
| `sets/` | One file for each dApp with its own cards. Read by `lib/sets.ts` |
| `lib/facts.ts` | Raw transactions to events to facts about a wallet |
| `lib/cards.ts` | The core and Lightchain cards and their rules |
| `lib/rank.ts` | Holder snapshot and ranks |
| `lib/ai.ts` | Lightchain calls, budget and checks on the output |
| `public/art/cards` | One picture for each card. New ones go here, then run `npm run art`. See `docs/CARD-ART.md` |

`npm test` runs the tests. `npm run typecheck` checks types.

## Known limits

- The app reads the newest 2,000 rows of each list per wallet (`HISTORY_LIMIT`). Beyond that, age, holding and pioneer cards stay locked instead of guessing.
- On Lightchain, the weekly list covers transfers in or out of the 200 largest wallets that hold at least 500,000 LCAI. On Ethereum it covers every transfer.
- Balances cover ETH and LCAI. Other tokens are not valued.
- Per-visitor limits trust the proxy's IP header. Behind anything other than Cloudflare, check `lib/http.ts`. The daily job budget applies either way.

## Maintaining it

Maintained by Llihkor ([rokhill](https://github.com/rokhill)). See [CONTRIBUTING.md](CONTRIBUTING.md) to help out and [docs/HANDOFF.md](docs/HANDOFF.md) to run or take over the project.

## License

MIT. The Lightchain logo belongs to Lightchain. The file comes from the [Lightchain dApp Hub](https://github.com/lightchain-protocol/lcai-dApp-hub) (MIT, copyright 2026 Lightchain AI Foundation).
