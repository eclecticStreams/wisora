# Architecture

The application is a Next.js App Router foundation. Domain features are isolated under `features/`, shared UI under `components/`, infrastructure under `lib/`, and schemas/types under `types/`. Firebase client initialization and auth state are centralized under `lib/firebase` and `features/auth`. The dashboard is protected by a client auth gate.

Phase order: foundation → finance → habits/goals → offline sync → analytics/notifications → accountability → AI.
