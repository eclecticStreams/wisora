# Database

Planned backend: Firebase Authentication and Firestore. Private records will live below `users/{userId}` and be protected by user-scoped security rules in `firestore.rules`. No credentials are committed in this foundation.

Finance collections: `accounts`, `transactions`, `budgets`, and `savingsGoals` under each user. Transfers retain one transaction with a source and destination account, preventing income/expense double counting.
