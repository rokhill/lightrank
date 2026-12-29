/** Everything you can change without touching code lives here or in .env.local. */
const env = process.env;
const list = (v: string | undefined, d: string) => (v || d).split(",").map((s) => s.trim()).filter(Boolean);
const num = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) ? Number(v) : d);

export const config = {
  appName: env.NEXT_PUBLIC_APP_NAME || "LightRank",
  dbPath: env.DB_PATH || "./data/lightrank.db",
  ethRpc: list(env.ETH_RPC_URL, "https://ethereum-rpc.publicnode.com"),
  lcaiRpc: list(env.LCAI_RPC_URL, "https://rpc.mainnet.lightchain.ai"),
  /** Holder balances come from the token's Transfer logs, so this node must serve old logs. Most free ones refuse. */
  ethLogsRpc: list(env.ETH_LOGS_RPC_URL, "https://rpc.mevblocker.io"),
  /** Widest block range that node accepts in one log request. */
  ethLogsRange: num(env.ETH_LOGS_RANGE, 10_000),
  /** Where the first scan starts. It must be before the LCAI token was created. */
  ethStartBlock: num(env.ETH_START_BLOCK, 18_000_000),
  /** Etherscan-style explorers for wallet history, without a trailing slash or /api. */
  ethExplorerApi: env.ETH_EXPLORER_API || "https://api.routescan.io/v2/network/mainnet/evm/1/etherscan",
  lcaiExplorerApi: env.LCAI_EXPLORER_API || "https://mainnet.lightscan.app",
  ethExplorerKey: env.ETH_EXPLORER_KEY || "",
  priceUrl:
    env.PRICE_URL ||
    "https://api.coingecko.com/api/v3/simple/price?ids=ethereum,lightchain-ai&vs_currencies=usd",
  ai: {
    baseUrl: env.LIGHTCHAIN_API_URL || "https://chat-api.mainnet.lightchain.ai/v1",
    key: env.LIGHTCHAIN_API_KEY || "",
    /** Blank means: use the first model the network is serving right now. */
    model: env.LIGHTCHAIN_MODEL || "",
    dailyLimit: num(env.AI_DAILY_LIMIT, 500),
    cardsPerSync: num(env.AI_CARDS_PER_SYNC, 6),
  },
  rank: {
    refreshHours: num(env.RANK_REFRESH_HOURS, 6),
    maxPages: num(env.RANK_MAX_PAGES, 1000),
    /** Balances under this are dust and end the crawl. */
    minLcai: num(env.RANK_MIN_LCAI, 1),
    /** On Ethereum only the biggest holders are checked for contract code. Smaller ones are treated as wallets. */
    contractCheck: num(env.RANK_CONTRACT_CHECK, 3000),
  },
  week: {
    /** Smallest move that makes the weekly list, in LCAI. */
    minLcai: num(env.BIG_MOVE_LCAI, 500_000),
    /** Large Lightchain wallets whose transfers are read for the list. */
    wallets: num(env.BIG_MOVE_WALLETS, 200),
    /** Optional. When set, the recap is posted to this Discord channel once a week. */
    discord: env.DISCORD_WEBHOOK_URL || "",
    ideas: env.IDEAS_WEBHOOK_URL || "",
    publicUrl: (env.PUBLIC_URL || "").replace(/\/$/, ""),
  },
  /** Where the card game answers, so binders can show fight records. */
  gameApi: (env.GAME_API_URL || "http://localhost:3140").replace(/\/$/, ""),
  /** Transactions read per list, per chain. */
  historyLimit: num(env.HISTORY_LIMIT, 2000),
  demo: env.DEMO === "1",
};
