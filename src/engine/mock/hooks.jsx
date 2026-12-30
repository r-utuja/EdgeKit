import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { createEdgeNode } from "./node.js";
import {
  DEFAULT_NAMESPACE, emit, listen, loadServer, readReports, resetNamespace, saveServer, uid,
} from "./store.js";

const NodeContext = createContext(null);
export const PING_MS = 2000;

export function EdgeSyncProvider({ nodeId, enabled = true, namespace = DEFAULT_NAMESPACE, children }) {
  const [node, setNode] = useState(null);
  useEffect(() => {
    const n = createEdgeNode({ nodeId, namespace, enabled, collection: "tasks" });
    setNode(n);
    return () => n.destroy();
  }, [nodeId, enabled, namespace]);
  if (!node) return <p className="loading" role="status">Loading tasks…</p>;
  return <NodeContext.Provider value={node}>{children}</NodeContext.Provider>;
}

export function useEdgeSync(collection = "tasks") {
  const node = useContext(NodeContext);
  if (!node) throw new Error("useEdgeSync must be used inside <EdgeSyncProvider>");
  const state = useSyncExternalStore(node.subscribe, node.getState);
  return {
    records: state.records,
    status: state.status,
    receipts: state.receipts,
    create: node.create,
    update: node.update,
    setOnline: node.setOnline,
  };
}

export function useControlPlane(namespace = DEFAULT_NAMESPACE) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const bump = () => setTick((t) => t + 1);
    const off = listen(namespace, bump);
    const timer = setInterval(bump, 1000);
    // Ask every node to report, now and every PING_MS. Online nodes answer with a message.
    emit(namespace, "ping");
    const pinger = setInterval(() => emit(namespace, "ping"), PING_MS);
    return () => { off(); clearInterval(timer); clearInterval(pinger); };
  }, [namespace]);

  const s = loadServer(namespace);
  const sendCommand = useCallback((target, type, value) => {
    const srv = loadServer(namespace);
    srv.commands.unshift({ id: uid("cmd"), target, type, value, issuedAt: Date.now(), ackedBy: {} });
    srv.commands.length = Math.min(srv.commands.length, 50);
    saveServer(namespace, srv, "data");
  }, [namespace]);
  const reset = useCallback(async () => resetNamespace(namespace), [namespace]);

  return useMemo(() => ({
    nodes: readReports(namespace).sort((a, b) => a.nodeId.localeCompare(b.nodeId)),
    receipts: s.receipts,
    events: s.events,
    commands: s.commands,
    sendCommand,
    reset,
  }), [JSON.stringify([readReports(namespace), s.receipts.length && s.receipts[0].id, s.events.length && s.events[0].id, s.commands]), sendCommand, reset]);
}
