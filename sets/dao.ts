import { VOTE, VOTE_WITH_REASON, calls, count, countMarks, events, lower, markOf, type DappSet, type Tally } from "../lib/setkit";

const GOVERNOR = "0xD216A0c0050EdC3a9E0449EcFDf178A1652b4b68", VOTES = "0x0000000000000000000000000000000000001001";
/** The first DAO ran on Ethereum. Its votes are read from each wallet's own transactions. */
const OLD_GOVERNOR = "0x6dfa413B5900a1a7947BC75E68AbBA093cB2492d", OLD_BALLOTS = "0x75F3D01c4D960FE986A598B7954A3b786B29cE49";
const PROPOSE = "0x7d5e81e2", DELEGATE = "0x5c19a95c", NOBODY = "0x0000000000000000000000000000000000000000";

/** Cards for taking part. No rule looks at which way anyone voted. */
export const dao: DappSet = {
  key: "dao", name: "DAO", contracts: [GOVERNOR, VOTES],
  events: events([
    "event ProposalCreated(uint256 proposalId, address proposer, address[] targets, uint256[] values, string[] signatures, bytes[] calldatas, uint256 voteStart, uint256 voteEnd, string description)",
    "event VoteCast(address indexed voter, uint256 proposalId, uint8 support, uint256 weight, string reason)",
    "event VoteCastWithParams(address indexed voter, uint256 proposalId, uint8 support, uint256 weight, string reason, bytes params)",
    "event ProposalExecuted(uint256 proposalId)",
    "event ProposalCanceled(uint256 proposalId)",
    "event DelegateChanged(address indexed delegator, address indexed fromDelegate, address indexed toDelegate)",
  ]),
  read: (event, a) => {
    if (event === "DelegateChanged") return { act: "delegate", wallet: lower(a.delegator), note: lower(a.toDelegate) };
    const ref = String(a.proposalId);
    if (event === "ProposalCreated") return { act: "proposal", wallet: lower(a.proposer), ref };
    if (event === "ProposalExecuted") return { act: "carried out", wallet: null, ref };
    if (event === "ProposalCanceled") return { act: "canceled", wallet: null, ref };
    return { act: "vote", wallet: lower(a.voter), ref, note: String(a.reason ?? "").trim() ? "reason" : "" };
  },
  metrics: (c) => {
    const votes = c.mine("vote"), oldVotes = calls(c, OLD_GOVERNOR, VOTE, VOTE_WITH_REASON), canceled = new Set(c.all("canceled").map((p) => p.ref));
    const written = c.mine("proposal").filter((p) => !canceled.has(p.ref)), own = new Set(written.map((p) => p.ref));
    // Longest run of proposals without missing one. Canceled proposals neither help nor hurt.
    const mine = new Map(votes.map((v) => [v.ref, v])), row: Tally = [];
    let run = 0;
    for (const p of c.all("proposal")) {
      if (canceled.has(p.ref)) continue;
      const v = mine.get(p.ref);
      run = v ? run + 1 : 0;
      if (v && run > row.length) row.push({ total: run, mark: markOf(v) });
    }
    // The most wallets that trusted this one at the same time.
    const now = new Set<string>(), trusted: Tally = [];
    for (const d of c.all("delegate")) {
      if (!d.wallet || d.wallet === c.me) continue;
      if (d.note === c.me) now.add(d.wallet); else now.delete(d.wallet);
      if (now.size > trusted.length) trusted.push({ total: now.size, mark: markOf(d) });
    }
    const first = votes[0] ? markOf(votes[0]) : null, firstOld = oldVotes[0];
    return {
      votes: countMarks(votes.map(markOf), oldVotes),
      reasons: countMarks(votes.filter((v) => v.note === "reason").map(markOf), oldVotes.filter((v) => v.method === VOTE_WITH_REASON)),
      old: countMarks(oldVotes),
      both: first && firstOld ? countMarks([first.ts > firstOld.ts ? first : firstOld]) : [],
      row, trusted,
      delegated: countMarks(c.mine("delegate").filter((d) => d.note !== NOBODY).map(markOf), calls(c, OLD_BALLOTS, DELEGATE)),
      written: countMarks(written.map(markOf), calls(c, OLD_GOVERNOR, PROPOSE)),
      passed: count(c.all("carried out").filter((p) => own.has(p.ref))),
    };
  },
  cards: [
    { key: "vote", metric: "votes", scene: "citadel", voice: "an usher at the door of a great hall",
      levels: [["First Ballot", "common", 1, "Vote on a DAO proposal"], ["Regular Voter", "rare", 5, "Vote on 5 DAO proposals"], ["Pillar of the DAO", "legendary", 50, "Vote on 50 DAO proposals, old DAO included"]] },
    { key: "speak", metric: "delegated", scene: "peaks", voice: "a shy speaker finding their voice", levels: [["Speak Up", "common", 1, "Delegate your DAO votes to yourself or someone else"]] },
    { key: "why", metric: "reasons", scene: "grove", voice: "a thoughtful scholar", levels: [["Show Your Reasons", "rare", 1, "Give a written reason with a DAO vote"]] },
    { key: "old", metric: "old", scene: "ruins", voice: "an old guard who remembers how it began", levels: [["Old Guard", "rare", 1, "Vote in the first DAO, on Ethereum"]] },
    { key: "trust", metric: "trusted", scene: "spire", voice: "a leader who listens more than they talk", levels: [["Trusted Voice", "epic", 5, "Have 5 wallets delegate their votes to you at once"]] },
    { key: "row", metric: "row", scene: "spiral", voice: "a clerk who has never missed a meeting", levels: [["Never Missed", "epic", 10, "Vote on 10 Lightchain proposals in a row"]] },
    { key: "write", metric: "written", scene: "shard", voice: "a stone carver starting a new tablet", levels: [["On the Record", "epic", 1, "Write a DAO proposal"]] },
    { key: "both", metric: "both", scene: "ruins", voice: "a traveler who has lived in two countries", levels: [["Two Republics", "epic", 1, "Vote in both the old DAO and the new one"]] },
    { key: "law", metric: "passed", scene: "citadel", voice: "a herald reading a new law to the crowd", levels: [["Lawmaker", "legendary", 1, "Write a Lightchain proposal that passes and is carried out"]] },
  ],
};
