# Card art

The app ships with eight scenes used by any card without its own picture. To give a card its own picture, save it in `public/art/cards` under the file name below (`.webp`, `.png` or `.jpg`) and restart. A file named after the title, like `first-ballot.webp`, works too: run `npm run art` and it is renamed. It is shown exactly as drawn.

**Size:** square, 1024 x 1024. Keep the subject near the middle, because each frame crops the edges a little.

**Prompt to reuse for every card:**

> Square fantasy illustration for a collectible card, painterly digital art, dramatic light, deep detail. Subject: [subject]. Main colors: [colors]. Original design. No text, no border, no frame, no logo, no watermark.

**Colors by rarity:** common is slate grey and pale silver, rare is electric blue and cyan, epic is violet and magenta, legendary is gold with rainbow light.

| No. | File name | Card | Rarity | Earned by |
| --- | --- | --- | --- | --- |
| 1 | steps-1 | First Light | common | Send your first transaction |
| 2 | steps-2 | Switchback | common | Send 25 transactions |
| 3 | steps-3 | High Camp | rare | Send 250 transactions |
| 4 | steps-4 | Summit Fever | epic | Send 1,000 transactions |
| 5 | age-1 | Sapling | common | Be active for 30 days |
| 6 | age-2 | Deep Roots | common | Be active for 180 days |
| 7 | age-3 | Ring Counter | rare | Be active for a year |
| 8 | age-4 | Old Growth | epic | Be active for two years |
| 9 | hold-1 | Steady Grip | common | Hold LCAI for 7 days without letting any go |
| 10 | hold-2 | Cold Storage | common | Hold LCAI for 30 days without letting any go |
| 11 | hold-3 | Crystal Grip | rare | Hold LCAI for 90 days without letting any go |
| 12 | hold-4 | Diamond Hands | epic | Hold LCAI for 180 days without letting any go |
| 13 | hold-5 | Unbreakable | legendary | Hold LCAI for a year without letting any go |
| 14 | stack-1 | Shoreline | common | Hold 1,000 LCAI across both chains |
| 15 | stack-2 | Open Water | common | Hold 10,000 LCAI across both chains |
| 16 | stack-3 | Dolphin Pod | rare | Hold 100,000 LCAI across both chains |
| 17 | stack-4 | Abyssal Whale | epic | Hold 1 million LCAI across both chains |
| 18 | stack-5 | Leviathan | legendary | Hold 10 million LCAI across both chains |
| 19 | rank-1 | Citizen | common | Reach the top 10,000 LCAI holders |
| 20 | rank-2 | Gatekeeper | rare | Reach the top 2,500 LCAI holders |
| 21 | rank-3 | Court Member | rare | Reach the top 500 LCAI holders |
| 22 | rank-4 | High Council | epic | Reach the top 100 LCAI holders |
| 23 | rank-5 | Celestial Throne | legendary | Reach the top 10 LCAI holders |
| 24 | bridge-1 | First Crossing | common | Bridge LCAI once |
| 25 | bridge-2 | Star Ferry | rare | Bridge LCAI 5 times |
| 26 | bridge-3 | Event Horizon | epic | Bridge LCAI 25 times |
| 27 | worlds-1 | Dual Citizen | common | Send transactions on both Ethereum and Lightchain |
| 28 | worlds-2 | Split Stash | rare | Hold LCAI on both chains at once |
| 29 | worlds-3 | Double Shift | rare | Use both chains on the same day |
| 30 | swap-1 | First Trade | common | Make a swap |
| 31 | swap-2 | Tape Reader | rare | Make 25 swaps |
| 32 | swap-3 | Market Maven | epic | Make 100 swaps |
| 33 | pool-1 | Pool Party | rare | Add or remove liquidity |
| 34 | pool-2 | Tidekeeper | epic | Add or remove liquidity 10 times |
| 35 | forge-1 | Forge Visitor | common | Use a Lightchain launchpad |
| 36 | forge-2 | Hot Metal | rare | Use a launchpad 10 times |
| 37 | forge-3 | Forge Master | epic | Use a launchpad 50 times |
| 38 | ai-1 | Hello, Machine | common | Run an AI job on Lightchain |
| 39 | ai-2 | Prompt Runner | rare | Run 10 AI jobs on Lightchain |
| 40 | ai-3 | Void Whisperer | epic | Run 100 AI jobs on Lightchain |
| 41 | ai-4 | Ghost Operator | legendary | Run 1,000 AI jobs on Lightchain |
| 42 | streak-1 | Warming Up | common | Be active 3 days in a row |
| 43 | streak-2 | Full Week | rare | Be active 7 days in a row |
| 44 | streak-3 | Fortnight | epic | Be active 14 days in a row |
| 45 | streak-4 | Eternal Flame | legendary | Be active 30 days in a row |
| 46 | night-1 | Night Owl | common | Send a transaction between midnight and 5 am UTC |
| 47 | night-2 | Graveyard Shift | rare | Send 10 transactions between midnight and 5 am UTC |
| 48 | night-3 | Nocturne | epic | Send 50 transactions between midnight and 5 am UTC |
| 49 | return-1 | Back Again | common | Come back after 30 quiet days |
| 50 | return-2 | Long Slumber | rare | Come back after 90 quiet days |
| 51 | return-3 | Risen | epic | Come back after 180 quiet days |
| 52 | flip-1 | Paper Hands | common | Let LCAI go within a day of getting it |
| 53 | flip-2 | Hot Potato | rare | Let LCAI go within an hour of getting it |
| 54 | move-1 | Big Splash | rare | Move 100,000 LCAI in one go |
| 55 | move-2 | Tidal Wave | epic | Move 1 million LCAI in one go |
| 56 | move-3 | Sea Change | legendary | Move 10 million LCAI in one go |
| 57 | build-1 | Cornerstone | rare | Deploy a contract |
| 58 | build-2 | Master Builder | epic | Deploy 5 contracts |
| 59 | pioneer-1 | Early Settler | epic | Use Lightchain within 30 days of its launch |
| 60 | pioneer-2 | Genesis Week | legendary | Use Lightchain in its first week |
| 61 | launch-1 | Strike the Anvil | rare | Launch a coin on Lightchain |
| 62 | launch-2 | Serial Smith | epic | Launch 5 coins on Lightchain |
| 63 | gown-1 | Cap and Gown | legendary | Launch a coin that graduates to an exchange |
| 64 | gown-2 | Dynasty | legendary | Launch 3 coins that graduate |
| 65 | scout-1 | Early Believer | rare | Buy someone else's new coin that goes on to graduate |
| 66 | scout-2 | Talent Scout | epic | Buy 5 new coins that go on to graduate |
| 67 | scout-3 | Kingmaker | legendary | Buy 10 new coins that go on to graduate |
| 68 | push-1 | The Final Push | epic | Make the buy that graduates a coin |
| 69 | curve-1 | First Spark | common | Buy a coin on the launchpad |
| 70 | curve-2 | Full Rack | rare | Buy 10 different launchpad coins |
| 71 | curve-3 | The Whole Shop | epic | Buy 25 different launchpad coins |
| 72 | opener-1 | First in Line | rare | Be the first to buy someone else's new coin |
| 73 | fuel-1 | Furnace Fuel | epic | Trade 100,000 LCAI in all on the launchpad |
| 74 | fuel-2 | Volcano | legendary | Trade 1 million LCAI in all on the launchpad |
| 75 | quick-1 | Lightning Reflexes | epic | Buy someone else's new coin within a minute of its launch |
| 76 | crown-1 | Forge Royalty | epic | Be one of the 25 biggest traders on the launchpad |
| 77 | crown-2 | Lord of the Forge | legendary | Be one of the 5 biggest traders on the launchpad |
| 78 | wire-1 | Lights On | common | Make a swap on a Lightchain exchange |
| 79 | wire-2 | White Hot | epic | Make 50 swaps on Lightchain exchanges |
| 80 | flow-1 | Small Current | common | Trade 10,000 LCAI in all on Lightchain exchanges |
| 81 | flow-2 | Live Wire | rare | Trade 100,000 LCAI in all on Lightchain exchanges |
| 82 | flow-3 | Power Plant | epic | Trade 1 million LCAI in all on Lightchain exchanges |
| 83 | flow-4 | Supernova | legendary | Trade 10 million LCAI in all on Lightchain exchanges |
| 84 | glow-1 | Keeper of the Glow | rare | Put LCAI into a Lightchain pool |
| 85 | glow-2 | The Deep End | epic | Put 100,000 LCAI in all into Lightchain pools |
| 86 | lm-bet-1 | First Call | common | Make a prediction on LightMarket |
| 87 | lm-bet-2 | Regular | rare | Make 10 predictions on LightMarket |
| 88 | lm-bet-3 | Always at the Table | epic | Make 50 predictions on LightMarket |
| 89 | lm-win-1 | Called It | common | Get a LightMarket prediction right |
| 90 | lm-win-2 | Sharp Eye | rare | Get 5 LightMarket predictions right |
| 91 | lm-win-3 | The Oracle | legendary | Get 25 LightMarket predictions right |
| 92 | lm-hot-1 | Hot Hand | epic | Get 5 LightMarket predictions right in a row |
| 93 | lm-upset-1 | Against the Crowd | epic | Win a LightMarket prediction when most of the money was on the other side |
| 94 | lm-wrong-1 | Beautifully Wrong | common | Get a LightMarket prediction wrong |
| 95 | lm-ask-1 | Question Master | rare | Create a market on LightMarket |
| 96 | lm-ask-2 | House of Questions | epic | Create 10 markets on LightMarket |
| 97 | lm-pay-1 | Payday | rare | Collect 100 LCAI in LightMarket winnings |
| 98 | lm-pay-2 | Jackpot | legendary | Collect 1,000 LCAI in LightMarket winnings |
| 99 | lt-cook-1 | Home Cook | common | Share a recipe on LightTable |
| 100 | lt-cook-2 | Head Chef | rare | Share 5 recipes on LightTable |
| 101 | lt-cook-3 | Full Cookbook | epic | Share 20 recipes on LightTable |
| 102 | lt-taste-1 | Good Taste | common | Upvote someone's recipe on LightTable |
| 103 | lt-taste-2 | Food Critic | rare | Upvote 10 recipes on LightTable |
| 104 | lt-love-1 | Crowd Pleaser | rare | Get 5 upvotes on your LightTable recipes |
| 105 | lt-love-2 | Talk of the Town | epic | Get 25 upvotes on your LightTable recipes |
| 106 | lt-dish-1 | Signature Dish | legendary | Get 10 upvotes on a single LightTable recipe |
| 107 | lt-tip-1 | Compliments to the Chef | rare | Tip a cook on LightTable |
| 108 | lt-jar-1 | Tip Jar | rare | Get a tip on a LightTable recipe |
| 109 | ls-land-1 | Touchdown | common | Start an expedition in LightSurvivor |
| 110 | ls-land-2 | Veteran | rare | Start 5 expeditions in LightSurvivor |
| 111 | ls-land-3 | Hard to Kill | epic | Start 25 expeditions in LightSurvivor |
| 112 | ls-crew-1 | Squad Leader | rare | Bring a guest on a LightSurvivor expedition |
| 113 | ls-full-1 | No One Left Behind | epic | Bring 5 guests on one LightSurvivor expedition |
| 114 | dao-vote-1 | First Ballot | common | Vote on a DAO proposal |
| 115 | dao-vote-2 | Regular Voter | rare | Vote on 5 DAO proposals |
| 116 | dao-vote-3 | Pillar of the DAO | legendary | Vote on 50 DAO proposals, old DAO included |
| 117 | dao-speak-1 | Speak Up | common | Delegate your DAO votes to yourself or someone else |
| 118 | dao-why-1 | Show Your Reasons | rare | Give a written reason with a DAO vote |
| 119 | dao-old-1 | Old Guard | rare | Vote in the first DAO, on Ethereum |
| 120 | dao-trust-1 | Trusted Voice | epic | Have 5 wallets delegate their votes to you at once |
| 121 | dao-row-1 | Never Missed | epic | Vote on 10 Lightchain proposals in a row |
| 122 | dao-write-1 | On the Record | epic | Write a DAO proposal |
| 123 | dao-both-1 | Two Republics | epic | Vote in both the old DAO and the new one |
| 124 | dao-law-1 | Lawmaker | legendary | Write a Lightchain proposal that passes and is carried out |
| 125 | bk-sale-1 | Presale Paperwork | rare | Buy LCAI in the presale |
| 126 | bk-claim-1 | Claimed | common | Claim your presale bonus |
| 127 | bk-slow-1 | The Long Game | rare | Choose vesting for your presale bonus |
| 128 | bk-drip-1 | Drip by Drip | rare | Collect vested LCAI in 3 different months |
| 129 | bk-drip-2 | Every Last Drop | epic | Collect vested LCAI in 10 different months |
| 130 | bk-stake-1 | Under Lock and Key | common | Stake LCAI in the first staking contract |
| 131 | bk-work-1 | Clocked In | epic | Register a Lightchain worker |
| 132 | bk-scar-1 | Battle Scars | rare | Have your Lightchain worker slashed |
