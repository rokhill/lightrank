"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Note } from "@/components/Feed";
import { useApp } from "@/components/Shell";
import { amount, call, compactUsd, short, useApi, useSaved } from "@/components/store";
import { TradingCard } from "@/components/TradingCard";
import type { AiNote, WalletDetail } from "@/lib/types";

const isAddr = (s: string | null) => (s && /^0x[0-9a-f]{40}$/i.test(s) ? s.toLowerCase() : "");
const ORDER = { common: 0, rare: 1, epic: 2, legendary: 3 };
function Versus() {
  const q = useSearchParams(), router = useRouter(), saved = useSaved(), { status, tracked } = useApp();
  const a = isAddr(q.get("a")) || saved.mine || "", b = isAddr(q.get("b")), ready = !!a && !!b && a !== b;
  const [ia, setA] = useState(a), [ib, setB] = useState(b), [msg, setMsg] = useState("");
  const [note, setNote] = useState<AiNote | null>(null), [busy, setBusy] = useState(false);
  const x = useApi<WalletDetail>(ready ? `/api/wallet/${a}` : null), y = useApi<WalletDetail>(ready ? `/api/wallet/${b}` : null);
  useEffect(() => { setA(a); setB(b); setNote(null); setMsg(""); if (ready) call<{ note: AiNote | null }>(`/api/versus?a=${a}&b=${b}`).then((r) => setNote(r.note)).catch(() => {}); }, [a, b, ready]);
  const name = (w: string, l?: string | null) => tracked.find((t) => t.address === w)?.name ?? l ?? short(w);
  const go = (e: React.FormEvent) => {
    e.preventDefault();
    const p = isAddr(ia.trim()), r = isAddr(ib.trim());
    if (!p || !r) return setMsg("Each side needs a full wallet address, starting with 0x");
    if (p === r) return setMsg("Pick two different wallets");
    router.push(`/versus?a=${p}&b=${r}`);
  };
  const run = async () => { setBusy(true); setMsg(""); try { setNote((await call<{ note: AiNote }>("/api/versus", { a, b })).note); } catch (e) { setMsg((e as Error).message); } setBusy(false); };
  const share = async () => { try { await navigator.clipboard.writeText(`${location.origin}/versus?a=${a}&b=${b}`); setMsg("Link copied"); } catch { setMsg("This browser did not allow copying"); } };
  const l = x.data, r = y.data;
  const low = Infinity;
  const rows: [string, number, number, (v: number) => string, boolean][] = l && r ? [
    ["Rank", l.rank.rank ?? low, r.rank.rank ?? low, (v) => (v === low ? "Unranked" : `#${v.toLocaleString("en-US")}`), true],
    ["LCAI, both chains", l.balances.lcaiTotal, r.balances.lcaiTotal, amount, false],
    ["Cards unlocked", l.unlocked, r.unlocked, String, false],
    ["Transactions sent", l.stats.txns, r.stats.txns, (v) => v.toLocaleString("en-US"), false],
    ["Longest streak", l.stats.streak, r.stats.streak, (v) => `${v} ${v === 1 ? "day" : "days"}`, false],
    ["Volume", l.stats.volumeUsd ?? 0, r.stats.volumeUsd ?? 0, compactUsd, false],
  ] : [];
  const best = (w: WalletDetail) => w.cards.filter((c) => c.unlocked).sort((p, s) => ORDER[s.rarity] - ORDER[p.rarity] || s.no - p.no).slice(0, 3);
  return (
    <div className="page versus">
      <h1>Wallet vs wallet</h1>
      <p className="lede">Two binders, side by side.</p>
      <form className="vsform" onSubmit={go}>
        <input list="known" value={ia} onChange={(e) => setA(e.target.value)} placeholder="First wallet, 0x..." aria-label="First wallet" spellCheck={false} /><b>vs</b>
        <input list="known" value={ib} onChange={(e) => setB(e.target.value)} placeholder="Second wallet, 0x..." aria-label="Second wallet" spellCheck={false} /><button className="btn sm">Compare</button>
        <datalist id="known">{tracked.map((t) => <option key={t.address} value={t.address}>{t.name}</option>)}</datalist>
      </form>
      {ready && !(l && r) ? <p className="empty box">{x.error ?? y.error ?? "Reading both chains..."}</p> : null}
      {l && r ? <>
        <div className="vs">
          <div className="vs-head"><Link href={`/binder/${a}`}>{name(a, l.label)}</Link><i>vs</i><Link href={`/binder/${b}`}>{name(b, r.label)}</Link></div>
          {rows.map(([t, p, s, f, less]) => <div className="vs-row" key={t}><b className={p !== s && p < s === less ? "win" : ""}>{f(p)}</b><small>{t}</small><b className={p !== s && s < p === less ? "win" : ""}>{f(s)}</b></div>)}
        </div>
        <section className="box recap">{busy ? <p className="ans wait" role="status">A Lightchain model is calling the match. It can take a minute or two.</p> : note ? <Note note={note} names={{ "Wallet A": name(a, l.label), "Wallet B": name(b, r.label) }} /> : <p>{status?.aiReady ? "Let a Lightchain model call this one." : "Set a Lightchain API key on this server and a model calls the match."}</p>}
          <div className="btns">{!note && status?.aiReady ? <button className="btn sm" disabled={busy} onClick={run}>Call the match</button> : null}<button className="btn ghost sm" onClick={share}>Copy link</button></div></section>
        <div className="vs-cards">{[l, r].map((w) => <div key={w.address}>{best(w).map((c) => <TradingCard key={c.id} card={c} total={w.totalCards} />)}{!w.unlocked ? <p className="muted">No cards yet</p> : null}</div>)}</div>
      </> : null}
      <p className="msg" role="status">{msg}</p>
    </div>
  );
}
export default function Page() { return <Suspense><Versus /></Suspense>; }
