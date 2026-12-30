import { useState } from "react";
import { Icon } from "../../components/ui.jsx";
import { formatClock, nodeLabel } from "../../lib/format.js";

const TYPE_TEXT = {
  banner: (v) => (v ? `Banner: “${v}”` : "Clear banner"),
  lowBandwidth: (v) => `Low bandwidth ${v ? "on" : "off"}`,
  pauseWrites: (v) => `Pause writes ${v ? "on" : "off"}`,
};

export default function Controls({ nodes, commands, sendCommand }) {
  const [target, setTarget] = useState("all");
  const [banner, setBanner] = useState("");
  const known = [...new Set([...nodes.map((n) => n.nodeId), ...commands.flatMap((c) => Object.keys(c.ackedBy))])].sort();
  const targets = [...new Set(["Node-A", "Node-B", ...known])];

  const send = (type, value) => sendCommand(target, type, value);

  return (
    <section className="controls" aria-labelledby="ctl-title">
      <div className="ctl-head">
        <h2 id="ctl-title">Remote controls</h2>
      <label className="ctl-target">
        <span>Send to</span>
        <select value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="all">All nodes</option>
          {targets.map((t) => <option key={t} value={t}>{nodeLabel(t)}</option>)}
        </select>
      </label>
      </div>
      <form className="row" onSubmit={(e) => { e.preventDefault(); if (banner.trim()) { send("banner", banner.trim()); setBanner(""); } }}>
        <label style={{ flex: "2 1 220px" }}>
          <span>Banner text</span>
          <input value={banner} onChange={(e) => setBanner(e.target.value)} maxLength={140} placeholder="Shown at the top of the board" />
        </label>
        <button type="submit" className="btn btn-primary" disabled={!banner.trim()}>Send banner</button>
        <button type="button" className="btn" onClick={() => send("banner", null)}>Clear banner</button>
      </form>
      <div className="row ctl-modes">
        <div className="ctl-mode">
          <b>Low bandwidth</b>
          <span className="note">Only P0 edits are sent</span>
          <span className="row">
            <button type="button" className="btn" onClick={() => send("lowBandwidth", true)}>Turn on</button>
            <button type="button" className="btn" onClick={() => send("lowBandwidth", false)}>Turn off</button>
          </span>
        </div>
        <div className="ctl-mode">
          <b>Pause writes</b>
          <span className="note">Boards become read-only</span>
          <span className="row">
            <button type="button" className="btn" onClick={() => send("pauseWrites", true)}>Turn on</button>
            <button type="button" className="btn" onClick={() => send("pauseWrites", false)}>Turn off</button>
          </span>
        </div>
      </div>

      <h3>Commands sent</h3>
      {commands.length === 0 ? (
        <p className="empty-col">No commands sent yet.</p>
      ) : (
        <ul className="cmds">
          {commands.slice(0, 6).map((c) => {
            const recipients = c.target === "all" ? known : [c.target];
            return (
              <li key={c.id}>
                <p><b>{TYPE_TEXT[c.type]?.(c.value) ?? c.type}</b> <span className="note">to {c.target === "all" ? "all nodes" : nodeLabel(c.target)} · {formatClock(c.issuedAt)}</span></p>
                <p className="cmd-nodes">
                  {recipients.length === 0 && <span className="note">No devices known yet</span>}
                  {recipients.map((id) => c.ackedBy[id]
                    ? <span key={id} className="chip chip-ok"><Icon name="check" /> {nodeLabel(id)}: Applied</span>
                    : <span key={id} className="chip chip-waiting"><Icon name="clock" /> {nodeLabel(id)}: Pending</span>)}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
