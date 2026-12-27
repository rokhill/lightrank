"use client";
import Link from "next/link";
import { useState } from "react";
import { Rank, TierPill } from "@/components/rank";
import { useApp } from "@/components/Shell";
import { ago, amount, call, short, useApi, useSaved } from "@/components/store";
import type { RankRow, WalletSummary } from "@/lib/types";

export default function Ranks() {
  const { tracked, status } = useApp(), saved = useSaved();
  const [page, setPage] = useState(1);
  const { data, error } = useApi<{ rows: RankRow[]; total: number; size: number }>(`/api/ranks?page=${page}`, 120_000);
  const { data: official } = useApi<{ entries: { address: string; name: string; eth: number; lcai: number }[] }>("/api/project"), [all, setAll] = useState(false);
  const project = (official?.entries ?? []).filter((x) => x.eth + x.lcai >= 1).sort((a, b) => b.eth + b.lcai - a.eth - a.lcai);
  const [q, setQ] = useState(""), [hit, setHit] = useState<WalletSummary | null>(null), [msg, setMsg] = useState("");
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / 50));
  const find = async (e: React.FormEvent) => {
    e.preventDefault(); setHit(null);
    if (!/^0x[0-9a-f]{40}$/i.test(q.trim())) return setMsg("Paste a full wallet address, starting with 0x");
    setMsg("Reading both chains...");
    try { const r = await call<{ wallets: WalletSummary[] }>(`/api/wallets?addresses=${q.trim()}`); if (!r.wallets[0]) throw new Error("That wallet could not be read. Try again in a minute."); setHit(r.wallets[0]); setMsg(""); } catch (x) { setMsg((x as Error).message); }
  };
  return (
    <div className="page">
      <h1>LCAI ranks</h1>
      <p className="lede">Each wallet's LCAI on Ethereum and Lightchain, added together. Project wallets are shown first and do not take a rank. Other contracts are left out.{status?.snapshot ? ` ${status.snapshot.holders.toLocaleString("en-US")} wallets counted ${ago(status.snapshot.at / 1000)}.` : ""}</p>
      <form className="find" onSubmit={find}><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find any wallet's rank, 0x..." spellCheck={false} aria-label="Wallet address" /><button className="btn">Find rank</button></form>
      {msg ? <p className="nudge" role="status">{msg}</p> : null}
      {hit ? <Link href={`/binder/${hit.address}`} className="hit"><b><Rank r={hit.rank} /></b><TierPill r={hit.rank} /><span>{short(hit.address)}</span><span>{amount(hit.balances.lcaiTotal)} LCAI</span><span>{hit.unlocked} cards</span></Link> : null}
      {!data?.rows.length ? <p className="empty box">{error ?? (status?.snapshotRunning ? "Counting every LCAI holder on both chains. The first count can take several minutes." : status?.snapshotError ?? "No count yet. It starts on its own shortly after the server does.")}</p> : (
        <div className="table ranks" role="table" aria-label="LCAI ranks">
          <div className="tr th" role="row"><span>Rank</span><span>Wallet</span><span>Tier</span><span>Lightchain</span><span>Ethereum</span><span>Combined LCAI</span></div>
          {page === 1 ? project.slice(0, all ? undefined : 5).map((x) => (
            <Link href={`/binder/${x.address}`} className="tr proj" role="row" key={x.address}>
              <span className="r-no">-</span><span className="r-who">{x.name}</span><span><i className="tier t-Project">{x.name.startsWith("DUNA") ? "Community" : "Project"}</i></span><span className="r-l">{amount(x.lcai)}</span><span className="r-e">{amount(x.eth)}</span><b className="r-t">{amount(x.eth + x.lcai)}</b></Link>)) : null}
          {page === 1 && project.length ? <p className="projmore">{project.length > 5 ? <button className="textbtn" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${project.length} project wallets`}</button> : null}<Link className="textbtn" href="/project">How we know</Link></p> : null}
          {data.rows.map((r) => { const t = tracked.find((x) => x.address === r.address); return (
            <Link href={`/binder/${r.address}`} className={`tr ${t ? "mark" : ""}`} role="row" key={r.address}>
              <span className="r-no">#{r.rank.toLocaleString("en-US")}</span><span className="r-who">{t?.name ?? r.label ?? short(r.address)}{saved.mine === r.address ? <i className="you">You</i> : null}</span>
              <span><i className={`tier t-${r.tier}`}>{r.tier}</i></span><span className="r-l">{amount(r.lcai)}</span><span className="r-e">{amount(r.eth)}</span><b className="r-t">{amount(r.total)}</b></Link>); })}
        </div>)}
      {pages > 1 ? <div className="pager"><button className="btn ghost sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page.toLocaleString("en-US")} of {pages.toLocaleString("en-US")}</span><button className="btn ghost sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button></div> : null}
    </div>
  );
}
