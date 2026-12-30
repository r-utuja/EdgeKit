export const nodeLabel = (id) => String(id).replace(/-/g, " ");

export const FIELD_LABELS = { title: "Title", status: "Status", priority: "Priority" };
export const fieldLabel = (f) => FIELD_LABELS[f] || f;

export const STATUSES = ["To Do", "In Progress", "Done"];
export const PRIORITIES = ["P0", "P1", "P2"];
export const PRIORITY_WORDS = { P0: "Urgent", P1: "Normal", P2: "Low" };

export function formatAge(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  return `${Math.floor(m / 60)} h ago`;
}

export function formatClock(ts) {
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

// 1 - delta/full, as a percentage. null when nothing was sent. Negative results are shown as they are.
export function savedPercent(fullBytes, deltaBytes) {
  if (!fullBytes) return null;
  return (1 - deltaBytes / fullBytes) * 100;
}

export function formatPercent(p) {
  if (p === null) return "—";
  return `${p.toFixed(0)}%`.replace("-", "−");
}

// Stable order inside a column: priority, then id.
export function compareTasks(a, b) {
  return a.priority.localeCompare(b.priority) || a.id.localeCompare(b.id, undefined, { numeric: true });
}
