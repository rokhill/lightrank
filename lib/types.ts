export type MoveKind = "buy" | "sell" | "add_liquidity" | "remove_liquidity" | "to_lightchain" | "to_ethereum" | "burn" | "transfer";
export interface Move { chain: Chain; hash: string; ts: number; from: string; to: string; fromLabel: string | null; toLabel: string | null; lcai: number; kind: MoveKind }
export interface CoinNote { symbol: string; did: "launched" | "bought" | "sold" }
export interface WeekTotals { bought: number; sold: number; buys: number; sells: number; toLightchain: number; toEthereum: number; transfers: number }
export interface WeekReport { at: number; min: number; totals: WeekTotals; forge: { launched: number; graduated: number; volume: number } | null; moves: Move[]; recap: AiNote | null }
export interface AiNote { text: string; proof: AiProof; stray?: string[] }
export interface SupplyLine { address: string; name: string | null; eth: number; lcai: number }
/** Everything on one chain, and what is left once the bridge, burned LCAI and project wallets are taken off. */
export interface SupplyChain { all: number; bridge: number; burned: number; project: number; circulating: number }
export interface SupplyReport {
  at: number; circulating: number; max: number; eth: SupplyChain; lcai: SupplyChain;
  /**
   * Launch coins held in project wallets. Lightchain started with its own 10 billion so the bridge had coins to release.
   * These were never put behind the bridge, so no LCAI on Ethereum backs them and they are not part of the supply.
   */
  unmatched: number;
  /** The 10 billion, with every LCAI counted once: public, held by the treasury and project, or burned. */
  reserve: { eth: number; lcai: number }; burned: number;
  /** CoinGecko's formula for coins on two chains: the Ethereum total, less burned LCAI and project wallets on both chains. */
  fromTotal: number;
  /** Project wallets, taken off. */
  project: SupplyLine[];
  /** Who holds the circulating LCAI. These three add up to it. */
  wallets: number; contracts: SupplyLine[]; otherContracts: number;
  previous: { at: number; circulating: number } | null; note: { text: string; proof: AiProof } | null;
}
export type Chain = "eth" | "lcai";
export type Rarity = "common" | "rare" | "epic" | "legendary";
export type Tier = "Violet" | "Gold" | "Silver" | "Bronze";

export type Kind =
  | "send" | "receive" | "bridge" | "swap" | "liquidity" | "launchpad"
  | "ai_job" | "deploy" | "approve" | "call";

/** One thing a wallet did. A bridge transfer is one event even though it touches both chains. */
export interface WalletEvent {
  chain: Chain;
  hash: string;
  ts: number;
  kind: Kind;
  dir: "in" | "out" | "none";
  /** LCAI moved, in whole coins. */
  lcai: number;
  /** ETH moved, in whole coins. */
  eth: number;
  peer: string | null;
  peerLabel: string | null;
  failed: boolean;
  /** The wallet signed this one itself. */
  sent: boolean;
  /** Calls to the project's own contracts only: which function was used. */
  method?: string;
  /** Bridge only: where it was going, and the matching transaction there once it lands. */
  toChain?: Chain;
  landedHash?: string;
  landedTs?: number;
  /** Launchpad only: which coin, and what was done with it. */
  coin?: CoinNote;
}

export interface Balances {
  ethNative: number;
  lcaiOnEth: number;
  lcaiNative: number;
  lcaiTotal: number;
  usd: number | null;
}

export interface RankInfo {
  /** Null when unranked: a contract, no LCAI, or below what the snapshot covers. */
  rank: number | null;
  tier: Tier | null;
  of: number;
  reason: "contract" | "empty" | "below" | "pending" | null;
}

export interface CardStats { txns: number; volumeUsd: number | null; streak: number; partial: boolean }

export interface AiProof {
  model: string; jobId: string; txHash: string | null; worker: string | null; at: number;
}

export interface WalletCard {
  id: string;
  no: number;
  title: string;
  family: string;
  /** Core, or the dApp the card belongs to. */
  set: string;
  rarity: Rarity;
  art: string;
  /** The card has its own picture, so it is shown exactly as drawn. */
  ownArt: boolean;
  unlock: string;
  unlocked: boolean;
  unlockedAt: number | null;
  /** True when the date is when we first saw it, not an on-chain time. */
  observed: boolean;
  evidence: { chain: Chain; hash: string } | null;
  progress: { have: number; need: number } | null;
  rank: number | null;
  stats: CardStats | null;
  flavor: string | null;
  writing: "idle" | "writing" | "done" | "failed";
  proof: AiProof | null;
}

export interface WalletSummary {
  address: string;
  isContract: boolean;
  label: string | null;
  balances: Balances;
  rank: RankInfo;
  chains: Chain[];
  lastActivity: number | null;
  unlocked: number;
  totalCards: number;
  newest: WalletCard | null;
  warnings: string[];
}

export interface WalletDetail extends WalletSummary {
  cards: WalletCard[];
  stats: CardStats;
  brief: { text: string; proof: AiProof } | null;
}

export interface FeedItem extends WalletEvent { address: string }

export interface RankRow { rank: number; address: string; label: string | null; eth: number; lcai: number; total: number; tier: Tier }

export interface AppStatus {
  aiReady: boolean;
  aiUsedToday: number;
  aiDailyLimit: number;
  demo: boolean;
  snapshot: { at: number; holders: number; complete: boolean } | null;
  snapshotRunning: boolean;
  snapshotError: string | null;
  price: { eth: number; lcai: number; at: number } | null;
  project: { address: string; name: string }[];
}
