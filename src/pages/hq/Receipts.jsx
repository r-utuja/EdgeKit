import { Icon } from "../../components/ui.jsx";
import { fieldLabel, formatClock, nodeLabel } from "../../lib/format.js";
import { describeReceipt } from "../../lib/receipt.js";

function Cell({ label, value, who, win }) {
  return (
    <div className={`rc-cell ${win ? "rc-win" : ""}`}>
      <span className="rc-label">{label}</span>
      <span className="rc-value">{String(value ?? "—")}</span>
      {who && <span className="rc-who">{nodeLabel(who)}</span>}
    </div>
  );
}

export default function Receipts({ receipts }) {
  return (
    <section className="panel receipts" aria-labelledby="rcpt-title">
      <h2 id="rcpt-title"><Icon name="merge" size={20} /> Conflict receipts <span className="count">{receipts.length}</span></h2>
      <p className="note">Every time two nodes edited the same task while apart, the merge is recorded here. Nothing is thrown away.</p>
      {receipts.length === 0 ? (
        <p className="empty-col">No conflicts yet. Take Node A and Node B offline, edit the same task on both, then bring them back.</p>
      ) : (
        <ul className="rc-list">
          {receipts.slice(0, 12).map((r) => (
            <li key={r.id} className={`rc ${r.type}`}>
              <div className="rc-head">
                <b className="rc-name">{r.recordLabel}</b>
                <span className={`rc-type ${r.type}`}>
                  <Icon name={r.type === "same-field" ? "warn" : "merge"} /> {r.type === "same-field" ? "Same field changed" : "Clean merge"}
                </span>
                <span className="note">{formatClock(r.ts)}</span>
              </div>
              {describeReceipt(r).map((s, i) => <p key={i} className="rc-sentence">{s}</p>)}
              {r.fields.map((f) => (
                <div key={f.field} className="rc-fields" role="group" aria-label={`${fieldLabel(f.field)}: old, current, incoming, merged`}>
                  <span className="rc-field">{fieldLabel(f.field)}</span>
                  <Cell label="Old" value={f.oldValue} />
                  <Icon name="arrow" />
                  <Cell label="Current" value={f.current.value} who={f.current.nodeId} />
                  <Icon name="arrow" />
                  <Cell label="Incoming" value={f.incoming.value} who={f.incoming.nodeId} />
                  <Icon name="arrow" />
                  <Cell label="Merged" value={f.mergedValue} who={f.winnerNodeId} win />
                </div>
              ))}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
