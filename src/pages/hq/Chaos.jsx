import { useRef, useState } from "react";
import { Icon } from "../../components/ui.jsx";
import { runChaos } from "../../chaos/runChaos.js";

const STEP_TEXT = { waiting: "Waiting", running: "Running…", done: "Done", failed: "Failed" };
const STEP_ICON = { waiting: "ring", running: "clock", done: "check", failed: "cross" };

export default function Chaos() {
  const [run, setRun] = useState(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  async function start() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try { await runChaos(setRun); } finally { lock.current = false; setBusy(false); }
  }

  return (
    <section className="panel chaos" aria-labelledby="chaos-title">
      <div className="chaos-head">
        <h2 id="chaos-title">Chaos demo</h2>
        <button type="button" className="btn btn-primary" onClick={start} disabled={busy}>
          {busy ? "Running…" : run ? "Run it again" : "Run chaos demo"}
        </button>
      </div>
      <p className="note">Two test nodes go offline, make clashing edits, then reconnect. It never touches the live boards.</p>
      {run && (
        <>
          <ol className="steps" aria-live="polite">
            {run.steps.map((s, i) => (
              <li key={s.id} className={`step step-${s.status}`}>
                <span className={`step-state step-state-${s.status}`}><Icon name={STEP_ICON[s.status]} size={18} /> {STEP_TEXT[s.status]}</span>
                <span className="step-body">
                  <b>{i + 1}. {s.title}</b>
                  <span className="step-say">{s.say}</span>
                  {s.error && <span className="step-error">{s.error}</span>}
                </span>
              </li>
            ))}
          </ol>
          {run.checks.length > 0 && (
            <ul className="checks" aria-label="Results">
              {run.checks.map((c) => (
                <li key={c.label} className={c.pass ? "check-pass" : "check-fail"}>
                  <span className="check-state"><Icon name={c.pass ? "check" : "cross"} size={18} /> {c.pass ? "Passed" : "Failed"}</span>
                  <span><b>{c.label}</b><span className="note"> · {c.detail}</span></span>
                </li>
              ))}
            </ul>
          )}
          {run.finished && (
            <p className={`notice ${run.passed ? "notice-ok" : "notice-error"} chaos-result`} role="status">
              <Icon name={run.passed ? "check" : "cross"} />
              {run.passed
                ? `All ${run.checks.length} checks passed in ${((run.endedAt - run.startedAt) / 1000).toFixed(0)} s.`
                : `Chaos demo FAILED${run.error ? `: ${run.error}` : `: ${run.checks.filter((c) => !c.pass).length} of ${run.checks.length} checks failed.`}`}
            </p>
          )}
        </>
      )}
    </section>
  );
}
