"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CardModal } from "@/components/CardModal";
import { ConnectWallet } from "@/components/ConnectWallet";
import { Chains, Icon } from "@/components/icons";
import { useApp } from "@/components/Shell";
import { ago, amount, save, short, usd, useApi, useSaved, useSummaries, type Tracked } from "@/components/store";
import { TradingCard } from "@/components/TradingCard";
import { Rank, TierPill } from "@/components/rank";
import type { WalletCard, WalletDetail, WalletSummary, WeekReport } from "@/lib/types";

const WORTH = { common: 0, rare: 1, epic: 2, legendary: 3 };
const n = (x: number) => Math.round(x).toLocaleString("en-US");
type Sort = "balance" | "rank" | "activity";

function Hero() {
  const { tracked, status, openForm } = useApp();
  const saved = useSaved(), router = useRouter(), mine = saved.mine;
  const { data: top } = useApi<{ rows: { address: string }[] }>(mine || !status?.snapshot ? null : "/api/ranks?page=1");
  const who = mine ?? top?.rows[0]?.address ?? null;
  const { data: w, error, reload } = useApi<WalletDetail>(who ? `/api/wallet/${who}` : null);
  const [paste, setPaste] = useState(""), [msg, setMsg] = useState(""), [open, setOpen] = useState<WalletCard | null>(null);
  const best = (w?.cards ?? []).filter((c) => c.unlocked).sort((a, b) => WORTH[b.rarity] - WORTH[a.rarity] || b.no - a.no).slice(0, 3);
  const look = (e: React.FormEvent) => {
    e.preventDefault();
    const a = paste.trim().toLowerCase();
    if (!/^0x[0-9a-f]{40}$/.test(a)) return setMsg("A wallet address starts with 0x and has 42 characters");
    router.push(`/binder/${a}`);
  };
  return (
    <section className="hero">
      {mine ? (
        <div className="h-me">
          <h1>{tracked.find((t) => t.address === mine)?.name ?? "Your wallet"}</h1>
          <p className="h-rank">{w ? <><b>{w.rank.rank ? `#${n(w.rank.rank)}` : <Rank r={w.rank} />}</b>{w.rank.rank ? <span><TierPill r={w.rank} />{status?.snapshot ? <small>of {n(status.snapshot.holders)} wallets</small> : null}</span> : null}</> : error ? <span className="err">{error}</span> : <span className="sk big" />}</p>
          <div className="h-facts"><span><b>{w ? amount(w.balances.lcaiTotal) : "..."}</b><small>LCAI on both chains</small></span><span><b>{w ? usd(w.balances.usd) : "..."}</b><small>Value, with ETH</small></span></div>
          <div className="prog"><b>{w ? `${w.unlocked} of ${w.totalCards} cards unlocked` : "Reading both chains..."}</b><span className="bar"><i style={{ width: `${w ? (w.unlocked / w.totalCards) * 100 : 0}%` }} /></span></div>
          <div className="btns"><Link className="btn" href={`/binder/${mine}`}>Open my binder</Link><Link className="btn ghost" href={`/versus?a=${mine}`}>Compare wallets</Link></div>
        </div>
      ) : (
        <div className="h-me">
          <h1>See what any LCAI wallet has done</h1>
          <p className="lede">One rank across Ethereum and Lightchain, and a binder of cards earned on chain. No sign-up. Connecting only reads your address, so there's nothing to sign.</p>
          <ConnectWallet />
          <form className="h-find" onSubmit={look}><input value={paste} onChange={(e) => { setPaste(e.target.value); setMsg(""); }} placeholder="Or paste any address, 0x..." aria-label="Wallet address" spellCheck={false} autoComplete="off" /><button className="btn ghost">Look it up</button></form>
          {msg ? <p className="err" role="alert">{msg}</p> : null}
          <p className="nudge"><button className="textbtn" onClick={() => openForm()}>Add your wallet</button> to keep your rank here, or <Link className="textbtn" href="/ranks">browse the ranks</Link>.</p>
        </div>
      )}
      <div className="h-cards">
        {best.length ? <div className={`fan f${best.length}`}>{[...best].reverse().map((c) => <span key={c.id}><TradingCard card={c} total={w!.totalCards} onOpen={() => setOpen(c)} /></span>)}</div> : w ? <p className="muted">No cards yet. They unlock as the wallet does things on chain.</p> : who ? <span className="sk fanload" /> : null}
        {best.length ? <small>{mine ? "Your best cards" : <>Earned by <Link href={`/binder/${who}`}>the #1 holder</Link></>}</small> : null}
      </div>
      {open && w ? <CardModal card={open} total={w.totalCards} address={w.address} onClose={() => setOpen(null)} onChange={reload} /> : null}
    </section>
  );
}

function WeekStrip() {
  const { data } = useApi<{ week: WeekReport | null }>("/api/week", 300_000), w = data?.week;
  if (!w) return null;
  const net = w.totals.bought - w.totals.sold, bridge = w.totals.toLightchain - w.totals.toEthereum;
  return (
    <section>
      <div className="h-head"><h2>This week in LCAI</h2><Link className="textbtn" href="/week">See it all</Link></div>
      <div className="tiles four">
        <span><small>Uniswap</small><b>{n(Math.abs(net))}</b><small>LCAI more {net >= 0 ? "bought than sold" : "sold than bought"}</small></span>
        <span><small>Bridge</small><b>{n(Math.abs(bridge))}</b><small>LCAI more moved to {bridge >= 0 ? "Lightchain" : "Ethereum"}</small></span>
        <span><small>Big moves</small><b>{n(w.moves.length)}</b><small>of {n(w.min)} LCAI or more</small></span>
        {w.forge ? <span><small>New coins</small><b>{n(w.forge.launched)}</b><small>{n(w.forge.graduated)} graduated</small></span> : null}
      </div>
    </section>
  );
}

export default function Home() {
  const { tracked, openForm, status } = useApp();
  const saved = useSaved();
  const [tab, setTab] = useState<"own" | "project">("own");
  const [sort, setSort] = useState<{ by: Sort; up: boolean }>({ by: "balance", up: false });
  const [menu, setMenu] = useState<string | null>(null);
  const list = useMemo(() => tracked.filter((t) => (t.group === "project") === (tab === "project")), [tracked, tab]);
  const data = useSummaries(useMemo(() => list.map((t) => t.address), [list]));
  useEffect(() => { if (!menu) return; const f = () => setMenu(null); addEventListener("click", f); return () => removeEventListener("click", f); }, [menu]);

  const get = (a: string) => { const s = data.get(a); return s && s !== "failed" ? s : null; };
  const value = (s: WalletSummary | null) => (!s ? -Infinity : sort.by === "balance" ? s.balances.usd ?? s.balances.lcaiTotal : sort.by === "rank" ? -(s.rank.rank ?? Infinity) : s.lastActivity ?? 0);
  const rows = [...list].sort((a, b) => { const x = value(get(a.address)), y = value(get(b.address)); return x === y ? 0 : (x > y ? -1 : 1) * (sort.up ? -1 : 1); });

  const Head = ({ by, children }: { by: Sort; children: string }) => (
    <button className={sort.by === by ? "on" : ""} onClick={() => setSort((s) => ({ by, up: s.by === by ? !s.up : false }))} aria-label={`Sort by ${children}`}>{children}{sort.by === by ? <span aria-hidden>{sort.up ? "↑" : "↓"}</span> : null}</button>
  );
  const Menu = ({ t }: { t: Tracked }) => {
    const mine = saved.wallets.some((w) => w.address === t.address);
    return (
      <span className="menu">
        <button className="iconbtn" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setMenu(menu === t.address ? null : t.address); }} aria-label={`Options for ${t.name}`} aria-expanded={menu === t.address}><Icon name="more" /></button>
        {menu === t.address ? <span className="pop">
          <Link href={`/binder/${t.address}`}>Open binder</Link>
          <button onClick={() => navigator.clipboard?.writeText(t.address)}>Copy address</button>
          <button onClick={() => openForm(t)}>Rename or move</button>
          {saved.mine !== t.address ? <button onClick={() => save((s) => ({ ...s, mine: t.address }))}>This one is mine</button> : null}
          <button onClick={() => save((s) => (mine ? { ...s, wallets: s.wallets.filter((w) => w.address !== t.address), mine: s.mine === t.address ? null : s.mine } : { ...s, hidden: [...s.hidden, t.address] }))}>{mine ? "Remove" : "Hide"}</button>
        </span> : null}
      </span>
    );
  };

  return (
    <div className="home">
      <Hero />
      {status && !status.snapshot ? <p className="nudge">{status.snapshotError && !status.snapshotRunning ? `Ranks are unavailable: ${status.snapshotError}` : "Counting every LCAI holder on both chains. Ranks appear when that finishes."}</p> : null}
      <WeekStrip />
      <section className="list">
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={tab === "own"} onClick={() => setTab("own")}>My wallets</button><button role="tab" aria-selected={tab === "project"} onClick={() => setTab("project")}>Project</button>
          <button className="btn add" onClick={() => openForm()}><Icon name="plus" size={24} />Add wallet</button>
        </div>
        <div className="table" role="table" aria-label="Wallets">
          {rows.length ? <div className="tr th" role="row"><span>Chain</span><span>Nickname</span><span>Address</span><span><Head by="balance">Balance</Head></span><span><Head by="rank">Rank</Head></span><span>Tier</span><span><Head by="activity">Last Activity</Head></span><span /></div> : null}
          {rows.map((t) => {
            const s = get(t.address), failed = data.get(t.address) === "failed";
            return (
              <div className="tr" role="row" key={t.address}>
                <span className="c-chain">{s ? <Chains chains={s.chains} /> : <span className="sk round" />}</span>
                <span className="c-name"><Link href={`/binder/${t.address}`}>{t.name}</Link>{saved.mine === t.address ? <i className="you">You</i> : null}</span>
                <span className="c-addr">{short(t.address)}</span>
                <span className="c-bal">{s ? usd(s.balances.usd) : failed ? <span className="muted">No answer</span> : <span className="sk" />}</span>
                <span className="c-rank">{s ? <Rank r={s.rank} /> : null}</span>
                <span className="c-tier">{s ? <TierPill r={s.rank} /> : null}</span>
                <span className="c-act" title={s?.warnings.join(" ")}>{s ? ago(s.lastActivity) : null}{s?.warnings.length ? " *" : ""}</span>
                <Menu t={t} />
              </div>
            );
          })}
          {!rows.length ? <p className="empty">Your wallets, and any you want to watch, show up here. <button className="textbtn" onClick={() => openForm()}>Add wallet</button></p> : null}
        </div>
        {tab === "project" ? <p className="nudge"><Link className="textbtn" href="/project">See every project wallet and how we know</Link></p> : null}
      </section>
    </div>
  );
}
