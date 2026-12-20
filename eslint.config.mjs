import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Plain apostrophes in JSX text are valid React; escaping them only hurts readability of user-facing copy.
      "react/no-unescaped-entities": "off",
    },
  },
  { files: ["tests/**"], rules: { "@next/next/no-img-element": "off" } },
  globalIgnores([".next/**", "node_modules/**", "next-env.d.ts", "public/**", "coverage/**"]),
]);
