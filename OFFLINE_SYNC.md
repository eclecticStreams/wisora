# Offline sync

The sync contract is defined before the Firestore adapter: every mutation has an operation ID, entity identity, payload, retry count, and explicit status. The future IndexedDB queue will persist these operations locally and replay them idempotently after reconnection. Financial transactions will use operation-based reconciliation rather than blind document overwrites.
