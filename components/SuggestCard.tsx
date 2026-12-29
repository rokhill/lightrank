"use client";
import { useState } from "react";
import { call } from "./store";

const RARITY = ["Not sure", "Common", "Rare", "Epic", "Legendary"], MAX = 8;
type Kind = "set" | "card";
const row = () => ({ name: "", rule: "" });

/** Where visitors ask for new cards: a whole set, or just one. */
export function SuggestCard({ start }: { start?: Kind }) {
  const [kind, setKind] = useState<Kind | null>(start ?? null);
  const [f, setF] = useState({ name: "", rule: "", rarity: RARITY[0] });
  const [s, setS] = useState({ name: "", about: "", cards: [row(), row(), row()] });
  const [state, setState] = useState<"" | "busy" | "sent">("");
  const [error, setError] = useState("");
  const send = async () => {
    setState("busy"); setError("");
    try {
      await call("/api/ideas", kind === "set" ? { set: s } : f);
      setF({ name: "", rule: "", rarity: RARITY[0] }); setS({ name: "", about: "", cards: [row(), row(), row()] }); setState("sent");
    } catch (e) { setError((e as Error).message); setState(""); }
  };
  const edit = (i: number, part: Partial<ReturnType<typeof row>>) => setS({ ...s, cards: s.cards.map((c, k) => (k === i ? { ...c, ...part } : c)) });
  if (state === "sent") return <p className="nudge suggest" role="status">Got it, thanks. <button className="textbtn" onClick={() => setState("")}>Send another</button></p>;
  if (!kind) return (
    <section className="dream"><div><h2>What should we make next?</h2><p>Ask for a whole new set of cards, or just one.</p></div>
      <div className="btns"><button className="btn" onClick={() => setKind("set")}>Request a card set</button><button className="btn ghost" onClick={() => setKind("card")}>Suggest one card</button></div></section>
  );
  return (
    <form className="idea" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <div className="idea-kind" role="group" aria-label="What are you asking for?">{(["set", "card"] as const).map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => { setKind(k); setError(""); }}>{k === "set" ? "A whole set" : "One card"}</button>)}</div>
      {kind === "set" ? <>
        <label>Set name<input value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} placeholder="Deep Sea" maxLength={40} required minLength={2} /></label>
        <label>What&apos;s it about?<textarea value={s.about} onChange={(e) => setS({ ...s, about: e.target.value })} placeholder="Sea monsters for people who move big amounts" maxLength={300} required minLength={8} rows={2} /></label>
        <fieldset><legend>Card ideas</legend>
          {s.cards.map((c, i) => <div className="idea-row" key={i}><input value={c.name} onChange={(e) => edit(i, { name: e.target.value })} placeholder="Card name" aria-label={`Card ${i + 1} name`} maxLength={40} /><input value={c.rule} onChange={(e) => edit(i, { rule: e.target.value })} placeholder="How do you earn it?" aria-label={`How to earn card ${i + 1}`} maxLength={140} /></div>)}
          {s.cards.length < MAX ? <button type="button" className="textbtn" onClick={() => setS({ ...s, cards: [...s.cards, row()] })}>Add another card</button> : null}
        </fieldset>
        <p className="hint">One card is enough to send it. Each one has to be earned by something the app can see on Ethereum or Lightchain.</p>
      </> : <>
        <div><label>Card name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Night Owl" maxLength={40} required minLength={2} /></label>
          <label>How rare?<select value={f.rarity} onChange={(e) => setF({ ...f, rarity: e.target.value })}>{RARITY.map((r) => <option key={r}>{r}</option>)}</select></label></div>
        <label>How does a wallet earn it?<textarea value={f.rule} onChange={(e) => setF({ ...f, rule: e.target.value })} placeholder="Send a transaction between midnight and 5 am UTC" maxLength={300} required minLength={8} rows={3} /></label>
        <p className="hint">It has to be something the app can see on Ethereum or Lightchain.</p>
      </>}
      {error ? <p className="err" role="alert">{error}</p> : null}
      <div className="idea-go">{start ? null : <button type="button" className="btn ghost sm" onClick={() => setKind(null)}>Cancel</button>}<button className="btn sm" disabled={state === "busy"}>{state === "busy" ? "Sending" : kind === "set" ? "Send request" : "Send idea"}</button></div>
    </form>
  );
}
