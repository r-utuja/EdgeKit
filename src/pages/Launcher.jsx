import SnippetCard from "../components/SnippetCard.jsx";
import Diagram from "../components/Diagram.jsx";

const WINDOWS = [
  { label: "Open Node A", url: "/board?node=Node-A", name: "edgekit-node-a", features: "popup,width=680,height=900,left=0,top=40" },
  { label: "Open Node B", url: "/board?node=Node-B", name: "edgekit-node-b", features: "popup,width=680,height=900,left=700,top=40" },
  { label: "Open HQ", url: "/hq", name: "edgekit-hq", features: "popup,width=1280,height=900,left=60,top=60" },
];

export default function Launcher() {
  return (
    <main className="page launcher">
      <section className="launch-main">
        <h1>EdgeKit</h1>
        <p className="lead">
          EdgeKit keeps your app working offline, merges edits from different devices, and keeps a receipt whenever two edits clash.
        </p>
        <p className="note">Open each one in its own window and place them side by side.</p>
        <div className="launch-buttons">
          {WINDOWS.map((w) => (
            <button key={w.name} type="button" className="btn btn-primary btn-big" onClick={() => window.open(w.url, w.name, w.features)}>
              {w.label}
            </button>
          ))}
        </div>
        <SnippetCard />
      </section>
      <Diagram />
    </main>
  );
}
