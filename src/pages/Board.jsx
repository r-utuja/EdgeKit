import { useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { EdgeSyncProvider, useEdgeSync } from "../engine/index.js";
import { Icon, PriorityTag, Switch } from "../components/ui.jsx";
import { PRIORITIES, PRIORITY_WORDS, STATUSES, compareTasks, fieldLabel, nodeLabel } from "../lib/format.js";
import { usePersistentFlag } from "../lib/hooks.js";

const VALID_NODE = /^[A-Za-z0-9_-]{1,32}$/;

export default function BoardPage() {
  const [params] = useSearchParams();
  const node = params.get("node");
  if (!node || !VALID_NODE.test(node)) return <Navigate to="/" replace />;
  return <BoardShell key={node} nodeId={node} />;
}

function BoardShell({ nodeId }) {
  // "EdgeKit: Plugged in / Unplugged" is remembered per node.
  const [plugged, setPlugged] = usePersistentFlag(`edgekit-demo:ui:${nodeId}:plugged`, true);
  return (
    <EdgeSyncProvider nodeId={nodeId} enabled={plugged}>
      <Board nodeId={nodeId} plugged={plugged} setPlugged={setPlugged} />
    </EdgeSyncProvider>
  );
}

function explain(err) {
  if (err?.code === "OFFLINE") {
    return "Not saved. You are offline and EdgeKit is unplugged, so this edit has nowhere to wait. It exists only on this screen, and a refresh will lose it. Go online or plug EdgeKit in, then press Save again.";
  }
  if (err?.code === "PAUSED") return "Not saved. HQ has paused editing on this node.";
  return `Not saved. ${err?.message || "Something went wrong."}`;
}

function Board({ nodeId, plugged, setPlugged }) {
  const { records, status, create, update, setOnline } = useEdgeSync("tasks");
  const [form, setForm] = useState(null); // { mode, id, title, status, priority, error, original }
  const [notice, setNotice] = useState(null); // { kind: "error" | "info", text }
  const [unplugBlocked, setUnplugBlocked] = useState(false);

  const waiting = status.pending.length;
  const waitingIds = useMemo(() => new Set(status.pending.map((o) => o.recordId)), [status.pending]);
  const paused = status.paused;

  // Tell people when an edit has just left the waiting list.
  const prevWaiting = useRef(new Set());
  const [justSynced, setJustSynced] = useState({});
  useEffect(() => {
    const gone = [...prevWaiting.current].filter((id) => !waitingIds.has(id));
    prevWaiting.current = waitingIds;
    if (!gone.length) return;
    setJustSynced((m) => ({ ...m, ...Object.fromEntries(gone.map((id) => [id, true])) }));
    const t = setTimeout(() => setJustSynced((m) => {
      const n = { ...m };
      gone.forEach((id) => delete n[id]);
      return n;
    }), 2200);
    return () => clearTimeout(t);
  }, [waitingIds]);

  useEffect(() => { if (waiting === 0) setUnplugBlocked(false); }, [waiting]);

  // An edit that has just been sent stays in the list for one short fade, so you see it leave.
  const prevOps = useRef([]);
  const [leaving, setLeaving] = useState([]);
  useEffect(() => {
    const now = new Set(status.pending.map((o) => o.opId));
    const gone = prevOps.current.filter((o) => !now.has(o.opId));
    prevOps.current = status.pending;
    if (!gone.length) return;
    setLeaving((l) => [...l, ...gone]);
    setTimeout(() => setLeaving((l) => l.filter((o) => !gone.includes(o))), 220);
  }, [status.pending]);

  const titleRef = useRef(null);
  useEffect(() => { if (form && titleRef.current && !form.touched) titleRef.current.focus(); }, [form?.mode, form?.id]); // eslint-disable-line

  const byId = useMemo(() => Object.fromEntries(records.map((r) => [r.id, r])), [records]);
  const columns = useMemo(
    () => STATUSES.map((s) => ({ name: s, tasks: records.filter((r) => r.status === s).sort(compareTasks) })),
    [records]
  );

  function openCreate() {
    setNotice(null);
    setForm({ mode: "create", title: "", status: "To Do", priority: "P1", error: null });
  }
  function openEdit(t) {
    setNotice(null);
    setForm({ mode: "edit", id: t.id, title: t.title, status: t.status, priority: t.priority, error: null, original: t });
  }

  async function save(e) {
    e.preventDefault();
    const title = form.title.trim();
    if (!title) return setForm({ ...form, error: "Give the task a title first." });
    try {
      if (form.mode === "create") {
        await create({ title, status: form.status, priority: form.priority });
      } else {
        const o = form.original;
        const changes = {};
        if (title !== o.title) changes.title = title;
        if (form.status !== o.status) changes.status = form.status;
        if (form.priority !== o.priority) changes.priority = form.priority;
        if (!Object.keys(changes).length) return setForm({ ...form, error: "Nothing was changed." });
        await update(o.id, changes); // only the fields that changed
      }
      setForm(null);
      setNotice(
        status.online
          ? { kind: "info", text: "Saved." }
          : { kind: "info", text: "Saved on this device. It will sync when you are back online." }
      );
    } catch (err) {
      setForm((f) => ({ ...f, error: explain(err), touched: true }));
    }
  }

  async function moveTo(task, next) {
    setNotice(null);
    try {
      await update(task.id, { status: next });
    } catch (err) {
      setNotice({ kind: "error", text: explain(err) });
    }
  }

  function togglePlug(next) {
    if (!next && waiting > 0) { setUnplugBlocked(true); return; }
    setUnplugBlocked(false);
    setPlugged(next);
  }

  const noData = records.length === 0;
  const offlineUnplugged = !plugged && !status.online;
  const mode = !plugged ? "unplugged" : !status.online ? "offline" : "online";

  return (
    <div className="page board">
      <header className="node-head" data-mode={mode}>
        <div className="node-row">
          <h1>{nodeLabel(nodeId)}</h1>
          <p className="node-state" role="status">
            <Icon name={mode === "online" ? "dot" : mode === "offline" ? "ring" : "warn"} size={20} />
            {mode === "online" ? "Online" : mode === "offline" ? "Offline" : "EdgeKit unplugged"}
          </p>
          <p className={`waiting-count ${waiting ? "has" : ""}`} aria-live="polite">
            <Icon name={waiting ? "clock" : "check"} size={20} />
            <span><b>{waiting}</b> {waiting === 1 ? "edit" : "edits"} waiting</span>
          </p>
        </div>
        <div className="node-controls">
          <Switch label="Network (simulated)" checked={status.online} onChange={setOnline} onText="Online" offText="Offline" />
          <Switch label="EdgeKit" checked={plugged} onChange={togglePlug} onText="Plugged in" offText="Unplugged" describedBy="unplug-note" />
        </div>
        <p id="unplug-note" className={`note ${plugged && waiting > 0 ? "note-warn" : ""}`}>
          {plugged && waiting > 0
            ? `Can't unplug yet: ${waiting} ${waiting === 1 ? "edit is" : "edits are"} waiting to sync. Go online and let them send first.`
            : !plugged
              ? "EdgeKit is off. Edits go straight to the server and nothing is kept on this device."
              : !status.online
                ? "Offline. EdgeKit saves edits on this device and sends them when you reconnect."
                : "EdgeKit is saving edits on this device and syncing them when online."}
        </p>
        {unplugBlocked && waiting > 0 && <p className="notice notice-error" role="alert"><Icon name="warn" /> Still {waiting} waiting. Unplugging now would lose them.</p>}
        {status.banner && (
          <div className="notice notice-banner" role="status">
            <Icon name="warn" /> <span><b>Message from HQ:</b> {status.banner}</span>
          </div>
        )}
        {status.lowBandwidth && (
          <div className="notice notice-mode" role="status">
            <Icon name="warn" /> <span><b>Low bandwidth mode.</b> Only P0 (Urgent) edits are sent. P1 and P2 edits wait until HQ turns this off.</span>
          </div>
        )}
        {paused && (
          <div className="notice notice-mode" role="status">
            <Icon name="warn" /> <span><b>Editing is paused by HQ.</b> You can read tasks but not change them.</span>
          </div>
        )}
      </header>

      <div className="toolbar">
        <button type="button" className="btn btn-primary" onClick={openCreate} disabled={paused} aria-disabled={paused}>New task</button>
        {notice && (
          <p className={`notice ${notice.kind === "error" ? "notice-error" : "notice-ok"}`} role={notice.kind === "error" ? "alert" : "status"}>
            <Icon name={notice.kind === "error" ? "cross" : "check"} /> {notice.text}
          </p>
        )}
      </div>

      {form && (
        <form className="task-form" onSubmit={save} noValidate aria-labelledby="form-title">
          <h2 id="form-title">{form.mode === "create" ? "New task" : "Edit task"}</h2>
          <label>
            <span>Title</span>
            <input ref={titleRef} value={form.title} maxLength={200} onChange={(e) => setForm({ ...form, title: e.target.value, error: null, touched: true })} />
          </label>
          <div className="row">
            <label>
              <span>Status</span>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value, error: null, touched: true })}>
                {STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            <label>
              <span>Priority</span>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value, error: null, touched: true })}>
                {PRIORITIES.map((p) => <option key={p} value={p}>{p} {PRIORITY_WORDS[p]}</option>)}
              </select>
            </label>
          </div>
          {form.error && <p className="notice notice-error" role="alert"><Icon name="cross" /> {form.error}</p>}
          <div className="row">
            <button type="submit" className="btn btn-primary">Save</button>
            <button type="button" className="btn" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      )}

      {noData ? (
        <p className="empty" role="status">
          {offlineUnplugged
            ? "No tasks to show. This node is offline and EdgeKit is unplugged, so nothing is stored on this device."
            : "No tasks yet. Create the first one."}
        </p>
      ) : (
        <div className="columns">
          {columns.map((col) => (
            <section key={col.name} className="column" aria-label={col.name}>
              <h2>{col.name} <span className="count">{col.tasks.length}</span></h2>
              {col.tasks.length === 0 && <p className="empty-col">Nothing here</p>}
              <ul>
                {col.tasks.map((t) => (
                  <li key={t.id} className={`card ${waitingIds.has(t.id) ? "is-waiting" : ""} ${justSynced[t.id] ? "just-synced" : ""}`}>
                    <p className="card-title">{t.title}</p>
                    <p className="card-meta">
                      <PriorityTag priority={t.priority} />
                      <span>{t.updatedBy === "HQ" ? "Starting task" : `Updated by ${nodeLabel(t.updatedBy)}`}</span>
                    </p>
                    {waitingIds.has(t.id) && <p className="chip chip-waiting"><Icon name="clock" /> Waiting to sync</p>}
                    {!waitingIds.has(t.id) && justSynced[t.id] && <p className="chip chip-ok"><Icon name="check" /> Synced</p>}
                    <div className="card-actions">
                      <label className="move">
                        <span className="sr-only">Move {t.title} to</span>
                        <select value={t.status} disabled={paused} onChange={(e) => moveTo(t, e.target.value)} aria-label={`Status of ${t.title}`}>
                          {STATUSES.map((s) => <option key={s}>{s}</option>)}
                        </select>
                      </label>
                      <button type="button" className="btn btn-quiet" disabled={paused} onClick={() => openEdit(t)} aria-label={`Edit ${t.title}`}>Edit</button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <section className="queue" aria-labelledby="queue-title">
        <h2 id="queue-title">Waiting to sync <span className="count">{waiting}</span></h2>
        {waiting === 0 && leaving.length === 0 ? (
          <p className="empty-col">Nothing waiting. Every edit has been sent.</p>
        ) : (
          <ol>
            {leaving.map((op) => (
              <li key={op.opId} className="leaving" aria-hidden="true">
                <span className="q-pos" />
                <PriorityTag priority={op.priority} />
                <span className="q-text">Sent “{byId[op.recordId]?.title ?? op.recordId}”</span>
              </li>
            ))}
            {status.pending.map((op, i) => (
              <li key={op.opId}>
                <span className="q-pos">{i + 1}</span>
                <PriorityTag priority={op.priority} />
                <span className="q-text">
                  {op.kind === "create" ? "New task" : "Edit"} “{byId[op.recordId]?.title ?? op.recordId}”
                  {op.kind === "update" && <span className="q-fields"> · {Object.keys(op.patch).map(fieldLabel).join(", ")}</span>}
                </span>
              </li>
            ))}
          </ol>
        )}
        <p className="note">Sent in this order: P0 first, then P1, then P2.</p>
      </section>
    </div>
  );
}
