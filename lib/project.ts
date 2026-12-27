/**
 * Wallets and contracts that belong to the Lightchain project or its DAO, community wallets, and how each one is known.
 * Only add an address with proof anyone can check. `npm run check` asks the chain about every link in OWNERSHIP below.
 */
export type ProjectGroup = "Treasury and reserves" | "Community wallets" | "Bridge and markets" | "Operations" | "Protocol contracts" | "Governance" | "Earlier contracts";
export interface ProjectEntry { address: string; name: string; group: ProjectGroup; chains: ("eth" | "lcai")[]; proof: string }

const e = (group: ProjectGroup, rows: [address: string, name: string, chains: "eth" | "lcai" | "both", proof: string][]): ProjectEntry[] =>
  rows.map(([address, name, c, proof]) => ({ address, name, group, chains: c === "both" ? ["lcai", "eth"] : [c], proof }));

export const PROJECT: ProjectEntry[] = [
  ...e("Treasury and reserves", [
    ["0x786eDe8C42Ca54E54c9dCECa9b30052CF4743389", "DAO Treasury", "lcai", "Listed in the Lightchain docs. Its owner on chain is the DAO Timelock."],
    ["0xf73712d45137C2aEfD063032b208198909a28c57", "Protocol Safe", "lcai", "Listed in the Lightchain docs. It owns the protocol contracts and needs 3 of 5 signers."],
    ["0x48C6570f000212E2Bfc1f38311Ca4b210987A160", "Genesis Deployer", "lcai", "Listed in the Lightchain docs. It held the coins Lightchain launched with and sent 9.967 billion LCAI to the Lightchain Deployer."],
    ["0x000000000000000000000000000000000000dEaD", "Burn address", "both", "The standard address nobody can spend from."],
  ]),
  ...e("Community wallets", [
    ["0xFc21263493BD8EBD99C8E4A9Fc249A5087A6e047", "DUNA Clearing House Safe", "lcai", "A community wallet run by the marketing group. It sells LCAI to pay DAO contractors. Named in passed DAO proposals and the DUNA's public ledger. Needs 3 of 5 signers."],
    ["0xba69032451D2682b413d18422cef40781af32755", "DUNA Clearing House Safe (Ethereum)", "eth", "A community wallet run by the marketing group. It sells LCAI to pay DAO contractors. Named in passed DAO proposals and the DUNA's public ledger. Needs 3 of 5 signers."],
  ]),
  ...e("Bridge and markets", [
    ["0x01f80bb8e78e79881E8Ec7832fB6C2c59f64e353", "Bridge Vault", "eth", "Used by bridge.lightchain.ai. It locks LCAI on Ethereum and its route points to the Lightchain side."],
    ["0xEc7096A3116EE769457C939617375Ec1785AA6f1", "Bridge (Lightchain side)", "lcai", "Used by bridge.lightchain.ai. Its route points to the Ethereum side."],
    ["0xa95bcCE605Fd9A6ed570f33E5004aF9de4946365", "Bridge Owner Safe", "eth", "It owns the Ethereum bridge contract."],
    ["0x91961D28700c6524C74C4C660A3EA236550d0b27", "Buy and Bridge Zap", "eth", "Used by lightchain.ai and bridge.lightchain.ai."],
    ["0x0D047a370611437a1B8e6c2a95eA36f69fdDa3Be", "Uniswap V3 pool", "eth", "The LCAI and WETH pool. Listed by the Lightchain team."],
    ["0xBA502917c3F7233F9100f9430f4048a224A7D8DE", "Core DEX Factory", "lcai", "Named in a passed DAO proposal. Its fee setter is the DAO Timelock."],
    ["0x1f94c0A6Cf48D3075f9713A79f87FA4eEdAF7021", "Core DEX Router", "lcai", "Named in a passed DAO proposal. It uses the Core DEX factory."],
    ["0xeBf97f16d843bFD9d9E6B1857B4C00d94ca7e2B2", "Core DEX Wrapped LCAI", "lcai", "Named in a passed DAO proposal. The Core DEX router uses it."],
    ["0x9cA8530CA349c966Fe9ef903Df17a75B8A778927", "LCAI Token", "eth", "Listed in the Lightchain docs. Verified contract."],
  ]),
  ...e("Operations", [
    ["0xfbE810101064E326f871bf20576d8e42C75d5Dd7", "Lightchain Deployer", "both", "It created the LCAI token and owns the claim and presale contracts. Who holds the key is not public."],
    ["0x724E8d61b0AdbE2becc6a74c97560A0961a45268", "Dev Operations", "both", "Named in a passed DAO proposal for development work, and paid by the Treasury on chain."],
    ["0xfdf1b4Ba523e809F1698c7214F0A5E98a396f44a", "DUNA Operating Wallet (Quantum Counsel)", "both", "Named in passed DAO proposals, and paid by the Treasury on chain."],
    ["0x8fECcC2cc21B901E11620070B19A51F50e409130", "DUNA Payments Wallet (Quantum Counsel)", "both", "Named in passed DAO proposals."],
    ["0x575a91F28fcEE08358917565996a8BDB54f0a8d2", "Bridge Deployer", "both", "It created both bridge contracts."],
    ["0xDF683230C9Ee707f9d28bCDD9Ccd9E752Fe22a38", "Core DEX Deployer", "lcai", "Named in a passed DAO proposal. It created the Core DEX factory."],
    ["0x1250Fc88c86469DfA4BCd429c0a20d49F884df45", "API Job Submitter", "lcai", "Listed on the docs payment page."],
    ["0x3e84c3957f1752A8e66D33649acCF3a6780C84Cd", "Per-call Payment Service", "lcai", "Listed on the docs per-call payments page."],
    ["0xED60d14E586219D7c984bDf0AA720a6Bd96B5F73", "Disputer", "lcai", "Listed in the Lightchain docs. The AI Config contract names it."],
  ]),
  ...e("Protocol contracts", [
    ["0xfB15F90298e4CcD7106E76fFB5e520315cC42B0b", "AI Job Registry", "lcai", "Listed in the Lightchain docs. Owned by the Protocol Safe."],
    ["0x24D11533C354092ed6E18b964257819cE78Ce77D", "AI Config", "lcai", "Listed in the Lightchain docs. Owned by the Protocol Safe."],
    ["0xfFFCed75eF4Cdae0Cc33A27Bb46531B957a9f4e7", "Session Manager", "lcai", "Listed in the Lightchain docs. The AI Config contract names it."],
    ["0x121acA4d516F8989fD509b489ccbF9cbC1F279C9", "Reputation Registry", "lcai", "Listed in the Lightchain docs. Owned by the Protocol Safe."],
    ["0x0000000000000000000000000000000000001002", "Worker Registry (worker stakes)", "lcai", "Listed in the Lightchain docs. Owned by the Protocol Safe."],
    ["0x0000000000000000000000000000000000001004", "Fee Pool", "lcai", "Listed in the Lightchain docs. Owned by the Protocol Safe."],
    ["0x4242424242424242424242424242424242424242", "Validator Deposits", "lcai", "Listed in the Lightchain docs."],
  ]),
  ...e("Governance", [
    ["0xD216A0c0050EdC3a9E0449EcFDf178A1652b4b68", "Governor", "lcai", "Listed in the Lightchain docs. It acts through the DAO Timelock."],
    ["0xc783376c8237E8f1ed17d825CE7CBB4c22e3cAE5", "Governance Timelock", "lcai", "Listed in the Lightchain docs. It owns the DAO Treasury."],
    ["0x0000000000000000000000000000000000001001", "Native Votes", "lcai", "Listed in the Lightchain docs. The Governor counts votes with it."],
  ]),
  ...e("Earlier contracts", [
    ["0x42545Ed06681Ef9406Cd6946E2fd6B615505aeF2", "Staking (deprecated)", "eth", "Verified contract that stakes LCAI. The Lightchain team lists it as deprecated."],
    ["0x23aa6134a556eBcc7d1Bf1556BDfc7AD5EAba5E0", "Claim Contract", "eth", "Used by lightchain.ai for bonus claims. Owned by the Lightchain Deployer."],
    ["0x7f5620c13b1644b4244114B465fA71Bd95F1d8Dc", "Presale (closed)", "eth", "Verified contract used by lightchain.ai. Owned by the Lightchain Deployer."],
    ["0x75F3D01c4D960FE986A598B7954A3b786B29cE49", "LCAI-B ballots (old DAO)", "eth", "Verified contract that wraps LCAI. The old DAO counted votes with it."],
    ["0x07A716a551E5f4CA7D6C71Da9dF1cb1429Dba826", "Old DAO Treasury", "eth", "Listed on ballots.lightchain.ai. Owned by the old DAO's timelock."],
    ["0x6dfa413B5900a1a7947BC75E68AbBA093cB2492d", "Old DAO Governor", "eth", "Listed on ballots.lightchain.ai."],
    ["0xbE1c37F8C4DA77dD06F4A8AC5098Ec70273093d7", "Old DAO Timelock", "eth", "Listed on ballots.lightchain.ai. It owns the old DAO's treasury."],
    ["0x69208807e16DC779073CbC65065f3CEe449Ffe41", "Old DAO Deployer", "eth", "It created the old DAO's contracts."],
  ]),
];
const BY = new Map(PROJECT.map((p) => [p.address.toLowerCase(), p]));
export const projectEntry = (address: string) => BY.get(address.toLowerCase()) ?? null;

