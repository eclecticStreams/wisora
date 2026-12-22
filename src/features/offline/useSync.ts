"use client";
import { useSyncExternalStore } from "react";
import { getServerSyncState, getSyncState, subscribeSync, type SyncState } from "./sync";
export const useSyncState = (): SyncState => useSyncExternalStore(subscribeSync, getSyncState, getServerSyncState);
