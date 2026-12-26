"use client";
import Link from "next/link";
import { useState } from "react";
import { Note } from "@/components/Feed";
import { ChainIcon } from "@/components/icons";
import { useApp } from "@/components/Shell";
import { ago, amount, short, txUrl, useApi } from "@/components/store";
import type { Move, WeekReport } from "@/lib/types";

const TITLE: Record<Move["kind"], string> = {
  buy: "bought on Uniswap", sell: "sold on Uniswap", add_liquidity: "added to the Uniswap pool", remove_liquidity: "taken out of the Uniswap pool",
  to_lightchain: "bridged to Lightchain", to_ethereum: "bridged to Ethereum", burn: "burned", transfer: "moved between wallets",
};
const n = (x: number) => Math.round(x).toLocaleString("en-US");
export default function Week() {
  const { status, tracked } = useApp();
  const { data, error } = useApi<{ week: WeekReport | null }>("/api/week", 120_000);
  const [msg, setMsg] = useState("");
  const w = data?.week, t = w?.totals;
  const name = (a: string, label: string | null) => tracked.find((x) => x.address === a)?.name ?? label ?? short(a);
  const who = (a: string, label: string | null) => <Link href={`/binder/${a}`}>{name(a, label)}</Link>;
  const copy = async () => {
    if (!w || !t) return;
    const top = [...w.moves].sort((a, b) => b.lcai - a.lcai).slice(0, 3).map((m) => `- ${n(m.lcai)} LCAI ${TITLE[m.kind]}`).join("\n");
    const text = `**This week in LCAI**\n${w.recap?.text ?? `Bought on Uniswap: ${n(t.bought)}. Sold: ${n(t.sold)}. Bridged to Lightchain: ${n(t.toLightchain)}. Bridged to Ethereum: ${n(t.toEthereum)}.`}\n\nBiggest moves:\n${top}\n\n<${location.origin}/week>`;
    try { await navigator.clipboard.writeText(text); setMsg("Copied. Paste it into Discord."); } catch { setMsg("This browser did not allow copying"); }
  };
  return (
    <div className="page">
      <h1>This week in LCAI</h1>
      <p className="lede">Trading, bridging and the biggest moves on both chains over the last 7 days.{w ? ` Updated ${ago(w.at / 1000)}.` : ""}</p>
      {!w || !t ? <p className="empty box">{error ?? (data ? "Reading the week's transfers. This follows the first holder count and takes a few minutes." : "Loading...")}</p> : <>
        <div className="tiles"><span><small>Bought on Uniswap</small><b>{n(t.bought)}</b><small>{n(t.buys)} trades</small></span><span><small>Sold on Uniswap</small><b>{n(t.sold)}</b><small>{n(t.sells)} trades</small></span><span><small>Bridged to Lightchain</small><b>{n(t.toLightchain)}</b><small>LCAI</small></span><span><small>Bridged to Ethereum</small><b>{n(t.toEthereum)}</b><small>LCAI</small></span>{w.forge ? <><span><small>Coins launched</small><b>{n(w.forge.launched)}</b><small>{n(w.forge.graduated)} graduated</small></span><span><small>Traded on the launchpad</small><b>{n(w.forge.volume)}</b><small>LCAI</small></span></> : null}</div>
        <section className="box recap">{w.recap ? <Note note={w.recap} /> : <p>{status?.aiReady ? "A Lightchain model is writing the recap." : "Set a Lightchain API key on this server and a model writes a recap here every day."}</p>}
          <div className="btns"><button className="btn sm" onClick={copy}>Copy for Discord</button><span className="muted" role="status">{msg}</span></div></section>
        <h2 className="sub">Moves of {n(w.min)} LCAI or more</h2>
        {!w.moves.length ? <p className="empty box">No moves that big this week.</p> : <div className="feed">{w.moves.map((m) => (
          <div className="f-row" key={m.chain + m.hash + m.from + m.to}>
            <span className="f-ic"><ChainIcon chain={m.chain} size={34} /></span>
            <span className="f-what"><b>{amount(m.lcai)} LCAI {TITLE[m.kind]}</b><small>{who(m.from, m.fromLabel)} to {who(m.to, m.toLabel)}</small></span>
            <span className="f-side"><a href={txUrl(m.chain, m.hash)} target="_blank" rel="noreferrer" title="Open the transaction"><time>{ago(m.ts)}</time></a></span>
          </div>))}</div>}
      </>}
    </div>
  );
}
