/* All 200 ideas with their state, so anyone can see what works now, what is
 * next, and what is waiting on something only the owner can give. */
import { useState } from "react";
import { Lightbulb } from "lucide-react";
import { IDEAS, type IdeaState } from "./ideas.js";

const STATE: [IdeaState, string][] = [["live", "Works now"], ["next", "Next"], ["needs", "Needs you"]];
export function IdeasPage() {
  const [state, setState] = useState<IdeaState>("live");
  const n = (s: IdeaState) => IDEAS.filter((i) => i.state === s).length;
  const list = IDEAS.filter((i) => i.state === state);
  return (
    <div className="wd-page rb-page" data-testid="ideas-page">
      <div className="wd-page-head rb-head"><div><h1><Lightbulb size={20} /> 200 ideas</h1><p>{n("live")} work now. {n("next")} are still to build. {n("needs")} need something from you.</p></div></div>
      <div className="rb-ready" role="group" aria-label="State">{STATE.map(([k, l]) => <button key={k} type="button" aria-pressed={state === k} onClick={() => setState(k)}>{l} <b>{n(k)}</b></button>)}</div>
      {([true, false] as const).map((sp) => {
        const part = list.filter((i) => i.special === sp);
        return part.length > 0 && <section key={String(sp)}><h2 className="rp-h">{sp ? "Most useful" : "Also useful"} <small>{part.length}</small></h2>
          <ul className="id-list">{part.map((i) => <li key={i.n}><b>{i.n}</b><span>{i.title}{i.note && <small>{state === "needs" ? "Needs: " : ""}{i.note}</small>}</span></li>)}</ul></section>;
      })}
    </div>
  );
}
