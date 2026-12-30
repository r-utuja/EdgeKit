import { useId } from "react";
import { PRIORITY_WORDS } from "../lib/format.js";
import { isMockEngine } from "../engine/index.js";

// Small shape icons so state is never shown by colour alone.
export function Icon({ name, size = 16 }) {
  const common = { width: size, height: size, viewBox: "0 0 16 16", "aria-hidden": true, focusable: false, className: "icon" };
  switch (name) {
    case "dot": return <svg {...common}><circle cx="8" cy="8" r="5" fill="currentColor" /></svg>;
    case "ring": return <svg {...common}><circle cx="8" cy="8" r="4.5" fill="none" stroke="currentColor" strokeWidth="2" /></svg>;
    case "clock": return <svg {...common}><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M8 4.5V8l2.4 1.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>;
    case "check": return <svg {...common}><path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
    case "cross": return <svg {...common}><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>;
    case "warn": return <svg {...common}><path d="M8 2l6.5 11.5h-13z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /><path d="M8 6.5v3M8 11.5v.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>;
    case "merge": return <svg {...common}><path d="M3 3v3a3 3 0 003 3h4M13 3v3a3 3 0 01-3 3M8 9v4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>;
    case "arrow": return <svg {...common}><path d="M2 8h11M9 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;
    default: return null;
  }
}

export function PriorityTag({ priority }) {
  return (
    <span className={`ptag ptag-${priority}`}>
      <b>{priority}</b> {PRIORITY_WORDS[priority]}
    </span>
  );
}

// A labelled on/off switch with the current state spelled out in words.
export function Switch({ label, checked, onChange, onText, offText, disabled, describedBy, hint }) {
  const labelId = useId();
  return (
    <div className="switch-group">
      <span className="switch-label" id={labelId}>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-describedby={describedBy}
        aria-disabled={disabled || undefined}
        className={`switch ${checked ? "on" : "off"}`}
        onClick={() => !disabled && onChange(!checked)}
      >
        <span className="switch-track" aria-hidden="true"><span className="switch-thumb" /></span>
        <span className="switch-text">{checked ? onText : offText}</span>
      </button>
      {hint && <span className="switch-hint">{hint}</span>}
    </div>
  );
}

export function MockBadge() {
  if (!isMockEngine) return null;
  return <div className="mock-badge" role="note" title="The real EdgeKit engine is not plugged in yet">Mock engine · not the real EdgeKit yet</div>;
}
