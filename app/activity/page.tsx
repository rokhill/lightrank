"use client";
import { useEffect, useState } from "react";
import { Feed } from "@/components/Feed";
import { useApp } from "@/components/Shell";
import { save, useApi } from "@/components/store";
import type { FeedItem } from "@/lib/types";

const FILTERS: [string, string][] = [["all", "Everything"], ["bridge", "Bridge"], ["swap", "Swaps"], ["move", "Transfers"], ["ai_job", "AI jobs"]];

export default function Activity() {
  const { tracked } = useApp();
  const [f, setF] = useState("all"), [who, setWho] = useState("all");
  const list = tracked.filter((t) => who === "all" || t.address === who).map((t) => t.address).join(",");
  const { data, error } = useApi<{ events: FeedItem[] }>(list ? `/api/activity?addresses=${list}` : null, 60_000);
  useEffect(() => { if (data) save((s) => ({ ...s, seenAt: Date.now() })); }, [data]);
  const rows = (data?.events ?? []).filter((e) => f === "all" || e.kind === f || (f === "move" && (e.kind === "send" || e.kind === "receive")));
  return (
    <div className="page">
      <h1>Activity</h1>
      <div className="chips">{FILTERS.map(([k, l]) => <button key={k} className={`chip all ${f === k ? "on" : ""}`} onClick={() => setF(k)}>{l}</button>)}
        <label className="sort"><span className="sr">Wallet</span><select value={who} onChange={(e) => setWho(e.target.value)}><option value="all">All wallets</option>{tracked.map((t) => <option key={t.address} value={t.address}>{t.name}</option>)}</select></label></div>
      {!data && !error && list ? <p className="empty box">Reading both chains...</p> : null}
      {error ? <p className="empty box">{error}</p> : null}
      {data && !rows.length ? <p className="empty box">Nothing here yet.</p> : null}
      <Feed rows={rows} />
    </div>
  );
}
