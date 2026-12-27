"use client";
import Link from "next/link";
import { useState } from "react";
import { useApp } from "@/components/Shell";
import { ChainIcon } from "@/components/icons";
import { ago, txUrl, useApi, usd } from "@/components/store";
import type { SupplyLine, SupplyReport } from "@/lib/types";

const n = (x: number) => Math.round(x).toLocaleString("en-US");
const b = (x: number) => (x >= 1e7 ? `${(x / 1e9).toFixed(2)}B` : x >= 1e5 ? `${(x / 1e6).toFixed(1)}M` : n(x));
const both = (l: SupplyLine) => l.eth + l.lcai;
const add = (l: SupplyLine[]) => l.reduce((t, x) => t + both(x), 0);
/** The biggest few by name, and the rest as one line. */
const List = ({ rows, rest, restName }: { rows: [string, number][]; rest: number; restName: string }) => (
  <dl className="sum">{rows.map(([name, v]) => <div key={name}><dt>{name}</dt><dd>{n(v)}</dd></div>)}{rest >= 1 ? <div><dt>{restName}</dt><dd>{n(rest)}</dd></div> : null}</dl>
);

export default function Supply() {
  const { status } = useApp();
  const { data, error } = useApi<{ supply: SupplyReport | null; price: number | null }>("/api/supply", 120_000);
  const [why, setWhy] = useState(false);
  const s = data?.supply;
  if (!s) return (
    <div className="page supply"><h1>Circulating LCAI</h1>
      <p className="empty box">{error ?? (data ? (status?.snapshotRunning ? "Counting every LCAI holder on both chains. The number appears when the count is done." : "No count yet. It starts on its own shortly after the server does.") : "Loading...")}</p></div>
  );
  const rows = [
    { name: "Circulating", k: "circulating", eth: s.eth.circulating, lcai: s.lcai.circulating },
    { name: "Treasury and project", k: "project", eth: s.reserve.eth, lcai: s.reserve.lcai },
    { name: "Burned", k: "burned", eth: s.burned, lcai: 0 },
  ].map((r) => ({ ...r, total: r.eth + r.lcai }));
  const sum = (k: "eth" | "lcai" | "total") => rows.reduce((t, r) => t + r[k], 0);
  const project = s.eth.project + s.lcai.project, named = s.contracts.filter((c) => c.name).slice(0, 4), top = s.project.slice(0, 6), small = s.project.length - top.length;
  const showWhy = () => { setWhy(true); requestAnimationFrame(() => document.getElementById("why")?.scrollIntoView({ block: "center" })); };
  return (
    <div className="page supply">
      <h1>Circulating LCAI</h1>
      <p className="lede">Our own count of every balance on both chains.</p>
      <section className="box s-top">
        <div><b>{n(s.circulating)}</b><span>Circulating, counted {ago(s.at / 1000)}</span>{s.unmatched >= 1 ? <button className="textbtn" onClick={showWhy}>Why other sites show a different number</button> : null}</div>
        {data?.price ? <div><span>Market cap</span><strong>{usd(s.circulating * data.price)}</strong></div> : null}
      </section>
      {s.note ? <div className="box note"><p>{s.note.text}</p><small>Written by {s.note.proof.model} on Lightchain, job {s.note.proof.txHash ? <a href={txUrl("lcai", s.note.proof.txHash)} target="_blank" rel="noreferrer">{s.note.proof.jobId}</a> : s.note.proof.jobId}</small></div> : null}
      <section className="box"><h2>Where all {b(s.max).replace(".00", "")} LCAI are</h2>
        <div className="split" aria-hidden="true">{rows.map((r) => <i key={r.k} className={r.k} style={{ flexGrow: r.total }} />)}</div>
        <ul className="keys">{rows.map((r) => <li key={r.k}><i className={r.k} />{r.name} <b>{b(r.total)}</b></li>)}</ul>
      </section>
      <section className="box"><h2>Breakdown</h2>
        <table className="adds"><thead><tr><th scope="col"><span className="sr">Where</span></th><th scope="col"><ChainIcon chain="eth" size={24} /><span>Ethereum</span></th><th scope="col"><ChainIcon chain="lcai" size={24} /><span>Lightchain</span></th><th scope="col">Total</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.k} className={r.k}><th scope="row">{r.name}</th><td title={n(r.eth)}>{b(r.eth)}</td><td title={n(r.lcai)}>{b(r.lcai)}</td><td title={n(r.total)}>{b(r.total)}</td></tr>)}
            <tr className="all"><th scope="row">All LCAI</th><td title={n(sum("eth"))}>{b(sum("eth"))}</td><td title={n(sum("lcai"))}>{b(sum("lcai"))}</td><td title={n(sum("total"))}>{b(sum("total"))}</td></tr></tbody></table>
        <p className="s-note">Every LCAI here is counted once. Each one on Lightchain has one locked on Ethereum behind it.</p>
      </section>
      <details className="box fold"><summary>Who holds the circulating supply</summary>
        <List rows={[["Wallets, exchanges included", s.wallets], ...named.map((c): [string, number] => [c.name!, both(c)])]} rest={s.circulating - s.wallets - add(named)} restName="Other contracts" /></details>
      <details className="box fold"><summary>Project wallets ({s.project.length})</summary>
        <List rows={top.map((c): [string, number] => [c.name!, both(c)])} rest={project - add(top)} restName={`${small} small wallet${small === 1 ? "" : "s"}`} />
        {s.unmatched >= 1 ? <p>{b(s.unmatched)} of this is launch coins, which are not part of the {b(s.max).replace(".00", "")}. See below.</p> : null}
        <p><Link className="textbtn" href="/project">How we know each one</Link></p></details>
      {s.unmatched >= 1 ? <details className="box fold" id="why" open={why} onToggle={(e) => setWhy(e.currentTarget.open)}><summary>Why other sites show a different number</summary>
        <p>Lightchain started with its own coins so the bridge had something to release. A launch coin only counts once LCAI is locked on Ethereum behind it.</p>
        <p>We traced them from the first wallet. {n(s.unmatched)} were never put behind the bridge, and they sit in the DAO Treasury and project wallets. Another {n(s.lcai.burned)} are in Lightchain's burn address.</p>
        <p>A site that takes full project wallets off the {b(s.max).replace(".00", "")} takes those coins off too, even though they were never in it. That gives {n(s.fromTotal)}, which is too low.</p></details> : null}
    </div>
  );
}
