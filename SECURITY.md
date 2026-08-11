# Security

- Secrets belong in environment variables; only `NEXT_PUBLIC_*` values may reach the browser.
- Firebase rules will scope every private record to `request.auth.uid`.
- Finance mutations will be validated server-side before persistence.
- Offline operations use stable operation IDs so retries cannot duplicate transactions.
- AI personalization and memory will be opt-in and user-deletable.
