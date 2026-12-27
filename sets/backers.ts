import { calls, count, countMarks, events, lower, type DappSet } from "../lib/setkit";

const WORKERS = "0x0000000000000000000000000000000000001002";
/** These three are on Ethereum, so they are read from each wallet's own transactions. */
const PRESALE = "0x7f5620c13b1644b4244114B465fA71Bd95F1d8Dc", CLAIM = "0x23aa6134a556eBcc7d1Bf1556BDfc7AD5EAba5E0", STAKING = "0x42545Ed06681Ef9406Cd6946E2fd6B615505aeF2";
/** The claim contract's source is not published. These are the codes for claim(), claimWithVesting() and claimVested(). */
const CLAIM_NOW = "0x4e71d92d", CLAIM_SLOW = "0x2e09eb67", COLLECT = "0xd01c44cd", BUY = "0x68f8fc10", STAKE = "0xe4833f5b";
const month = (ts: number) => new Date(ts * 1000).toISOString().slice(0, 7);

/** People who backed Lightchain early, with money, patience or a machine. */
export const backers: DappSet = {
  key: "bk", name: "Backers", contracts: [WORKERS],
  events: events([
    "event WorkerRegistered(address indexed worker, bytes encryptionPubKey)",
    "event WorkerRegistered(address worker, bytes encryptionPubKey)",
    "event WorkerSlashed(address indexed worker, uint256 amount, uint256 newStake)",
    "event WorkerSlashed(address worker, uint256 amount, uint256 newStake)",
  ]),
  read: (event, a) => ({ act: event === "WorkerRegistered" ? "worker" : "slash", wallet: lower(a.worker) }),
  metrics: (c) => {
    const seen = new Set<string>(), months = calls(c, CLAIM, COLLECT).filter((t) => !seen.has(month(t.ts)) && !!seen.add(month(t.ts)));
    return {
      presale: countMarks(calls(c, PRESALE, BUY)), claimed: countMarks(calls(c, CLAIM, CLAIM_NOW, CLAIM_SLOW)), slow: countMarks(calls(c, CLAIM, CLAIM_SLOW)),
      months: countMarks(months), staked: countMarks(calls(c, STAKING, STAKE)), worker: count(c.mine("worker")), slashed: count(c.mine("slash")),
    };
  },
  cards: [
    { key: "sale", metric: "presale", scene: "peaks", voice: "a clerk who kept every receipt", levels: [["Presale Paperwork", "rare", 1, "Buy LCAI in the presale"]] },
    { key: "claim", metric: "claimed", scene: "grove", voice: "a friendly bank teller", levels: [["Claimed", "common", 1, "Claim your presale bonus"]] },
    { key: "slow", metric: "slow", scene: "spire", voice: "a gardener who plants trees for later", levels: [["The Long Game", "rare", 1, "Choose vesting for your presale bonus"]] },
    { key: "drip", metric: "months", scene: "whale", voice: "someone patiently watching a tap drip",
      levels: [["Drip by Drip", "rare", 3, "Collect vested LCAI in 3 different months"], ["Every Last Drop", "epic", 10, "Collect vested LCAI in 10 different months"]] },
    { key: "stake", metric: "staked", scene: "shard", voice: "a vault keeper with a heavy ring of keys", levels: [["Under Lock and Key", "common", 1, "Stake LCAI in the first staking contract"]] },
    { key: "work", metric: "worker", scene: "spiral", voice: "a machinist proud of a noisy machine", levels: [["Clocked In", "epic", 1, "Register a Lightchain worker"]] },
    { key: "scar", metric: "slashed", scene: "ruins", voice: "a mechanic laughing about an old burn", levels: [["Battle Scars", "rare", 1, "Have your Lightchain worker slashed"]] },
  ],
};
