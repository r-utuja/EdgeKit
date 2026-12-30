import { useRef, useState } from "react";
import { useControlPlane } from "../engine/index.js";
import { useNow } from "../lib/hooks.js";
import Fleet from "./hq/Fleet.jsx";
import Receipts from "./hq/Receipts.jsx";
import SyncFeed, { DataSaved } from "./hq/SyncFeed.jsx";
import Controls from "./hq/Controls.jsx";
import Chaos from "./hq/Chaos.jsx";
import SnippetCard from "../components/SnippetCard.jsx";

export default function HQ() {
  const { nodes, receipts, events, commands, sendCommand, reset } = useControlPlane();
  const now = useNow(1000);
  const openedAt = useRef(Date.now()).current;
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="page hq">
      <header className="hq-head">
        <h1>HQ control plane</h1>
        <div className="row hq-reset">
          {confirming ? (
            <>
              <span>Delete all tasks, receipts and commands?</span>
              <button type="button" className="btn btn-danger" onClick={async () => { await reset(); setConfirming(false); }}>Yes, reset</button>
              <button type="button" className="btn" onClick={() => setConfirming(false)}>Cancel</button>
            </>
          ) : (
            <button type="button" className="btn btn-quiet" onClick={() => setConfirming(true)}>Reset demo data</button>
          )}
        </div>
      </header>
      <Chaos />
      <div className="hq-grid">
        <div className="hq-col">
          <Receipts receipts={receipts} />
          <Controls nodes={nodes} commands={commands} sendCommand={sendCommand} />
        </div>
        <div className="hq-col">
          <Fleet nodes={nodes} now={now} openedAt={openedAt} />
          <DataSaved nodes={nodes} />
          <SyncFeed events={events} />
        </div>
      </div>
      <SnippetCard />
    </div>
  );
}
