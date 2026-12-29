"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Icon } from "./icons";
import { save } from "./store";
import { eth, pickAccount } from "./wallet";

/** One tap to your own binder. It only asks for the address, so there is nothing to sign. A phone browser can't reach a wallet app, so there it opens this page inside the wallet instead. */
export function ConnectWallet() {
  const router = useRouter();
  const [phone, setPhone] = useState(false), [error, setError] = useState("");
  const connect = useCallback(async (ask = true) => {
    if (!eth()) return setError("No wallet found in this browser. Add the MetaMask extension, or paste your address below.");
    try {
      const a = await pickAccount(ask);
      if (!a) return;
      save((s) => ({ ...s, wallets: s.wallets.some((w) => w.address === a) ? s.wallets : [...s.wallets, { address: a, name: "My wallet", group: "personal" }], mine: a, hidden: s.hidden.filter((h) => h !== a) }));
      router.push(`/binder/${a}`);
    } catch { setError("The wallet didn't share an address. Try again."); }
  }, [router]);
  useEffect(() => {
    const t = setTimeout(async () => {
      setPhone(!eth() && (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && innerWidth < 1100)));
      if (!new URLSearchParams(location.search).has("connect")) return;
      history.replaceState(null, "", "/");
      // Wallet browsers can take a moment to show up.
      for (let i = 0; i < 20 && !eth(); i++) await new Promise((r) => setTimeout(r, 150));
      if (eth()) { setPhone(false); connect(false); }
    });
    return () => clearTimeout(t);
  }, [connect]);
  const here = typeof location === "undefined" ? "" : `${location.origin}/?connect=1`;
  return (
    <div className="connect">
      {phone ? <><a className="btn" href={`https://link.metamask.io/dapp/${here.replace(/^https?:\/\//, "")}`}><Icon name="wallet" size={20} />Open my cards in MetaMask</a>
        <p><a className="textbtn" href={`https://link.trustwallet.com/open_url?coin_id=60&url=${encodeURIComponent(here)}`}>Trust Wallet</a><a className="textbtn" href={`https://go.cb-w.com/dapp?cb_url=${encodeURIComponent(here)}`}>Coinbase Wallet</a></p></>
        : <button type="button" className="btn" onClick={() => connect()}><Icon name="wallet" size={20} />Show my cards</button>}
      {error ? <p className="err" role="alert">{error}</p> : null}
    </div>
  );
}
