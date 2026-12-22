import { defineConfig } from "vitest/config";
// Separate from the main config: these need the Firestore emulator and run one file at a time.
export default defineConfig({ test: { include: ["tests-rules/**/*.test.ts"], environment: "node", fileParallelism: false, testTimeout: 30000, hookTimeout: 60000 } });
