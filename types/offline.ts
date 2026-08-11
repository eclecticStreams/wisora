export type SyncStatus = "offline" | "syncing" | "synced" | "error";

export type MutationOperation = {
  operationId: string;
  entityId: string;
  entityType: "account" | "transaction" | "habit" | "goal" | "note";
  operationType: "create" | "update" | "archive";
  payload: Record<string, unknown>;
  createdAt: string;
  retryCount: number;
  status: "pending" | "processing" | "failed" | "complete";
};
