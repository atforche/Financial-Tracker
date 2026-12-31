import createEslintConfig from "@forche-apps/eslint-config";

export default createEslintConfig({
  tsconfigRootDir: import.meta.dirname,
  ignoreExports: ["auth.ts", "proxy.ts", "framework/data/api.ts"],
  ignores: ["framework/data/api.ts"],
});
