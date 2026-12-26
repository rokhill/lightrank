"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { AppStatus, WalletSummary } from "@/lib/types";

export type Group = "project" | "personal" | "watching";
export interface Tracked { address: string; name: string; group: Group }
interface Saved { wallets: Tracked[]; mine: string | null; seenAt: number; hidden: string[] }
const KEY = "lightrank:v1";
const EMPTY: Saved = { wallets: [], mine: null, seenAt: 0, hidden: [] };
let state: Saved = EMPTY, loaded = false;
const subs = new Set<() => void>();
const isAddr = (s: unknown): s is string => typeof s === "string" && /^0x[0-9a-f]{40}$/i.test(s);

export function parseSaved(raw: unknown): Saved | null {
  const o = raw as Partial<Saved> | null;
  if (!o || !Array.isArray(o.wallets)) return null;
  const wallets = o.wallets.filter((w) => w && isAddr(w.address)).map((w) => ({
    address: w.address.toLowerCase(), name: String(w.name ?? "").slice(0, 40) || short(w.address),
    group: (["project", "personal", "watching"].includes(w.group) ? w.group : "watching") as Group,
  }));
  return { wallets, mine: isAddr(o.mine) ? o.mine.toLowerCase() : null, seenAt: Number(o.seenAt) || 0, hidden: Array.isArray(o.hidden) ? o.hidden.filter(isAddr) : [] };
}
const read = () => { try { state = parseSaved(JSON.parse(localStorage.getItem(KEY) || "null")) ?? EMPTY; } catch { state = EMPTY; } };
export function save(change: (s: Saved) => Saved) {
  state = change(state);
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private window: keep it in memory */ }
  subs.forEach((f) => f());
}
/** Your list, names and groups stay in this browser. The server only ever sees addresses. */
export function useSaved(): Saved {
  return useSyncExternalStore((f) => {
    if (!loaded) { loaded = true; read(); queueMicrotask(() => subs.forEach((s) => s())); }
    subs.add(f);
    const other = (e: StorageEvent) => { if (e.key === KEY) { read(); f(); } };
    window.addEventListener("storage", other);
    return () => { subs.delete(f); window.removeEventListener("storage", other); };
  }, () => state, () => EMPTY);
}

export const short = (a: string) => `${a.slice(0, 6)}...${a.slice(-4)}`;
export const usd = (v: number | null) => (v === null ? "..." : v.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: v >= 1e6 ? 0 : 2 }));
export const compactUsd = (v: number | null) => (v === null ? "n/a" : v < 1000 ? `$${v.toFixed(v < 10 ? 2 : 0)}` : "$" + Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(v));
export const amount = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: v >= 100 ? 0 : v >= 1 ? 2 : 4 });
export function ago(ts: number | null) {
  if (!ts) return "Never";
  const s = Math.max(0, Date.now() / 1000 - ts);
  return s < 60 ? "just now" : s < 3600 ? `${Math.floor(s / 60)}m ago` : s < 86400 ? `${Math.floor(s / 3600)}h ago` : s < 86400 * 60 ? `${Math.floor(s / 86400)}d ago` : `${Math.floor(s / 2629800)}mo ago`;
}
export const txUrl = (chain: "eth" | "lcai", hash: string) => (chain === "eth" ? "https://etherscan.io/tx/" : "https://mainnet.lightscan.app/tx/") + hash;

export async function call<T>(url: string, body?: unknown): Promise<T> {
  const r = await fetch(url, body === undefined ? undefined : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(j?.error || "The server did not answer. Try again in a minute.");
  return j as T;
}
export function useApi<T>(url: string | null, every = 0) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const live = useRef(url);
  const reload = useCallback(async () => {
    if (!url) return;
    try { const d = await call<T>(url); if (live.current === url) { setData(d); setError(null); } }
    catch (e) { if (live.current === url) setError((e as Error).message); }
  }, [url]);
  useEffect(() => {
    live.current = url;
    setData(null); setError(null);
    reload();
    if (!every) return;
    const t = setInterval(() => { if (!document.hidden) reload(); }, every);
    return () => clearInterval(t);
  }, [url, every, reload]);
  return { data, error, reload, setData };
}

let statusCache: AppStatus | null = null;
export function useStatus() {
  const { data } = useApi<AppStatus>("/api/status", 30_000);
  if (data) statusCache = data;
  return data ?? statusCache;
}
/** Your own list first, then the project wallets everyone sees. */
export function useTracked(): Tracked[] {
  const saved = useSaved(), status = useStatus();
  const own = new Set(saved.wallets.map((w) => w.address));
  return [...saved.wallets, ...(status?.project ?? []).filter((p) => !own.has(p.address) && !saved.hidden.includes(p.address)).map((p) => ({ ...p, group: "project" as Group }))];
}

const summaries = new Map<string, WalletSummary | "failed">();
const watchers = new Set<() => void>();
/** Loads wallets side by side, so a slow one never holds up the rest of the table. */
export function useSummaries(addresses: string[]) {
  const [, bump] = useState(0);
  const key = addresses.join(",");
  useEffect(() => {
    let stop = false;
    const f = () => bump((x) => x + 1);
    watchers.add(f);
    const load = async (a: string) => {
      try {
        const r = await call<{ wallets: WalletSummary[] }>(`/api/wallets?addresses=${a}`);
        if (r.wallets[0]) summaries.set(a, r.wallets[0]); else if (!summaries.has(a)) summaries.set(a, "failed");
      } catch { if (!summaries.has(a)) summaries.set(a, "failed"); }
      watchers.forEach((w) => w());
    };
    const all = async () => { const q = key ? key.split(",") : []; await Promise.all(Array.from({ length: 4 }, async () => { while (q.length && !stop) await load(q.shift()!); })); };
    all();
    const t = setInterval(() => { if (!document.hidden) all(); }, 60_000);
    return () => { stop = true; clearInterval(t); watchers.delete(f); };
  }, [key]);
  return summaries;
}
