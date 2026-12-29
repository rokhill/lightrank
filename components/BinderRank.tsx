"use client";
import { useMemo } from "react";
import { binderLevel, LEVELS } from "@/lib/level";
import type { WalletCard } from "@/lib/types";
import { useApi } from "./store";

interface Record { rating: number; won: number; lost: number }
const n = (x: number) => x.toLocaleString("en-US");

/** The binder's level, what would raise it, and how its owner does in LightBrawl. */
export function BinderRank({ address, cards, onOpen }: { address: string; cards: WalletCard[]; onOpen: (id: string) => void }) {
  const l = useMemo(() => binderLevel(cards), [cards]);
  const { data } = useApi<{ player: { duel: Record; war: Record } | null }>(`/api/fighter/${address}`);
  const best = data?.player ? [["Duel", data.player.duel], ["3v3", data.player.war]].filter(([, r]) => (r as Record).won + (r as Record).lost > 0) as [string, Record][] : [];
  return (
    <section className={`blevel lv${l.level}`} aria-label="Binder level">
      <div className="bl-badge"><small>Level</small><b>{l.level}</b></div>
      <div className="bl-main">
        <h2>{l.name}</h2>
        <span className="bar"><i style={{ width: `${l.next ? Math.max(2, ((l.points - l.floor) / (l.next.at - l.floor)) * 100) : 100}%` }} /></span>
        <p>{n(l.points)} points. {l.next ? `${n(l.next.at - l.points)} more to reach ${l.next.name}.` : `That's the top. There is no level ${LEVELS.length + 1}.`}{l.sets.length ? ` Finished: ${l.sets.join(", ")}.` : ""}</p>
      </div>
      <div className="bl-fight"><small>In LightBrawl</small>{best.length ? best.map(([k, r]) => <span key={k}><b>{n(r.rating)}</b> {k}, {n(r.won)} won, {n(r.lost)} lost</span>) : <span>No ranked fights yet</span>}</div>
      {l.closest.length ? <div className="bl-next"><small>Closest cards</small>{l.closest.map((c) => <button key={c.id} onClick={() => onOpen(c.id)}><b className={`rar r-${c.rarity}`}>{c.title}</b><span>{n(Math.floor(c.have))} of {n(c.need)}</span><em>+{c.adds}</em></button>)}</div> : null}
    </section>
  );
}
