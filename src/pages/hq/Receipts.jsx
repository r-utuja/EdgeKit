import { Icon } from "../../components/ui.jsx";
import { fieldLabel, formatClock, nodeLabel } from "../../lib/format.js";
import { describeReceipt, receiptView } from "../../lib/receipt.js";

function Receipt({ r }) {
  const { cols, rows } = receiptView(r);
  const template = { gridTemplateColumns: `6rem repeat(${cols.length + 2}, minmax(0, 1fr))` };
  return (
    <li className={`rc ${r.type}`}>
      <div className="rc-head">
        <b className="rc-name">{r.recordLabel}</b>
        <span className={`rc-type ${r.type}`}>
          <Icon name={r.type === "same-field" ? "warn" : "merge"} /> {r.type === "same-field" ? "Same field changed" : "Clean merge"}
        </span>
        <span className="note">{formatClock(r.ts)}</span>
      </div>
      {describeReceipt(r).map((s, i) => <p key={i} className="rc-sentence">{s}</p>)}
      <div className="rc-grid" role="table" aria-label="Old value, each node's value, and the value kept">
        <div className="rc-row rc-colhead" role="row" style={template}>
          <span role="columnheader" />
          <span role="columnheader">Old</span>
          {cols.map((n) => <span key={n} role="columnheader">{nodeLabel(n)}</span>)}
          <span role="columnheader">Kept</span>
        </div>
        {rows.map((row) => (
          <div key={row.field} className="rc-row" role="row" style={template}>
            <span className="rc-field" role="rowheader">{fieldLabel(row.field)}</span>
            <span className="rc-cell rc-old" role="cell">{String(row.old ?? "—")}</span>
            {row.cells.map((c) => (
              <span key={c.node} role="cell" className={`rc-cell ${c.kept ? "is-kept" : c.changed ? "is-lost" : "is-same"}`}>
                <span className="rc-val">{String(c.value ?? "—")}</span>
                <span className="rc-cap">{c.kept ? "Kept" : c.changed ? "Not kept" : "No change"}</span>
              </span>
            ))}
            <span className="rc-cell rc-final" role="cell">
              <span className="rc-val"><Icon name="check" /> {String(row.kept ?? "—")}</span>
              <span className="rc-cap">Saved</span>
            </span>
          </div>
        ))}
      </div>
    </li>
  );
}

export default function Receipts({ receipts }) {
  return (
    <section className="receipts" aria-labelledby="rcpt-title">
      <h2 id="rcpt-title"><Icon name="merge" size={22} /> Conflict receipts <span className="count">{receipts.length}</span></h2>
      <p className="note">Whenever two nodes edit the same task while apart, the merge is recorded here. Nothing is thrown away.</p>
      {receipts.length === 0 ? (
        <p className="empty-col rc-empty">No conflicts yet. Take Node A and Node B offline, edit the same task on both, then bring them back.</p>
      ) : (
        <ul className="rc-list">{receipts.slice(0, 12).map((r) => <Receipt key={r.id} r={r} />)}</ul>
      )}
    </section>
  );
}
