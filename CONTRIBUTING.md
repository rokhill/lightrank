# Contributing

Pull requests from the community are welcome.

1. Fork the repository and make a branch.
2. Run `npm install`, then `npm run demo`. The demo uses made-up data, so you need no key and no network.
3. Make your change. Keep it to one thing per pull request.
4. Run `npm run typecheck` and `npm test`. Both must pass.
5. Open the pull request and say what changed and how you tested it. Add a screenshot for anything visible.

Good first changes:

- Name a contract or project wallet in `lib/contracts.ts`. Link the source that confirms it.
- Add a card in `lib/cards.ts`.
- Add a picture for a card. See `docs/CARD-ART.md`.

Two rules that keep the app honest:

- Code supplies every number. The model only writes words, and figures that are not in its data are refused or flagged.
- Never commit a key, a webhook address or anything from `data/`.
