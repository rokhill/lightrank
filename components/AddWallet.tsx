"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./icons";
import { save, short, type Group, type Tracked } from "./store";

const GROUPS: [Group, string][] = [["personal", "Personal"], ["project", "Project"], ["watching", "Watching"]];
type Eth = { request: (a: { method: string }) => Promise<string[]> };

export function WalletForm({ edit, onClose }: { edit?: Tracked; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [address, setAddress] = useState(edit?.address ?? "");
  const [name, setName] = useState(edit?.name ?? "");
  const [group, setGroup] = useState<Group>(edit?.group ?? "personal");
  const [error, setError] = useState("");
  const [hasEth, setHasEth] = useState(false);
  useEffect(() => { ref.current?.showModal(); setHasEth(!!(window as unknown as { ethereum?: Eth }).ethereum); }, []);
  const connect = async () => {
    try {
      const [a] = await (window as unknown as { ethereum: Eth }).ethereum.request({ method: "eth_requestAccounts" });
      if (a) { setAddress(a); setGroup("personal"); setName((n) => n || "My wallet"); }
    } catch { setError("The wallet did not share an address"); }
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const a = address.trim().toLowerCase();
    if (!/^0x[0-9a-f]{40}$/.test(a)) return setError("A wallet address starts with 0x and has 42 characters");
    save((s) => {
      if (!edit && s.wallets.some((w) => w.address === a)) return { ...s, wallets: s.wallets.map((w) => (w.address === a ? { ...w, name: name.trim() || w.name, group } : w)) };
      const row = { address: a, name: name.trim().slice(0, 40) || short(a), group };
      const had = s.wallets.some((w) => w.address === a);
      return { ...s, wallets: had ? s.wallets.map((w) => (w.address === a ? row : w)) : [...s.wallets, row], mine: s.mine ?? (group === "personal" ? a : null), hidden: s.hidden.filter((h) => h !== a) };
    });
    ref.current?.close();
  };
  return (
    <dialog ref={ref} className="modal form" onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }} aria-label={edit ? "Edit wallet" : "Add wallet"}>
      <button className="iconbtn x" type="button" onClick={() => ref.current?.close()} aria-label="Close"><Icon name="close" /></button>
      <form onSubmit={submit}>
        <h2>{edit ? "Edit wallet" : "Add wallet"}</h2>
        <label>Address<input value={address} onChange={(e) => { setAddress(e.target.value); setError(""); }} placeholder="0x..." disabled={!!edit} autoFocus={!edit} spellCheck={false} autoComplete="off" /></label>
        {!edit && hasEth ? <button type="button" className="textbtn" onClick={connect}>Use the wallet in this browser</button> : null}
        <label>Nickname<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Main wallet" maxLength={40} autoFocus={!!edit} /></label>
        <fieldset><legend>Group</legend>{GROUPS.map(([g, l]) => <label key={g} className={group === g ? "on" : ""}><input type="radio" name="g" checked={group === g} onChange={() => setGroup(g)} />{l}</label>)}</fieldset>
        <p className="hint">One address covers both chains. Your names and groups stay in this browser.</p>
        {error ? <p className="err" role="alert">{error}</p> : null}
        <button className="btn">{edit ? "Save" : "Add wallet"}</button>
      </form>
    </dialog>
  );
}