const at = (name: string) => PROJECT.find((p) => p.name === name)!.address;
/** What the contracts themselves should say. Each line is a question the check asks the chain. */
export const OWNERSHIP: [chain: "eth" | "lcai", contract: string, fn: string, expected: string | number][] = [
  ["lcai", at("DAO Treasury"), "owner()", at("Governance Timelock")],
  ["lcai", at("Governor"), "timelock()", at("Governance Timelock")],
  ["lcai", at("Governor"), "token()", at("Native Votes")],
  ["lcai", at("Protocol Safe"), "getThreshold()", 3],
  ["lcai", at("DUNA Clearing House Safe"), "getThreshold()", 3],
  ["eth", at("DUNA Clearing House Safe (Ethereum)"), "getThreshold()", 3],
  ...["AI Job Registry", "AI Config", "Reputation Registry", "Worker Registry (worker stakes)", "Fee Pool"].map((n): ["lcai", string, string, string] => ["lcai", at(n), "owner()", at("Protocol Safe")]),
  ["lcai", at("AI Config"), "getDisputerAddress()", at("Disputer")],
  ["lcai", at("AI Config"), "getSessionManagerAddress()", at("Session Manager")],
  ["lcai", at("Core DEX Factory"), "feeToSetter()", at("Governance Timelock")],
  ["lcai", at("Core DEX Router"), "factory()", at("Core DEX Factory")],
  ["lcai", at("Core DEX Router"), "WETH()", at("Core DEX Wrapped LCAI")],
  ["eth", at("Bridge Vault"), "wrappedToken()", at("LCAI Token")],
  ["eth", at("Bridge Vault"), "owner()", at("Bridge Owner Safe")],
  ["eth", at("Uniswap V3 pool"), "token0()", at("LCAI Token")],
  ["eth", at("Buy and Bridge Zap"), "LCAI()", at("LCAI Token")],
  ["eth", at("Staking (deprecated)"), "stakingToken()", at("LCAI Token")],
  ["eth", at("Claim Contract"), "owner()", at("Lightchain Deployer")],
  ["eth", at("Presale (closed)"), "owner()", at("Lightchain Deployer")],
  ["eth", at("LCAI-B ballots (old DAO)"), "underlying()", at("LCAI Token")],
  ["eth", at("Old DAO Treasury"), "owner()", at("Old DAO Timelock")],
  ["eth", at("Old DAO Governor"), "timelock()", at("Old DAO Timelock")],
  ["eth", at("Old DAO Governor"), "token()", at("LCAI-B ballots (old DAO)")],
];
