"use client";
import { useState } from "react";
import type { AiNote, FeedItem } from "@/lib/types";
import { ChainIcon, Icon } from "./icons";
import { ago, amount, call, short, txUrl } from "./store";
import { useApp } from "./Shell";

export function say(e: FeedItem): string {
  const coin = e.lcai >= 0.0001 ? `${amount(e.lcai)} LCAI` : e.eth >= 0.0001 ? `${amount(e.eth)} ETH` : "";
  if (e.failed) return "Transaction failed";
  switch (e.kind) {
    case "bridge": return `Bridged ${coin || "LCAI"} to ${e.toChain === "eth" ? "Ethereum" : "Lightchain"}`;
    case "swap": return e.lcai > 0 ? `${e.dir === "in" ? "Bought" : "Sold"} ${coin}` : "Swapped tokens";
    case "send": return `Sent ${coin || "a transfer"}`;
    case "receive": return `Received ${coin}`;
    case "liquidity": return "Changed a liquidity position";
    case "launchpad": if (e.coin) return e.coin.did === "launched" ? `Launched $${e.coin.symbol}` : e.coin.did === "bought" ? `Bought $${e.coin.symbol} with ${coin}` : `Sold $${e.coin.symbol} for ${coin}`; return coin ? `Used the launchpad with ${coin}` : "Used the launchpad";
    case "ai_job": return "Ran an AI job";
    case "deploy": return "Deployed a contract";
    case "approve": return "Approved a token";
    default: return "Used a contract";
  }
}

export function Note({ note, names }: { note: AiNote; names?: Record<string, string> }) {
  const text = Object.entries(names ?? {}).reduce((t, [k, v]) => t.replaceAll(k, v), note.text);
  return <div className="ans"><p>{text}</p>
    {note.stray?.length ? <p className="err">Check these figures yourself. They are not in the data: {note.stray.join(", ")}</p> : null}
    <small>Written by {note.proof.model}. Job {note.proof.jobId}{note.proof.txHash ? <>, <a href={txUrl("lcai", note.proof.txHash)} target="_blank" rel="noreferrer">see it on chain</a></> : null}</small></div>;
}

function Row({ e }: { e: FeedItem }) {
  const { status, tracked } = useApp();
  const [note, setNote] = useState<AiNote | null>(null), [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const name = (a: string, label?: string | null) => tracked.find((t) => t.address === a)?.name ?? label ?? short(a);
  const ask = async (again = false) => {
    if (!again) { setOpen(!open); if (open || note) return; }
    if (busy) return;
    if (!status?.aiReady) return setError("This server has no Lightchain API key yet, so it cannot explain transactions.");
    setBusy(true); setError("");
    try { setNote(await call<AiNote>(`/api/wallet/${e.address}/explain`, { chain: e.chain, hash: e.hash })); } catch (x) { setError((x as Error).message); }
    setBusy(false);
  };
  return (
    <div className={`f-row ${e.failed ? "bad" : ""}`}>
      <span className="f-ic">{e.kind === "bridge" ? <span className="hop"><ChainIcon chain={e.toChain === "eth" ? "lcai" : "eth"} size={28} /><Icon name="right" size={15} /><ChainIcon chain={e.toChain ?? "lcai"} size={28} /></span> : <ChainIcon chain={e.chain} size={34} />}</span>
      <span className="f-what"><b>{say(e)}</b><small>{name(e.address)}{e.peer && e.kind !== "bridge" ? <> {e.dir === "in" ? "from" : "with"} {name(e.peer, e.peerLabel)}</> : null}{e.kind === "bridge" && e.sent && !e.landedHash && !e.failed ? ", waiting to land" : ""}</small></span>
      <span className="f-side"><a href={txUrl(e.chain, e.hash)} target="_blank" rel="noreferrer" title="Open the transaction"><time dateTime={new Date(e.ts * 1000).toISOString()}>{ago(e.ts)}</time></a>
        <button className="why" onClick={() => ask()} aria-expanded={open}><Icon name="spark" size={14} />What happened?</button></span>
      {open ? <div className="f-note">{busy ? <p className="ans wait" role="status">A Lightchain model is reading this transaction. It can take a minute or two.</p> : error ? <p className="err" role="alert">{error} {status?.aiReady ? <button className="textbtn" onClick={() => ask(true)}>Try again</button> : null}</p> : note ? <Note note={note} /> : null}</div> : null}
    </div>
  );
}
export const Feed = ({ rows }: { rows: FeedItem[] }) => <div className="feed">{rows.map((e) => <Row key={e.address + e.chain + e.hash} e={e} />)}</div>;
