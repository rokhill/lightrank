"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { AskWallet } from "@/components/AskWallet";
import { Feed } from "@/components/Feed";
import { CardModal } from "@/components/CardModal";
import { Icon } from "@/components/icons";
import { useApp } from "@/components/Shell";
import { amount, save, short, useApi, usd } from "@/components/store";
import { BinderRank } from "@/components/BinderRank";
import { SuggestCard } from "@/components/SuggestCard";
import { BinderCard } from "@/components/TradingCard";
import { Rank, TierPill } from "@/components/rank";
import type { FeedItem, Rarity, WalletDetail } from "@/lib/types";

const RARITIES: Rarity[] = ["common", "rare", "epic", "legendary"];
/** The card battle game that plays with these cards. */
const GAME = process.env.NEXT_PUBLIC_GAME_URL || "https://lightbrawl.llihkorproduction.workers.dev";
const ORDER = { common: 0, rare: 1, epic: 2, legendary: 3 };

export default function BinderPage() {
  const address = String(useParams().address).toLowerCase(), router = useRouter();
  const { tracked, openForm } = useApp();
  const { data: w, error, reload } = useApi<WalletDetail>(`/api/wallet/${address}`, 60_000);
  const { data: feed } = useApi<{ events: FeedItem[] }>(w ? `/api/activity?addresses=${address}` : null);
  const { mine } = useApp();
  const [rarity, setRarity] = useState<Rarity | "all">("all");
  const [set, setSet] = useState("all");
  const [sort, setSort] = useState("new");
  const [open, setOpen] = useState<string | null>(null);
  const onChange = useCallback(() => { reload(); }, [reload]);
  const me = tracked.find((t) => t.address === address);
  const cards = useMemo(() => {
    const list = (w?.cards ?? []).filter((c) => (rarity === "all" || c.rarity === rarity) && (set === "all" || c.set === set));
    const by = { new: (a: typeof list[0], b: typeof list[0]) => (b.unlockedAt ?? 0) - (a.unlockedAt ?? 0) || ORDER[b.rarity] - ORDER[a.rarity] || b.no - a.no, rare: (a: typeof list[0], b: typeof list[0]) => ORDER[b.rarity] - ORDER[a.rarity] || a.no - b.no, no: (a: typeof list[0], b: typeof list[0]) => a.no - b.no }[sort]!;
    // Locked cards closest to done come first.
    const near = (c: typeof list[0]) => (c.progress ? c.progress.have / c.progress.need : 0);
    return sort === "no" ? list.sort(by) : [...list.filter((c) => c.unlocked).sort(by), ...list.filter((c) => !c.unlocked).sort((a, b) => near(b) - near(a) || a.no - b.no)];
  }, [w, rarity, sort, set]);
  const shown = w?.cards.find((c) => c.id === open);
  const newest = w?.newest?.id;
  return (
    <div className="page binder">
      <div className="ptitle"><button className="iconbtn" onClick={() => router.push("/")} aria-label="Back"><Icon name="back" size={36} /></button><h1>Card Binder</h1></div>
      <div className="strip">
        <span className="wicon"><Icon name="wallet" size={32} /></span>
        <span className="who">
          {tracked.length > 1 ? <label className="pick"><span className="sr">Wallet</span><select value={me ? address : ""} onChange={(e) => router.push(`/binder/${e.target.value}`)}>{!me ? <option value="">{w?.label ?? "This wallet"}</option> : null}{tracked.map((t) => <option key={t.address} value={t.address}>{t.name}</option>)}</select></label> : <b>{me?.name ?? w?.label ?? "This wallet"}</b>}
          <button className="addr" onClick={() => navigator.clipboard?.writeText(address)} title="Copy address">{short(address)} <Icon name="copy" size={13} /></button>
        </span>
        <span className="prog"><b>{w ? `${w.unlocked} / ${w.totalCards} unlocked` : "Reading both chains"}</b><span className="bar"><i style={{ width: w ? `${(w.unlocked / w.totalCards) * 100}%` : 0 }} /></span></span>
        {w ? <span className="facts"><span><small>Rank</small><b><Rank r={w.rank} /></b></span><span><small>Tier</small><TierPill r={w.rank} /></span><span><small>LCAI, both chains</small><b title={`${amount(w.balances.lcaiNative)} on Lightchain, ${amount(w.balances.lcaiOnEth)} on Ethereum`}>{amount(w.balances.lcaiTotal)}</b></span><span><small>Value, with ETH</small><b>{usd(w.balances.usd)}</b></span></span> : null}
        <label className="sort"><span className="sr">Sort cards</span><select value={sort} onChange={(e) => setSort(e.target.value)}><option value="new">Newest first</option><option value="rare">Rarest first</option><option value="no">Card number</option></select></label>
      </div>
      {w && !w.isContract ? <BinderRank address={address} cards={w.cards} onOpen={setOpen} /> : null}
      {error ? <p className="empty box">{error} <button className="textbtn" onClick={reload}>Try again</button></p> : null}
      {w?.warnings.map((m) => <p className="nudge" key={m}>{m}</p>)}
      {w && !me ? <p className="nudge">This wallet is not on your list. <button className="textbtn" onClick={() => { save((s) => ({ ...s, wallets: [...s.wallets, { address, name: w.label ?? short(address), group: "watching" }] })); }}>Watch it</button> or <button className="textbtn" onClick={() => openForm({ address, name: "", group: "personal" })}>add it as yours</button></p> : null}
      {w ? <AskWallet key={address} address={address} brief={w.brief} /> : null}
      {w && feed?.events.length ? <details className="recent"><summary>Recent activity<small>Ask what happened in any transaction</small></summary><Feed rows={feed.events.slice(0, 15)} /></details> : null}
      {w ? <p className="nudge"><Link className="textbtn" href={mine && mine.address !== address ? `/versus?a=${mine.address}&b=${address}` : `/versus?a=${address}`}>Compare with {mine && mine.address !== address ? "your wallet" : "another wallet"}</Link></p> : null}
      {w && !w.isContract ? <a className="fightlink" href={GAME}><span><b>Fight with these cards</b><small>Pick five, choose the order, and send them at another wallet in LightBrawl</small></span><i aria-hidden="true">Play</i></a> : null}
      <div className="chips">
        <button className={`chip all ${rarity === "all" ? "on" : ""}`} onClick={() => setRarity("all")}>All</button>
        {RARITIES.map((r) => { const l = w?.cards.filter((c) => c.rarity === r && (set === "all" || c.set === set)); return <button key={r} className={`chip r-${r} ${rarity === r ? "on" : ""}`} onClick={() => setRarity(r)}>{r}{l ? <small>{l.filter((c) => c.unlocked).length}/{l.length}</small> : null}</button>; })}
        {w ? <label className="sort sets"><span className="sr">Card set</span><select value={set} onChange={(e) => setSet(e.target.value)}><option value="all">Every set</option>{[...new Set(w.cards.map((c) => c.set))].map((n) => { const l = w.cards.filter((c) => c.set === n); return <option key={n} value={n}>{n} {l.filter((c) => c.unlocked).length}/{l.length}</option>; })}</select></label> : null}
      </div>
      {w?.isContract ? <p className="empty box">This address is a contract. It is tracked, but contracts do not collect cards. <Link href="/">Back to wallets</Link></p>
        : <div className="grid">{w ? cards.map((c) => <BinderCard key={c.id} card={c} total={w.totalCards} isNew={c.id === newest} onOpen={() => setOpen(c.id)} />) : !error ? Array.from({ length: 12 }, (_, i) => <span key={i} className="tc sk" />) : null}</div>}
      {w && !w.isContract ? <SuggestCard /> : null}
      {shown && w ? <CardModal card={shown} total={w.totalCards} address={address} onClose={() => setOpen(null)} onChange={onChange} /> : null}
    </div>
  );
}
