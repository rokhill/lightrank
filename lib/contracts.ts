import { toFunctionSelector } from "viem";
import { SETS } from "../sets";
import { PROJECT, projectEntry } from "./project";
import type { Chain } from "./types";

const a = (s: string) => s.toLowerCase();

/** LCAI as an ERC-20 on Ethereum. On Lightchain it is the native coin and has no contract. */
export const LCAI_TOKEN = a("0x9cA8530CA349c966Fe9ef903Df17a75B8A778927");
/** The official Hyperlane route. The Ethereum side locks LCAI that circulates on Lightchain. */
export const BRIDGE_ETH = a("0x01f80bb8e78e79881E8Ec7832fB6C2c59f64e353");
export const BRIDGE_LCAI = a("0xEc7096A3116EE769457C939617375Ec1785AA6f1");
/** One-transaction ETH to native LCAI swap and bridge. */
export const LCAI_ZAP = a("0x91961D28700c6524C74C4C660A3EA236550d0b27");
export const UNISWAP_POOL = a("0x0D047a370611437a1B8e6c2a95eA36f69fdDa3Be");
export const JOB_REGISTRY = a("0xfB15F90298e4CcD7106E76fFB5e520315cC42B0b");

/** The launchpad contracts, newest first. */
export const FORGES = [a("0xB4Ba841e14943184840A939134ffc5c8Ab9403E1"), a("0x17b48A0070DC048E81f7104a1bA65F937BbD8D94")];

type Role = "dex" | "liquidity" | "launchpad" | "bridge" | "ai" | "infra";
interface Known { name: string; role: Role }

export const KNOWN: Record<Chain, Record<string, Known>> = {
  eth: {
    [LCAI_TOKEN]: { name: "LCAI token", role: "infra" },
    [BRIDGE_ETH]: { name: "LCAI Bridge", role: "bridge" },
    [LCAI_ZAP]: { name: "LCAI Zap", role: "bridge" },
    [a("0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D")]: { name: "Uniswap V2", role: "dex" },
    [a("0xE592427A0AEce92De3Edee1F18E0157C05861564")]: { name: "Uniswap V3", role: "dex" },
    [a("0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45")]: { name: "Uniswap", role: "dex" },
    [a("0x3fC91A3afd70395Cd496C647d5a6CC9D4B2b7FAD")]: { name: "Uniswap", role: "dex" },
    [a("0x66a9893cC07D91D95644AEDD05D03f95e1dBA8Af")]: { name: "Uniswap", role: "dex" },
    [a("0x1111111254EEB25477B68fb85Ed929f73A960582")]: { name: "1inch", role: "dex" },
    [a("0x111111125421cA6dc452d289314280a0f8842A65")]: { name: "1inch", role: "dex" },
    [a("0xC36442b4a4522E871399CD717aBDD847Ab11FE88")]: { name: "Uniswap V3 positions", role: "liquidity" },
    [a("0x42545Ed06681Ef9406Cd6946E2fd6B615505aeF2")]: { name: "LCAI Staking (deprecated)", role: "infra" },
    [a("0x75F3D01c4D960FE986A598B7954A3b786B29cE49")]: { name: "LCAI-B governance token", role: "infra" },
    [a("0x0d047a370611437a1b8e6c2a95ea36f69fdda3be")]: { name: "Uniswap V3 pool", role: "infra" },
    [a("0x6d2932c1dfa8fe4494c3e7350b0f13547038b9fa")]: { name: "Safe multisig, owner not confirmed", role: "infra" },
  },
  lcai: {
    [BRIDGE_LCAI]: { name: "LCAI Bridge", role: "bridge" },
    [JOB_REGISTRY]: { name: "Lightchain AI jobs", role: "ai" },
    [a("0x0fA126B579eA894baD98D89815B3494640d29ac6")]: { name: "Filament", role: "dex" },
    [a("0x1f94c0A6Cf48D3075f9713A79f87FA4eEdAF7021")]: { name: "Lightchain DEX", role: "dex" },
    [a("0xB4Ba841e14943184840A939134ffc5c8Ab9403E1")]: { name: "Filament Forge", role: "launchpad" },
    [a("0x17b48A0070DC048E81f7104a1bA65F937BbD8D94")]: { name: "Filament Forge", role: "launchpad" },
    [a("0xD73cedfc5b894323BdB18A1e31E7BB186fCe5F64")]: { name: "Wrapped LCAI", role: "infra" },
  },
};

/** The few shown on the home page's Project tab. The full list, with proof for each, is in lib/project.ts. */
export const PROJECT_WALLETS: { address: string; name: string }[] = ["DAO Treasury", "Bridge Vault", "Protocol Safe", "Lightchain Deployer", "Staking (deprecated)", "Claim Contract", "AI Job Registry"]
  .map((name) => PROJECT.find((p) => p.name === name)!).map(({ address, name }) => ({ address, name }));

export function labelFor(address: string | null): string | null {
  if (!address) return null;
  const k = a(address);
  return projectEntry(k)?.name ?? KNOWN.eth[k]?.name ?? KNOWN.lcai[k]?.name ?? SETS.find((s) => [...s.contracts, ...(s.wallets ?? [])].some((w) => a(w) === k))?.name ?? null;
}

/** LCAI held for other people (traders, stakers, voters and users), and community wallets that spend it. It stays in the circulating supply. */
const HOLDS_FOR_OTHERS = new Set(["Uniswap V3 pool", "Buy and Bridge Zap", "Core DEX Router", "Core DEX Wrapped LCAI", "LCAI Token", "AI Job Registry", "Session Manager", "Worker Registry (worker stakes)", "Validator Deposits", "Native Votes", "Staking (deprecated)", "LCAI-B ballots (old DAO)", "DUNA Clearing House Safe", "DUNA Clearing House Safe (Ethereum)"]);
const APART = new Set(["Burn address", "Bridge Vault", "Bridge (Lightchain side)"]);
/** Taken off the circulating supply: every other project wallet, including the claim contract, whose LCAI nobody has collected yet. */
export const NOT_CIRCULATING: { address: string; name: string }[] = PROJECT.filter((p) => !HOLDS_FOR_OTHERS.has(p.name) && !APART.has(p.name)).map(({ address, name }) => ({ address: a(address), name }));

/** Never ranked: contracts, and anything that belongs to the project. The bridge vault matters most: counting it would count bridged LCAI twice. */
export const NOT_RANKED = new Set([
  "0x0000000000000000000000000000000000000000",
  "0x000000000000000000000000000000000000dead",
  BRIDGE_ETH, BRIDGE_LCAI, LCAI_TOKEN, JOB_REGISTRY,
  ...PROJECT.map((p) => a(p.address)),
]);

const T = "address,uint256,uint256,uint256,address,uint256";
export const LIQUIDITY_SELECTORS = new Set<string>([
  "addLiquidity(address,address,uint256,uint256,uint256,uint256,address,uint256)",
  `addLiquidityETH(${T})`,
  "removeLiquidity(address,address,uint256,uint256,uint256,address,uint256)",
  `removeLiquidityETH(${T})`,
  "removeLiquidityWithPermit(address,address,uint256,uint256,uint256,address,uint256,bool,uint8,bytes32,bytes32)",
  "removeLiquidityETHWithPermit(address,uint256,uint256,uint256,address,uint256,bool,uint8,bytes32,bytes32)",
  "removeLiquidityETHSupportingFeeOnTransferTokens(address,uint256,uint256,uint256,address,uint256)",
].map((s) => toFunctionSelector(s)));
export const APPROVE = "0x095ea7b3";
