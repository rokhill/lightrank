"use client";
import { useState } from "react";
import { call } from "./store";

const RARITY = ["Not sure", "Common", "Rare", "Epic", "Legendary"];

/** The card idea box at the bottom of a binder. */
export function SuggestCard() {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", rule: "", rarity: RARITY[0] });
  const [state, setState] = useState<"" | "busy" | "sent">("");
  const [error, setError] = useState("");
  const send = async () => {
    setState("busy"); setError("");
    try { await call("/api/ideas", f); setF({ name: "", rule: "", rarity: RARITY[0] }); setState("sent"); }
    catch (e) { setError((e as Error).message); setState(""); }
  };
  if (state === "sent") return <p className="nudge suggest" role="status">Got it, thanks. <button className="textbtn" onClick={() => setState("")}>Send another</button></p>;
  if (!open) return <p className="nudge suggest">Got an idea for a card? <button className="textbtn" onClick={() => setOpen(true)}>Suggest one</button></p>;
  return (
    <form className="idea" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <h2>Suggest a card</h2>
      <div><label>Card name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Night Owl" maxLength={40} required minLength={2} autoFocus /></label>
        <label>How rare?<select value={f.rarity} onChange={(e) => setF({ ...f, rarity: e.target.value })}>{RARITY.map((r) => <option key={r}>{r}</option>)}</select></label></div>
      <label>How does a wallet earn it?<textarea value={f.rule} onChange={(e) => setF({ ...f, rule: e.target.value })} placeholder="Send a transaction between midnight and 5 am UTC" maxLength={300} required minLength={8} rows={3} /></label>
      <p className="hint">It has to be something the app can see on Ethereum or Lightchain.</p>
      {error ? <p className="err" role="alert">{error}</p> : null}
      <div className="idea-go"><button type="button" className="btn ghost sm" onClick={() => setOpen(false)}>Cancel</button><button className="btn sm" disabled={state === "busy"}>{state === "busy" ? "Sending" : "Send idea"}</button></div>
    </form>
  );
}
