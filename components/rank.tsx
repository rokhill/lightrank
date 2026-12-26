import type { RankInfo } from "@/lib/types";

export function Rank({ r }: { r: RankInfo }) {
  if (r.rank) return <>#{r.rank.toLocaleString("en-US")}</>;
  const why = { contract: "Contract", empty: "No LCAI", below: "Unranked", pending: "Counting" }[r.reason ?? "below"];
  return <span className="muted">{why}</span>;
}
export const TierPill = ({ r }: { r: RankInfo }) => (r.tier ? <span className={`tier t-${r.tier}`}>{r.tier}</span> : <span className="muted">-</span>);

