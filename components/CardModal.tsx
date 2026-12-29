"use client";
import { useEffect, useRef, useState } from "react";
import { POWERS } from "@/lib/powers";
import type { WalletCard } from "@/lib/types";
import { cardImage } from "./cardImage";
import { Icon } from "./icons";
import { call, txUrl } from "./store";
import { BattleStats, TradingCard } from "./TradingCard";
import { useApp } from "./Shell";

export function CardModal({ card, total, address, onClose, onChange }: { card: WalletCard; total: number; address: string; onClose: () => void; onChange: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { status, appName } = useApp();
  const [msg, setMsg] = useState("");
  useEffect(() => { ref.current?.showModal(); }, []);
  useEffect(() => { setMsg(""); }, [card.id]);
  const waiting = card.unlocked && !card.flavor && !!status?.aiReady;
  useEffect(() => {
    if (!waiting) return;
    call(`/api/wallet/${address}/card`, { card: card.id }).then(onChange).catch((e) => setMsg(e.message));
    const t = setInterval(onChange, 5000);
    return () => clearInterval(t);
  }, [waiting, card.id, address, onChange]);

  const image = async (share: boolean) => {
    try {
      const blob = await cardImage(card, total, address, appName);
      const file = new File([blob], `${card.title.toLowerCase().replace(/\W+/g, "-")}.png`, { type: "image/png" });
      if (share && navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], title: card.title });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      setMsg("Image saved");
    } catch (e) { if ((e as Error).name !== "AbortError") setMsg((e as Error).message); }
  };
  const p = card.progress;
  return (
    <dialog ref={ref} className="modal cardmodal" onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }} aria-label={card.title}>
      <button className="iconbtn x" onClick={() => ref.current?.close()} aria-label="Close"><Icon name="close" /></button>
      <div className="cm-card"><TradingCard card={card} total={total} full /></div>
      <div className="cm-info">
        <p className={`rar r-${card.rarity}`}>{card.rarity} · {card.family}</p>
        <h2>{card.title}</h2>
        {card.flavor ? <p className="lore">{card.flavor}</p> : null}
        {!card.unlocked ? <p className="stilllocked"><Icon name="lock" size={15} /> Still locked</p> : null}
        {POWERS[card.id] ? <div className="does"><h3>What it does</h3><p>{POWERS[card.id].power}</p><BattleStats id={card.id} /></div> : null}
        <h3 className="howto">How to get it</h3>
        <dl>
          <dt>{card.unlocked ? "Unlocked by" : "To unlock"}</dt><dd>{card.unlock}</dd>
          {!card.unlocked && p ? <><dt>So far</dt><dd>{p.have.toLocaleString("en-US")} of {p.need.toLocaleString("en-US")}</dd></> : null}
          {card.unlockedAt ? <><dt>{card.observed ? "First seen" : "Date"}</dt><dd>{new Date(card.unlockedAt * 1000).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</dd></> : null}
          {card.evidence ? <><dt>Proof</dt><dd><a href={txUrl(card.evidence.chain, card.evidence.hash)} target="_blank" rel="noreferrer">{card.evidence.chain === "eth" ? "Ethereum" : "Lightchain"} transaction <Icon name="link" size={14} /></a></dd></> : null}
        </dl>
        {card.unlocked ? (
          <div className="proofbox">
            <h3><Icon name="spark" size={15} /> Card lore</h3>
            {card.proof ? <dl>
              <dt>Written by</dt><dd>{card.proof.model}, on Lightchain</dd><dt>Job</dt><dd>{card.proof.jobId}</dd>
              {card.proof.txHash ? <><dt>Job record</dt><dd><a href={txUrl("lcai", card.proof.txHash)} target="_blank" rel="noreferrer">Open on Lightscan <Icon name="link" size={14} /></a></dd></> : null}
            </dl> : <p>{!status ? "" : !status.aiReady ? "This server has no Lightchain API key yet, so this card has no lore line." : card.writing === "failed" ? "The last try did not work. Reopen this card in a minute to try again." : "A Lightchain model is writing this card's lore. It can take a minute or two."}</p>}
          </div>
        ) : null}
        {card.unlocked ? <div className="btns"><button className="btn" onClick={() => image(true)}>Share card</button><button className="btn ghost" onClick={() => image(false)}>Save image</button></div> : null}
        <p className="msg" role="status">{msg}</p>
      </div>
    </dialog>
  );
}
