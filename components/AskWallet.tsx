"use client";
import { useState } from "react";
import type { AiProof } from "@/lib/types";
import { Icon } from "./icons";
import { useApp } from "./Shell";
import { call, txUrl } from "./store";

interface Answer { text: string; proof: AiProof; stray?: string[]; asked?: string }
const IDEAS = ["Is this wallet buying or selling?", "Where does it get its LCAI?", "What is it best known for?"];

/** Questions about one wallet, answered by a model on Lightchain from that wallet's own data. */
export function AskWallet({ address, brief }: { address: string; brief: Answer | null }) {
  const { status } = useApp();
  const [q, setQ] = useState("");
  const [a, setA] = useState<Answer | null>(brief);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const run = async (question?: string) => {
    setBusy(question ?? "brief"); setError("");
    try { setA({ ...(await call<Answer>(`/api/wallet/${address}/${question ? "ask" : "brief"}`, question ? { question } : {})), asked: question }); }
    catch (e) { setError((e as Error).message); }
    setBusy("");
  };
  if (status && !status.aiReady) return <p className="nudge">Set a Lightchain API key on this server and a model can review this wallet, answer questions about it and write its cards.</p>;
  return (
    <section className="ask">
      <form onSubmit={(e) => { e.preventDefault(); if (q.trim().length > 2) run(q.trim()); }}>
        <Icon name="spark" size={20} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask about this wallet" maxLength={200} aria-label="Ask about this wallet" disabled={!!busy} />
        <button className="btn ghost sm" disabled={!!busy || q.trim().length < 3}>Ask</button><button type="button" className="btn sm" disabled={!!busy} onClick={() => run()}>Review this wallet</button>
      </form>
      {busy ? <p className="ans wait" role="status">A Lightchain model is working on it. This can take a minute or two.</p>
        : a ? <div className="ans">{a.asked ? <small>{a.asked}</small> : null}<p>{a.text}</p>
          {a.stray?.length ? <p className="err">Check these figures yourself. They are not in the wallet's data: {a.stray.join(", ")}</p> : null}
          <small>Written by {a.proof.model} on {new Date(a.proof.at).toLocaleDateString("en-US", { month: "long", day: "numeric" })}. Job {a.proof.jobId}{a.proof.txHash ? <>, <a href={txUrl("lcai", a.proof.txHash)} target="_blank" rel="noreferrer">see it on chain</a></> : null}</small></div>
          : <div className="ideas">{IDEAS.map((i) => <button key={i} onClick={() => { setQ(i); run(i); }}>{i}</button>)}</div>}
      {error ? <p className="err" role="alert">{error}</p> : null}
    </section>
  );
}
