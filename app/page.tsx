"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CardModal } from "@/components/CardModal";
import { Chains, Icon } from "@/components/icons";
import { useApp } from "@/components/Shell";
import { ago, save, short, usd, useSaved, useSummaries, type Group, type Tracked } from "@/components/store";
import { TradingCard, artStyle } from "@/components/TradingCard";
import { Rank, TierPill } from "@/components/rank";
import type { WalletSummary } from "@/lib/types";

const TABS: [Group | "all", string][] = [["all", "All"], ["project", "Project"], ["personal", "Personal"], ["watching", "Watching"]];
const PIPS = { common: 1, rare: 2, epic: 3, legendary: 4 };
type Sort = "balance" | "rank" | "activity";

export default function Home() {
  const { tracked, openForm, status } = useApp();
  const saved = useSaved();
  const [tab, setTab] = useState<Group | "all">("all");
  const [sort, setSort] = useState<{ by: Sort; up: boolean }>({ by: "balance", up: false });
  const [menu, setMenu] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const addresses = useMemo(() => tracked.map((t) => t.address), [tracked]);
  const data = useSummaries(addresses);
  useEffect(() => { if (!menu) return; const f = () => setMenu(null); addEventListener("click", f); return () => removeEventListener("click", f); }, [menu]);

  const get = (a: string) => { const s = data.get(a); return s && s !== "failed" ? s : null; };
  const value = (s: WalletSummary | null) => (!s ? -Infinity : sort.by === "balance" ? s.balances.usd ?? s.balances.lcaiTotal : sort.by === "rank" ? -(s.rank.rank ?? Infinity) : s.lastActivity ?? 0);
  const rows = tracked.filter((t) => tab === "all" || t.group === tab).sort((a, b) => { const x = value(get(a.address)), y = value(get(b.address)); return x === y ? 0 : (x > y ? -1 : 1) * (sort.up ? -1 : 1); });
  const newest = tracked.map((t) => ({ t, s: get(t.address) })).filter((x) => x.s?.newest).sort((a, b) => Number(b.t.group !== "watching") - Number(a.t.group !== "watching") || b.s!.newest!.unlockedAt! - a.s!.newest!.unlockedAt! || PIPS[b.s!.newest!.rarity] - PIPS[a.s!.newest!.rarity])[0];
  const card = newest?.s?.newest ?? null;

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
      <h1 className="sr">Wallets</h1>
      <section className="list">
        <div className="tabs" role="tablist">
          {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}
          <button className="btn add" onClick={() => openForm()}><Icon name="plus" size={24} />Add wallet</button>
        </div>
        {card && newest ? (
          <button className="banner" onClick={() => setOpen(true)}>
            <img className="bg" src={card.art} alt="" style={artStyle(card)} /><span className="bcard"><TradingCard card={card} total={newest.s!.totalCards} /></span>
            <span className="btxt"><small><Icon name="spark" size={14} /> Newest card</small><b>{card.title}</b><span>{card.unlock}</span></span><Icon name="right" />
          </button>
        ) : null}
        <div className="table" role="table" aria-label="Wallets">
          <div className="tr th" role="row"><span>Chain</span><span>Nickname</span><span>Address</span><span><Head by="balance">Balance</Head></span><span><Head by="rank">Rank</Head></span><span>Tier</span><span><Head by="activity">Last Activity</Head></span><span /></div>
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
          {!rows.length ? <p className="empty">{tab === "watching" ? "Watch any wallet. Paste its address and it shows up here." : "No wallets here yet."} <button className="textbtn" onClick={() => openForm()}>Add wallet</button></p> : null}
        </div>
        {tab === "all" && tracked.length && !saved.wallets.length ? <p className="nudge">These are the project's own wallets. Add yours to see your rank and open your first cards.</p> : null}
        {status && !status.snapshot ? <p className="nudge">{status.snapshotError && !status.snapshotRunning ? `Ranks are unavailable: ${status.snapshotError}` : "Counting every LCAI holder on both chains. Ranks appear when that finishes."}</p> : null}
      </section>
      <aside className="newest">
        <h2><Icon name="spark" size={30} />Newest card</h2>
        {card && newest ? <><div className="glow"><TradingCard card={card} total={newest.s!.totalCards} full onOpen={() => setOpen(true)} /></div>
          <Link className="btn wide" href={`/binder/${newest.t.address}`}>View binder</Link></>
          : saved.wallets.some((w) => !data.has(w.address)) ? <span className="tc sk" />
          : <div className="nocard"><Icon name="lock" size={40} /><p>Add a wallet to see the cards it has already earned.</p><button className="btn wide" onClick={() => openForm()}>Add wallet</button></div>}
      </aside>
      {open && card && newest ? <CardModal card={card} total={newest.s!.totalCards} address={newest.t.address} onClose={() => setOpen(false)} onChange={noop} /> : null}
    </div>
  );
}
const noop = () => {};
