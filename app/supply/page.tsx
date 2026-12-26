"use client";
import { useApp } from "@/components/Shell";
import { ChainIcon } from "@/components/icons";
import { ago, short, txUrl, useApi } from "@/components/store";
import type { SupplyReport } from "@/lib/types";

const n = (x: number) => Math.round(x).toLocaleString("en-US");
export default function Supply() {
  const { status } = useApp();
  const { data, error } = useApi<{ supply: SupplyReport | null }>("/api/supply", 120_000);
  const s = data?.supply;
  const change = s?.previous ? Math.round(s.circulating - s.previous.circulating) : 0;
  return (
    <div className="page supply">
      <h1>Circulating LCAI</h1>
      <p className="lede">An estimate from every balance on Ethereum and Lightchain. It is not an official figure.</p>
      {!s ? <p className="empty box">{error ?? (data ? (status?.snapshotRunning ? "Counting every LCAI holder on both chains. The estimate appears when the count is done." : "No count yet. It starts on its own shortly after the server does.") : "Loading...")}</p> : <>
        <div className="box total"><b>{n(s.circulating)}</b><span>Counted {ago(s.at / 1000)}{s.previous ? (change ? `, ${change > 0 ? "up" : "down"} ${n(Math.abs(change))} since the count before` : ", no change since the count before") : ""}</span></div>
        {s.note ? <div className="box note"><p>{s.note.text}</p><small>Written by {s.note.proof.model} on Lightchain, job {s.note.proof.txHash ? <a href={txUrl("lcai", s.note.proof.txHash)} target="_blank" rel="noreferrer">{s.note.proof.jobId}</a> : s.note.proof.jobId}</small></div> : null}
        <h2>How it adds up</h2>
        <dl className="sum">
          <div><dt>All LCAI ever created<small>The token on Ethereum. LCAI on Lightchain is backed by it through the bridge</small></dt><dd>{n(s.ethTotal)}</dd></div>
          <div><dt>Burned<small>Sent to an address nobody can spend from</small></dt><dd>- {n(s.burned)}</dd></div>
          {s.excluded.map((e) => <div key={e.address}><dt>{e.name}<small>{short(e.address)}</small></dt><dd>- {n(e.eth + e.lcai)}</dd></div>)}
          <div className="last"><dt>Circulating</dt><dd>{n(s.circulating)}</dd></div>
        </dl>
        <h2>Where LCAI is</h2>
        <dl className="sum">
          <div><dt><ChainIcon chain="eth" size={26} />On Ethereum<small>Not counting burned or bridged LCAI</small></dt><dd>{n(s.onEth)}</dd></div>
          <div><dt><ChainIcon chain="lcai" size={26} />On Lightchain<small>Backed by {n(s.vault)} locked in the Ethereum bridge</small></dt><dd>{n(s.onLcai)}</dd></div>
        </dl>
        {s.unbacked >= 1 ? <><h2>Launch coins</h2>
          <p className="nudge">Lightchain holds {n(s.unbacked)} more LCAI than the bridge has locked. Those coins come from the set Lightchain launched with, so they are not added to the supply above.</p>
          {s.launch.length ? <dl className="sum">{s.launch.map((c) => <div key={c.address}><dt>{c.name}<small>{short(c.address)}</small></dt><dd>{n(c.lcai)}</dd></div>)}</dl> : null}</> : null}
        {s.contracts.length ? <><h2>Contracts counted as circulating</h2>
          <p className="nudge">The largest contracts holding LCAI. If one turns out to be a reserve, taking it off lowers the estimate.</p>
          <dl className="sum">{s.contracts.map((c) => <div key={c.address}><dt>{c.name ?? "Unidentified contract"}<small>{short(c.address)}</small></dt><dd>{n(c.eth + c.lcai)}</dd></div>)}</dl></> : null}
      </>}
    </div>
  );
}
