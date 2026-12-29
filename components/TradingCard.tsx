"use client";
import type { CSSProperties } from "react";
import { POWERS } from "@/lib/powers";
import type { Rarity, WalletCard } from "@/lib/types";
import { ChainIcon, Icon } from "./icons";
import { compactUsd } from "./store";

type Box = [x1: number, x2: number, y1: number, y2: number];
/** Where each frame's openings are, measured from the PNGs on a 750 x 1050 card. */
export const OPENINGS: Record<Rarity, { title: Box; art: Box; text: Box }> = {
  common: { title: [36, 713, 8, 76], art: [36, 713, 101, 704], text: [36, 713, 730, 1034] },
  rare: { title: [88, 662, 20, 66], art: [53, 696, 102, 750], text: [68, 683, 796, 1010] },
  epic: { title: [41, 709, 6, 80], art: [57, 693, 104, 731], text: [43, 708, 783, 1021] },
  legendary: { title: [55, 694, 21, 76], art: [60, 689, 99, 677], text: [55, 694, 722, 1016] },
};
export const RARITY_COLOR: Record<Rarity, string> = { common: "#c3cad6", rare: "#5fb8ff", epic: "#d989ff", legendary: "#ffd766" };
const at = ([x1, x2, y1, y2]: Box, bleed = 0): CSSProperties => ({
  left: `${(x1 - bleed) / 7.5}%`, width: `${(x2 - x1 + bleed * 2) / 7.5}%`, top: `${(y1 - bleed) / 10.5}%`, height: `${(y2 - y1 + bleed * 2) / 10.5}%`,
});

/** Eight scenes serve sixty cards, so each card frames its scene a little differently. */
export function artStyle({ no, ownArt }: WalletCard): CSSProperties | undefined {
  if (ownArt) return undefined;
  const s = (no * 37) % 11;
  const z = 1 + (s % 4) * 0.06, room = ((z - 1) / 2) * 100;
  // The shift stays inside the zoom, so the picture always covers its window.
  return { transform: `translate(${room * (((s * 7) % 5) / 2 - 1)}%, ${room * (((s * 3) % 5) / 2 - 1)}%) scale(${no % 2 ? z : -z}, ${z})`, filter: `hue-rotate(${((no * 29) % 5 - 2) * 7}deg)` };
}
export const Pips = ({ rarity }: { rarity: Rarity }) => (
  <span className="pips">{Array.from({ length: { common: 1, rare: 2, epic: 3, legendary: 4 }[rarity] }, (_, i) => <i key={i} />)}</span>
);

/** A card's attack and health in a battle. */
export const BattleStats = ({ id }: { id: string }) => { const p = POWERS[id]; return p ? <span className="bstats"><b className="atk">{p.attack} attack</b><b className="hp">{p.health} health</b></span> : null; };

/** A card in the binder, with what it does and how to get it written underneath. */
export function BinderCard(props: { card: WalletCard; total: number; isNew?: boolean; onOpen: () => void }) {
  const { card } = props, p = POWERS[card.id];
  return (
    <div className={`bcard ${card.unlocked ? "" : "off"}`} style={{ "--rc": RARITY_COLOR[card.rarity] } as CSSProperties}>
      <TradingCard {...props} />
      <div className="bnote">
        {!card.unlocked ? <strong>{card.title}</strong> : null}
        {p ? <><BattleStats id={card.id} /><p><small>What it does</small>{p.power}</p></> : null}
        <p><small>{card.unlocked ? "How you got it" : "How to get it"}</small>{card.unlock}</p>
      </div>
    </div>
  );
}

export function TradingCard({ card, total, full = false, isNew = false, onOpen }: { card: WalletCard; total: number; full?: boolean; isNew?: boolean; onOpen?: () => void }) {
  const Tag = onOpen ? "button" : "div";
  if (!card.unlocked) {
    const p = card.progress;
    return (
      <Tag className="tc locked" onClick={onOpen} aria-label={`Locked card. ${card.unlock}`}>
        <img className="lockart" src={card.art} alt="" loading="lazy" style={artStyle(card)} />
        <span className="lockbody"><Icon name="lock" /><b>{card.unlock}</b>
          {p && p.need > 1 ? <><span className="lockbar"><i style={{ width: `${Math.min(100, (p.have / p.need) * 100)}%` }} /></span><small>{Math.min(p.have, p.need).toLocaleString("en-US")} / {p.need.toLocaleString("en-US")}</small></> : null}
        </span><Pips rarity={card.rarity} />
      </Tag>
    );
  }
  const o = OPENINGS[card.rarity];
  return (
    <Tag className={`tc r-${card.rarity} ${full ? "full" : "mini"}`} onClick={onOpen} aria-label={onOpen ? `${card.title}, ${card.rarity}` : undefined} style={{ "--rc": RARITY_COLOR[card.rarity] } as CSSProperties}>
      <span className="tc-back" />
      <span className="tc-art" style={at(o.art, 8)}><img src={card.art} alt="" loading={full ? "eager" : "lazy"} style={artStyle(card)} /></span>
      <img className="tc-frame" src={`/frames/${card.rarity}${full ? "" : "-sm"}.webp`} alt="" />
      {full ? (
        <>
          <span className="tc-title" style={at(o.title)}><b>{card.title}</b>{card.rank ? <em>#{card.rank.toLocaleString("en-US")}</em> : null}</span>
          <span className="tc-text" style={at(o.text)}>
            <span className="tc-stats">
              <span><small>TXNS</small><b>{card.stats ? card.stats.txns.toLocaleString("en-US") : "n/a"}</b></span>
              <span><small>VOLUME</small><b>{card.stats ? compactUsd(card.stats.volumeUsd) + (card.stats.partial && card.stats.volumeUsd !== null ? "+" : "") : "n/a"}</b></span>
              <span><small>STREAK</small><b>{card.stats ? `${card.stats.streak}D` : "n/a"}</b></span>
            </span>
            <span className="tc-line plain"><span>{POWERS[card.id]?.power}</span><span className="tc-how"><b>How to get it</b> {card.unlock}</span></span>
            <span className="tc-foot"><span><ChainIcon chain="eth" size={20} /><ChainIcon chain="lcai" size={20} /></span><b>{String(card.no).padStart(3, "0")}/{String(total).padStart(3, "0")}</b><Pips rarity={card.rarity} /></span>
          </span>
        </>
      ) : (
        <>
          <span className="tc-top" style={at(o.title)}>{isNew ? <i className="new">NEW</i> : <i className="orb">{card.no}</i>}<b>{card.rarity}</b></span>
          <span className="tc-text" style={at(o.text)}><strong>{card.title}</strong><span className="tc-line plain">{card.unlock}</span><Pips rarity={card.rarity} /></span>
        </>
      )}
      <span className="tc-shine" />
    </Tag>
  );
}
