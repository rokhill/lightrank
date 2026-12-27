"use client";
import Link from "next/link";
import { ago, short, useApi } from "@/components/store";
import { Chains } from "@/components/icons";
import type { ProjectEntry } from "@/lib/project";

type Row = ProjectEntry & { eth: number; lcai: number };
export default function Project() {
  const { data, error } = useApi<{ at: number | null; entries: Row[] }>("/api/project");
  const groups = [...new Set(data?.entries.map((x) => x.group))];
  return (
    <div className="page">
      <h1>Project and community wallets</h1>
      <p className="lede">Wallets and contracts that belong to Lightchain or its DAO, plus community wallets, and how we know. None of them are ranked.{data?.at ? ` LCAI amounts counted ${ago(data.at / 1000)}.` : ""}</p>
      {!data ? <p className="empty box">{error ?? "Loading..."}</p> : groups.map((g) => (
        <section key={g} className="pgroup">
          <h2>{g}</h2>
          <div className="feed">{data.entries.filter((x) => x.group === g).map((x) => (
            <div className="p-row" key={x.address}>
              <Chains chains={x.chains} />
              <span className="p-what"><b><Link href={`/binder/${x.address}`}>{x.name}</Link></b><small>{x.proof}</small></span>
              <span className="p-side"><b>{x.eth + x.lcai >= 1 ? `${Math.round(x.eth + x.lcai).toLocaleString("en-US")} LCAI` : null}</b>
                <a href={`${x.chains[0] === "eth" ? "https://etherscan.io" : "https://mainnet.lightscan.app"}/address/${x.address}`} target="_blank" rel="noreferrer">{short(x.address)}</a></span>
            </div>))}</div>
        </section>))}
      <p className="nudge">Know one that is missing, or see a mistake? <a className="textbtn" href="https://github.com/rokhill/lightrank/issues/new" target="_blank" rel="noreferrer">Tell us, with proof</a></p>
    </div>
  );
}
