import { Icon } from "../../components/ui.jsx";
import { formatAge, nodeLabel } from "../../lib/format.js";

const STALE_MS = 7000; // a node that is "online" but has not reported for this long counts as offline

export default function Fleet({ nodes, now }) {
  return (
    <section className="panel" aria-labelledby="fleet-title">
      <h2 id="fleet-title">Devices</h2>
      {nodes.length === 0 ? (
        <p className="empty-col">No devices have reported yet. Open Node A or Node B from the launcher.</p>
      ) : (
        <ul className="fleet">
          {nodes.map((n) => {
            const age = now - n.lastSeen;
            const live = n.online && age <= STALE_MS;
            return (
              <li key={n.nodeId} className="fleet-row">
                <h3>{nodeLabel(n.nodeId)}</h3>
                {live ? (
                  <span className="state state-online"><Icon name="dot" size={18} /> Online</span>
                ) : (
                  <span className="state state-offline"><Icon name="ring" size={18} /> Offline</span>
                )}
                <p className="fleet-detail">
                  {live
                    ? <><b>{n.pendingCount}</b> {n.pendingCount === 1 ? "edit" : "edits"} waiting · reported {formatAge(age)}</>
                    : <>last reported <b>{n.pendingCount}</b> waiting, {formatAge(age)}</>}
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
