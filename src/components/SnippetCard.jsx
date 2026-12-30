// This is the exact code from the brief, and it is how the board really uses the SDK.
export const SNIPPET = `import { EdgeSyncProvider, useEdgeSync } from "./edgekit";
<EdgeSyncProvider nodeId="Node-A"><App /></EdgeSyncProvider>
const { records, update } = useEdgeSync("tasks");`;

export default function SnippetCard() {
  return (
    <section className="snippet" aria-labelledby="snippet-title">
      <h2 id="snippet-title">Three lines to add EdgeKit</h2>
      <pre tabIndex={0}><code>{SNIPPET}</code></pre>
    </section>
  );
}
