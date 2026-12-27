# Contributing

Pull requests from the community are welcome.

## Suggest a card, no code needed

Use the "Suggest one" box at the bottom of any binder, or open [Suggest a card](https://github.com/rokhill/lightrank/issues/new?template=card.yml) on GitHub. It works for one card or a whole new category. A maintainer checks that the rule can be read from the chain, then adds it for everyone. Wallets that already did it unlock the card the next time they are read.

## Add your dApp

Built something on Lightchain? Give it its own set of cards with one small file. See [docs/ADD-YOUR-DAPP.md](docs/ADD-YOUR-DAPP.md).

## Change the code

1. Fork the repository and make a branch.
2. Run `npm install`, then `npm run demo`. The demo uses made-up data, so you need no key and no network.
3. Make your change. Keep it to one thing per pull request.
4. Run `npm run typecheck` and `npm test`. Both must pass.
5. Open the pull request and say what changed and how you tested it. Add a screenshot for anything visible.

Good first changes:

- Name a project wallet in `lib/project.ts`, with proof anyone can check.
- Add a card in `lib/cards.ts`.
- Add a picture for a card. See `docs/CARD-ART.md`.

Two rules that keep the app honest:

- Code supplies every number. The model only writes words, and figures that are not in its data are refused or flagged.
- Never commit a key, a webhook address or anything from `data/`.
