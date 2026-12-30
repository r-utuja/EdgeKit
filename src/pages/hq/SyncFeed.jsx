import { PriorityTag } from "../../components/ui.jsx";
import { formatClock, formatPercent, nodeLabel, savedPercent } from "../../lib/format.js";

export function DataSaved({ nodes }) {
  const full = nodes.reduce((n, x) => n + (x.stats?.fullBytes || 0), 0);
  const delta = nodes.reduce((n, x) => n + (x.stats?.deltaBytes || 0), 0);
  const pct = savedPercent(full, delta);
  return (
    <section className="panel saved" aria-labelledby="saved-title">
      <h2 id="saved-title">Data saved</h2>
      {pct === null ? (
        <p className="no-data">No data yet</p>
      ) : (
        <>
          <p className="big-number" aria-label={`${formatPercent(pct)} saved`}>{formatPercent(pct)}</p>
          <p className="note">JSON payload only</p>
          <p className="note">Sent {delta} B of changes instead of {full} B of whole tasks.</p>
        </>
      )}
    </section>
  );
}

export default function SyncFeed({ events }) {
  return (
    <section className="panel" aria-labelledby="feed-title">
      <h2 id="feed-title">Sync feed <span className="count">{events.length}</span></h2>
      {events.length === 0 ? (
        <p className="empty-col">Nothing synced yet. Edit a task on a board and it appears here.</p>
      ) : (
        <ul className="feed">
          {events.slice(0, 10).map((e) => (
            <li key={e.id}>
              <span className="note">{formatClock(e.ts)}</span>
              <PriorityTag priority={e.priority} />
              <span className="feed-text"><b>{nodeLabel(e.nodeId)}</b> · {e.recordLabel}</span>
              <span className="feed-bytes">{e.deltaBytes} B <span className="note">of {e.fullBytes} B</span></span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
