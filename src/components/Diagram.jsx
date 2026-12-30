// How the pieces connect: two devices that keep working alone, one control room.
export default function Diagram() {
  return (
    <figure className="diagram">
      <svg viewBox="0 0 520 340" role="img" aria-labelledby="dg-title dg-desc">
        <title id="dg-title">Node A and Node B connect to HQ</title>
        <desc id="dg-desc">Each node sends edits up to HQ and receives commands back. Each node also keeps working when the connection is lost.</desc>
        <defs>
          <marker id="dg-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M1 1l8 4-8 4z" fill="var(--accent)" />
          </marker>
        </defs>
        <g stroke="var(--accent)" strokeWidth="2" fill="none" markerStart="url(#dg-arrow)" markerEnd="url(#dg-arrow)">
          <path d="M140 232 L220 112" />
          <path d="M380 232 L300 112" />
        </g>
        <g>
          <rect x="170" y="24" width="180" height="88" rx="8" fill="var(--surface)" stroke="var(--line)" />
          <text x="260" y="62" textAnchor="middle" fill="var(--text)" fontSize="20" fontWeight="700">HQ</text>
          <text x="260" y="90" textAnchor="middle" fill="var(--text-2)" fontSize="16">sees every device</text>
        </g>
        {[["Node A", 20], ["Node B", 280]].map(([name, x]) => (
          <g key={name}>
            <rect x={x} y="232" width="220" height="88" rx="8" fill="var(--surface)" stroke="var(--line)" />
            <text x={x + 110} y="270" textAnchor="middle" fill="var(--text)" fontSize="20" fontWeight="700">{name}</text>
            <text x={x + 110} y="298" textAnchor="middle" fill="var(--text-2)" fontSize="16">works offline</text>
          </g>
        ))}
        <text x="150" y="178" textAnchor="end" fill="var(--text-2)" fontSize="16">edits up</text>
        <text x="370" y="178" fill="var(--text-2)" fontSize="16">commands down</text>
      </svg>
    </figure>
  );
}
