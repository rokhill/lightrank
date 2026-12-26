"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { useApp } from "@/components/Shell";
import { ago, parseSaved, save, useSaved } from "@/components/store";

export default function Settings() {
  const { status } = useApp(), saved = useSaved(), file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState(""), [sure, setSure] = useState(false);
  const out = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(saved, null, 2)], { type: "application/json" })); a.download = "my-wallets.json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  const load = async (f?: File) => {
    if (!f) return;
    try {
      const s = parseSaved(JSON.parse(await f.text()));
      if (!s) throw 0;
      save((o) => ({ ...o, mine: o.mine ?? s.mine, wallets: [...o.wallets, ...s.wallets.filter((w) => !o.wallets.some((x) => x.address === w.address))] }));
      setMsg(`Loaded ${s.wallets.length} wallets`);
    } catch { setMsg("That file is not a wallet list"); }
  };
  return (
    <div className="page narrow">
      <h1>Settings</h1>
      <section className="box"><h2>Your list</h2><p>{saved.wallets.length} {saved.wallets.length === 1 ? "wallet" : "wallets"} saved in this browser. Names and groups never leave it, so save a copy before you switch devices.</p>
        <div className="btns"><button className="btn ghost" onClick={out}>Save a copy</button><button className="btn ghost" onClick={() => file.current?.click()}>Load a copy</button>
          <button className="btn ghost" onClick={() => { if (!sure) return setSure(true); save((s) => ({ ...s, wallets: [], mine: null, hidden: [] })); setSure(false); setMsg("List cleared"); }}>{sure ? "Clear all wallets?" : "Clear list"}</button></div>
        {saved.hidden.length ? <button className="textbtn" onClick={() => save((s) => ({ ...s, hidden: [] }))}>Show hidden project wallets</button> : null}
        <input ref={file} type="file" accept="application/json" hidden onChange={(e) => { load(e.target.files?.[0]); e.target.value = ""; }} /><p className="msg" role="status">{msg}</p></section>
      <section className="box"><h2>Data</h2><dl><dt>Ranks</dt><dd>{status?.snapshot ? `${status.snapshot.holders.toLocaleString("en-US")} wallets, counted ${ago(status.snapshot.at / 1000)}` : status?.snapshotRunning ? "Counting now" : "Not counted yet"}</dd>
        <dt>LCAI price</dt><dd>{status?.price ? `$${status.price.lcai.toPrecision(4)}` : "Unavailable"}</dd><dt>ETH price</dt><dd>{status?.price ? `$${status.price.eth.toLocaleString("en-US")}` : "Unavailable"}</dd><dt>AI</dt><dd>{status?.aiReady ? "Connected to Lightchain" : "No Lightchain key set"}</dd></dl><p><Link className="textbtn" href="/jobs">See every AI job</Link></p></section>
    </div>
  );
}
