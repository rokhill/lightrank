"use client";
import Link from "next/link";
import { useApp } from "@/components/Shell";
import { ago, short, txUrl, useApi } from "@/components/store";

interface Job { id: number; kind: string; address: string; model: string; jobId: string | null; txHash: string | null; at: number; ok: number; note: string | null }
const WHAT: Record<string, string> = { card: "Wrote a card", brief: "Reviewed a wallet", ask: "Answered a question", supply: "Explained the supply", explain: "Explained a transaction", versus: "Called a matchup", week: "Wrote the weekly recap" };
export default function Jobs() {
  const { status } = useApp();
  const { data } = useApi<{ jobs: Job[]; total: number }>("/api/jobs", 15_000);
  return (
    <div className="page">
      <h1>AI jobs</h1>
      <p className="lede">Every word of AI text here was written by an open model on the Lightchain network. Each answer is a job recorded on chain, listed below.</p>
      <div className="tiles"><span><small>Jobs on chain</small><b>{data?.total.toLocaleString("en-US") ?? "..."}</b></span><span><small>Last 24 hours</small><b>{status ? `${status.aiUsedToday} of ${status.aiDailyLimit}` : "..."}</b></span><span><small>Lightchain key</small><b>{status ? (status.aiReady ? "Connected" : "Not set") : "..."}</b></span></div>
      {data && !data.jobs.length ? <p className="empty box">{status?.aiReady ? "No jobs yet. Open an unlocked card and one will start." : "Set LIGHTCHAIN_API_KEY on the server to start running jobs."}</p> : null}
      {data?.jobs.length ? <div className="table jobs" role="table" aria-label="AI jobs">
        <div className="tr th" role="row"><span>Job</span><span>What it did</span><span>Wallet</span><span>Model</span><span>When</span></div>
        {data.jobs.map((j) => <div className="tr" role="row" key={j.id}><span>{j.jobId && j.txHash ? <a href={txUrl("lcai", j.txHash)} target="_blank" rel="noreferrer">{j.jobId}</a> : j.jobId ?? <span className="muted">none</span>}</span><span>{j.ok ? WHAT[j.kind] : <span className="muted">{j.note === "running" ? "Running" : j.note}</span>}</span><span>{j.address ? <Link href={`/binder/${j.address}`}>{short(j.address)}</Link> : <Link href={j.kind === "week" ? "/week" : "/supply"}>{j.kind === "week" ? "This week" : (j.kind === "card" ? "Shared card" : "Supply")}</Link>}</span><span>{j.model}</span><span>{ago(j.at / 1000)}</span></div>)}
      </div> : null}
    </div>
  );
}
