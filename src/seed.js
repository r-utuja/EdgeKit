// Four believable starting tasks. Both the mock engine and the chaos demo use these.
export const SEED_TS = 1735560000000;

export const SEED_TASKS = [
  { id: "task-1", title: "Fix server rack", status: "In Progress", priority: "P0", updatedAt: SEED_TS, updatedBy: "HQ" },
  { id: "task-2", title: "Update gateway firmware", status: "To Do", priority: "P1", updatedAt: SEED_TS, updatedBy: "HQ" },
  { id: "task-3", title: "Order spare badge readers", status: "Done", priority: "P2", updatedAt: SEED_TS, updatedBy: "HQ" },
  { id: "task-4", title: "Patch door controller", status: "To Do", priority: "P0", updatedAt: SEED_TS, updatedBy: "HQ" },
];
