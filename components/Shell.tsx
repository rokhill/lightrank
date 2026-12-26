"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { AppStatus, FeedItem, WalletSummary } from "@/lib/types";
import { WalletForm } from "./AddWallet";
import { Icon } from "./icons";
import { useApi, useSaved, useStatus, useSummaries, useTracked, type Tracked } from "./store";

interface App { appName: string; status: AppStatus | null; tracked: Tracked[]; openForm: (edit?: Tracked) => void; mine: WalletSummary | null }
const Ctx = createContext<App>(null!);
export const useApp = () => useContext(Ctx);

const NAV = [["/", "home", "Home"], ["/ranks", "ranks", "Ranks"], ["/supply", "supply", "Supply"], ["/week", "week", "This week"], ["/activity", "activity", "Activity"], ["/binder", "binder", "Binder"], ["/jobs", "jobs", "AI jobs"], ["/settings", "settings", "Settings"]] as const;

export function Shell({ appName, children }: { appName: string; children: ReactNode }) {
  const path = usePathname();
  const status = useStatus(), saved = useSaved(), tracked = useTracked();
  const [form, setForm] = useState<{ edit?: Tracked } | null>(null);
  const mineList = useMemo(() => (saved.mine ? [saved.mine] : []), [saved.mine]);
  const got = useSummaries(mineList).get(saved.mine ?? "");
  const mine = got && got !== "failed" ? got : null;
  const own = saved.wallets.map((w) => w.address).join(",");
  const { data: feed } = useApi<{ events: FeedItem[] }>(own ? `/api/activity?addresses=${own}` : null, 90_000);
  const unseen = feed && saved.seenAt ? feed.events.filter((e) => e.ts * 1000 > saved.seenAt).length : 0;
  const active = (h: string) => (h === "/" ? path === "/" : path.startsWith(h));
  const name = tracked.find((t) => t.address === saved.mine)?.name ?? "";
  const app = useMemo(() => ({ appName, status, tracked, openForm: (edit?: Tracked) => setForm({ edit }), mine }), [appName, status, tracked, mine]);
  return (
    <Ctx.Provider value={app}>
      <div className="app">
        <nav className="side" aria-label="Main">
          {NAV.map(([href, icon, label], i) => <Link key={href} href={href} className={`${active(href) ? "on" : ""} ${i === 7 ? "last" : ""}`} aria-label={label} aria-current={active(href) ? "page" : undefined}><Icon name={icon} size={25} /><span>{label}</span></Link>)}
        </nav>
        <header className="top">
          <Link href="/" className="brand"><img src="/brand/logo.webp" alt="" width={46} height={46} />{appName}</Link>
          <div className="topright">
            {mine?.rank.rank ? <Link href="/ranks" className="yourrank">Your rank <b>#{mine.rank.rank.toLocaleString("en-US")}</b></Link> : null}
            <Link href="/activity" className="iconbtn bell" aria-label={unseen ? `Activity, ${unseen} new` : "Activity"}><Icon name="bell" size={30} />{unseen ? <i /> : null}</Link>
            {saved.mine ? <Link href={`/binder/${saved.mine}`} className="avatar" title={name}>{name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase()}</Link>
              : <button className="avatar add" onClick={() => setForm({})} aria-label="Add your wallet"><Icon name="plus" /></button>}
          </div>
        </header>
        <main>
          {status?.demo ? <p className="demo">Demo data. These wallets and balances are made up.</p> : null}
          {children}
        </main>
      </div>
      {form ? <WalletForm edit={form.edit} onClose={() => setForm(null)} /> : null}
    </Ctx.Provider>
  );
}
