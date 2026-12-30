import { Icon } from "../../components/ui.jsx";
import { formatAge, nodeLabel } from "../../lib/format.js";

// HQ pings every 2 s. A node that said "online" but has not answered for this long is "Not responding".
const SILENT_MS = 6000;
const GRACE_MS = 2500; // just after HQ opens, give nodes a moment to answer the first ping

// "online"  = answered the last pings.
// "offline" = the node told HQ it went offline (simulated offline), so silence is expected.
// "silent"  = it said online but stopped answering (window closed, crashed, or EdgeKit unplugged).
export function nodeState(report, now, openedAt) {
  if (!report.online) return "offline";
  const age = now - report.lastSeen;
  if (age <= SILENT_MS) return "online";
  return now - openedAt < GRACE_MS ? "checking" : "silent";
}

export default function Fleet({ nodes, now, openedAt }) {
  return (
    <section className="fleet-section" aria-labelledby="fleet-title">
      <h2 id="fleet-title">Devices</h2>
      {nodes.length === 0 ? (
        <p className="empty-col">No devices have reported yet. Open Node A or Node B from the launcher.</p>
      ) : (
        <ul className="fleet">
          {nodes.map((n) => {
            const age = now - n.lastSeen;
            const st = nodeState(n, now, openedAt);
            return (
              <li key={n.nodeId} className="fleet-row">
                <h3>{nodeLabel(n.nodeId)}</h3>
                {st === "online" && <span className="state state-online"><Icon name="dot" size={18} /> Online</span>}
                {st === "offline" && <span className="state state-offline"><Icon name="ring" size={18} /> Offline</span>}
                {st === "silent" && <span className="state state-silent"><Icon name="warn" size={18} /> Not responding</span>}
                {st === "checking" && <span className="state state-offline"><Icon name="clock" size={18} /> Checking…</span>}
                <p className="fleet-detail">
                  {st === "online" && <><b>{n.pendingCount}</b> {n.pendingCount === 1 ? "edit" : "edits"} waiting · replied {formatAge(age)}</>}
                  {st === "offline" && <>went offline · last reported <b>{n.pendingCount}</b> waiting, {formatAge(age)}</>}
                  {st === "silent" && <>no reply for {Math.round(age / 1000)} s · last reported <b>{n.pendingCount}</b> waiting. Window closed or EdgeKit unplugged?</>}
                  {st === "checking" && <>asking for a reply…</>}
                </p>
                <p className="fleet-modes">
                  {n.lowBandwidth && <span className="chip chip-waiting"><Icon name="warn" /> Low bandwidth</span>}
                  {n.paused && <span className="chip chip-waiting"><Icon name="warn" /> Writes paused</span>}
                  {!n.lowBandwidth && !n.paused && <span className="note">Normal mode</span>}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
