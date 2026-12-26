"use client";
import type { WalletCard } from "@/lib/types";
import { OPENINGS, RARITY_COLOR } from "./TradingCard";
import { compactUsd, short } from "./store";

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("A card image did not load")); i.src = src; });

/** Draws the same card at full size so it can be saved or posted. */
export async function cardImage(card: WalletCard, total: number, address: string, app: string): Promise<Blob> {
  const [art, frame] = await Promise.all([load(card.art), load(`/frames/${card.rarity}.webp`), document.fonts.ready]);
  const c = document.createElement("canvas");
  c.width = 750; c.height = 1110;
  const x = c.getContext("2d")!;
  const font = (w: number, s: number, i = "") => { x.font = `${i} ${w} ${s}px "Figtree Variable", sans-serif`; };
  const o = OPENINGS[card.rarity], color = RARITY_COLOR[card.rarity];
  x.fillStyle = "#040922"; x.fillRect(0, 0, 750, 1110);
  x.fillStyle = "#0a0f2c"; x.beginPath(); x.roundRect(16, 6, 718, 1038, 26); x.fill();
  const [ax, ax2, ay, ay2] = o.art, w = ax2 - ax + 16, h = ay2 - ay + 16, s = Math.max(w / art.width, h / art.height);
  x.save(); x.beginPath(); x.rect(ax - 8, ay - 8, w, h); x.clip();
  if (!card.ownArt && card.no % 2 === 0) { x.translate(ax * 2 - 16 + w, 0); x.scale(-1, 1); }
  x.drawImage(art, ax - 8 + (w - art.width * s) / 2, ay - 8 + (h - art.height * s) / 2, art.width * s, art.height * s); x.restore();
  x.drawImage(frame, 0, 0, 750, 1050);
  const [tx, tx2, ty, ty2] = o.title, mid = (ty + ty2) / 2;
  x.textBaseline = "middle"; x.fillStyle = "#fff"; font(800, 38); x.fillText(card.title, tx + 24, mid + 1);
  if (card.rank) { font(700, 30); x.textAlign = "right"; x.fillStyle = color; x.fillText(`#${card.rank.toLocaleString("en-US")}`, tx2 - 24, mid + 1); }
  const [bx, bx2, by, by2] = o.text, bw = bx2 - bx;
  const st = card.stats;
  [["TXNS", st ? st.txns.toLocaleString("en-US") : "n/a"], ["VOLUME", st ? compactUsd(st.volumeUsd) : "n/a"], ["STREAK", st ? `${st.streak}D` : "n/a"]].forEach(([k, v], i) => {
    const cx = bx + (bw * (i * 2 + 1)) / 6;
    x.textAlign = "center"; x.fillStyle = "#a6aae0"; font(600, 19); x.fillText(k, cx, by + 26); x.fillStyle = "#fff"; font(800, 36); x.fillText(v, cx, by + 58);
  });
  x.fillStyle = "#e6e7fb"; font(500, 25, card.flavor ? "italic" : "");
  const lines: string[] = [];
  for (const word of (card.flavor ?? card.unlock).split(" ")) { const l = lines.length ? `${lines[lines.length - 1]} ${word}` : word; if (lines.length && x.measureText(l).width <= bw - 56) lines[lines.length - 1] = l; else lines.push(word); }
  const area = by + 84, room = by2 - 44 - area;
  lines.slice(0, 4).forEach((l, i, a) => x.fillText(l, (bx + bx2) / 2, area + room / 2 + (i - (a.length - 1) / 2) * 31));
  font(700, 21); x.fillStyle = color; x.fillText(`${card.rarity.toUpperCase()}   ${String(card.no).padStart(3, "0")}/${String(total).padStart(3, "0")}`, (bx + bx2) / 2, by2 - 22);
  x.fillStyle = "#a6aae0"; font(500, 22); x.fillText(`${app}   ${short(address)}`, 375, 1080);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("The image could not be made"))), "image/png"));
}
