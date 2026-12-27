# Running and taking over this project

## What it depends on

| Service | Used for | Cost | If it goes away |
| --- | --- | --- | --- |
| Lightchain Developer API | Every AI answer | LCAI per job | The app keeps working without AI text |
| Lightchain RPC | Balances | Free | Set `LCAI_RPC_URL` |
| Lightscan | Lightchain holders and history | Free | Set `LCAI_EXPLORER_API` to another Blockscout explorer |
| PublicNode | Ethereum balances | Free | Set `ETH_RPC_URL` |
| MEV Blocker RPC | Ethereum transfer logs | Free | Set `ETH_LOGS_RPC_URL` to a node that serves old logs |
| Routescan | Ethereum wallet history | Free | Set `ETH_EXPLORER_API` to an Etherscan-style API |
| CoinGecko | Prices | Free | Set `PRICE_URL`. Dollar values disappear, nothing else |

`npm run check` tests all of them and says which one is wrong.

There is no smart contract, no wallet key and no user account. The only secrets are `LIGHTCHAIN_API_KEY` and the optional `DISCORD_WEBHOOK_URL` and `IDEAS_WEBHOOK_URL`, all in `.env.local`.

## What it costs to run

- **Server:** one small machine with Node 20.9 or newer.
- **AI:** one job per answer. `AI_DAILY_LIMIT` caps jobs per 24 hours and each visitor has an hourly limit. Transaction explanations and card lines are stored, so each one is paid for once. With no visitors, the app runs about five jobs a day: a supply note after each holder count and one weekly recap refresh.
- **After program credits run out:** a maintainer signs in to Lightchain chat with a wallet, makes a key, deposits LCAI behind it and replaces `LIGHTCHAIN_API_KEY`.

## Data

Everything is in one SQLite file, `data/lightrank.db`. It can be deleted, but card ideas from visitors go with it, so run `npm run ideas` first to read them. The app rebuilds it from the chains, but AI text is written again. A rebuild starts from `seed/eth-balances.json.gz`. Run `npm run seed` now and then and commit the file, so new installs stay fast.

## Handing over

1. The new maintainer clones the repository and runs `npm install`, `npm test` and `npm run check`.
2. They create their own API key. Do not pass yours on.
3. Copy `data/lightrank.db` across to keep the AI text already paid for.
4. Move the domain and update the maintainer in `README.md`.
